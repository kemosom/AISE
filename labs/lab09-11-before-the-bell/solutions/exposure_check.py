def check_exposure(rows, reported_total, limit):
    total = 0.0
    wrong_rows = []
    for row in rows:
        amount = max(0, row['requested'] - row['filled']) * row['price']
        total += amount
        if abs(row['reported_exposure'] - amount) >= 1e-6:
            wrong_rows.append(row['server'])
    return {
        'total': total,
        'wrong_rows': wrong_rows,
        'total_matches': abs(reported_total - total) < 1e-6,
        'within_limit': total <= limit,
    }
