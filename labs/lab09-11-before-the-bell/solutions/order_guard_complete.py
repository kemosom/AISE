"""Check server versions, remaining shares and the total order limit."""
from math import isfinite


def deployment_ready(versions, expected):
    """Allow deployment only when all eight servers have the expected version."""
    if len(versions) != 8 or not expected:
        return False
    return all(version == expected for version in versions)


def remaining_quantity(total, filled, pending):
    """Reserve shares in pending orders before calculating what is left."""
    if any(type(x) is not int or x < 0 for x in (total, filled, pending)):
        raise ValueError('Share counts must be non-negative integers.')
    return max(total - filled - pending, 0)


def can_send(exposure, quantity, price, limit, halted):
    """An order must respect both the halt and the projected total exposure."""
    if type(quantity) is not int or quantity <= 0:
        return False
    if any(type(x) not in (int, float) or not isfinite(x) or x < 0
           for x in (exposure, price, limit)) or price == 0:
        return False
    return not halted and exposure + quantity * price <= limit
