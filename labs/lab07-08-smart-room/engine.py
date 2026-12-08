"""Real recording replay, timed controller synthesis and measured software fault testing."""
import ast
import collections
import contextlib
import copy
import csv
import datetime as datetime
import hashlib
import io
import itertools
import json
import math
import numpy as np

COMMANDS = [dict(light=False,fan=False),dict(light=True,fan=False),
            dict(light=False,fan=True),dict(light=True,fan=True)]
FEATURES = ['CO2 ppm','temperature C','occupied','fresh input','previous light',
            'previous fan','fan seconds','vacant seconds','candidate light','candidate fan']
CONDITIONS = ['occupied','vacant','departure grace','high CO2','CO2 deadband',
              'minimum fan run','stale or invalid input','heat request','exact CO2 threshold','recovery']

# This small runtime is also written into the generated, standalone Python service.
RUNTIME = r'''
def prepare_frame(frame):
    frame = dict(frame)
    for name in ['occupied','co2','temperature','age_seconds']:
        frame.setdefault(name,None)
    elapsed = frame.get('dt_seconds')
    if type(elapsed) not in (int,float) or not math.isfinite(elapsed) or elapsed < 0:
        frame['dt_seconds'] = 0
        frame['age_seconds'] = None
    if not isinstance(frame.get('timestamp'),str):
        frame['timestamp'] = ''
    return frame

def fresh(frame, spec):
    try:
        return (type(frame['occupied']) is bool and type(frame['age_seconds']) in (int,float)
                and type(frame['co2']) in (int,float) and type(frame['temperature']) in (int,float)
                and 0 <= frame['age_seconds'] <= spec['stale_seconds']
                and math.isfinite(frame['co2']) and 0 <= frame['co2'] <= 10000
                and math.isfinite(frame['temperature']) and -20 <= frame['temperature'] <= 60)
    except (KeyError, TypeError, ValueError):
        return False

def observe(state, frame, spec):
    elapsed = max(0, frame['dt_seconds'])
    empty = (0 if frame['occupied'] else
             min(spec['grace_seconds'], state['empty_seconds'] + elapsed) if not state['occupied'] else 0)
    fan = min(spec['minimum_fan_seconds'], state['fan_seconds'] + elapsed) if state['fan'] else 0
    return empty, fan

def memory_key(state):
    return (int(state['light']),int(state['fan']),float(state['fan_seconds']),float(state['empty_seconds']),int(state['occupied']))

def abstract_key(frame, state, spec):
    empty, fan_age = observe(state,frame,spec)
    co2 = frame['co2'] if isinstance(frame.get('co2'),(int,float)) else 0
    temperature = frame['temperature'] if isinstance(frame.get('temperature'),(int,float)) else 0
    co2_band = 0 if co2 <= spec['co2_off'] else 2 if co2 >= spec['co2_on'] else 1
    temperature_band = 0 if temperature <= spec['temperature_off'] else 2 if temperature >= spec['temperature_on'] else 1
    index = int(fresh(frame,spec))*2 + int(bool(frame['occupied']))
    for value, base in [(co2_band,3),(temperature_band,3),(int(state['fan']),2),
                        (int(fan_age >= spec['minimum_fan_seconds']),2),
                        (int(empty >= spec['grace_seconds']),2)]:
        index = index*base + value
    return index

def step_cost(state, command, frame, spec):
    # A stated device-power model, not energy measured by the dataset.
    duration = frame.get('duration_seconds',60)
    energy = (40*command['light'] + 60*command['fan'])*duration/3600
    switches = int(command['light'] != state['light']) + int(command['fan'] != state['fan'])
    return energy + spec['switch_cost']*switches
'''
exec(RUNTIME)

def initial_state(spec):
    return dict(light=False,fan=False,fan_seconds=0,empty_seconds=spec['grace_seconds'],occupied=False)

def violations(frame,state,command,spec):
    if not isinstance(command,dict) or any(type(command.get(k)) is not bool for k in ['light','fan']):
        return ['schema']
    if not fresh(frame,spec):
        return [] if command['light'] and command['fan'] else ['R5 fail-safe']
    empty,fan_age=observe(state,frame,spec)
    failures=[]
    if frame['occupied'] and not command['light']:failures.append('R1 occupied lighting')
    if not frame['occupied'] and empty < spec['grace_seconds'] and not command['light']:failures.append('R2 departure grace')
    if (frame['co2'] >= spec['co2_on'] or frame['temperature'] >= spec['temperature_on']) and not command['fan']:failures.append('R3 ventilation request')
    if state['fan'] and not command['fan']:
        if fan_age < spec['minimum_fan_seconds']:failures.append('R4 minimum fan run')
        if frame['co2'] > spec['co2_off'] or frame['temperature'] > spec['temperature_off']:failures.append('R4 hysteresis')
    return failures

