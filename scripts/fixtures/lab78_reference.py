def allow_action(state, action, spec):
    if action == 'OFF':
        return True
    if action != 'ON':
        return False
    return (state['tank'] > 0 and not state['rain']
            and state['moisture'] < spec['target']
            and state['moisture'] + 2 <= spec['maximum'])


def conventional_tests(spec):
    target = spec['target']
    return [
        {'moisture': 2, 'tank': 4, 'rain': True},
        {'moisture': 2, 'tank': 0, 'rain': False},
        {'moisture': target-1, 'tank': 1, 'rain': False},
        {'moisture': target, 'tank': 1, 'rain': False},
        {'moisture': 0, 'tank': 1, 'rain': False},
        {'moisture': 9, 'tank': 3, 'rain': False},
    ]
