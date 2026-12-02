"""Regression tests for actual model updates, graph semantics and student execution."""
import contextlib
import io
import json
from pathlib import Path
import runpy
import numpy as np

root = Path(__file__).resolve().parents[1]
e = runpy.run_path(str(root / 'labs/lab06-software-fusion/engine.py'))
def train(**settings):
    with contextlib.redirect_stdout(io.StringIO()):
        return e['train'](**settings)

families = list(e['SPLITS'].values())
assert all(set(a).isdisjoint(b) for i, a in enumerate(families) for b in families[i+1:])
assert len(e['make_examples'](families[0])) == 1080
assert len(e['make_examples'](families[1])) == 216
assert len(e['make_examples'](families[2])) == 432
trained = train()
repeat = train()
short = train(epochs=30)
assert trained == repeat, 'Identical seed and data must reproduce training.'
assert trained['history'][-1]['train'] < trained['history'][0]['train']
assert trained['weights_changed'] > 0
assert not np.allclose(trained['model']['w1'], short['model']['w1'])
assert not np.allclose([s['probability'] for s in e['score_pairs'](trained)],
                       [s['probability'] for s in e['score_pairs'](short)])
assert trained['test']['pairs'] == 432
assert len(trained['dataset_sha256']) == 64

# Check the actual one-step parameter update against central finite differences.
one = train(epochs=1, learning_rate=0.01)
rng = np.random.default_rng(17)
initial = dict(w1=rng.normal(0, .2, (8, 12)), b1=np.zeros(12),
               w2=rng.normal(0, .2, 12), b2=np.array(0.0))
rows = e['make_examples'](families[0])
x = np.array([r['x'] for r in rows]); y = np.array([r['y'] for r in rows])
x = (x - one['model']['mean']) / one['model']['scale']
def objective():
    p = e['forward'](x, initial)[1]
    return -np.mean(y*np.log(p) + (1-y)*np.log(1-p))
for key, indices in {'w1': [(0,0),(3,6),(7,11)], 'b1':[(0,),(11,)], 'w2':[(1,),(10,)], 'b2':[()]}.items():
    actual = (initial[key] - np.asarray(one['model'][key])) / .01
    for index in indices:
        old = initial[key][index].copy(); epsilon = 1e-5
        initial[key][index] = old + epsilon; plus = objective()
        initial[key][index] = old - epsilon; minus = objective()
        initial[key][index] = old
        assert np.isclose(actual[index], (plus-minus)/(2*epsilon), rtol=1e-5, atol=1e-7), (key,index)

presets = e['presets'](trained)
trap = e['inspect_graph'](presets['trap'])
assert trap['zero_eigenvalues'] == len(trap['components']) == 3
assert trap['coverage'] == 6 and not trap['passed']
assert any('Required owner missing' in item for item in trap['violations'])
assert not any('Boundary violation' in item for item in trap['violations'])
assert e['inspect_graph'](presets['contract'])['passed']
empty = e['inspect_graph']([])
assert empty['coverage'] == 0 and empty['zero_eigenvalues'] == 12
nine = [edge for edge in presets['contract'] if edge not in [('incident','store'),('work','assign'),('notify','receipt')]]
assert len(nine) == 9 and e['inspect_graph'](nine)['passed']
assert e['inspect_graph'](presets['initial']) == e['inspect_graph'](presets['initial']*2)
all_edges = [(c['id'],r['id']) for c in e['CLASSES'] for r in e['RESPONSIBILITIES']]
for seed in range(50):
    rng = np.random.default_rng(seed)
    edges = [edge for edge in all_edges if rng.random() < .15]
    graph = e['inspect_graph'](edges)
    assert graph['zero_eigenvalues'] == len(graph['components'])
    assert np.allclose(np.sum(graph['laplacian'],axis=1),0)
    assert min(graph['eigenvalues']) > -1e-8