def reference_allowed(frame,state,command,spec):
    return not violations(frame,state,command,spec)

def reference_advance(frame,state,command,spec):
    empty,fan_age=observe(state,frame,spec)
    return dict(light=command['light'],fan=command['fan'],
        fan_seconds=fan_age if command['fan'] and state['fan'] else 0,
        empty_seconds=empty,occupied=bool(frame['occupied']))

def greedy(frame,state,spec):
    allowed=[c for c in COMMANDS if reference_allowed(frame,state,c,spec)]
    # Conventional reactive controller: choose the lowest-power permitted command.
    # It has no look-ahead and does not keep equipment ON to avoid a future switch.
    return min(allowed,key=lambda c:(40*c['light']+60*c['fan'],COMMANDS.index(c)))

WORKED = '''def is_allowed(frame, state, command, spec):
    if not fresh(frame, spec):
        return command['light'] and command['fan']
    empty, fan_age = observe(state, frame, spec)
    if (frame['occupied'] or empty < spec['grace_seconds']) and not command['light']:
        return False
    if (frame['co2'] >= spec['co2_on'] or frame['temperature'] >= spec['temperature_on']) and not command['fan']:
        return False
    if state['fan'] and not command['fan']:
        if fan_age < spec['minimum_fan_seconds']:
            return False
        if frame['co2'] > spec['co2_off'] or frame['temperature'] > spec['temperature_off']:
            return False
    return True

def advance_state(frame, state, command, spec):
    empty, fan_age = observe(state, frame, spec)
    return {'light': command['light'], 'fan': command['fan'],
            'fan_seconds': fan_age if command['fan'] and state['fan'] else 0,
            'empty_seconds': empty, 'occupied': bool(frame['occupied'])}

def conventional_tests(catalog):
    return ['routine-%d' % i for i in range(1,9)]
'''

def parse_data(text):
    output=[]
    previous=None
    for row in csv.DictReader(io.StringIO(text)):
        when=datetime.datetime.fromisoformat(row['timestamp'])
        seconds=0 if previous is None else (when-previous).total_seconds()
        output.append(dict(timestamp=row['timestamp'],temperature=float(row['temperature']),humidity=float(row['humidity']),
            light_lux=float(row['light']),co2=float(row['co2']),occupied=bool(int(row['occupied'])),
            age_seconds=0,dt_seconds=min(90,max(0,seconds)),duration_seconds=60,
            source=row['source'],source_id=row['source_id'],reset=previous is None or seconds>90))
        previous=when
    if len(output)!=20560:raise ValueError('The bundled dataset must contain all 20,560 original rows.')
    for i,frame in enumerate(output[:-1]):
        nxt=datetime.datetime.fromisoformat(output[i+1]['timestamp'])
        delta=(nxt-datetime.datetime.fromisoformat(frame['timestamp'])).total_seconds()
        frame['duration_seconds']=delta if 0<delta<=90 else 60
    return output

def representatives(spec):
    for quality,occupied,co2,temp,fan,ready,expired in itertools.product(range(2),range(2),range(3),range(3),range(2),range(2),range(2)):
        frame=dict(timestamp='contract case',co2=[spec['co2_off'],(spec['co2_on']+spec['co2_off'])/2,spec['co2_on']][co2],
            temperature=[spec['temperature_off'],25.5,spec['temperature_on']][temp],occupied=bool(occupied),
            age_seconds=0 if quality else spec['stale_seconds']+1,dt_seconds=0,duration_seconds=60)
        state=dict(light=False,fan=bool(fan),fan_seconds=spec['minimum_fan_seconds'] if ready else 0,
            empty_seconds=spec['grace_seconds'] if expired else 0,occupied=bool(occupied))
        yield frame,state

