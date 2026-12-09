import copy, math

def apply_event(state, event, mission):
    result = copy.deepcopy(state)
    identity = event.get('event_id')
    kind = event.get('kind')
    stop = event.get('stop_id')
    package = event.get('package_id')
    if not isinstance(identity, str) or not identity:
        result['last_outcome'] = 'rejected'
        return result
    if identity in result['seen']:
        result['last_outcome'] = 'duplicate'
        return result
    valid_package = package in mission['packages_by_stop'].get(stop, [])
    if kind == 'DELIVERED' and valid_package and (package in result['completed']):
        result['seen'].append(identity)
        result['last_outcome'] = 'duplicate'
        return result
    at = event.get('at')
    if type(at) not in (int, float) or not math.isfinite(at) or at < result['clock'] or (kind not in ['ARRIVE', 'DELIVERED', 'DELIVERY_ATTEMPTED', 'DELAY']):
        result['last_outcome'] = 'rejected'
        return result
    order = mission['ordered_stops']
    if result['cursor'] >= len(order) or stop != order[result['cursor']]:
        result['last_outcome'] = 'rejected'
        return result
    if kind == 'DELAY':
        delay = event.get('delay_seconds')
        if type(delay) not in (int, float) or not math.isfinite(delay) or delay < 0:
            result['last_outcome'] = 'rejected'
            return result
        result['clock'] = float(at + delay)
    elif kind == 'ARRIVE':
        result['arrived'] = True
        result['clock'] = float(at)
    else:
        if not valid_package or not result['arrived']:
            result['last_outcome'] = 'rejected'
            return result
        if kind == 'DELIVERY_ATTEMPTED':
            result['attempts'][package] = result['attempts'].get(package, 0) + 1
        else:
            result['completed'].append(package)
            if all((p in result['completed'] for p in mission['packages_by_stop'][stop])):
                result['cursor'] += 1
                result['arrived'] = False
        result['clock'] = float(at)
    result['seen'].append(identity)
    result['last_outcome'] = 'accepted'
    return result
