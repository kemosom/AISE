"""Executable experiments for Before the Bell. Python 3.10+, standard library only."""
import ast
import csv
import hashlib
import io
import json
import math
import random
import re
import statistics
import sys
import types
import unittest
from collections import Counter
from datetime import datetime, timezone

VERSION = 3
FEATURES = ['loc', 'wmc', 'cbo', 'rfc', 'lcom', 'ce', 'npm', 'max_cc']


def stamp(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def sigmoid(x):
    return 1 / (1 + math.exp(-max(-35, min(35, x))))


def metrics(y, p):
    tp = sum(a == 1 and b >= .5 for a, b in zip(y, p))
    fp = sum(a == 0 and b >= .5 for a, b in zip(y, p))
    fn = sum(a == 1 and b < .5 for a, b in zip(y, p))
    tn = len(y) - tp - fp - fn
    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    positive = [p[i] for i, v in enumerate(y) if v]
    negative = [p[i] for i, v in enumerate(y) if not v]
    auc = sum((a > b) + .5 * (a == b) for a in positive for b in negative) / max(1, len(positive)*len(negative))
    return dict(accuracy=(tp+tn)/len(y), precision=precision, recall=recall,
                f1=2*precision*recall/max(1e-12, precision+recall), auc=auc,
                confusion=[[tn, fp], [fn, tp]])


def train(request):
    features = FEATURES if request.get('features') != 'size' else ['loc']
    seed = int(request.get('seed', 17))
    epochs = int(request.get('epochs', 250))
    fraction = float(request.get('budget', 20))/100
    if not 10 <= epochs <= 1000 or not .01 <= fraction <= 1:
        raise ValueError('Use 10–1000 epochs and a budget from 1–100%.')
    raw_train = list(csv.DictReader(io.StringIO(request['train_csv'])))
    raw_test = list(csv.DictReader(io.StringIO(request['test_csv'])))
    # A zero-line class has no usable effort estimate. Keep source CSVs unchanged.
    valid = lambda r: float(r['loc']) > 0 and all(math.isfinite(float(r[f])) and float(r[f]) >= 0 for f in FEATURES)
    old = [r for r in raw_train if valid(r)]
    newer = [r for r in raw_test if valid(r)]
    signature = lambda r: (r['name'], tuple(float(r[f]) for f in FEATURES))
    known = {signature(r) for r in old}
    # Exclude unchanged classes, without consulting the newer release's labels.
    test = [r for r in newer if signature(r) not in known]
    groups = [[i for i, r in enumerate(old) if (float(r['bug']) > 0) == label] for label in (False, True)]
    rng = random.Random(seed)
    val_ids = set()
    for group in groups:
        rng.shuffle(group)
        val_ids.update(group[:max(1, len(group)//5)])
    fitting = [r for i, r in enumerate(old) if i not in val_ids]
    validation = [r for i, r in enumerate(old) if i in val_ids]
    transform = lambda rows: [[math.log1p(float(r[f])) for f in features] for r in rows]
    x0 = transform(fitting)
    means = [statistics.mean(v[j] for v in x0) for j in range(len(features))]
    scales = [statistics.pstdev(v[j] for v in x0) or 1 for j in range(len(features))]
    standardize = lambda rows: [[1]+[(v[j]-means[j])/scales[j] for j in range(len(features))] for v in transform(rows)]
    x, xv, xt = map(standardize, (fitting, validation, test))
    labels = lambda rows: [int(float(r['bug']) > 0) for r in rows]
    y, yv, yt = map(labels, (fitting, validation, test))
    w = [0.] * (len(features)+1)
    probability = lambda rows: [sigmoid(sum(a*b for a, b in zip(w, row))) for row in rows]
    loss = lambda rows, truth: -sum(a*math.log(max(1e-12,b))+(1-a)*math.log(max(1e-12,1-b)) for a,b in zip(truth, probability(rows)))/len(truth)
    history = [{'epoch': 0, 'train': loss(x, y), 'validation': loss(xv, yv)}]
    for epoch in range(1, epochs+1):
        p = probability(x)
        grad = [sum((guess-truth)*row[j] for row, truth, guess in zip(x, y, p))/len(y) + (.01*w[j] if j else 0) for j in range(len(w))]
        w = [a-.08*b for a, b in zip(w, grad)]
        if epoch % max(1, epochs//50) == 0 or epoch == epochs:
            history.append({'epoch': epoch, 'train': loss(x,y), 'validation': loss(xv,yv)})
    p = probability(xt)
    rows = [dict(name=r['name'], loc=float(r['loc']), defects=int(float(r['bug'])), p=score) for r,score in zip(test,p)]
    budget = math.floor(sum(r['loc'] for r in rows)*fraction)
    total_defective = sum(yt)
    def inspect(order):
        selected, used = [], 0
        for i in order:
            if used+rows[i]['loc'] <= budget:
                selected.append(i)
                used += rows[i]['loc']
        found = sum(yt[i] for i in selected)
        return dict(classes=len(selected), used=used, found=found, recall=found/max(1,total_defective), selected=selected)
    orders = {
        'Risk first': sorted(range(len(rows)), key=lambda i:(-p[i],rows[i]['name'])),
        'Risk per line': sorted(range(len(rows)), key=lambda i:(-p[i]/rows[i]['loc'],rows[i]['name'])),
        'Smallest first': sorted(range(len(rows)), key=lambda i:(rows[i]['loc'],rows[i]['name'])),
        'Largest first': sorted(range(len(rows)), key=lambda i:(-rows[i]['loc'],rows[i]['name'])),
    }
    comparisons = [dict(strategy=name, **inspect(order)) for name,order in orders.items()]
    random_results = []
    for trial in range(200):
        order = list(range(len(rows)))
        random.Random(seed+1000+trial).shuffle(order)
        random_results.append(inspect(order))
    found_values = sorted(r['found'] for r in random_results)
    comparisons.append(dict(strategy='Random, 200 runs', classes=statistics.mean(r['classes'] for r in random_results),
                            used=statistics.mean(r['used'] for r in random_results), found=statistics.mean(found_values),
                            recall=statistics.mean(r['recall'] for r in random_results), range=[found_values[4],found_values[194]], selected=[]))
    majority = int(sum(y) >= len(y)/2)
    return dict(features=features, weights=w, means=means, scales=scales, history=history,
                raw_train=len(raw_train), raw_test=len(raw_test), excluded_invalid_train=len(raw_train)-len(old),
                excluded_invalid_test=len(raw_test)-len(newer), excluded_unchanged=len(newer)-len(test),
                train_count=len(x), validation_count=len(xv), test_count=len(xt),
                train_positive=sum(y), test_positive=total_defective, metrics=metrics(yt,p),
                baseline=metrics(yt,[float(majority)]*len(yt)), comparisons=comparisons,
                budget=budget, rows=rows, data_sha256=stamp([request['train_csv'].replace('\r\n','\n'),request['test_csv'].replace('\r\n','\n')]),
                settings=dict(seed=seed, epochs=epochs, budget=fraction*100, features=request.get('features','all')))


def initial_workbook():
    cells = {}
    data = [(1000,800,25),(800,200,80),(1200,1000,40),(600,400,12.5),
            (900,900,60),(700,500,100),(1000,750,30),(1500,1200,50)]
    for row,(requested,filled,price) in enumerate(data,2):
        cells.update({f'A{row}':f'SRV-{row-1:02}',f'B{row}':requested,f'C{row}':filled,
                      f'D{row}':price,f'E{row}':f'=MAX(0,B{row}-C{row})',f'F{row}':f'=E{row}*D{row}'})
    # The workbook is a course-authored reconstruction, not Knight's workbook.
    cells['E5'] = '=B5+C5'
    cells['F7'] = '=E7*D6'
    cells['F11'] = '=SUM(F2:F8)'
    return cells


def evaluate_cells(cells):
    cache, visiting = {}, set()
    def value(cell):
        if cell in cache:
            return cache[cell]
        if cell in visiting:
            raise ValueError('Circular reference at '+cell)
        if cell not in cells:
            raise ValueError('Unknown cell '+cell)
        raw = cells[cell]
        if isinstance(raw, (int,float)):
            cache[cell] = raw
            return raw
        if not str(raw).startswith('='):
            raise ValueError(cell+' is not numeric.')
        visiting.add(cell)
        expr = str(raw)[1:].upper().replace('$','')
        expr = re.sub(r'([A-Z]+)(\d+):([A-Z]+)(\d+)', lambda m: '['+','.join(m[1]+str(i) for i in range(int(m[2]),int(m[4])+1))+']' if m[1]==m[3] and int(m[2])<=int(m[4]) else 'INVALID_RANGE', expr)
        def calculate(node):
            if isinstance(node,ast.Constant) and type(node.value) in (int,float): return node.value
            if isinstance(node,ast.Name): return value(node.id)
            if isinstance(node,ast.List): return [calculate(x) for x in node.elts]
            if isinstance(node,ast.UnaryOp) and isinstance(node.op,(ast.UAdd,ast.USub)):
                return calculate(node.operand)*(1 if isinstance(node.op,ast.UAdd) else -1)
            if isinstance(node,ast.BinOp):
                a,b=calculate(node.left),calculate(node.right)
                if isinstance(node.op,ast.Add): return a+b
                if isinstance(node.op,ast.Sub): return a-b
                if isinstance(node.op,ast.Mult): return a*b
                if isinstance(node.op,ast.Div): return a/b
            if isinstance(node,ast.Call) and isinstance(node.func,ast.Name) and not node.keywords:
                args=[calculate(x) for x in node.args]
                flat=[v for a in args for v in (a if isinstance(a,list) else [a])]
                if node.func.id=='SUM': return sum(flat)
                if node.func.id=='MAX': return max(flat)
                if node.func.id=='MIN': return min(flat)
                if node.func.id=='ABS' and len(flat)==1: return abs(flat[0])
            raise ValueError('Use numbers, cell references, +, -, *, /, SUM, MIN, MAX or ABS.')
        result = calculate(ast.parse(expr,mode='eval').body)
        if not math.isfinite(result): raise ValueError('Non-finite result at '+cell)
        visiting.remove(cell)
        cache[cell]=result
        return result
    for cell,raw in cells.items():
        if not isinstance(raw,str) or raw.startswith('='): value(cell)
    return cache


def references(formula):
    expanded = re.sub(r'([A-Z]+)(\d+):([A-Z]+)(\d+)',lambda m: ' '.join(m[1]+str(i) for i in range(int(m[2]),int(m[4])+1)) if m[1]==m[3] else m[0],formula.upper().replace('$',''))
    return sorted(set(re.findall(r'\b[A-Z]+\d+\b',expanded)))


def relative(formula,row):
    return re.sub(r'([A-Z]+)(\d+)',lambda m:m[1]+'['+str(int(m[2])-row)+']',formula.upper().replace(' ',''))


def workbook(request):
    cells = initial_workbook()
    edits = request.get('formulas',{})
    allowed = {k for k,v in cells.items() if isinstance(v,str) and v.startswith('=')}
    if set(edits)-allowed: raise ValueError('Only formula cells can be edited.')
    for k,v in edits.items():
        if not isinstance(v,str) or not v.startswith('=') or len(v)>160: raise ValueError('Start the formula with = and keep it under 160 characters.')
        cells[k]=v
    values = evaluate_cells(cells)
    ranking=[]
    # Infer repeated formula patterns, without access to the seeded fault labels.
    for col in ('E','F'):
        group=[(col+str(r),r,cells[col+str(r)]) for r in range(2,10)]
        signatures=Counter(relative(formula,r) for _,r,formula in group)
        common=signatures.most_common(1)[0][0]
        example=next((r,f) for _,r,f in group if relative(f,r)==common)
        for cell,row,formula in group:
            if relative(formula,row)!=common:
                sample_row,sample=example
                suggestion=re.sub(r'([A-Z]+)(\d+)',lambda m:m[1]+str(int(m[2])+row-sample_row),sample)
                ranking.append(dict(cell=cell,score=.95,reason='Different relative references or operations from the repeated '+col+'-column pattern.',suggestion=suggestion))
    # The documented ledger contract requires every server's exposure in F11.
    required={'F'+str(r) for r in range(2,10)}
    actual=set(references(cells['F11']))
    if actual!=required:
        ranking.append(dict(cell='F11',score=.9,reason='The total must depend on every server exposure, F2 through F9.',suggestion='=SUM(F2:F9)'))
    ranking.sort(key=lambda r:(-r['score'],r['cell']))
    dependencies=[dict(source=ref,target=k) for k,v in cells.items() if isinstance(v,str) and v.startswith('=') for ref in references(v)]
    checks=[]
    for r in range(2,10):
        expected=max(cells[f'B{r}']-cells[f'C{r}'],0)
        checks.append(dict(name=f'SRV-{r-1:02}: remaining shares',passed=abs(values[f'E{r}']-expected)<1e-8,actual=values[f'E{r}'],expected=expected,cell=f'E{r}'))
        expected*=cells[f'D{r}']
        checks.append(dict(name=f'SRV-{r-1:02}: exposure',passed=abs(values[f'F{r}']-expected)<1e-8,actual=values[f'F{r}'],expected=expected,cell=f'F{r}'))
    independent=sum(max(cells[f'B{r}']-cells[f'C{r}'],0)*cells[f'D{r}'] for r in range(2,10))
    checks.append(dict(name='Whole-book exposure',passed=abs(values['F11']-independent)<1e-8,actual=values['F11'],expected=independent,cell='F11'))
    # Fault labels are used only for evaluation after ranking.
    faults={'E5','F7','F11'}
    top=[r['cell'] for r in ranking[:3]]
    return dict(cells=cells,values=values,ranking=ranking,dependencies=dependencies,checks=checks,
                passed=sum(c['passed'] for c in checks),total=len(checks),expected_total=independent,
                precision_at_3=len(set(top)&faults)/3,top_3_hits=len(set(top)&faults),
                first_root_rank=next((i+1 for i,c in enumerate(top) if c in faults),None),
                formula_sha256=stamp({k:cells[k] for k in allowed}),limit=100000)


def guard_cases():
    cases=[('All servers updated','deployment_ready',(['R2']*8,'R2'),True),
           ('One old server','deployment_ready',(['R2']*7+['R1'],'R2'),False),
           ('All servers old','deployment_ready',(['R1']*8,'R2'),False),
           ('Missing deployment record','deployment_ready',(['R2']*7,'R2'),False),
           ('Ordinary remaining quantity','remaining_quantity',(100,30,0),70),
           ('Reserve in-flight shares','remaining_quantity',(100,30,50),20),
           ('Filled plus pending equals target','remaining_quantity',(100,30,70),0),
           ('Already complete','remaining_quantity',(100,100,0),0),
           ('No negative remainder','remaining_quantity',(100,100,10),0),
           ('Within exposure limit','can_send',(1000,10,20,2000,False),True),
           ('Exactly at aggregate limit','can_send',(1800,10,20,2000,False),True),
           ('One dollar over aggregate limit','can_send',(1801,10,20,2000,False),False),
           ('Existing exposure already too high','can_send',(2500,1,20,2000,False),False),
           ('Halt switch','can_send',(0,10,20,2000,True),False),
           ('Reject zero quantity','can_send',(0,0,20,2000,False),False),
           ('Reject negative quantity','can_send',(0,-1,20,2000,False),False),
           ('Reject fractional shares','can_send',(0,1.5,20,2000,False),False),
           ('Reject NaN price','can_send',(0,1,float('nan'),2000,False),False),
           ('Reject negative exposure','can_send',(-1,1,20,2000,False),False)]
    return cases


def execute_guard(source,cases,collect=True):
    namespace={}
    exec(compile(source,'order_guard.py','exec'),namespace)
    for name in ('deployment_ready','remaining_quantity','can_send'):
        if not callable(namespace.get(name)): raise ValueError('Keep the function '+name)
    results=[]
    for name,fn,args,expected in cases:
        covered=set()
        def tracer(frame,event,arg):
            if event=='line' and frame.f_code.co_filename=='order_guard.py': covered.add(frame.f_lineno)
            return tracer
        prior=sys.gettrace()
        try:
            if collect: sys.settrace(tracer)
            actual=namespace[fn](*args)
            passed=type(actual) is type(expected) and actual==expected
            error=None
        except Exception as exc:
            actual=None
            passed=False
            error=type(exc).__name__+': '+str(exc)
        finally:
            sys.settrace(prior)
        results.append(dict(name=name,function=fn,expected=expected,actual=actual,passed=passed,error=error,lines=sorted(covered)))
    return results


def generated_cases():
    cases=[]
    for total in (1,50,100):
        for filled in (0,total//2,total):
            for pending in (0,1,total//2):
                cases.append((f'Remaining {total}/{filled}/{pending}','remaining_quantity',(total,filled,pending),max(0,total-filled-pending)))
    for old in range(8):
        versions=['R2']*8
        versions[old]='R1'
        cases.append((f'Old release at server {old+1}','deployment_ready',(versions,'R2'),False))
    for exposure in (0,50,99,100,101):
        for quantity in (1,5,10):
            for price in (1,10):
                cases.append((f'Cap {exposure}+{quantity}x{price}','can_send',(exposure,quantity,price,100,False),exposure+quantity*price<=100))
    return cases


def debug_guard(request):
    source=request['source']
    if len(source)>30000: raise ValueError('Keep this file under 30,000 characters.')
    results=execute_guard(source,guard_cases())
    failed=sum(not r['passed'] for r in results)
    passed=len(results)-failed
    all_lines=sorted(set(line for r in results for line in r['lines']))
    spectra=[]
    for line in all_lines:
        ef=sum(not r['passed'] and line in r['lines'] for r in results)
        ep=sum(r['passed'] and line in r['lines'] for r in results)
        ochiai=ef/math.sqrt(failed*(ef+ep)) if failed and ef+ep else 0
        tarantula=(ef/failed)/(ef/failed+ep/passed) if failed and (ef/failed+(ep/passed if passed else 0)) and passed else (1. if ef else 0.)
        denominator=ep+failed-ef
        dstar=ef*ef/denominator if denominator else (None if ef else 0.)
        spectra.append(dict(line=line,code=source.splitlines()[line-1],failed=ef,passed=ep,ochiai=ochiai,tarantula=tarantula,dstar=dstar))
    spectra.sort(key=lambda r:(-r['ochiai'],r['line']))
    # Known baseline fault statements are labels for evaluating this exercise only.
    root_lines=[i+1 for i,line in enumerate(source.splitlines()) if any(token in line for token in ('return any(version ==','return max(total - filled,','return not halted and quantity * price'))]
    rank=next((i+1 for i,row in enumerate(spectra) if row['line'] in root_lines),None)
    edits=[('Require the complete rollout','return any(version == expected for version in versions)','return all(version == expected for version in versions)'),
           ('Reserve pending shares','return max(total - filled, 0)','return max(total - filled - pending, 0)'),
           ('Check aggregate exposure','return not halted and quantity * price <= limit','return not halted and exposure + quantity * price <= limit')]
    proposals=[]
    active=[e for e in edits if e[1] in source]
    for mask in range(1,2**len(active)):
        candidate=source
        titles=[]
        for i,(title,old,new) in enumerate(active):
            if mask & (1<<i):
                candidate=candidate.replace(old,new)
                titles.append(title)
        checks=execute_guard(candidate,guard_cases(),False)
        proposals.append(dict(title=' + '.join(titles),edits=len(titles),passed=sum(c['passed'] for c in checks),total=len(checks),source=candidate))
    proposals.sort(key=lambda p:(-p['passed'],p['edits'],p['title']))
    generated=execute_guard(source,generated_cases(),False)
    return dict(results=results,passed=passed,total=len(results),spectra=spectra,first_root_rank=rank,
                top_5_hits=len(set(r['line'] for r in spectra[:5])&set(root_lines)),root_count=len(root_lines),
                proposals=proposals,generated_passed=sum(r['passed'] for r in generated),generated_total=len(generated),
                generated_failures=[r for r in generated if not r['passed']][:8],source_sha256=stamp(source))


def student_tests(request):
    source=request['source']
    tests=request['tests']
    tree=ast.parse(tests,'test_order_guard.py')
    methods=[n for n in ast.walk(tree) if isinstance(n,ast.FunctionDef) and n.name.startswith('test_')]
    if not 2<=len(methods)<=12:
        raise ValueError('Keep the starter test and add your own test_ method. Use between 2 and 12 test methods.')
    def run(handler):
        module=types.ModuleType('order_guard')
        exec(compile(handler,'order_guard.py','exec'),module.__dict__)
        previous=sys.modules.get('order_guard')
        sys.modules['order_guard']=module
        namespace={'__name__':'student_boundary_tests'}
        try:
            exec(compile(tests,'test_order_guard.py','exec'),namespace)
            suite=unittest.TestSuite()
            for value in namespace.values():
                if isinstance(value,type) and issubclass(value,unittest.TestCase) and value is not unittest.TestCase:
                    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(value))
            output=io.StringIO()
            result=unittest.TextTestRunner(stream=output,verbosity=2).run(suite)
            if result.testsRun<2: raise ValueError('The file must execute at least two tests.')
            return dict(passed=result.testsRun-len(result.failures)-len(result.errors)-len(result.skipped),total=result.testsRun,ok=result.wasSuccessful() and not result.skipped,output=output.getvalue())
        finally:
            if previous is None: sys.modules.pop('order_guard',None)
            else: sys.modules['order_guard']=previous
    return dict(candidate=run(source),baseline=run(request['baseline_source']),source_sha256=stamp(source),tests_sha256=stamp(tests))


def dispatch(request):
    action=request.get('action')
    if action=='train': result=train(request)
    elif action=='workbook': result=workbook(request)
    elif action=='debug': result=debug_guard(request)
    elif action=='student_tests': result=student_tests(request)
    else: raise ValueError('Unknown experiment action.')
    return dict(action=action,engine_version=VERSION,completed_at=datetime.now(timezone.utc).isoformat(),**result)


if __name__=='__main__':
    request=json.load(sys.stdin)
    print(json.dumps(dispatch(request),allow_nan=False))
