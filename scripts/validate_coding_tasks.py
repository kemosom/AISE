"""Run completed student code, deliberately wrong code and actual POI scores."""
import copy
import importlib.util
from pathlib import Path

LAB = Path(__file__).resolve().parents[1] / 'labs/lab09-11-before-the-bell'
spec = importlib.util.spec_from_file_location('coding_engine', LAB / 'engine.py')
engine = importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)
policy = (LAB / 'solutions/review_policy.py').read_text()
audit = (LAB / 'solutions/exposure_check.py').read_text()

starter = engine.dispatch({'action': 'review', 'source': (LAB / 'starter/review_policy.py').read_text()})
assert starter['passed'] < starter['total']
fixed = engine.dispatch({'action': 'review', 'source': policy})
assert fixed['passed'] == fixed['total'] == 21
for broken in [policy.replace("row['p'] / row['loc']", "row['p']"),
               policy.replace("            used += row['loc']", "            used += 0"),
               policy.replace('            chosen.append', '            rows.clear()\n            chosen.append')]:
    result = engine.dispatch({'action': 'review', 'source': broken})
    assert result['passed'] < result['total']

model = engine.train({'train_csv': (LAB / 'data/poi-2.5.csv').read_text(),
                      'test_csv': (LAB / 'data/poi-3.0.csv').read_text()})
original = copy.deepcopy(model['rows'])
for percent in (10, 20):
    budget = int(sum(row['loc'] for row in model['rows']) * percent / 100)
    # The assertion executes inside student code. It checks that labels never reach it.
    spy = policy.replace("    ordered =", "    assert all(set(r) == {'name','loc','p'} for r in rows)\n    ordered =")
    result = engine.dispatch({'action': 'review', 'source': spy, 'rows': model['rows'], 'budget': budget})
    assert result['passed'] == result['total']
    plan = result['selection']
    assert 0 < plan['used'] <= budget and plan['classes'] == len(set(plan['names']))
    selected = [r for r in model['rows'] if r['name'] in set(plan['names'])]
    assert sum(r['loc'] for r in selected) == plan['used']
    assert sum(r['defects'] > 0 for r in selected) == plan['found']
    assert result['comparisons'][0]['found'] == plan['found']
    assert len(result['comparisons']) == 3
    print(f"POI {percent}% budget: {plan['classes']} selected, {plan['used']:.0f} lines, {plan['found']} defective classes covered")
assert model['rows'] == original

bad = engine.dispatch({'action': 'audit', 'source': (LAB / 'starter/exposure_check.py').read_text()})
assert bad['passed'] < bad['total']
checked = engine.dispatch({'action': 'audit', 'source': audit})
assert checked['passed'] == checked['total'] == 11
assert checked['audit']['total'] == 106000
assert len(checked['audit']['wrong_rows']) == 2
assert checked['audit']['total_matches'] is False and checked['audit']['within_limit'] is False
formulas = {'E5': '=MAX(0,B5-C5)', 'F7': '=E7*D7', 'F11': '=SUM(F2:F9)'}
rechecked = engine.dispatch({'action': 'audit', 'source': audit, 'formulas': formulas})
assert rechecked['passed'] == rechecked['total'] == 11
assert rechecked['audit']['wrong_rows'] == [] and rechecked['audit']['total_matches'] is True
assert rechecked['audit']['within_limit'] is False
assert rechecked['workbook']['passed'] == 17
for broken in [audit.replace("max(0, row['requested'] - row['filled'])", "row['requested'] + row['filled']"),
               audit.replace("'within_limit': total <= limit", "'within_limit': total < limit"),
               audit.replace('    return {', '    rows.clear()\n    return {')]:
    result = engine.dispatch({'action': 'audit', 'source': broken})
    assert result['passed'] < result['total']

student_tests = (LAB / 'starter/test_review_policy.py').read_text().replace(
    "\n\nif __name__", "\n\n    def test_exact_fit(self):\n        self.assertEqual(choose_classes([{'name':'A','loc':100,'p':.8}],100),['A'])\n\n    def test_skip_large(self):\n        rows=[{'name':'Big','loc':1000,'p':1},{'name':'Small','loc':5,'p':.001}]\n        self.assertEqual(choose_classes(rows,10),['Small'])\n\n\nif __name__")
suite = engine.dispatch({'action': 'student_tests', 'source': policy, 'tests': student_tests,
                         'baseline_source': (LAB / 'starter/review_policy.py').read_text(),
                         'module_name': 'review_policy', 'minimum_tests': 3})
assert suite['candidate']['passed'] == suite['candidate']['total'] == 3
assert suite['baseline']['passed'] < suite['baseline']['total']
try:
    engine.dispatch({'action': 'student_tests', 'source': policy,
                     'tests': (LAB / 'starter/test_review_policy.py').read_text(),
                     'baseline_source': policy, 'module_name': 'review_policy', 'minimum_tests': 3})
except ValueError:
    pass
else:
    raise AssertionError('Missing student tests were accepted')
print('Coding tasks: correct code, faulty code, label isolation, formula changes and student tests passed.')

# Check the exact full files inserted by the question buttons.
complete_guard = (LAB / 'solutions/order_guard_complete.py').read_text()
guard_result = engine.dispatch({'action': 'debug', 'source': complete_guard})
assert guard_result['passed'] == guard_result['total'] == 19
assert guard_result['generated_passed'] == guard_result['generated_total'] == 65
for module, source_file, test_file, minimum in [
    ('review_policy', 'review_policy.py', 'test_review_policy_complete.py', 3),
    ('order_guard', 'order_guard_complete.py', 'test_order_guard_complete.py', 4),
]:
    checked = engine.dispatch({
        'action': 'student_tests', 'module_name': module, 'minimum_tests': minimum,
        'source': (LAB / 'solutions' / source_file).read_text(),
        'tests': (LAB / 'solutions' / test_file).read_text(),
        'baseline_source': (LAB / 'starter' / (module + '.py')).read_text(),
    })
    assert checked['candidate']['passed'] == checked['candidate']['total'] == minimum
    assert checked['baseline']['passed'] < checked['baseline']['total']
print('All complete files used by Insert code pass the actual Python checks.');

# Training really runs again. Fixed inputs reproduce scores; changed rounds change them.
repeat_model = engine.train({'train_csv': (LAB / 'data/poi-2.5.csv').read_text(),
                            'test_csv': (LAB / 'data/poi-3.0.csv').read_text(),
                            'epochs': 250, 'seed': 17})
short_model = engine.train({'train_csv': (LAB / 'data/poi-2.5.csv').read_text(),
                           'test_csv': (LAB / 'data/poi-3.0.csv').read_text(),
                           'epochs': 30, 'seed': 17})
assert repeat_model['weights'] == model['weights']
assert repeat_model['rows'] == model['rows']
assert repeat_model['history'] == model['history']
assert short_model['history'][-1]['epoch'] == 30
assert short_model['weights'] != model['weights']
assert any(a['p'] != b['p'] for a, b in zip(short_model['rows'], model['rows']))
assert [(r['name'], r['loc']) for r in short_model['rows']] == [(r['name'], r['loc']) for r in model['rows']]
print('Real training: identical inputs reproduce scores; 30 and 250 rounds produce different scores.');
