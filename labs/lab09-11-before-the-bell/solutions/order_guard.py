"""Before the Bell: repair the three TODO lines, then run the checks.

1. All eight servers must have the expected release before orders can flow.
2. Pending child orders reserve shares. Do not send those shares again.
3. The current exposure PLUS the next order must stay within the limit.
   An order exactly at the limit is allowed. The halt switch always blocks it.
Keep the function names and the supplied input checks.
"""
from math import isfinite


def deployment_ready(versions, expected):
    if len(versions) != 8 or not expected:
        return False
    # TODO 1: Is one updated server enough?
    return all(version == expected for version in versions)


def remaining_quantity(total, filled, pending):
    if any(type(x) is not int or x < 0 for x in (total, filled, pending)):
        raise ValueError("Share counts must be non-negative integers.")
    # TODO 2: Shares already on their way must be reserved.
    return max(total - filled - pending, 0)


def can_send(exposure, quantity, price, limit, halted):
    if type(quantity) is not int or quantity <= 0:
        return False
    if any(type(x) not in (int, float) or not isfinite(x) or x < 0
           for x in (exposure, price, limit)) or price == 0:
        return False
    # TODO 3: Check the whole projected exposure, not just this order.
    return not halted and exposure + quantity * price <= limit
