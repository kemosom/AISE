"""Complete both functions. Keep the input dictionaries unchanged.
The runner imports the order_guard.py currently in your editor.
"""
from math import sqrt
from order_guard import deployment_ready, remaining_quantity, can_send


def rank_lines(spectra, failed_total):
    """Return every line number, highest Ochiai score first.

    Each row has line, failed and passed execution counts.
    score = failed / sqrt(failed_total * (failed + passed)).
    Use zero when the denominator is zero. Break ties by line number.
    Do not look at the source text or known fault locations.
    """
    # TODO: calculate scores, sort, then return line numbers.
    raise NotImplementedError('Complete rank_lines')


def review_orders(orders, context):
    """Return {'decisions': [...], 'exposure': final_amount}.

    context: versions, expected, initial_exposure, limit, halted.
    Each order: id, parent, total, filled, pending, quantity, price, at.
    The snapshots for a parent stay fixed during this batch.
    Keep a set of seen IDs and a dictionary of new reservations per parent.

    For each order, choose the FIRST matching reason:
      DUPLICATE: the ID appeared earlier, even if it was rejected.
      DEPLOYMENT: deployment_ready returns False.
      HALTED: context['halted'] is True.
      QUANTITY: quantity <= 0 or exceeds remaining_quantity, including
                new reservations already accepted for this parent.
      LIMIT: can_send rejects the projected exposure.
      ACCEPTED: reserve these shares and increase running exposure.

    Append {'id': ID, 'accepted': bool, 'reason': reason,
            'exposure': running_exposure} for EVERY input row.
    Rejected requests must not reserve shares or increase exposure.
    """
    # TODO: initialise exposure, seen, reservations and decisions.
    # TODO: loop through orders and apply the rules above in order.
    raise NotImplementedError('Complete review_orders')
