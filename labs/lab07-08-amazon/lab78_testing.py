"""Executable student tests, state-sequence search and mutation testing."""
import collections
import copy
import io
import json
import random
import sys
import traceback
import types
import unittest
from lab78_runtime import new_state,reference_event,make_event,execute_trace

CONDITIONS=['arrival','partial stop','stop completion','mission complete','exact event retry','new-ID retry',
            'failed attempt','stale message','wrong stop','unknown package','before arrival','delay seconds']


def symbols(mission):
    a,b=mission['ordered_stops'];p,q=mission['packages_by_stop'][a];r=mission['packages_by_stop'][b][0]
    return a,b,p,q,r


def normal_events(mission):
    a,b,p,q,r=symbols(mission)
    return [make_event('a','ARRIVE',a,at=1),make_event('p','DELIVERED',a,p,at=2),
            make_event('q','DELIVERED',a,q,at=3),make_event('b','ARRIVE',b,at=4),make_event('r','DELIVERED',b,r,at=5)]


def tags(events,mission):
    state=new_state(mission);found=set();a,b,_,_,_=symbols(mission)
    all_packages={p for values in mission['packages_by_stop'].values() for p in values}
    for event in events:
        before=state;state=reference_event(state,event,mission)
        kind=event['kind'];package=event.get('package_id');identity=event.get('event_id')
        if kind=='ARRIVE' and state['last_outcome']=='accepted':found.add('arrival')
        if before['cursor']==0 and state['completed'] and state['cursor']==0:found.add('partial stop')
        if state['cursor']>before['cursor']:found.add('stop completion')
        if state['cursor']==len(mission['ordered_stops']):found.add('mission complete')
        if identity in before['seen']:found.add('exact event retry')
        elif kind=='DELIVERED' and package in before['completed']:found.add('new-ID retry')
        if kind=='DELIVERY_ATTEMPTED' and state['last_outcome']=='accepted':found.add('failed attempt')
        if event.get('at',0)<before['clock'] and state['last_outcome']=='rejected':found.add('stale message')
        expected=mission['ordered_stops'][before['cursor']] if before['cursor']<2 else None
        if event.get('stop_id')!=expected and state['last_outcome']=='rejected':found.add('wrong stop')
        if package is not None and package not in all_packages:found.add('unknown package')
        if kind in ['DELIVERED','DELIVERY_ATTEMPTED'] and not before['arrived'] and state['last_outcome']=='rejected':found.add('before arrival')
        if kind=='DELAY' and state['last_outcome']=='accepted':found.add('delay seconds')
    return found


def variations(events,mission,rng,serial):
    a,b,p,q,r=symbols(mission);output=[]
    deliveries=[i for i,e in enumerate(events) if e['kind']=='DELIVERED']
    if deliveries:
        i=rng.choice(deliveries);original=events[i]
        for same_id in [True,False]:
            changed=copy.deepcopy(events);duplicate=dict(original)
            if not same_id:duplicate['event_id']='retry-'+str(serial)
            changed.insert(i+1,duplicate);output.append(changed)
        changed=copy.deepcopy(events);changed[i]['package_id']='unknown-package';output.append(changed)
        changed=copy.deepcopy(events);changed[i]['at']=0;output.append(changed)
        changed=copy.deepcopy(events);changed[i].update(stop_id=b,package_id=r);output.append(changed)
        changed=copy.deepcopy(events);attempt=dict(original,kind='DELIVERY_ATTEMPTED',event_id='attempt-'+str(serial));changed.insert(i,attempt);output.append(changed)
    if len(events)>1:
        i=rng.randrange(len(events)-1);changed=copy.deepcopy(events);changed[i],changed[i+1]=changed[i+1],changed[i];output.append(changed)
        output.append(copy.deepcopy(events[1:]))
    delay=make_event('delay-'+str(serial),'DELAY',a,at=1.5,delay_seconds=120)
    changed=copy.deepcopy(events)
    for event in changed:
        if event['at']>=2:event['at']+=120
    changed.insert(min(1,len(changed)),delay);output.append(changed)
    return [trace for trace in output if 1<=len(trace)<=10]


