"""Choose which Java classes the team should inspect.

Each row contains:
    name: class name
    loc: number of lines of code, always greater than zero
    p: defect score from the trained model, between 0 and 1

The recorded defect label is not given to these functions.
"""


def review_priority(row):
    """Return the defect score divided by the number of lines."""
    # TODO: use row['p'] and row['loc'].
    raise NotImplementedError("Complete review_priority")


def choose_classes(rows, budget):
    """Return class NAMES in review order without exceeding budget.

    Use review_priority to sort from highest to lowest.
    Keep the original order when two priorities are equal.
    Skip a class that does not fit and keep checking the others.
    Do not change the supplied rows.
    """
    if type(budget) is not int or budget < 0:
        raise ValueError("Budget must be a non-negative whole number.")
    ordered = sorted(rows, key=review_priority, reverse=True)
    chosen = []
    used = 0
    # TODO: loop through ordered. If a class fits, save its name
    # and add its loc to used. Return chosen after the loop.
    return chosen