def check_student(allow,advance,spec):
    passed=0;total=0;failures=[];masks=[0]*288
    for frame,state in representatives(spec):
        mask=0
        for i,command in enumerate(COMMANDS):
            total+=1
            try:
                actual=allow(copy.deepcopy(frame),dict(state),dict(command),dict(spec))
                expected=reference_allowed(frame,state,command,spec)
                assert type(actual) is bool and actual==expected, 'expected '+str(expected)+', got '+str(actual)
                passed+=1
                if actual:mask|=1<<i
            except Exception as error:
                if len(failures)<5:failures.append(dict(function='is_allowed',frame=frame,state=state,command=command,error=str(error)))
            for elapsed in [0,59,60,61,180]:
                total+=1
                sample=dict(frame,dt_seconds=elapsed)
                try:
                    actual=advance(copy.deepcopy(sample),dict(state),dict(command),dict(spec))
                    expected=reference_advance(sample,state,command,spec)
                    assert actual==expected,'expected '+str(expected)+', got '+str(actual)
                    assert all(type(actual[k]) is bool for k in ['light','fan','occupied']), 'Use Boolean values for device states.'
                    assert set(actual)==set(expected),'Keep the five documented state fields.'
                    passed+=1
                except Exception as error:
                    if len(failures)<5:failures.append(dict(function='advance_state',frame=sample,state=state,command=command,error=str(error)))
        masks[abstract_key(frame,state,spec)]=mask
    # Temporal boundary cases also cross occupancy changes, use a previously ON
    # light and preserve the sub-minute differences in the real timestamps.
    for occupied,previous_occupied,previous_light,previous_fan,fan_age,empty_age,elapsed in itertools.product(
            [False,True],[False,True],[False,True],[False,True],[0,59,119,120],[0,59,119,120],[0,1,59,60,61,121]):
        frame=dict(timestamp='temporal contract case',co2=spec['co2_off'],temperature=23.,occupied=occupied,age_seconds=0,dt_seconds=elapsed,duration_seconds=60)
        state=dict(light=previous_light,fan=previous_fan,fan_seconds=fan_age,empty_seconds=empty_age,occupied=previous_occupied)
        for command in COMMANDS:
            total+=2
            try:
                value=allow(dict(frame),dict(state),dict(command),dict(spec))
                assert type(value) is bool and value==reference_allowed(frame,state,command,spec),'Temporal command constraint mismatch.'
                passed+=1
            except Exception as error:
                if len(failures)<5:failures.append(dict(function='is_allowed',frame=frame,state=state,command=command,error=str(error)))
            try:
                value=advance(dict(frame),dict(state),dict(command),dict(spec))
                assert value==reference_advance(frame,state,command,spec),'Temporal state update mismatch.'
                assert all(type(value[k]) is bool for k in ['light','fan','occupied']),'Use Boolean state fields.'
                passed+=1
            except Exception as error:
                if len(failures)<5:failures.append(dict(function='advance_state',frame=frame,state=state,command=command,error=str(error)))
    return dict(passed=passed,total=total,failures=failures),masks

def plan_trace(frames,start,spec,allow,advance):
    # Uniform-cost search on a layered state graph. Equal (minute,memory) nodes merge.
    layers=[{memory_key(start):(0.,dict(start),None,None)}]
    expanded=0;edges=0
    for frame in frames:
        following={}
        for previous_key,(cost,state,_,_) in layers[-1].items():
            expanded+=1
            for command_index,command in enumerate(COMMANDS):
                if not allow(frame,state,command,spec):continue
                edges+=1
                nxt=advance(frame,state,command,spec);key=memory_key(nxt)
                value=cost+step_cost(state,command,frame,spec)
                if key not in following or value<following[key][0]-1e-12:
                    following[key]=(value,nxt,previous_key,command_index)
        if not following:raise ValueError('No action satisfies the requirements at '+frame['timestamp'])
        layers.append(following)
    key=min(layers[-1],key=lambda k:layers[-1][k][0])
    optimal_cost=layers[-1][key][0]
    route=[]
    for minute in range(len(frames),0,-1):
        _,state,previous_key,command_index=layers[minute][key]
        before=layers[minute-1][previous_key][1]
        route.append(dict(frame=frames[minute-1],before=before,command=COMMANDS[command_index],after=state))
        key=previous_key
    route.reverse()
    return dict(route=route,cost=optimal_cost,expanded=expanded,edges=edges)

