"""Check the spreadsheet without trusting its formulas.

Each row contains server, requested, filled, price and reported_exposure.
All supplied numbers are finite and non-negative.
"""


def check_exposure(rows, reported_total, limit):
    """Return a dictionary with these four keys:

    total: sum of max(0, requested - filled) * price for every row
    wrong_rows: server names whose reported exposure is wrong, in row order
    total_matches: whether reported_total equals your calculated total
    within_limit: whether your calculated total is at most limit

    Use abs(actual - expected) < 1e-6 to compare money values.
    An empty list has total 0. Do not change the input rows.
    """
    total = 0.0
    wrong_rows = []
    # TODO: calculate each row's correct exposure and find wrong rows.
    # TODO: finish the two checks in the returned dictionary.
    return {
        'total': total,
        'wrong_rows': wrong_rows,
        'total_matches': False,
        'within_limit': False,
    }
