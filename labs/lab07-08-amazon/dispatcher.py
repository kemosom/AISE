from copy import deepcopy
from math import isfinite


def apply_event(state, event, mission):
    """Update one delivery mission without changing the input dictionaries.

    A stop may advance only after ALL its packages are delivered.
    An attempted delivery is not a completed delivery. Retries must preserve
    package accounting, even when a gateway assigns a new event ID.
    Reject stale timestamps, unknown packages and deliveries before arrival.
    DELAY uses seconds. Keep this API: return the updated state dictionary.

    This candidate release contains defects. Use tests to locate and repair them.
    """
    result = deepcopy(state)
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
    at = event.get('at')
    if type(at) not in (int, float) or not isfinite(at) or at < result['clock']:
        result['last_outcome'] = 'rejected'
        return result
    order = mission['ordered_stops']
    if result['cursor'] >= len(order) or stop != order[result['cursor']]:
        result['last_outcome'] = 'rejected'
        return result
    if kind == 'ARRIVE':
        result['arrived'] = True
        result['clock'] = float(at)
    elif kind == 'DELAY':
        delay = event.get('delay_seconds')
        if type(delay) not in (int, float) or not isfinite(delay) or delay < 0:
            result['last_outcome'] = 'rejected'
            return result
        result['clock'] = float(at + delay)
    elif kind in ('DELIVERED', 'DELIVERY_ATTEMPTED'):
        if not result['arrived'] or package not in mission['packages_by_stop'].get(stop, []):
            result['last_outcome'] = 'rejected'
            return result
        result['completed'].append(package)
        completed_here = [p for p in result['completed'] if p in mission['packages_by_stop'][stop]]
        if len(completed_here) >= len(mission['packages_by_stop'][stop]):
            result['cursor'] += 1
            result['arrived'] = False
        result['clock'] = float(at)
    else:
        result['last_outcome'] = 'rejected'
        return result
    result['seen'].append(identity)
    result['last_outcome'] = 'accepted'
    return result