def compile_service(source,spec,masks,plan):
    module=ast.parse(source)
    module.body=[node for node in module.body if not isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef)) or node.name not in ['is_allowed','conventional_tests']]
    state_source=ast.unparse(module)
    schedule={row['frame']['timestamp']+'|'+str(memory_key(row['before']))+'|'+str(abstract_key(row['frame'],row['before'],spec)):COMMANDS.index(row['command']) for row in plan['route']}
    code=('# Generated smart-room controller: real-recording planning benchmark.\n'
          '# The trace is known in this offline experiment. New readings use a safe fallback.\n'
          'import math\nSPEC = '+repr(spec)+'\nCOMMANDS = '+repr(COMMANDS)+'\n'+RUNTIME+'\n'+state_source+
          '\nSAFE_MASKS = '+repr(masks)+'\nPLANNED = '+repr(schedule)+'\n'+'''
def control(frame, state):
    frame = prepare_frame(frame)
    abstract = abstract_key(frame, state, SPEC)
    allowed = [i for i in range(4) if SAFE_MASKS[abstract] & (1 << i)]
    lookup = frame['timestamp'] + '|' + str(memory_key(state)) + '|' + str(abstract)
    planned = PLANNED.get(lookup)
    index = planned if planned in allowed else min(allowed, key=lambda i: (step_cost(state, COMMANDS[i], frame, SPEC), i))
    return dict(COMMANDS[index])

def step(frame, state):
    frame = prepare_frame(frame)
    command = control(frame, state)
    return command, advance_state(frame, state, command, SPEC)
'''+ '\nINITIAL_STATE = '+repr(plan['route'][0]['before'])+'\nEXAMPLE_FRAMES = '+repr([row['frame'] for row in plan['route'][:3]])+'\n'+'''
if __name__ == '__main__':
    import json, sys
    state = dict(INITIAL_STATE)
    # Default: show three recorded examples. --stream: consume one JSON frame
    # per line from an adapter and emit the command/state as JSON immediately.
    frames = (json.loads(line) for line in sys.stdin if line.strip()) if '--stream' in sys.argv else EXAMPLE_FRAMES
    for frame in frames:
        command, state = step(frame, state)
        print(json.dumps({'timestamp': frame.get('timestamp',''), 'command': command, 'state': state}), flush=True)
''')
    namespace={'__name__':'smart_room_controller'}
    exec(compile(code,'smart_room_controller.py','exec'),namespace)
    checks=[]
    for row in plan['route']:
        command,state=namespace['step'](copy.deepcopy(row['frame']),dict(row['before']))
        checks.append(command==row['command'] and state==row['after'] and not violations(row['frame'],row['before'],command,spec))
    return namespace,dict(source=code,sha256=hashlib.sha256(code.encode()).hexdigest(),states=288,
        passed=sum(checks),total=len(checks))

def replay_reference(records,spec):
    states=[];state=initial_state(spec)
    for frame in records:
        if frame.get('reset'):state=initial_state(spec)
        states.append(dict(state))
        command=greedy(frame,state,spec)
        state=reference_advance(frame,state,command,spec)
    return states

def feature(frame,state,command,spec):
    empty,fan_age=observe(state,frame,spec)
    number=lambda v:float(v) if isinstance(v,(int,float)) and math.isfinite(v) else 0.
    return [number(frame.get('co2')),number(frame.get('temperature')),float(bool(frame['occupied'])),float(fresh(frame,spec)),
            float(state['light']),float(state['fan']),fan_age,empty,float(command['light']),float(command['fan'])]

def fit_tree(x,y,depth,maximum):
    p=float(np.mean(y));node=dict(probability=p,samples=len(y),unsafe=int(np.sum(y)))
    impurity=2*p*(1-p)
    if depth>=maximum or impurity==0 or len(y)<16:return node
    best=None
    for column in range(x.shape[1]):
        values=np.unique(x[:,column])
        thresholds=(values[:-1]+values[1:])/2
        if len(thresholds)>24:thresholds=thresholds[np.unique(np.linspace(0,len(thresholds)-1,24).astype(int))]
        for threshold in thresholds:
            left=x[:,column]<=threshold;nl=int(np.sum(left));nr=len(y)-nl
            if min(nl,nr)<8:continue
            pl=float(np.mean(y[left]));pr=float(np.mean(y[~left]))
            score=(nl*2*pl*(1-pl)+nr*2*pr*(1-pr))/len(y)
            if best is None or score<best[0]-1e-12:best=(score,column,float(threshold),left)
    if best is None or impurity-best[0]<1e-12:return node
    _,column,threshold,left=best
    node.update(feature=column,threshold=threshold,left=fit_tree(x[left],y[left],depth+1,maximum),right=fit_tree(x[~left],y[~left],depth+1,maximum))
    return node

def probabilities(tree,x):
    if 'feature' not in tree:return np.full(len(x),tree['probability'])
    left=x[:,tree['feature']]<=tree['threshold'];output=np.empty(len(x))
    output[left]=probabilities(tree['left'],x[left]);output[~left]=probabilities(tree['right'],x[~left])
    return output

