"""Bounded beam search over complete real Amazon routing instances."""
import datetime
import math
import numpy as np
from lab78_quality import route_features,scores,CLASSES


def seconds_from_departure(value,departure):
    if not isinstance(value,str):return None
    start=datetime.datetime.fromisoformat(departure.replace('Z','+00:00'))
    point=datetime.datetime.fromisoformat(value.replace('Z','+00:00'))
    if start.tzinfo is None:start=start.replace(tzinfo=datetime.timezone.utc)
    if point.tzinfo is None:point=point.replace(tzinfo=datetime.timezone.utc)
    return (point-start).total_seconds()


def prepare(scenario):
    rows={s['id']:s for s in scenario['stops']};indices={s:i for i,s in enumerate(scenario['matrix_stop_ids'])}
    data={}
    for identifier in scenario['stop_ids']:
        packages=[]
        for p in rows[identifier]['packages']:
            packages.append(dict(p,start=seconds_from_departure(p['window_start'],scenario['departure_utc']),end=seconds_from_departure(p['window_end'],scenario['departure_utc'])))
        packages.sort(key=lambda p:(p['end'] if p['end'] is not None else math.inf,p['start'] if p['start'] is not None else -math.inf,p['id']))
        data[identifier]=dict(index=indices[identifier],packages=packages,service=sum(p['service_seconds'] for p in packages),deadline=min((p['end'] for p in packages if p['end'] is not None),default=math.inf))
    return data,indices


def visit(arrival,stop):
    clock=arrival;late=0.;waiting=0.;packages=[]
    for p in stop['packages']:
        wait=max(0.,p['start']-clock) if p['start'] is not None else 0.
        clock+=wait;waiting+=wait;clock+=p['service_seconds']
        overdue=max(0.,clock-p['end']) if p['end'] is not None else 0.
        late+=overdue
        packages.append(dict(package_id=p['id'],finish_seconds=clock,late_seconds=overdue))
    return clock,late,waiting,packages


def route_metrics(scenario,sequence,tree,spec,prepared=None):
    if len(sequence)!=len(set(sequence)) or set(sequence)!=set(scenario['stop_ids']):raise ValueError('A routing plan must contain every source dropoff exactly once.')
    data,indices=prepared if prepared is not None else prepare(scenario);matrix=scenario['travel_seconds'];last=indices[scenario['station_id']]
    clock=travel=late=waiting=0.;schedule=[]
    for identifier in sequence:
        leg=float(matrix[last][indices[identifier]]);arrival=clock+leg
        clock,overdue,wait,packages=visit(arrival,data[identifier]);travel+=leg;late+=overdue;waiting+=wait
        schedule.append(dict(stop_id=identifier,arrival_seconds=arrival,finish_seconds=clock,travel_seconds=leg,
            waiting_seconds=wait,late_seconds=overdue,packages=packages))
        last=indices[identifier]
    back=float(matrix[last][indices[scenario['station_id']]]);clock+=back;travel+=back
    prediction=scores(tree,route_features(scenario,sequence));label=CLASSES[int(np.argmax(prediction))]
    objective=clock+spec['late_penalty']*late+spec['quality_weight']*(1-prediction[2])
    return dict(sequence=list(sequence),travel_seconds=travel,service_seconds=sum(s['service'] for s in data.values()),
        waiting_seconds=waiting,return_seconds=back,duration_seconds=clock,late_package_seconds=late,
        late_packages=sum(p['late_seconds']>1e-8 for row in schedule for p in row['packages']),
        objective=objective,quality_scores=prediction,predicted_quality=label,schedule=schedule,
        quality_label_scope='Prediction only. Amazon did not label this generated sequence.')