def search_tests(mission,budget,seed=17,limit=96):
    rng=random.Random(seed);initial=normal_events(mission)
    first_key=json.dumps(initial,sort_keys=True)
    frontier=[(initial,tags(initial,mission),first_key)];queued={first_key};seen=set();pool=[];serial=0
    while frontier and len(pool)<limit:
        frontier.sort(key=lambda item:(len(item[1]),len({e['kind'] for e in item[0]}),-len(item[0])),reverse=True)
        trace,conditions,key=frontier.pop(0)
        if key in seen:continue
        seen.add(key);pool.append(dict(id='generated-'+str(len(pool)+1),events=trace,conditions=sorted(conditions)))
        serial+=1
        children=variations(trace,mission,rng,serial);rng.shuffle(children)
        for child in children:
            child_key=json.dumps(child,sort_keys=True)
            if child_key not in queued:
                queued.add(child_key);frontier.append((child,tags(child,mission),child_key))
        if len(frontier)>300:frontier=frontier[:300]
    # Include single-change neighbours of the normal trace, not only long paths.
    for trace in variations(initial,mission,rng,999):
        key=json.dumps(trace,sort_keys=True)
        if key not in seen:
            seen.add(key);pool.append(dict(id='generated-'+str(len(pool)+1),events=trace,conditions=sorted(tags(trace,mission))))
    covered=set();chosen=[];remaining=list(pool)
    ties={s['id']:rng.random() for s in pool}
    while len(chosen)<budget and remaining:
        winner=max(remaining,key=lambda case:(len(set(case['conditions'])-covered),len(case['conditions']),ties[case['id']]))
        chosen.append(winner);remaining.remove(winner);covered.update(winner['conditions'])
    return chosen,dict(explored=len(pool),budget=budget,criterion='Best-first event-sequence mutation, followed by uncovered state/input-condition selection. Uses the trusted contract, never faulty-program outcomes.')


def run_user_tests(source,function,mission):
    captured=[];calls=collections.Counter();active=[''];module=types.ModuleType('test_support')
    a,b,p,q,r=symbols(mission)
    def replay(events):
        calls[active[0]]+=1
        if calls[active[0]]>1:raise ValueError('Use one replay per test so the scenario budgets stay comparable.')
        if not isinstance(events,list) or not 1<=len(events)<=10:raise ValueError('Use one to ten events per test.')
        captured.append(dict(id=active[0],events=copy.deepcopy(events),conditions=sorted(tags(events,mission))))
        result=execute_trace(function,events,mission)
        if any('error' in f for f in result['failures']):raise RuntimeError(next(f['error'] for f in result['failures'] if 'error' in f))
        return result['state']
    for key,value in dict(replay=replay,make_event=make_event,STOP_A=a,STOP_B=b,PACKAGE_A=p,PACKAGE_B=q,PACKAGE_NEXT=r).items():setattr(module,key,value)
    previous=sys.modules.get('test_support');sys.modules['test_support']=module
    try:
        namespace={'__name__':'student_tests'};exec(compile(source,'test_dispatcher.py','exec'),namespace)
        suite=unittest.TestSuite()
        for value in namespace.values():
            if isinstance(value,type) and issubclass(value,unittest.TestCase) and value is not unittest.TestCase:suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(value))
        count=suite.countTestCases()
        if not 1<=count<=6:raise ValueError('Define between one and six unittest methods; aim for four to six.')
        class RecordingResult(unittest.TextTestResult):
            def startTest(self,test):active[0]=test._testMethodName;super().startTest(test)
        stream=io.StringIO();runner=unittest.TextTestRunner(stream=stream,verbosity=2,resultclass=RecordingResult)
        outcome=runner.run(suite)
        missing=[name for name in calls if calls[name]!=1]
        if len(captured)!=count:missing.append('Each test must call replay exactly once.')
        return dict(valid=not missing,count=count,passed=count-len(outcome.failures)-len(outcome.errors),
            failures=len(outcome.failures)+len(outcome.errors),output=stream.getvalue(),captured=captured,
            error='; '.join(missing) if missing else None)
    except Exception as error:return dict(valid=False,count=0,passed=0,failures=0,captured=captured,error=type(error).__name__+': '+str(error),output=traceback.format_exc())
    finally:
        if previous is None:sys.modules.pop('test_support',None)
        else:sys.modules['test_support']=previous