def probability(tree,values):
    while 'feature' in tree:tree=tree['left'] if values[tree['feature']]<=tree['threshold'] else tree['right']
    return tree['probability']

def learned_rules(tree,indent=''):
    if 'feature' not in tree:return [indent+('FLAG unsafe' if tree['probability']>=.5 else 'ACCEPT')+' (%d/%d unsafe training examples)'%(tree['unsafe'],tree['samples'])]
    return ([indent+'if '+FEATURES[tree['feature']]+' <= '+format(tree['threshold'],'.3f')+':']+learned_rules(tree['left'],indent+'  ')+[indent+'else:']+learned_rules(tree['right'],indent+'  '))

def train_oracle(train,test,train_states,test_states,spec,seed,depth):
    rng=np.random.default_rng(seed)
    selected=np.sort(rng.choice(len(train),size=min(2048,len(train)),replace=False))
    def examples(records,states,indices):
        x=[];y=[]
        for i in indices:
            for command in COMMANDS:
                x.append(feature(records[int(i)],states[int(i)],command,spec))
                y.append(bool(violations(records[int(i)],states[int(i)],command,spec)))
        return np.array(x,dtype=float),np.array(y,dtype=int)
    x,y=examples(train,train_states,selected)
    tree=fit_tree(x,y,0,depth)
    test_x,test_y=examples(test,test_states,range(len(test)))
    p=probabilities(tree,test_x);predicted=p>=.5;truth=test_y==1
    tp=int(np.sum(predicted&truth));fp=int(np.sum(predicted&~truth));fn=int(np.sum(~predicted&truth));tn=int(np.sum(~predicted&~truth))
    precision=tp/max(1,tp+fp);recall=tp/max(1,tp+fn)
    wrong=np.flatnonzero(predicted!=truth)
    mistakes=[]
    for i in wrong[:6]:
        row=int(i)//4;command=COMMANDS[int(i)%4]
        mistakes.append(dict(timestamp=test[row]['timestamp'],co2=test[row]['co2'],occupied=test[row]['occupied'],command=command,
            expected='FLAG unsafe' if truth[i] else 'ACCEPT',predicted='FLAG unsafe' if predicted[i] else 'ACCEPT'))
    return tree,dict(seed=seed,depth=depth,training_frames=len(selected),training_examples=len(x),
        training_available=len(train),test_frames=len(test),test_examples=len(test_x),
        train_start=train[0]['timestamp'],train_end=train[-1]['timestamp'],test_start=test[0]['timestamp'],test_end=test[-1]['timestamp'],
        metrics=dict(accuracy=(tp+tn)/len(test_y),precision=precision,recall=recall,f1=2*precision*recall/max(1e-12,precision+recall),tp=tp,fp=fp,fn=fn,tn=tn),
        mistakes=mistakes,rules='\n'.join(learned_rules(tree)),training_indices=selected.tolist(),
        note='Trusted labels describe whether a candidate command violates the written software requirements. Controller memory is reconstructed by replaying the conventional service. Device commands and state are not measurements. Injected fault scenarios are excluded from model training and held-out accuracy.')

def condition_tags(frames,start,spec):
    result=set();state=dict(start);previous_bad=False
    for frame in frames:
        empty,fan_age=observe(state,frame,spec)
        if frame['occupied']:result.add('occupied')
        else:result.add('vacant')
        if not frame['occupied'] and empty<spec['grace_seconds']:result.add('departure grace')
        if not fresh(frame,spec):result.add('stale or invalid input');previous_bad=True
        else:
            if previous_bad:result.add('recovery')
            if frame['co2']>=spec['co2_on']:result.add('high CO2')
            if spec['co2_off']<frame['co2']<spec['co2_on']:result.add('CO2 deadband')
            if frame['co2']==spec['co2_on']:result.add('exact CO2 threshold')
            if frame['temperature']>=spec['temperature_on']:result.add('heat request')
        if state['fan'] and fan_age<spec['minimum_fan_seconds']:result.add('minimum fan run')
        command=greedy(frame,state,spec);state=reference_advance(frame,state,command,spec)
    return sorted(result)

