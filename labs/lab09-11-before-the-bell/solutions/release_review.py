from math import sqrt
from order_guard import deployment_ready, remaining_quantity, can_send


def rank_lines(spectra, failed_total):
    scored = []
    for row in spectra:
        denominator = sqrt(failed_total * (row['failed'] + row['passed']))
        score = row['failed'] / denominator if denominator else 0
        scored.append((score, row['line']))
    return [line for score, line in sorted(scored, key=lambda pair: (-pair[0], pair[1]))]


def review_orders(orders, context):
    exposure = context['initial_exposure']
    seen = set()
    reservations = {}
    decisions = []
    ready = deployment_ready(context['versions'], context['expected'])
    for order in orders:
        identity = order['id']
        accepted = False
        if identity in seen:
            reason = 'DUPLICATE'
        else:
            seen.add(identity)
            pending = order['pending'] + reservations.get(order['parent'], 0)
            remaining = remaining_quantity(order['total'], order['filled'], pending)
            if not ready:
                reason = 'DEPLOYMENT'
            elif context['halted']:
                reason = 'HALTED'
            elif order['quantity'] <= 0 or order['quantity'] > remaining:
                reason = 'QUANTITY'
            elif not can_send(exposure, order['quantity'], order['price'], context['limit'], context['halted']):
                reason = 'LIMIT'
            else:
                reason = 'ACCEPTED'
                accepted = True
                reservations[order['parent']] = reservations.get(order['parent'], 0) + order['quantity']
                exposure += order['quantity'] * order['price']
        decisions.append(dict(id=identity, accepted=accepted, reason=reason, exposure=exposure))
    return dict(decisions=decisions, exposure=exposure)
