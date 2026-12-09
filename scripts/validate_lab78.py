"""Independent data, state-contract, planning, ML and exported-release checks."""
from pathlib import Path
import collections, contextlib, copy, gzip, hashlib, io, json, subprocess, sys, tempfile, zipfile
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
LAB=ROOT/'labs/lab07-08-amazon'
sys.path.insert(0,str(LAB))
from lab78_runtime import new_state, reference_event, make_event, unit_mission, execute_trace
from lab78_quality import train_quality, route_features, scores, CLASSES
from lab78_planning import plan_routes, route_metrics
from lab78_testing import symbols, normal_events, faulty_handler, FAULTS, audit, run_user_tests
from lab78_engine import experiment, full_events, lesson_events
metadata=json.loads((LAB/'dataset.json').read_text())
text=gzip.decompress((ROOT/'public/data/lab78/amazon-delivery.json.gz').read_bytes()).decode()
bundle=json.loads(text)
assert hashlib.sha256(text.encode()).hexdigest()==metadata['bundle_sha256']
records=bundle['quality_routes']; scenarios=bundle['scenarios']
assert len(records)==len({r['route_id'] for r in records})==1200 and len(scenarios)==6
assert dict(collections.Counter(r['quality'] for r in records))==metadata['quality_counts']
for scenario in scenarios:
    identifiers=scenario['matrix_stop_ids']; matrix=np.asarray(scenario['travel_seconds'])
    assert matrix.shape==(len(identifiers),)*2 and np.isfinite(matrix).all() and (matrix>=0).all()
    assert len(scenario['historical_sequence'])==len(set(scenario['historical_sequence']))==len(scenario['stop_ids'])
    assert set(scenario['historical_sequence'])==set(scenario['stop_ids'])
    assert np.allclose(route_features(scenario,scenario['historical_sequence']),scenario['historical_features'])
    packages=[p['id'] for s in scenario['stops'] for p in s['packages']]
    assert len(packages)==len(set(packages))
tree,model=train_quality(bundle)
train=set(model['train_ids']); test=set(model['test_ids'])
assert train.isdisjoint(test) and train|test=={r['route_id'] for r in records}
assert {s['route_id'] for s in scenarios}<=test
# Recompute confusion matrix and metrics without using classification_metrics.
confusion=np.zeros((3,3),int)
for record in records:
    if record['route_id'] in test:
        confusion[CLASSES.index(record['quality']),np.argmax(scores(tree,record['features']))]+=1
assert confusion.tolist()==model['metrics']['confusion']
f1=[]
for i in range(3):
    precision=confusion[i,i]/max(1,confusion[:,i].sum());recall=confusion[i,i]/max(1,confusion[i].sum())
    f1.append(2*precision*recall/max(1e-12,precision+recall))
assert np.isclose(np.mean(f1),model['metrics']['macro_f1'])
assert np.isclose(np.trace(confusion)/confusion.sum(),model['metrics']['accuracy'])
fixture=unit_mission(scenarios[0]); a,b,p,q,r=symbols(fixture)
def event(identity,kind,stop=a,package=None,at=1,**extra):return make_event(identity,kind,stop,package,at,**extra)
arrival=event('a','ARRIVE'); delivered=event('p','DELIVERED',package=p,at=2)
base=[arrival,delivered]
witnesses={
 'retry':base+[event('retry','DELIVERED',package=p,at=3)],
 'attempt':[arrival,event('attempt','DELIVERY_ATTEMPTED',package=p,at=2)],
 'early':base,
 'stale':[arrival,event('past','DELIVERED',package=p,at=0)],
 'arrival':[delivered],
 'unknown':[arrival,event('foreign','DELIVERED',package='unknown',at=2)],
 'delay':[arrival,event('d','DELAY',at=2,delay_seconds=120)],
 'wrong_stop':[event('other-arrival','ARRIVE',stop=b)],
}
for identifier,_,_ in FAULTS:
    trace=witnesses[identifier]
    assert not execute_trace(reference_event,trace,fixture)['failures']
    assert execute_trace(faulty_handler(identifier,reference_event),trace,fixture)['failures'],identifier