def make_catalog(test,states,spec):
    catalog=[]
    def add(identifier,title,index,origin='measured',frames=None,start=None,changes=None):
        data=copy.deepcopy(frames if frames is not None else test[index:index+8])
        state=dict(start if start is not None else states[index])
        catalog.append(dict(id=identifier,title=title,origin=origin,source_timestamp=test[index]['timestamp'],
            changed_fields=changes or [],frames=data,start=state,conditions=condition_tags(data,state,spec)))
    for n,index in enumerate(np.linspace(0,len(test)-9,8).astype(int),1):add('routine-'+str(n),'Routine recording '+str(n),int(index))
    counts=collections.Counter()
    for i in range(2,len(test)-8):
        kind=None
        if test[i]['occupied']!=test[i-1]['occupied']:kind='entry' if test[i]['occupied'] else 'departure'
        elif (test[i]['co2']>=spec['co2_on'])!=(test[i-1]['co2']>=spec['co2_on']):kind='co2-crossing'
        if kind and counts[kind]<4:
            counts[kind]+=1
            add(kind+'-'+str(counts[kind]),kind.replace('-',' ').capitalize(),i-2)
    index=next(i for i,f in enumerate(test[:-8]) if not f['occupied'] and f['co2']<=spec['co2_off'])
    base=copy.deepcopy(test[index:index+8])
    for f in base:f.update(co2=spec['co2_off']-50,temperature=23.,occupied=False,age_seconds=0)
    def inject(identifier,title,change,start=None):
        frames=copy.deepcopy(base);change(frames)
        add(identifier,title,index,'injected',frames,start or initial_state(spec),['Controlled sensor/state perturbation; original timestamp retained'])
    inject('stale','Stale input, then recovery',lambda rows:[r.update(age_seconds=spec['stale_seconds']+1) for r in rows[:3]])
    inject('missing','Missing CO2 value, then recovery',lambda rows:[r.update(co2=None) for r in rows[:3]])
    inject('heat','Temperature reaches the configured trigger',lambda rows:[r.update(temperature=spec['temperature_on']) for r in rows[:2]])
    inject('exact-co2','CO2 exactly at the ON threshold',lambda rows:rows[0].update(co2=spec['co2_on']))
    inject('fan-hold','Short ventilation request followed by clean air',lambda rows:rows[0].update(co2=spec['co2_on']+20))
    inject('deadband','Fan already running inside the hysteresis band',lambda rows:[r.update(co2=(spec['co2_on']+spec['co2_off'])/2) for r in rows[:3]],dict(initial_state(spec),fan=True,fan_seconds=spec['minimum_fan_seconds']))
    inject('grace','A person leaves and returns after one minute',lambda rows:[r.update(occupied=True) for r in [rows[0],rows[2],rows[3]]])
    return catalog

def generate_tests(catalog,tree,spec,seed):
    rng=np.random.default_rng(seed);ties={s['id']:float(rng.random()) for s in catalog}
    covered=set();chosen=[];remaining=list(catalog)
    def uncertainty(scenario):
        state=dict(scenario['start']);value=0.
        for frame in scenario['frames']:
            for command in COMMANDS:
                p=probability(tree,feature(frame,state,command,spec));value=max(value,p*(1-p))
            state=reference_advance(frame,state,greedy(frame,state,spec),spec)
        return value
    uncertainty_values={s['id']:uncertainty(s) for s in catalog}
    while len(chosen)<8:
        winner=max(remaining,key=lambda s:(len(set(s['conditions'])-covered),uncertainty_values[s['id']],ties[s['id']]))
        chosen.append(winner);remaining.remove(winner);covered.update(winner['conditions'])
    return chosen,dict(explored=len(catalog),budget=8,selected=[s['id'] for s in chosen],
        criterion='New input/state conditions, then learned-oracle uncertainty, then seeded tie-break. No faulty-program outputs are used.')

FAULTS=[('dark','Lights off while occupied','command["light"] = False when occupied'),
 ('grace','Departure timer ignored','command["light"] = False immediately after departure'),
 ('co2','CO2 interpreted in the wrong unit','control receives CO2 / 1000 instead of ppm'),
 ('hold','Minimum fan run ignored','fan switched OFF during the minimum run interval'),
 ('hysteresis','Fan released inside the deadband','fan switched OFF before CO2 reaches the OFF threshold'),
 ('stale','Stale input treated as fresh','age_seconds replaced with 0'),
 ('missing','Missing sensor value replaced with zero','CO2 None replaced with 0'),
 ('heat','Temperature trigger ignored','temperature passed to control is capped at 24 C'),
 ('strict','Wrong threshold boundary','fan OFF when CO2 equals the ON threshold'),
 ('timer','Fan timer jumps forward','fan_seconds set to the minimum immediately after activation')]

