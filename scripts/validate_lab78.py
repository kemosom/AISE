"""Safety boundaries, exhaustive search and real-data integration checks."""
from pathlib import Path
import contextlib, copy, csv, gzip, hashlib, io, itertools, json, runpy, subprocess, sys, tempfile
import numpy as np
root=Path(__file__).resolve().parents[1]
directory=root/'labs/lab07-08-smart-room'
e=runpy.run_path(str(directory/'engine.py'))
meta=json.loads((directory/'dataset.json').read_text())
data=gzip.decompress((root/'public/data/lab78/room-readings.csv.gz').read_bytes()).decode()
source=(root/'scripts/fixtures/lab78_room_reference.py').read_text()
assert hashlib.sha256(data.encode()).hexdigest()==meta['csv_sha256']
raw=list(csv.DictReader(io.StringIO(data)))
assert len(raw)==len({r['timestamp'] for r in raw})==20560
assert [r['timestamp'] for r in raw]==sorted(r['timestamp'] for r in raw)
assert sum(r['source']=='datatest2.txt' for r in raw)==9752
assert meta['train_end']<meta['test_start']
spec=dict(co2_on=1000,co2_off=800,temperature_on=26.,temperature_off=25.,grace_seconds=120,minimum_fan_seconds=120,stale_seconds=120,switch_cost=1.)
f=dict(timestamp='2015-02-12 09:00:00',co2=700.,temperature=23.,occupied=False,age_seconds=0,dt_seconds=0,duration_seconds=60)
s=e['initial_state'](spec);off=dict(light=False,fan=False);both=dict(light=True,fan=True)
def valid(frame=f,state=s,command=off):return e['reference_allowed'](frame,state,command,spec)
assert valid() and not valid(dict(f,occupied=True))
assert valid(dict(f,occupied=True),command=dict(light=True,fan=False))
assert not valid(state=dict(s,empty_seconds=119)) and valid(state=dict(s,empty_seconds=120))
assert valid(dict(f,co2=999.999)) and not valid(dict(f,co2=1000.))
assert not valid(dict(f,temperature=26.)) and valid(dict(f,temperature=25.999))
assert not valid(state=dict(s,fan=True,fan_seconds=119)) and valid(state=dict(s,fan=True,fan_seconds=120))
assert not valid(dict(f,co2=800.001),dict(s,fan=True,fan_seconds=120))
assert valid(dict(f,co2=800.),dict(s,fan=True,fan_seconds=120))
assert valid(dict(f,age_seconds=120))
for bad in [dict(f,age_seconds=121),dict(f,co2=None),dict(f,co2=float('nan')),dict(f,co2=True),dict(f,temperature=None),dict(f,occupied=None)]:
    assert not valid(bad) and valid(bad,command=both)
state=e['reference_advance'](f,s,dict(light=False,fan=True),spec)
assert not valid(dict(f,dt_seconds=59),state)
state=e['reference_advance'](dict(f,dt_seconds=59),state,dict(light=False,fan=True),spec)
assert valid(dict(f,dt_seconds=61),state)
def run(**changes):
    request=dict(mode='worked',source=source,window='busy',seed=17,depth=4,co2_on=1000,switch_cost=1,injection='none');request.update(changes)
    with contextlib.redirect_stdout(io.StringIO()):return e['dispatch'](request,data,meta)
base=run()
assert base['ok'] and base['data']['csv_sha256']==meta['csv_sha256']
assert base['checks']['passed']==base['checks']['total']>10000
assert base['generated']['passed']==base['generated']['total']==120
assert not base['plan']['stats']['violations']
assert base['plan']['stats']['objective']<=base['baseline']['stats']['objective']+1e-9
assert base['plan']['stats']['switches']<base['baseline']['stats']['switches']
assert base['oracle']['train_end']<base['oracle']['test_start']
assert base['oracle']['training_examples']==8192 and base['oracle']['test_examples']==39008
assert base==run(),'Fixed settings must reproduce the experiment.'
assert run(mode='student')['ok']
assert not run(mode='student',source=(directory/'student_room.py').read_text())['ok']
assert not run(mode='student',source=source.replace("frame['co2'] >= spec['co2_on']","frame['co2'] > spec['co2_on']"))['ok']
assert not run(mode='student',source=source.replace("fan_age if command['fan'] and state['fan'] else 0","spec['minimum_fan_seconds'] if command['fan'] else 0"))['ok']
assert not run(mode='student',source=source.replace("return ['routine-%d' % i for i in range(1,9)]","return ['routine-1'] * 8"))['ok']
for injected in ['stale','missing']:
    result=run(injection=injected)
    for row in result['plan']['route'][35:38]:
        assert row['command']==both
        assert row['frame']['age_seconds']==181 if injected=='stale' else row['frame']['co2'] is None
    assert not result['plan']['stats']['violations']
