def allow_action(state, action, spec):
    """Return True when an action follows the watering requirements.

    state: {"moisture": 0..10, "tank": 0..5, "rain": True/False}
    spec:  {"target": target level, "maximum": 8, "horizon": 6}
    action is "ON" or "OFF". OFF is always allowed.
    ON needs water, no rain, moisture below target, and
    predicted moisture (current + 2) no higher than maximum.
    """
    if action == "OFF":
        return True
    # Complete the ON conditions. Reject any unknown action.
    raise NotImplementedError("Complete allow_action().")


def conventional_tests(spec):
    """Return six distinct sensor readings for your conventional test suite.

    These starting cases mostly describe normal watering.
    Replace cases to investigate rain, water shortage and target boundaries.
    Keep exactly six cases so both methods have the same test budget.
    """
    return [
        {"moisture": 2, "tank": 4, "rain": False},
        {"moisture": 3, "tank": 4, "rain": False},
        {"moisture": 4, "tank": 4, "rain": False},
        {"moisture": 1, "tank": 5, "rain": False},
        {"moisture": 2, "tank": 5, "rain": False},
        {"moisture": 3, "tank": 5, "rain": False},
    ]
