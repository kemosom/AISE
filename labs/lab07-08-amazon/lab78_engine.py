"""One reproducible release experiment: real routes, synthesized software, tests and ML."""
import copy
import difflib
import hashlib
import io
import json
import math
import types
import contextlib
from lab78_runtime import new_state,reference_event,make_event,unit_mission,execute_trace
from lab78_quality import train_quality,route_features,scores,CLASSES
from lab78_planning import plan_routes
from lab78_testing import run_user_tests,search_tests,audit,mutation_benchmark,FAULTS,CONDITIONS


def compile_release(source,mission):
    code=('# Generated teaching dispatcher for Amazon challenge route '+mission['route_id']+'.\n'
          '# Route/manifest are real source data. Software and event traces are lab artifacts.\n'
          'import json, sys\n'+source+'\nMISSION = '+repr(mission)+'\n'+
          'def new_state(mission=MISSION):\n    return '+repr(new_state(mission))+'\n\n'+
          'def handle(event, state):\n    return apply_event(state, event, MISSION)\n\n'+
          "if __name__ == '__main__':\n"
          "    state = new_state()\n"
          "    for line in sys.stdin:\n"
          "        if not line.strip(): continue\n"
          "        try:\n"
          "            event = json.loads(line)\n"
          "            state = handle(event, state)\n"
          "            print(json.dumps(state), flush=True)\n"
          "        except (ValueError, KeyError, TypeError) as error:\n"
          "            print(json.dumps({'error': str(error)}), flush=True)\n")
    namespace={'__name__':'generated_release'}
    exec(compile(code,'generated_dispatcher.py','exec'),namespace)
    if not callable(namespace.get('apply_event')):raise ValueError('Define apply_event(state, event, mission).')
    return namespace,dict(source=code,sha256=hashlib.sha256(code.encode()).hexdigest())


def full_events(metrics,variant):
    events=[];counter=0;injected=False
    for stop in metrics['schedule']:
        counter+=1;events.append(make_event('arrival-'+str(counter),'ARRIVE',stop['stop_id'],at=stop['arrival_seconds']))
        for p in stop['packages']:
            counter+=1;event=make_event('completion-'+str(counter),'DELIVERED',stop['stop_id'],p['package_id'],at=p['finish_seconds'])
            if not injected and variant=='attempt':
                events.append(dict(event,event_id='attempt-injected',kind='DELIVERY_ATTEMPTED'));injected=True
            events.append(event)
            if not injected and variant=='retry' and len(stop['packages'])>=2:
                events.append(dict(event,event_id='new-id-retry'));injected=True
    if variant=='delay' and len(events)>2:
        after=events[0]['at']
        for event in events[1:]:event['at']+=120
        events.insert(1,make_event('delay-injected','DELAY',events[0]['stop_id'],at=after,delay_seconds=120))
    return events


def lesson_events(mission,variant):
    """A short, executed reproduction before students inspect generated cases."""
    stop=mission['ordered_stops'][0];package=mission['packages_by_stop'][stop][0]
    arrival=make_event('arrive','ARRIVE',stop,at=1)
    if variant=='attempt':
        return [arrival,make_event('attempt','DELIVERY_ATTEMPTED',stop,package,at=2)]
    return [arrival,make_event('first','DELIVERED',stop,package,at=2),
            make_event('retry','DELIVERED',stop,package,at=3)]


def test_support_source(mission):
    a,b=mission['ordered_stops'];p,q=mission['packages_by_stop'][a];r=mission['packages_by_stop'][b][0]
    return ('from generated_dispatcher import apply_event, new_state\n'
        'MISSION = '+repr(mission)+'\nSTOP_A, STOP_B = '+repr((a,b))+'\nPACKAGE_A, PACKAGE_B, PACKAGE_NEXT = '+repr((p,q,r))+'\n'+'''
+def make_event(event_id, kind, stop_id, package_id=None, at=0, delay_seconds=None):
+    value = {'event_id': event_id, 'kind': kind, 'stop_id': stop_id, 'at': at}
+    if package_id is not None: value['package_id'] = package_id
+    if delay_seconds is not None: value['delay_seconds'] = delay_seconds
+    return value
+
+def replay(events):
+    state = new_state(MISSION)
+    for event in events:
+        state = apply_event(state, event, MISSION)
+    return state
+'''.replace('\n+','\n'))


def compact_plan(metrics):
    return {k:v for k,v in metrics.items() if k not in ['schedule','sequence']}


def compact_state(state):
    if not isinstance(state,dict):state={}
    completed=state.get('completed') if isinstance(state.get('completed'),list) else []
    attempts=state.get('attempts') if isinstance(state.get('attempts'),dict) else {}
    clock=state.get('clock') if type(state.get('clock')) in (int,float) and math.isfinite(state['clock']) else 0
    return dict(cursor=state.get('cursor') if type(state.get('cursor')) is int else -1,arrived=bool(state.get('arrived')),
        unique_completed=len(set(str(p) for p in completed)),ledger_entries=len(completed),
        attempts=sum(v for v in attempts.values() if type(v) in (int,float) and math.isfinite(v)),clock=clock,last_outcome=str(state.get('last_outcome','invalid state')))