FAULTS=[('retry','Repeated package is completed twice','Semantic duplicate with a new event ID is accepted again.'),
 ('attempt','Failed attempt becomes completion','DELIVERY_ATTEMPTED is handled as DELIVERED.'),
 ('early','Stop advances after its first package','The remaining packages are skipped.'),
 ('stale','Stale message is accepted','A past timestamp is replaced by the current clock.'),
 ('arrival','Delivery is accepted before arrival','The arrival precondition is bypassed.'),
 ('unknown','Unknown package enters the ledger','A foreign package is appended to completed.'),
 ('delay','Delay seconds become minutes','delay_seconds is multiplied by60.'),
 ('wrong_stop','Wrong-stop message advances progress','The current mission stop is replaced by the received stop.')]


def faulty_handler(identifier,base):
    def changed(state,event,mission):
        original=copy.deepcopy(state);event=copy.deepcopy(event);mission=copy.deepcopy(mission)
        if identifier=='attempt' and event['kind']=='DELIVERY_ATTEMPTED':event['kind']='DELIVERED'
        if identifier=='stale':event['at']=max(event['at'],state['clock'])
        if identifier=='arrival' and event['kind']=='DELIVERED':state=dict(state,arrived=True)
        if identifier=='delay' and event['kind']=='DELAY':event['delay_seconds']*=60
        if identifier=='wrong_stop' and state['cursor']<len(mission['ordered_stops']) and event['stop_id']!=mission['ordered_stops'][state['cursor']]:
            mission['ordered_stops'][state['cursor']]=event['stop_id']
        result=base(copy.deepcopy(state),event,mission)
        if identifier=='retry' and event['kind']=='DELIVERED' and event.get('package_id') in original['completed'] and event['event_id'] not in original['seen']:
            result=copy.deepcopy(original);result['completed'].append(event['package_id']);result['clock']=event['at'];result['seen'].append(event['event_id']);result['last_outcome']='accepted'
            if result['cursor']<len(mission['ordered_stops']):
                current=mission['ordered_stops'][result['cursor']]
                if sum(p in mission['packages_by_stop'][current] for p in result['completed'])>=len(mission['packages_by_stop'][current]):result['cursor']+=1;result['arrived']=False
        if identifier=='early' and event['kind']=='DELIVERED' and result['last_outcome']=='accepted' and result['cursor']==original['cursor']:
            result['cursor']+=1;result['arrived']=False
        if identifier=='unknown' and event['kind']=='DELIVERED' and event.get('package_id') not in {p for rows in mission['packages_by_stop'].values() for p in rows}:
            result['completed'].append(event['package_id']);result['last_outcome']='accepted'
        return result
    return changed


def audit(function,cases,mission):
    passed=0;witnesses=[];events=0
    for case in cases:
        result=execute_trace(function,case['events'],mission);events+=len(case['events'])
        if result['failures']:
            witnesses.append(dict(case=case['id'],events=case['events'],**result['failures'][0]))
        else:passed+=1
    return dict(passed=passed,total=len(cases),events=events,failures=witnesses)


def mutation_benchmark(function,cases,mission,label):
    witnesses=[];detected=[]
    for identifier,title,change in FAULTS:
        result=audit(faulty_handler(identifier,function),cases,mission)
        if result['failures']:
            detected.append(identifier);witnesses.append(dict(fault=identifier,title=title,change=change,**result['failures'][0]))
    covered=set().union(*(set(c['conditions']) for c in cases)) if cases else set()
    return dict(suite=label,scenarios=len(cases),events=sum(len(c['events']) for c in cases),coverage=len(covered)/len(CONDITIONS),
        covered=sorted(covered),uncovered=sorted(set(CONDITIONS)-covered),found=len(detected),total_faults=len(FAULTS),
        mutation_score=len(detected)/len(FAULTS),detected=detected,witnesses=witnesses,
        oracle='Same independent event-contract checker for both input suites. Student unittest assertions are reported separately.')
