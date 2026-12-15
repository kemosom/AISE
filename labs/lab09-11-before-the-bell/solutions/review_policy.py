def review_priority(row):
    return row['p'] / row['loc']


def choose_classes(rows, budget):
    if type(budget) is not int or budget < 0:
        raise ValueError('Budget must be a non-negative whole number.')
    ordered = sorted(rows, key=review_priority, reverse=True)
    chosen = []
    used = 0
    for row in ordered:
        if used + row['loc'] <= budget:
            chosen.append(row['name'])
            used += row['loc']
    return chosen