def faulty_command(identifier,service,frame,state,spec):
    altered=copy.deepcopy(frame)
    if identifier=='co2' and isinstance(altered['co2'],(int,float)):altered['co2']/=1000
    if identifier=='stale':altered['age_seconds']=0
    if identifier=='missing' and altered['co2'] is None:altered['co2']=0
    if identifier=='heat':altered['temperature']=min(24,altered['temperature'])
    command=service['control'](altered,dict(state))
    empty,age=observe(state,frame,spec)
    if identifier=='dark' and frame['occupied']:command['light']=False
    if identifier=='grace' and not frame['occupied'] and empty<spec['grace_seconds']:command['light']=False
    if identifier=='hold' and state['fan'] and age<spec['minimum_fan_seconds'] and fresh(frame,spec) and frame['co2']<=spec['co2_off']:command['fan']=False
    if identifier=='hysteresis' and state['fan'] and fresh(frame,spec) and spec['co2_off']<frame['co2']<spec['co2_on']:command['fan']=False
    if identifier=='strict' and fresh(frame,spec) and frame['co2']==spec['co2_on']:command['fan']=False
    return command

def evaluate(scenarios,tree,service,spec,oracle_name,label):
    detected=[];witnesses=[];false_alarms=0;misses=0;executions=0;unsafe_outputs=0
    for identifier,title,code in FAULTS:
        found=False
        for scenario in scenarios:
            actual_state=dict(scenario['start']);monitor=dict(scenario['start'])
            for frame in scenario['frames']:
                command=faulty_command(identifier,service,frame,actual_state,spec)
                problems=violations(frame,monitor,command,spec);unsafe=bool(problems)
                flag=unsafe if oracle_name=='contract' else probability(tree,feature(frame,monitor,command,spec))>=.5
                executions+=1;unsafe_outputs+=unsafe;false_alarms+=flag and not unsafe;misses+=unsafe and not flag
                if unsafe and flag and not found:
                    found=True
                    witnesses.append(dict(fault=identifier,scenario=scenario['id'],origin=scenario['origin'],timestamp=frame['timestamp'],
                        frame=frame,before=monitor,command=command,violations=problems,oracle='FLAG unsafe'))
                actual_state=service['advance_state'](copy.deepcopy(frame),actual_state,dict(command),spec)
                if identifier=='timer' and command['fan']:actual_state['fan_seconds']=spec['minimum_fan_seconds']
                monitor=reference_advance(frame,monitor,command,spec)
        if found:detected.append(identifier)
    covered=set().union(*(set(s['conditions']) for s in scenarios))
    return dict(method=label,scenarios=len(scenarios),frames=sum(len(s['frames']) for s in scenarios),
        coverage=len(covered)/len(CONDITIONS),covered=sorted(covered),uncovered=sorted(set(CONDITIONS)-covered),
        found=len(detected),total_faults=len(FAULTS),mutation_score=len(detected)/len(FAULTS),detected=detected,
        false_alarms=int(false_alarms),missed_unsafe_outputs=int(misses),unsafe_outputs=int(unsafe_outputs),executions=executions,witnesses=witnesses)

def replay_stats(route,spec):
    fan_seconds=light_seconds=0.;switches=0;failures=[]
    for row in route:
        command=row['command'];frame=row['frame'];state=row['before']
        fan_seconds+=command['fan']*frame['duration_seconds'];light_seconds+=command['light']*frame['duration_seconds']
        switches+=int(command['light']!=state['light'])+int(command['fan']!=state['fan'])
        for violation in violations(frame,state,command,spec):failures.append(dict(timestamp=frame['timestamp'],requirement=violation))
    energy=(40*light_seconds+60*fan_seconds)/3600
    return dict(estimated_wh=energy,fan_minutes=fan_seconds/60,light_minutes=light_seconds/60,switches=switches,
        objective=energy+spec['switch_cost']*switches,violations=failures)