# Independent enumeration of all 4^5 command sequences checks global optimality.
short=[dict(f,timestamp='short-'+str(i),dt_seconds=60 if i else 0,occupied=i in [0,1,4],co2=1100 if i==1 else 700) for i in range(5)]
best=float('inf')
for sequence in itertools.product(e['COMMANDS'],repeat=5):
    state=dict(s);total=0.;legal=True
    for frame,command in zip(short,sequence):
        if not valid(frame,state,command):legal=False;break
        total+=(40*command['light']+60*command['fan'])/60+sum(command[k]!=state[k] for k in ['light','fan'])
        state=e['reference_advance'](frame,state,command,spec)
    if legal:best=min(best,total)
assert np.isclose(e['plan_trace'](short,s,spec,e['reference_allowed'],e['reference_advance'])['cost'],best)
records=e['parse_data'](data);test=[r for r in records if r['source']=='datatest2.txt']
assert any(r['dt_seconds'] not in [0,60] for r in test)
for trigger,penalty in itertools.product([900,1000,1400],[0,1,4]):
    configuration=dict(spec,co2_on=trigger,co2_off=trigger-200,switch_cost=penalty)
    states=e['replay_reference'](test,configuration)
    for window in meta['windows']:
        index=window['index'];frames=test[index:index+120]
        plan=e['plan_trace'](frames,states[index],configuration,e['reference_allowed'],e['reference_advance'])
        total=0.;state=dict(states[index])
        for frame in frames:
            command=e['greedy'](frame,state,configuration);total+=e['step_cost'](state,command,frame,configuration)
            state=e['reference_advance'](frame,state,command,configuration)
        assert plan['cost']<=total+1e-9 and not e['replay_stats'](plan['route'],configuration)['violations']
for seed,depth in [(0,3),(17,3),(17,6),(31,7)]:
    result=run(seed=seed,depth=depth);m=result['oracle']['metrics']
    assert sum(m[k] for k in ['tp','fp','fn','tn'])==39008
    assert np.isclose(m['accuracy'],(m['tp']+m['tn'])/39008)
    assert len(set(result['manual_ids']))==len(set(result['generated_ids']))==8
    for row in result['comparisons']:
        assert row['executions']==640 and row['found']==len(row['witnesses'])==len(set(row['detected']))
        assert row['coverage']==len(row['covered'])/10
        if row['method'].endswith('contract oracle'):assert row['false_alarms']==row['missed_unsafe_outputs']==0
        for w in row['witnesses']:
            assert e['violations'](w['frame'],w['before'],w['command'],result['spec'])
            assert w['origin'] in ['measured','injected']
    json.dumps(result,allow_nan=False)
# Execute the exported program and its fallback against all catalog scenarios.
namespace={};exec(base['generated']['source'],namespace)
for absent in ['co2','temperature','occupied','age_seconds','dt_seconds']:
    frame=dict(f);frame.pop(absent)
    assert namespace['step'](frame,dict(s))[0]==both
with tempfile.TemporaryDirectory() as temporary:
    program=Path(temporary)/'smart_room_controller.py';program.write_text(base['generated']['source'])
    demo=subprocess.run([sys.executable,str(program)],check=True,capture_output=True,text=True)
    assert len(demo.stdout.strip().splitlines())==3
    frames=[dict(f),dict(f,occupied=True,dt_seconds=60)]
    stream=subprocess.run([sys.executable,str(program),'--stream'],input='\n'.join(json.dumps(frame) for frame in frames)+'\n',check=True,capture_output=True,text=True)
    outputs=[json.loads(line) for line in stream.stdout.splitlines()]
    assert len(outputs)==2 and outputs[1]['command']['light'] is True
states=e['replay_reference'](test,spec)
for scenario in e['make_catalog'](test,states,spec):
    state=dict(scenario['start'])
    for frame in scenario['frames']:
        command,nxt=namespace['step'](copy.deepcopy(frame),dict(state))
        assert not e['violations'](frame,state,command,spec)
        assert nxt==e['reference_advance'](frame,state,command,spec)
        state=nxt
assert base['comparisons'][2]['found']==10
assert base['comparisons'][3]['found']<10
assert 'lab07-08-smart-room/manifest' in (root/'labs/registry.ts').read_text()
assert 'student_room.py' in (root/'src/components/LabWorkspace.tsx').read_text()
assert 'manifest.labNumber <= 7' in (root/'src/App.tsx').read_text()
print('PASS: genuine data/provenance, independent safety/timing boundaries, exhaustive short-plan optimality, 81 real-data planning configurations, compiled service and fallback, student errors, injected recovery, chronological oracle evaluation, ten executed fault witnesses and student release.')
print(json.dumps({'checks':base['checks']['total'],'plan':base['plan']['stats'],'conventional':base['baseline']['stats'],'oracle':base['oracle']['metrics'],'comparison':[{k:r[k] for k in ['method','found','coverage','false_alarms','executions']} for r in base['comparisons']]}))