reference = (root / 'scripts/fixtures/lab06_reference.py').read_text()
verification = e['dispatch'](dict(action='verify',training=trained,edges=nine,source=reference))
assert len(verification['suite']) == 6
assert all(check['passed'] for case in verification['suite'] for check in case['checks'])
assert sum(len(case['checks']) for case in verification['suite']) == 36
assert all(check['passed'] for check in verification['checks'])
json.dumps(verification, allow_nan=False)

# Display the actual student results, separately from implementation agreement.
full_result = e['run_student'](reference, presets['contract'])
assert full_result['student_result'] == dict(coverage=6, boundary_violations=0, missing_owners=0, components=3)
assert full_result['design_result']['passed']
assert full_result['selected_edge_count'] == 12
assert np.array_equal(full_result['student_graph']['adjacency'], e['adjacency'](presets['contract']))

# Reproduce the user's screenshot: all code checks match, but an owner is missing.
user_edges = [edge for edge in presets['contract'] if edge not in
              [('incident','validate'),('scheduler','progress'),('delivery','send')]]
user_result = e['run_student'](reference, user_edges)
assert all(check['passed'] for check in user_result['checks'])
assert user_result['student_result'] == dict(coverage=6, boundary_violations=0, missing_owners=1, components=3)
assert not user_result['design_result']['passed']
assert user_result['selected_edge_count'] == 9
assert 'IncidentService / Validate fault report' in user_result['design_result']['violations'][0]
fixed_edges = [edge for edge in user_edges if edge != ('archive','validate')] + [('incident','validate')]
fixed_result = e['run_student'](reference, fixed_edges)
assert fixed_result['student_result']['missing_owners'] == 0
assert fixed_result['design_result']['passed']
assert fixed_result['student_graph']['laplacian'] != user_result['student_graph']['laplacian']

# An optional edge can change the matrices without changing the four counts.
optional_edges = [edge for edge in presets['contract'] if edge != ('archive','validate')]
optional_result = e['run_student'](reference, optional_edges)
assert optional_result['student_result'] == full_result['student_result']
assert optional_result['selected_edge_count'] == 11
assert optional_result['student_graph']['adjacency'] != full_result['student_graph']['adjacency']

# Incorrect student values stay visible and cannot produce a trusted design verdict.
wrong_source = reference.replace("sum((r['owner'], r['id']) not in edges for r in responsibilities)", '0')
wrong_result = e['run_student'](wrong_source, user_edges)
assert wrong_result['student_result']['missing_owners'] == 0
assert wrong_result['expected_result']['missing_owners'] == 1
assert wrong_result['design_result'] is None
assert not all(check['passed'] for check in wrong_result['checks'])
json.dumps([user_result, fixed_result, optional_result, wrong_result], allow_nan=False)
for source in [
    reference.replace('a[i, j] = a[j, i] = 1', 'a[i, j] = 1'),
    reference.replace('np.diag(adjacency.sum(axis=1)) - adjacency', 'np.diag(adjacency.sum(axis=1)) + adjacency'),
    reference.replace("len({r for c, r in edges})", '6'),
    reference.replace("sum((r['owner'], r['id']) not in edges for r in responsibilities)", '0'),
    reference.replace('edges = set(map(tuple, edges))', 'edges = list(map(tuple, edges))'),
]:
    result = e['dispatch'](dict(action='verify',training=trained,edges=nine,source=source))
    assert any(case['error'] or not all(c['passed'] for c in case['checks']) for case in result['suite']), 'Faulty code escaped verification.'
incomplete = e['run_student']((root/'labs/lab06-software-fusion/student_design.py').read_text(),nine)
assert incomplete['error'].startswith('NotImplementedError:')
print('PASS actual gradient updates, reproducibility, changing training settings, disjoint family splits, graph spectrum vs independent traversal, ownership trap, valid nine-edge design, duplicate/isolated edges, 36 student checks and five code mutants.')
print(json.dumps(dict(first_loss=trained['history'][0]['train'],final_loss=trained['history'][-1]['train'],test=trained['test'],baseline=trained['baseline']),indent=2))