def dispatch(request,csv_text,metadata):
    spec=dict(co2_on=int(request.get('co2_on',1000)),co2_off=int(request.get('co2_on',1000))-200,
        temperature_on=26.,temperature_off=25.,grace_seconds=120,minimum_fan_seconds=120,stale_seconds=120,
        switch_cost=float(request.get('switch_cost',1)))
    seed=int(request.get('seed',17));depth=int(request.get('depth',4))
    if not 900<=spec['co2_on']<=1400 or not 0<=spec['switch_cost']<=4 or not 1<=depth<=7 or not 0<=seed<=1000000:raise ValueError('Use the settings within the ranges shown.')
    mode=request.get('mode','student');source=WORKED if mode=='worked' else request['source']
    print('Reading all 20,560 original office-room records…')
    csv_sha256=hashlib.sha256(csv_text.encode()).hexdigest()
    if csv_sha256!=metadata['csv_sha256']:raise ValueError('Dataset checksum mismatch. Reload the website to obtain the matching data version.')
    records=parse_data(csv_text)
    train=[r for r in records if r['source']!='datatest2.txt'];test=[r for r in records if r['source']=='datatest2.txt']
    assert train[-1]['timestamp']<test[0]['timestamp']
    namespace=dict(math=math)
    exec(RUNTIME,namespace)
    try:
        exec(compile(source,'student_room.py','exec'),namespace)
        allow=namespace['is_allowed'];advance=namespace['advance_state']
        print('Checking command requirements and elapsed-time state updates…')
        checks,masks=check_student(allow,advance,spec)
        if checks['passed']!=checks['total']:return dict(ok=False,stage='Controller functions',error='Correct the counterexample, then run your code again.',checks=checks)
    except Exception as error:return dict(ok=False,stage='Your Python',error=type(error).__name__+': '+str(error))
    print('Searching the real recording and writing executable controller software…')
    train_states=replay_reference(train,spec);test_states=replay_reference(test,spec)
    window=next((w for w in metadata['windows'] if w['id']==request.get('window','busy')),None)
    if window is None:raise ValueError('Choose one of the recording windows.')
    index=window['index'];frames=copy.deepcopy(test[index:index+120]);start=dict(test_states[index])
    injection=request.get('injection','none')
    if injection not in ['none','stale','missing']:raise ValueError('Unknown sensor fault.')
    if injection!='none':
        for frame in frames[35:38]:
            if injection=='stale':frame['age_seconds']=181
            else:frame['co2']=None
    plan=plan_trace(frames,start,spec,allow,advance)
    service,generated=compile_service(source,spec,masks,plan)
    if generated['passed']!=generated['total']:raise ValueError('The compiled service did not reproduce the verified plan.')
    baseline=[];state=dict(start)
    for frame in frames:
        command=greedy(frame,state,spec);nxt=reference_advance(frame,state,command,spec)
        baseline.append(dict(frame=frame,before=state,command=command,after=nxt));state=nxt
    print('Training a decision-tree test oracle on earlier recordings; evaluating later recordings…')
    tree,oracle=train_oracle(train,test,train_states,test_states,spec,seed,depth)
    catalog=make_catalog(test,test_states,spec)
    try:
        identifiers=namespace['conventional_tests'](copy.deepcopy([{k:v for k,v in s.items() if k not in ['frames','start']} for s in catalog]))
        assert isinstance(identifiers,list) and len(identifiers)==8 and len(set(identifiers))==8,'Return eight distinct scenario IDs.'
        by_id={s['id']:s for s in catalog};manual=[by_id[i] for i in identifiers]
    except Exception as error:return dict(ok=False,stage='Your test suite',error=type(error).__name__+': '+str(error))
    print('Generating eight scenario tests and executing ten faulty service versions…')
    automatic,search_info=generate_tests(catalog,tree,spec,seed)
    prefix='Supplied tests' if mode=='worked' else 'Your tests'
    comparisons=[evaluate(suite,tree,service,spec,judge,label+' / '+judge+' oracle') for suite,label in
        [(manual,prefix),(automatic,'Generated tests')] for judge in ['contract','learned']]
    oracle['training_indices_sha256']=hashlib.sha256(json.dumps(oracle.pop('training_indices')).encode()).hexdigest()
    return dict(ok=True,mode=mode,spec=spec,seed=seed,checks=checks,generated=generated,window=window,injection=injection,
        plan=dict(route=plan['route'],expanded=plan['expanded'],edges=plan['edges'],stats=replay_stats(plan['route'],spec)),
        baseline=dict(stats=replay_stats(baseline,spec)),oracle=oracle,
        catalog=[{k:v for k,v in s.items() if k not in ['frames','start']} for s in catalog],
        manual_ids=[s['id'] for s in manual],generated_ids=[s['id'] for s in automatic],search=search_info,
        comparisons=comparisons,conditions=CONDITIONS,faults=[dict(id=i,title=t,change=c) for i,t,c in FAULTS],
        data=dict(rows=len(records),train_rows=len(train),test_rows=len(test),csv_sha256=csv_sha256))