state=new_state(fixture)
for value in base:state=reference_event(state,value,fixture)
original=copy.deepcopy(state)
state=reference_event(state,event('new-id','DELIVERED',package=p,at=0),fixture)
assert state['completed']==[p] and state['cursor']==0 and state['last_outcome']=='duplicate'
assert original['seen']==['a','p']
for invalid in [float('nan'),float('inf'),-1,True,None,'2']:
    result=reference_event(original,event('invalid','DELIVERED',package=q,at=invalid),fixture)
    assert result['last_outcome']=='rejected' and result['completed']==[p]
assert reference_event(new_state(fixture),delivered,fixture)['last_outcome']=='rejected'
assert reference_event(original,event('other','DELIVERED',stop=b,package=r,at=3),fixture)['last_outcome']=='rejected'
assert reference_event(original,event('unknown','DELIVERED',package='absent',at=3),fixture)['last_outcome']=='rejected'
attempt=reference_event(original,event('try','DELIVERY_ATTEMPTED',package=q,at=3),fixture)
assert attempt['completed']==[p] and attempt['attempts']=={q:1} and attempt['cursor']==0
delay=reference_event(original,event('delay','DELAY',at=3,delay_seconds=120),fixture)
assert delay['clock']==123
spec=dict(beam_width=24,late_penalty=5,quality_weight=0,capacity_fraction=1,strict_windows=False)
plans=[]
for scenario in scenarios:
    plan=plan_routes(scenario,tree,spec);assert plan['ok'];plans.append(plan)
    assert plan['selected']['objective']<=plan['nearest']['objective']+1e-8
    for name in ['selected','nearest','historical']:
        row=plan[name]
        assert set(row['sequence'])==set(scenario['stop_ids']) and len(row['sequence'])==len(scenario['stop_ids'])
        assert np.isclose(row['duration_seconds'],row['travel_seconds']+row['service_seconds']+row['waiting_seconds'])
        assert np.isclose(row['objective'],row['duration_seconds']+5*row['late_package_seconds'])
    rejected=plan_routes(scenario,tree,dict(spec,capacity_fraction=.1))
    assert not rejected['ok'] and rejected['status']=='capacity_infeasible'
changed=copy.deepcopy(scenarios[0]);changed['historical_sequence'].reverse()
assert plan_routes(changed,tree,spec)['selected']['sequence']==plans[0]['selected']['sequence']
strict=plan_routes(scenarios[0],tree,dict(spec,strict_windows=True))
assert strict['selected']['late_packages']==0 if strict['ok'] else strict['status']=='search_budget_exhausted'
for depth in [3,6]:
    _,alternative=train_quality(bundle,17,depth)
    assert alternative['train_ids']==model['train_ids'] and alternative['test_ids']==model['test_ids']
base_source=(LAB/'dispatcher.py').read_text()
fixed_source=(ROOT/'scripts/fixtures/lab78_amazon_reference.py').read_text()
starter_tests=(LAB/'test_dispatcher.py').read_text()
fixed_tests=(ROOT/'scripts/fixtures/lab78_amazon_tests.py').read_text()
def run(source=base_source,tests=starter_tests,**changes):
    request=dict(mode='student',source=source,tests_source=tests,seed=17,depth=4,replay='retry',**spec)
    request.update(changes)
    with contextlib.redirect_stdout(io.StringIO()):return experiment(request,text,metadata,base_source)
