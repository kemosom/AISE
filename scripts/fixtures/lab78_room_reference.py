def is_allowed(frame, state, command, spec):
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
