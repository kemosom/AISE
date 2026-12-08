"""Check the combined practical against independent requirements and code mutations."""
from pathlib import Path
import contextlib
import io
import json
import runpy
import subprocess
import sys
import tempfile
import numpy as np

root=Path(__file__).resolve().parents[1]
e=runpy.run_path(str(root/'labs/lab07-08-greenhouse/engine.py'))
source=(root/'scripts/fixtures/lab78_reference.py').read_text()
starter=(root/'labs/lab07-08-greenhouse/student_greenhouse.py').read_text()

def run(**changes):
    request=dict(action='run',mode='worked',source=source,target=6,seed=17,depth=3,initial=dict(moisture=2,tank=4,rain=False))
    request.update(changes)
    with contextlib.redirect_stdout(io.StringIO()):
        return e['dispatch'](request)

base=run()
assert base['ok'] and base['guard_checks']['passed']==264
assert base['generated']['checked']==base['generated']['passed']==132
assert [s['action'] for s in base['plan']['steps']]==['ON','ON']
assert base['plan']['steps'][-1]['after']==dict(moisture=6,tank=2,rain=False)
assert base==run(), 'The fixed seed must reproduce the actual experiment.'
assert run(mode='student')['comparisons'][0]['found']==8
assert not run(mode='student',source=starter)['ok']
assert not run(mode='student',source=source.replace("state['tank'] > 0",'True'))['ok']
assert not run(mode='student',source=source.replace("not state['rain']",'True'))['ok']
bad_tests=source[:source.index('def conventional_tests')]+"def conventional_tests(spec):\n    return [{'moisture':2,'tank':4,'rain':False}]*6\n"
assert not run(mode='student',source=bad_tests)['ok']
assert run(initial=dict(moisture=2,tank=4,rain=True))['plan']['found']
assert all(s['action']=='OFF' for s in run(initial=dict(moisture=2,tank=4,rain=True))['plan']['steps'])
assert not run(initial=dict(moisture=0,tank=0,rain=False))['plan']['found']
assert not run(initial=dict(moisture=0,tank=1,rain=False))['plan']['found']
assert run(initial=dict(moisture=6,tank=0,rain=False))['plan']['steps']==[]

for target in range(4,8):
    spec=dict(target=target,maximum=8,horizon=6)
    controller,generated=e['generate_controller'](spec,e['reference_guard'])
    for state in e['readings']():
        plan=e['search'](state,spec,e['reference_guard'])
        if plan['found']:
            here=state
            assert len(plan['steps'])<=6
            for item in plan['steps']:
                assert item['before']==here
                assert e['reference_guard'](here,item['action'],spec)
                assert item['after']==e['transition'](here,item['action'])
                here=item['after']
            assert e['goal'](here,spec)
        assert controller(state)==e['reference_action'](state,spec)
    assert generated['passed']==132
    for mutant in e['mutants'](controller,spec):
        assert any(mutant['function'](dict(s))!=e['reference_action'](s,spec) for s in e['readings']()),mutant['id']

for seed in [0,1,17,31]:
    for depth in [1,2,4,6]:
        result=run(seed=seed,depth=depth)
        assert result['ok']
        train,test=set(result['oracle']['train_ids']),set(result['oracle']['test_ids'])
        assert len(train)==80 and len(test)==52 and train.isdisjoint(test)
        assert len(train|test)==132
        assert len({e['key'](s) for s in result['generated_cases']})==6
        assert result['test_search']['explored']==132
        metrics=result['oracle']['metrics']
        assert sum(metrics[k] for k in ['tp','fp','fn','tn'])==52
        assert np.isclose(metrics['accuracy'],(metrics['tp']+metrics['tn'])/52)
        for row in result['comparisons']:
            assert row['tests']==6 and row['executions']==48
            assert row['found']==len(set(row['detected']))==len(row['witnesses'])
            assert row['coverage']==len(row['covered'])/9
            for witness in row['witnesses']:
                assert witness['actual']!=witness['expected']
                assert witness['actual']!=witness['oracle']
            if row['method'].endswith('contract oracle'):
                assert row['false_alarms']==row['missed_fault_outputs']==0
        json.dumps(result,allow_nan=False)

with tempfile.TemporaryDirectory() as directory:
    file=Path(directory)/'greenhouse_controller.py'
    file.write_text(base['generated']['code'])
    output=subprocess.run([sys.executable,str(file)],check=True,capture_output=True,text=True)
    assert json.loads(output.stdout)['command']=='ON'

registry=(root/'labs/registry.ts').read_text()
assert "labRegistryMap.set('lab07-software-auto-generation', lab78Manifest)" in registry
assert "'lab08-ai-software-testing'" not in registry
assert 'combinedLabNumbers:[7,8]' in (root/'labs/lab07-08-greenhouse/manifest.ts').read_text()
assert 'manifest.labNumber <= 7' in (root/'src/App.tsx').read_text()
print('PASS search traces for all 132 states and four targets, 264 guard checks, executable generated Python, eight non-equivalent faults, disjoint oracle splits, measured fault witnesses/false alarms, reproducibility, student errors and combined release.')
print(json.dumps({'default_comparison':[{k:r[k] for k in ['method','coverage','found','false_alarms']} for r in base['comparisons']], 'oracle':base['oracle']['metrics']}))
