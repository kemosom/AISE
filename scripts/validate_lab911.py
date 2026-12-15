"""Independent contract checks for the combined risk/debugging practical."""
import importlib.util
import pathlib
import hashlib
import json
import math

ROOT=pathlib.Path(__file__).resolve().parents[1]
LAB=ROOT/'labs/lab09-11-before-the-bell'
spec=importlib.util.spec_from_file_location('bell_engine',LAB/'engine.py')
engine=importlib.util.module_from_spec(spec)
spec.loader.exec_module(engine)
source=(LAB/'starter/order_guard.py').read_text()
fixed=source.replace('return any(version ==','return all(version ==').replace('max(total - filled, 0)','max(total - filled - pending, 0)').replace('not halted and quantity * price <= limit','not halted and exposure + quantity * price <= limit')
baseline=engine.debug_guard({'source':source})
repaired=engine.debug_guard({'source':fixed})
assert 0 < baseline['passed'] < baseline['total']
assert repaired['passed']==repaired['total']
assert repaired['generated_passed']==repaired['generated_total']
assert baseline['first_root_rank'] is not None
assert all(r['ochiai']==0 for r in repaired['spectra'])
wb=engine.workbook({})
assert wb['values']['F11']==93000 and wb['expected_total']==106000
assert wb['values']['B2']==1000 and wb['values']['C2']==800 and wb['values']['D5']==12.5
assert wb['top_3_hits']==3
assert not next(c['passed'] for c in wb['checks'] if c['cell']=='F5')
assert 'F5' not in [r['cell'] for r in wb['ranking']] # a downstream symptom, not a root
edits={r['cell']:r['suggestion'] for r in wb['ranking']}
good=engine.workbook({'formulas':edits})
assert good['passed']==good['total']==17
assert good['values']['F11']==106000 and not good['ranking']
for bad in ({'E2':'=E2'},{'E2':'=__import__("os")'},{'F11':'=SUM(F2:F99)'}):
    try: engine.workbook({'formulas':bad})
    except (ValueError,ZeroDivisionError): pass
    else: raise AssertionError('Bad formula accepted: '+str(bad))
manifest=json.loads((LAB/'data/sources.json').read_text())
for row in manifest['files']:
    assert hashlib.md5((LAB/'data'/row['file']).read_bytes()).hexdigest()==row['md5']
request={'train_csv':(LAB/'data/poi-2.5.csv').read_text(),'test_csv':(LAB/'data/poi-3.0.csv').read_text(),'epochs':250,'budget':20,'seed':17}
model=engine.train(request)
assert model['history'][-1]['train']<model['history'][0]['train']
assert 0<=model['metrics']['auc']<=1
assert model['train_count']+model['validation_count']+model['excluded_invalid_train']==385
assert model['test_count']+model['excluded_invalid_test']+model['excluded_unchanged']==442
assert all(row['used']<=model['budget'] for row in model['comparisons'])
assert set(model['features']).isdisjoint({'bug','name','version'})
for row in model['comparisons'][:-1]:
    selected=row['selected']
    assert sum(model['rows'][i]['loc'] for i in selected)==row['used']
    assert sum(model['rows'][i]['defects']>0 for i in selected)==row['found']
# Future labels cannot alter fitting, preprocessing, predictions or test ordering.
lines=request['test_csv'].splitlines()
changed='\n'.join([lines[0]]+[line.rsplit(',',1)[0]+',0' for line in lines[1:]])
second=engine.train({**request,'test_csv':changed})
assert model['weights']==second['weights'] and model['means']==second['means']
assert [r['p'] for r in model['rows']]==[r['p'] for r in second['rows']]
assert [r['selected'] for r in model['comparisons']]==[r['selected'] for r in second['comparisons']]
crlf=engine.train({**request,'train_csv':request['train_csv'].replace('\n','\r\n'),'test_csv':request['test_csv'].replace('\n','\r\n')})
assert crlf['data_sha256']==model['data_sha256'] and crlf['weights']==model['weights']
assert engine.metrics([0,1],[.5,.5])['auc']==.5
assert engine.metrics([0,1],[.1,.9])['auc']==1
assert engine.metrics([0,1],[.9,.1])['auc']==0
(LAB/'solutions/order_guard.py').write_text(fixed)
tests=(LAB/'starter/test_order_guard.py').read_text().replace("\n\nif __name__", "\n\n    def test_mixed_versions(self):\n        self.assertFalse(deployment_ready(['v2']*7+['v1'],'v2'))\n\n    def test_pending_shares(self):\n        self.assertEqual(remaining_quantity(100,40,20),40)\n\n    def test_total_exposure_blocks_order(self):\n        self.assertFalse(can_send(1801,10,20,2000,False))\n\n\nif __name__")
extra=engine.student_tests({'source':fixed,'tests':tests,'baseline_source':source,'minimum_tests':4})
assert extra['candidate']['passed']==extra['candidate']['total']==4
assert extra['baseline']['passed']==1
try: engine.student_tests({'source':fixed,'tests':(LAB/'starter/test_order_guard.py').read_text(),'baseline_source':source})
except ValueError: pass
else: raise AssertionError('The additional-test requirement was bypassed.')
print('Baseline guard:',baseline['passed'],'/',baseline['total'],'; generated',baseline['generated_passed'],'/',baseline['generated_total'])
print('Repaired guard:',repaired['passed'],'/',repaired['total'],'; generated',repaired['generated_passed'],'/',repaired['generated_total'])
print('Workbook:',wb['passed'],'/17 ->',good['passed'],'/17; original Top-3',wb['top_3_hits'])
print('Risk:',model['train_count'],'train',model['validation_count'],'validation',model['test_count'],'test; unchanged',model['excluded_unchanged'])
print('Risk metrics:',model['metrics'])
print('Budget comparisons:',[(r['strategy'],r['found'],r['used']) for r in model['comparisons']])
print('All data, leakage, ranking, formula and repair checks passed.')