def experiment(request,text,metadata,baseline_source):
    if hashlib.sha256(text.encode()).hexdigest()!=metadata['bundle_sha256']:raise ValueError('Dataset checksum mismatch. Reload the website and retry.')
    bundle=json.loads(text)
    route_id=request.get('route_id') or bundle['scenarios'][0]['route_id']
    scenario=next((r for r in bundle['scenarios'] if r['route_id']==route_id),None)
    if scenario is None:raise ValueError('Choose a bundled real route.')
    seed=int(request.get('seed',17));depth=int(request.get('depth',4));width=int(request.get('beam_width',24))
    spec=dict(beam_width=width,late_penalty=float(request.get('late_penalty',5)),quality_weight=float(request.get('quality_weight',0)),
              capacity_fraction=float(request.get('capacity_fraction',1)),strict_windows=bool(request.get('strict_windows',False)))
    if not (0<=seed<=1000000 and 2<=depth<=7 and width in [12,24,48] and 0<=spec['late_penalty']<=20 and 0<=spec['quality_weight']<=1200 and .1<=spec['capacity_fraction']<=1):raise ValueError('Use settings within the ranges shown.')
    print('Fitting the route-quality oracle using real historical labels…')
    tree,model=train_quality(bundle,seed,depth)
    print('Searching complete source routes with travel, service time and delivery windows…')
    planning=plan_routes(scenario,tree,spec)
    if not planning['ok']:
        return dict(ok=False,stage='Planning requirements',error=planning['error'],planning=planning,
                    route_id=route_id,model=model,data_sha256=metadata['bundle_sha256'])
    mode=request.get('mode','student')
    source=baseline_source if mode=='baseline' else request['source']
    selected=planning['selected']
    stop_rows={s['id']:s for s in scenario['stops']}
    mission=dict(route_id=route_id,ordered_stops=selected['sequence'],packages_by_stop={s:[p['id'] for p in stop_rows[s]['packages']] for s in selected['sequence']},
                 departure_utc=scenario['departure_utc'],station_id=scenario['station_id'],capacity_cm3=planning['capacity_cm3'],
                 coordinates=[dict(id=s['id'],lat=s['lat'],lon=s['lon']) for s in scenario['stops']])
    try:
        service,generated=compile_release(source,mission)
        baseline,_=compile_release(baseline_source,mission)
    except Exception as error:return dict(ok=False,stage='Candidate source',error=type(error).__name__+': '+str(error))
    fixture=unit_mission(scenario)
    print('Executing the student unittest file against the compiled candidate…')
    unit=run_user_tests(request['tests_source'],service['apply_event'],fixture)
    if not unit['valid']:
        return dict(ok=False,stage='Executable tests',error=unit.get('error') or 'The test file is invalid.',unit=unit)
    print('Searching event sequences and checking baseline and candidate behavior…')
    generated_cases,search=search_tests(fixture,unit['count'],seed,96)
    regression,_=search_tests(fixture,12,seed+1009,72)
    baseline_audit=audit(baseline['apply_event'],regression,fixture)
    candidate_audit=audit(service['apply_event'],regression,fixture)
    variant=request.get('replay','retry')
    if variant not in ['normal','retry','attempt','delay']:raise ValueError('Unknown replay scenario.')
    replay=execute_trace(service['apply_event'],full_events(selected,variant),mission)
    lesson_input=lesson_events(fixture,'attempt' if variant=='attempt' else 'retry')
    lesson=execute_trace(service['apply_event'],lesson_input,fixture)
    normal_events=full_events(selected,'normal')
    normal=execute_trace(service['apply_event'],normal_events,mission)
    functional_ok=(candidate_audit['passed']==candidate_audit['total'] and unit['passed']==unit['count'] and not normal['failures'] and not replay['failures'] and not lesson['failures'])
    benchmark=None
    if functional_ok:
        print('The candidate passes its checks. Executing eight mutated releases…')
        benchmark=[mutation_benchmark(service['apply_event'],unit['captured'],fixture,'Your executable-test inputs'),
                   mutation_benchmark(service['apply_event'],generated_cases,fixture,'Search-generated inputs')]
    else:print('Candidate defects remain. Mutation scores are withheld until the unmodified candidate passes.')
    patch=''.join(difflib.unified_diff(baseline_source.splitlines(True),source.splitlines(True),fromfile='baseline/dispatcher.py',tofile='candidate/dispatcher.py'))
    # IDs establish the split; hashes keep the default experiment export short.
    for name in ['train_ids','test_ids']:
        model[name+'_sha256']=hashlib.sha256(json.dumps(model[name]).encode()).hexdigest()
    historical_scores=scores(tree,scenario['historical_features'])
    model['displayed_record']=dict(route_id=route_id,known_quality=scenario['quality'],predicted=CLASSES[max(range(3),key=lambda i:historical_scores[i])],scores=historical_scores,held_out=route_id in model['test_ids'])
    # Full IDs remain in a separate reproducibility attachment, not the report summary.
    split_ids={k:model.pop(k) for k in ['train_ids','test_ids']}
    snapshot=dict(schema_version=3,case='Amazon delivery dispatcher',mode=mode,route_id=route_id,date=scenario['date'],depot=scenario['depot'],spec=spec,
        source_sha256=hashlib.sha256(source.encode()).hexdigest(),tests_sha256=hashlib.sha256(request['tests_source'].encode()).hexdigest(),
        data_sha256=metadata['bundle_sha256'],generated_sha256=generated['sha256'],seed=seed,depth=depth,
        mission_sha256=hashlib.sha256(json.dumps(mission,sort_keys=True,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()).hexdigest(),
        planning={key:compact_plan(planning[key]) for key in ['nearest','historical','selected']},
        search=dict(expanded=planning['expanded'],edges=planning['edges'],completed_candidates=planning['completed_candidates']),
        unit=dict(count=unit['count'],passed=unit['passed'],failures=unit['failures']),
        candidate_regressions=dict(passed=candidate_audit['passed'],total=candidate_audit['total']),
        baseline_regressions=dict(passed=baseline_audit['passed'],total=baseline_audit['total']),
        functional_ok=functional_ok,replay=variant,model=model,
        lesson_failure=(lesson['failures'] or [None])[0],
        mutation=None if benchmark is None else [{k:v for k,v in row.items() if k!='witnesses'} for row in benchmark],
        selected_counterexample=(candidate_audit['failures'] or replay['failures'] or [None])[0])
    project=dict({'generated_dispatcher.py':generated['source'],'dispatcher.py':source,'test_dispatcher.py':request['tests_source'],
        'test_support.py':test_support_source(fixture),'mission.json':json.dumps(mission,indent=2),
        'release_patch.diff':patch or '# No changes from the supplied baseline.\n',
        'events.jsonl':'\n'.join(json.dumps(event) for event in full_events(selected,variant))+'\n',
        'planning_case.json':json.dumps(scenario,indent=2),'quality_oracle.json':json.dumps(dict(tree=tree,classes=CLASSES,feature_names=bundle['feature_names']),indent=2),
        'data_provenance.json':json.dumps(metadata,indent=2),
        'experiment.json':json.dumps(snapshot,indent=2),'split_route_ids.json':json.dumps(split_ids,indent=2),
        'README.md':'''# Delivery dispatcher release

This is a teaching implementation using a real Amazon challenge route. It is not Amazon production software.
Run `python -m unittest -v` in this folder. Tests use two real source stops as a small unit fixture.
Run `python generated_dispatcher.py < events.jsonl` to execute the supplied teaching replay. The service accepts one JSON event per line on stdin.
The generated file contains the current candidate handler; it may still be faulty. Check experiment.json before claiming it passed.
State is in memory. Durable storage, authentication, telemetry adapters and physical-vehicle validation are outside this exercise.
Source: 2021 Amazon Last Mile Routing Research Challenge Dataset, Amazon.com and MIT CTL; DOI10.1287/trsc.2022.1173.
Data licence: CC BY-NC4.0, https://creativecommons.org/licenses/by-nc/4.0/.
The source coordinates are anonymized. Travel times are historical estimates and package service times are planned values.
Returning to the station is a stated analysis convention. Event traces and software faults are constructed lab tests.
'''} )
    project.update({'unit_mission.json':json.dumps(fixture,indent=2),
        'manual_http_cases.json':json.dumps(unit['captured'],indent=2),
        'generated_http_cases.json':json.dumps(generated_cases,indent=2)})
    replay_summary=dict(variant=variant,rows=[dict(event=row['event'],before=compact_state(row['before']),state=compact_state(row['state']),
        expected=compact_state(row['expected']),problems=row['problems']) for row in replay['rows']],
        failure_count=len(replay['failures']),failures=replay['failures'][:3],final=compact_state(replay['state']))
    return dict(ok=True,mode=mode,scenario=scenario,spec=spec,seed=seed,planning=planning,mission=mission,fixture=fixture,
        generated=generated,unit={k:v for k,v in unit.items() if k!='captured'},manual_cases=unit['captured'],generated_cases=generated_cases,
        test_search=search,baseline_audit=baseline_audit,candidate_audit=candidate_audit,functional_ok=functional_ok,
        mutation=benchmark,faults=[dict(id=i,title=t,change=c) for i,t,c in FAULTS],conditions=CONDITIONS,
        model=model,lesson_trace=dict(variant='attempt' if variant=='attempt' else 'retry',events=lesson_input,
            failure=(lesson['failures'] or [None])[0],state=lesson['state'],expected=lesson['rows'][-1]['expected'] if lesson['rows'] else None),
        replay=replay_summary,normal_checks=dict(passed=sum(not row['problems'] for row in normal['rows']),total=len(normal_events)),
        patch=patch,snapshot=snapshot,project=project,data=dict(subset_routes=len(bundle['quality_routes']),planning_routes=len(bundle['scenarios']),sha256=metadata['bundle_sha256']))