baseline=run()
assert baseline['ok'] and baseline['unit']['passed']==baseline['unit']['count']==2
assert baseline['candidate_audit']['passed']<baseline['candidate_audit']['total'] and baseline['mutation'] is None
assert baseline['lesson_trace']['failure']['step']==2
assert baseline['lesson_trace']['expected']['cursor']==0 and baseline['lesson_trace']['state']['cursor']==1
assert len(baseline['lesson_trace']['state']['completed'])==2 and len(set(baseline['lesson_trace']['state']['completed']))==1
correct=run(fixed_source,fixed_tests)
assert correct['ok'] and correct['functional_ok'] and correct['unit']['passed']==6
assert correct['candidate_audit']['passed']==correct['candidate_audit']['total']==12
assert correct['normal_checks']['passed']==correct['normal_checks']['total']
assert correct['lesson_trace']['failure'] is None
for variant in ['retry','attempt']:
    assert not execute_trace(reference_event,lesson_events(fixture,variant),fixture)['failures']
    faulty={};exec(base_source,faulty)
    assert execute_trace(faulty['apply_event'],lesson_events(fixture,variant),fixture)['failures']
assert correct['patch'] and correct['snapshot']['source_sha256']==hashlib.sha256(fixed_source.encode()).hexdigest()
for suite in correct['mutation']:
    assert suite['scenarios']==6 and suite['found']==len(suite['detected'])==len(suite['witnesses'])
    assert suite['coverage']==len(suite['covered'])/12
    for witness in suite['witnesses']:
        mutant=faulty_handler(witness['fault'],reference_event)
        assert execute_trace(mutant,witness['events'],fixture)['failures']
namespace={};exec(fixed_source,namespace)
for variant in ['normal','retry','attempt','delay']:
    result=execute_trace(namespace['apply_event'],full_events(correct['planning']['selected'],variant),correct['mission'])
    assert not result['failures'],variant
    assert len(result['state']['completed'])==sum(map(len,correct['mission']['packages_by_stop'].values()))
    assert result['state']['cursor']==len(correct['mission']['ordered_stops'])
for invalid in ['def apply_event(state,event,mission): return None','def apply_event(state,event,mission): return {}']:
    result=run(invalid,starter_tests)
    json.dumps(result,allow_nan=False)
    assert not result.get('functional_ok')
for bad_tests in ['not python syntax !', 'import unittest\nclass T(unittest.TestCase):\n def test_x(self): self.assertTrue(True)\n',starter_tests.replace('state = replay(', 'state = replay(')+'\n!']:
    assert not run_user_tests(bad_tests,reference_event,fixture)['valid']
# The exported release must run without NumPy or browser helpers.
with tempfile.TemporaryDirectory() as temporary:
    destination=Path(temporary)
    for name,content in correct['project'].items():(destination/name).write_text(content)
    unit=subprocess.run([sys.executable,'-m','unittest','-v'],cwd=destination,text=True,capture_output=True)
    assert unit.returncode==0,unit.stderr
    stream=subprocess.run([sys.executable,'generated_dispatcher.py'],input=correct['project']['events.jsonl'],cwd=destination,text=True,capture_output=True,check=True)
    final=json.loads(stream.stdout.splitlines()[-1]);assert final['cursor']==len(correct['mission']['ordered_stops'])
    assert len(final['completed'])==len(set(final['completed']))==sum(map(len,correct['mission']['packages_by_stop'].values()))
json.dumps(correct,allow_nan=False)
assert 'lab07-08-amazon/manifest' in (ROOT/'labs/registry.ts').read_text()
assert 'manifest.labNumber <= 7' in (ROOT/'src/App.tsx').read_text()
assert "labId === 'lab07-software-auto-generation' ? 'v5'" in (ROOT/'src/components/LabWorkspace.tsx').read_text()
print('PASS: data integrity, six complete real routes, independent ML metrics/split, eight non-equivalent mutant witnesses, boundary cases, bounded planning, historical-answer exclusion, baseline failure, repair regressions, all replay variants, malformed source/tests and standalone exported project.')
print(json.dumps({'routes':len(records),'train':model['train_count'],'test':model['test_count'],'macro_f1':model['metrics']['macro_f1'],'plan_seconds':correct['planning']['selected']['duration_seconds'],'regressions':correct['candidate_audit']['passed'],'mutation':[r['found'] for r in correct['mutation']]}))