def plan_routes(scenario,tree,spec):
    data,indices=prepare(scenario);matrix=scenario['travel_seconds'];identifiers=list(scenario['stop_ids'])
    volume=sum(p['volume_cm3'] for s in scenario['stops'] for p in s['packages'])
    capacity=scenario['capacity_cm3']*spec['capacity_fraction']
    if volume>capacity+1e-6:
        return dict(ok=False,status='capacity_infeasible',error='The package manifest exceeds the selected vehicle capacity. This is a proved capacity conflict; no package was silently dropped.',volume_cm3=volume,capacity_cm3=capacity)
    remaining=set(identifiers);order=[];last=indices[scenario['station_id']]
    while remaining:
        chosen=min(remaining,key=lambda s:(matrix[last][indices[s]],s));order.append(chosen);remaining.remove(chosen);last=indices[chosen]
    nearest=route_metrics(scenario,order,tree,spec,(data,indices))
    historical=route_metrics(scenario,scenario['historical_sequence'],tree,spec,(data,indices))
    # A state is path, visited-bitmask, last matrix index, elapsed time,
    # accumulated lateness, remaining planned service. History is not an input.
    n=len(identifiers);full=(1<<n)-1;station=indices[scenario['station_id']]
    total_service=sum(s['service'] for s in data.values())
    beam=[((),0,station,0.,0.,total_service)];expanded=edges=0
    for level in range(n):
        candidates={}
        for path,mask,last,clock,late,remaining_service in beam:
            expanded+=1
            available=[i for i in range(n) if not mask>>i&1]
            near=sorted(available,key=lambda i:(matrix[last][indices[identifiers[i]]],i))[:6]
            urgent=sorted(available,key=lambda i:(data[identifiers[i]]['deadline'],matrix[last][indices[identifiers[i]]]))[:4]
            for i in dict.fromkeys(near+urgent):
                identifier=identifiers[i];stop=data[identifier]
                end,overdue,_,_=visit(clock+matrix[last][indices[identifier]],stop)
                if spec['strict_windows'] and overdue>1e-8:continue
                edges+=1;new_mask=mask|1<<i;new_path=path+(i,);new_late=late+overdue;left=remaining_service-stop['service']
                state=(new_path,new_mask,indices[identifier],end,new_late,left)
                key=(new_mask,indices[identifier]);estimate=end+left+spec['late_penalty']*new_late
                previous=candidates.get(key)
                if previous is None or estimate<previous[0]:candidates[key]=(estimate,state)
        if not candidates:break
        beam=[state for _,state in sorted(candidates.values(),key=lambda item:(item[0],item[1][0]))[:spec['beam_width']]]
    completed=[s for s in beam if s[1]==full]
    alternatives=[route_metrics(scenario,[identifiers[i] for i in state[0]],tree,spec,(data,indices)) for state in completed]
    if not spec['strict_windows'] or nearest['late_packages']==0:alternatives.append(nearest)
    if not alternatives:
        return dict(ok=False,status='search_budget_exhausted',error='No route meeting all delivery windows was found within this beam-search budget. This does not prove that the instance is infeasible.',expanded=expanded,edges=edges,nearest=nearest,historical=historical)
    selected=min(alternatives,key=lambda r:r['objective'])
    # Bounded route repair: relocate stops around nearby neighbours and reverse
    # selected segments. Re-evaluate the complete directed route and its windows;
    # no symmetric-distance shortcut or historical answer is used.
    local_evaluated=0;seen_orders={tuple(r['sequence']) for r in alternatives}
    for _ in range(2):
        current=list(selected['sequence']);path=[scenario['station_id']]+current
        pivots=sorted(range(n),key=lambda i:matrix[indices[path[i]]][indices[current[i]]],reverse=True)[:8]
        proposals=[]
        for i in pivots:
            neighbour_positions=sorted((j for j in range(n) if j!=i),key=lambda j:matrix[indices[current[i]]][indices[current[j]]])[:4]
            for j in neighbour_positions:
                for after in [False,True]:
                    candidate=list(current);stop=candidate.pop(i);target=candidate.index(current[j])+int(after);candidate.insert(target,stop);proposals.append(candidate)
                lo,hi=sorted([i,j]);proposals.append(current[:lo]+list(reversed(current[lo:hi+1]))+current[hi+1:])
        improved=selected
        for candidate in proposals:
            key=tuple(candidate)
            if key in seen_orders:continue
            seen_orders.add(key);local_evaluated+=1
            measured=route_metrics(scenario,candidate,tree,spec,(data,indices))
            if spec['strict_windows'] and measured['late_packages']>0:continue
            if measured['objective']<improved['objective']-1e-9:improved=measured
        if improved is selected:break
        selected=improved
    selected=dict(selected)
    return dict(ok=True,status='planned',selected=selected,nearest=nearest,historical=historical,expanded=expanded,edges=edges,
        completed_candidates=len(alternatives)+local_evaluated,local_evaluated=local_evaluated,volume_cm3=volume,capacity_cm3=capacity,
        source_historical_quality=scenario['quality'],
        note='Full source stop set. Beam search is bounded and not guaranteed globally optimal. Timing uses source travel estimates and planned service; return-to-station travel is an explicit analysis convention. Historical stop order is benchmark-only.')
