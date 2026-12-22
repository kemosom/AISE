"""Check the combined lab with independent oracles and deliberately faulty repairs."""
import copy
import importlib.util
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
LAB=ROOT/'labs/lab09-11-before-the-bell'
spec=importlib.util.spec_from_file_location('release_engine',LAB/'engine.py')
engine=importlib.util.module_from_spec(spec);spec.loader.exec_module(engine)
solution=(LAB/'solutions/release_review.py').read_text()
guard=(LAB/'solutions/order_guard_complete.py').read_text()
original=(LAB/'starter/order_guard.py').read_text()
orders=json.loads((LAB/'data/order-review.json').read_text())['orders']
fixed_formulas={'E5':'=MAX(0,B5-C5)','F7':'=E7*D7','F11':'=SUM(F2:F9)'}
base=dict(action='investigate_release',source=guard,diagnosis_source=original,review_source=solution,orders=orders,formulas=fixed_formulas)
for workbook in ('original','current'):
 for basis in ('spreadsheet','independent'):
  for scenario in ('updated','old-server','halted'):
   for limit in (100000,120000,200000):
    options=dict(workbook=workbook,basis=basis,scenario=scenario,limit=limit)
    request=dict(base,options=options);snapshot=copy.deepcopy(request)
    result=engine.dispatch(request)
    assert result['passed']==result['total']==16,[(c['name'],c['error']) for c in result['checks'] if not c['passed']]
    assert request==snapshot
    assert result['ranking']==engine.debug_guard(dict(source=original))['spectra']
    assert len(result['trace'])==len(orders)+1
    if scenario!='updated':assert result['accepted']==0
    if basis=='independent' or workbook=='current':assert result['unsafe_accepted']==0
    if scenario=='updated' and limit==100000 and workbook=='original' and basis=='spreadsheet':assert result['unsafe_accepted']>0
    accepted=result['accepted']
    previous=result['initial_reported'];independent=result['initial_independent'];seen=set()
    for order,row in zip(orders,result['trace'][1:]):
      if row['accepted']:
       assert order['id'] not in seen
       previous+=order['quantity']*order['price'];independent+=order['quantity']*order['price']
      assert row['reported_exposure']==previous and row['independent_exposure']==independent
      seen.add(order['id'])
print('36 replay configurations: decisions, cumulative exposure, repeated IDs and independent totals passed.')
for broken in [
 solution.replace("reservations.get(order['parent'], 0)", '0'),
 solution.replace('exposure += order[', 'exposure = context[\'initial_exposure\'] + order['),
 solution.replace('if identity in seen:', 'if False:'),
 solution.replace("key=lambda pair: (-pair[0], pair[1])", "key=lambda pair: (pair[0], pair[1])"),
]:
 result=engine.dispatch(dict(base,review_source=broken))
 assert result['passed']<result['total']
 assert 'trace' not in result
assert engine.dispatch(dict(base,source=original))['passed']<16
assert engine.dispatch(dict(base,review_source=(LAB/'starter/release_review.py').read_text()))['passed']==0
print('Mutation checks reject missing reservations, non-cumulative exposure, duplicate processing and reversed rankings.')
# A partial spreadsheet repair must not erase other fault evidence.
for edits in ({},{'E5':fixed_formulas['E5']},{'E5':fixed_formulas['E5'],'F7':fixed_formulas['F7']},fixed_formulas):
 book=engine.workbook(dict(formulas=edits))
 assert book['expected_total']==106000
 assert book['top_3_hits']==3-len(edits)
print('Formula reasoning tracks root faults as repairs are applied; independent total remains 106,000.')
