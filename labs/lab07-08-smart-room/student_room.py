# fresh(frame, spec) and observe(state, frame, spec) are supplied helpers.
# fresh checks the sensor schema, value ranges and age_seconds.
# observe returns (vacant_seconds, fan_seconds) at the current timestamp.
# The actual elapsed time comes from the recorded timestamps.

def is_allowed(frame, state, command, spec):
    """Decide whether this light/fan command meets the requirements.

    frame: occupied (bool), co2 (ppm), temperature (C), age_seconds,
           dt_seconds, timestamp. command: {"light": bool, "fan": bool}.
    state: light, fan, fan_seconds, empty_seconds, occupied.

    R1: Occupied room needs light.
    R2: Keep light on until the departure grace time has elapsed.
    R3: CO2 >= co2_on OR temperature >= temperature_on needs the fan.
    R4: A running fan stays on until BOTH its minimum run time has elapsed
        AND CO2 <= co2_off AND temperature <= temperature_off.
    R5: If fresh() is False, both devices must be ON for this lab's fail-safe.
    Other commands may be allowed. The planner chooses the lower-cost plan.
    """
    if not fresh(frame, spec):
        return command["light"] and command["fan"]
    empty, fan_age = observe(state, frame, spec)
    # Complete R1 to R4. Return False for a command that breaks a requirement.
    raise NotImplementedError("Complete is_allowed().")


def advance_state(frame, state, command, spec):
    """Return the five state fields after applying the command.

    Use observe() for the timers at this timestamp. A fan that remains ON
    keeps fan_age. A newly started or stopped fan has fan_seconds = 0.
    Store the current occupancy and the chosen light/fan values.
    """
    empty, fan_age = observe(state, frame, spec)
    raise NotImplementedError("Complete advance_state().")


def conventional_tests(catalog):
    """Choose eight distinct scenario IDs from the on-screen catalog.

    The supplied suite takes ordinary recordings across the held-out period.
    Improve it using timing transitions, boundaries, faults and recovery.
    Keep eight scenarios so both methods have the same test budget.
    """
    return ["routine-1", "routine-2", "routine-3", "routine-4",
            "routine-5", "routine-6", "routine-7", "routine-8"]
