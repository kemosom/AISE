"""Delivery-event contract. This is a teaching service, not Amazon production code."""
import copy
import math


def new_state(mission):
    return dict(cursor=0,arrived=False,completed=[],attempts={},seen=[],clock=0.0,last_outcome='ready')


def reference_event(state,event,mission):
    result=copy.deepcopy(state)
    identity=event.get('event_id');kind=event.get('kind');stop=event.get('stop_id');package=event.get('package_id')
    if not isinstance(identity,str) or not identity:
        result['last_outcome']='rejected';return result
    if identity in result['seen']:
        result['last_outcome']='duplicate';return result
    valid_package=package in mission['packages_by_stop'].get(stop,[])
    if kind=='DELIVERED' and valid_package and package in result['completed']:
        result['seen'].append(identity);result['last_outcome']='duplicate';return result
    at=event.get('at')
    if type(at) not in (int,float) or not math.isfinite(at) or at<result['clock'] or kind not in ['ARRIVE','DELIVERED','DELIVERY_ATTEMPTED','DELAY']:
        result['last_outcome']='rejected';return result
    order=mission['ordered_stops']
    if result['cursor']>=len(order) or stop!=order[result['cursor']]:
        result['last_outcome']='rejected';return result
    if kind=='DELAY':
        delay=event.get('delay_seconds')
        if type(delay) not in (int,float) or not math.isfinite(delay) or delay<0:
            result['last_outcome']='rejected';return result
        result['clock']=float(at+delay)
    elif kind=='ARRIVE':
        result['arrived']=True;result['clock']=float(at)
    else:
        if not valid_package or not result['arrived']:
            result['last_outcome']='rejected';return result
        if kind=='DELIVERY_ATTEMPTED':
            result['attempts'][package]=result['attempts'].get(package,0)+1
        else:
            result['completed'].append(package)
            if all(p in result['completed'] for p in mission['packages_by_stop'][stop]):
                result['cursor']+=1;result['arrived']=False
        result['clock']=float(at)
    result['seen'].append(identity);result['last_outcome']='accepted'
    return result


def make_event(event_id,kind,stop_id,package_id=None,at=0,delay_seconds=None):
    event=dict(event_id=event_id,kind=kind,stop_id=stop_id,at=at)
    if package_id is not None:event['package_id']=package_id
    if delay_seconds is not None:event['delay_seconds']=delay_seconds
    return event


def unit_mission(scenario):
    drops=[s for s in scenario['stops'] if s['type']=='Dropoff']
    first=next(s for s in drops if len(s['packages'])>=2)
    second=next(s for s in drops if s['id']!=first['id'] and s['packages'])
    return dict(route_id=scenario['route_id'],ordered_stops=[first['id'],second['id']],
                packages_by_stop={first['id']:[p['id'] for p in first['packages'][:2]],second['id']:[second['packages'][0]['id']]},
                fixture_note='Two real source stops, with two packages then one package, form a deliberately small unit-test fixture. This is not the full routing instance.')


def projection(state):
    return {k:state[k] for k in ['cursor','arrived','completed','attempts','seen','clock','last_outcome']}


def contract_differences(actual,expected):
    if not isinstance(actual,dict):return ['State must be a dictionary.']
    errors=[]
    if not (type(actual.get('cursor')) is int and type(actual.get('arrived')) is bool
            and isinstance(actual.get('completed'),list) and all(isinstance(x,str) for x in actual['completed'])
            and isinstance(actual.get('seen'),list) and all(isinstance(x,str) for x in actual['seen'])
            and isinstance(actual.get('attempts'),dict) and all(type(v) is int and v>=0 for v in actual['attempts'].values())
            and type(actual.get('clock')) in (int,float) and math.isfinite(actual['clock'])):
        return ['invalid state schema']
    names={'cursor':'stop progression','arrived':'arrival state','completed':'package accounting',
           'attempts':'failed-attempt handling','seen':'event idempotency','clock':'monotonic time / delay units','last_outcome':'event acceptance'}
    for key,label in names.items():
        if actual.get(key)!=expected[key]:errors.append(label)
    if len(actual.get('completed',[]))!=len(set(actual.get('completed',[]))):errors.append('duplicate package completion')
    return errors


def json_safe(value):
    if isinstance(value,float):return value if math.isfinite(value) else repr(value)
    if isinstance(value,dict):return {str(k):json_safe(v) for k,v in value.items()}
    if isinstance(value,(list,tuple)):return [json_safe(v) for v in value]
    if isinstance(value,(str,int,bool)) or value is None:return value
    return repr(value)


def execute_trace(function,events,mission):
    state=new_state(mission);expected=new_state(mission);rows=[];failures=[]
    for index,event in enumerate(events):
        before=copy.deepcopy(state)
        supplied_state=copy.deepcopy(state);supplied_event=copy.deepcopy(event);supplied_mission=copy.deepcopy(mission)
        try:state=function(supplied_state,supplied_event,supplied_mission)
        except Exception as error:
            failures.append(dict(step=index,event=event,error=type(error).__name__+': '+str(error)));break
        expected=reference_event(expected,event,mission)
        problems=contract_differences(state,expected)
        if supplied_state!=before or supplied_event!=event or supplied_mission!=mission:problems.append('input immutability')
        rows.append(dict(event=event,before=before,state=json_safe(state),expected=copy.deepcopy(expected),problems=problems))
        if problems:failures.append(dict(step=index,event=event,actual=json_safe(state),expected=copy.deepcopy(expected),problems=problems))
        if not isinstance(state,dict) or 'invalid state schema' in problems:break
    return dict(state=json_safe(state),rows=rows,failures=failures)
