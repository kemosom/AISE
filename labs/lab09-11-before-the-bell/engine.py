"""Executable experiments for Before the Bell. Python 3.10+, standard library only."""
import ast
import csv
import copy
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

VERSION = 5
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
    train_percent = request.get('train_percent', 80)
    if type(train_percent) is not int or not 50 <= train_percent <= 90:
        raise ValueError('Choose a training data share from 50% to 90%.')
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
        val_ids.update(group[:max(1, len(group)*(100-train_percent)//100)])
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
                settings=dict(seed=seed, epochs=epochs, budget=fraction*100, features=request.get('features','all'), train_percent=train_percent))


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


def load_student(source, filename, names):
    if not isinstance(source, str) or len(source) > 30000:
        raise ValueError('Keep the Python file under 30,000 characters.')
    namespace = {'__name__': filename[:-3]}
    exec(compile(source, filename, 'exec'), namespace)
    for name in names:
        if not callable(namespace.get(name)):
            raise ValueError('Keep the function named ' + name + '.')
    return namespace


def check_review_policy(request):
    source = request['source']
    functions = load_student(source, 'review_policy.py', ['review_priority', 'choose_classes'])
    checks = []
    for i, (p, loc) in enumerate([(.9, 900), (.6, 100), (.8, 400), (0, 20), (1, 1)]):
        row = dict(name='Class' + str(i), p=p, loc=loc)
        before = copy.deepcopy(row)
        try:
            actual = functions['review_priority'](row)
            ok = type(actual) in (int, float) and math.isfinite(actual) and math.isclose(actual, p / loc, abs_tol=1e-12) and row == before
            error = None
        except Exception as exc:
            actual, ok, error = None, False, type(exc).__name__ + ': ' + str(exc)
        checks.append(dict(name='Priority: score '+str(p)+' / '+str(loc)+' lines', passed=ok,
                           expected=p/loc, actual=actual if type(actual) in (int,float) and math.isfinite(actual) else str(actual), error=error))
    fixture = lambda name, loc, p: dict(name=name, loc=loc, p=p)
    cases = [
        ('Empty data', [], 100),
        ('Zero budget', [fixture('A', 10, .8)], 0),
        ('Exactly fills budget', [fixture('A', 100, .8)], 100),
        ('Skip a large class and continue', [fixture('Large', 1000, 1), fixture('Small', 5, .001)], 10),
        ('Use score per line, not score alone', [fixture('Large', 900, .9), fixture('Small', 100, .6)], 100),
        ('Equal priorities keep input order', [fixture('A', 20, .2), fixture('B', 40, .4)], 40),
        ('Budget covers every class', [fixture('A', 30, .7), fixture('B', 50, .2)], 100),
        ('Skip without stopping the loop', [fixture('A', 40, .8), fixture('B', 50, .5), fixture('C', 10, .05)], 50),
    ]
    for seed in range(8):
        rng = random.Random(400 + seed)
        cases.append(('Extra budget example '+str(seed+1), [fixture('C'+str(i), rng.randint(1,80), rng.random()) for i in range(8)], 100))
    for name, rows, budget in cases:
        expected, used = [], 0
        for row in sorted(rows, key=lambda r:r['p']/r['loc'], reverse=True):
            if used + row['loc'] <= budget:
                expected.append(row['name'])
                used += row['loc']
        supplied = copy.deepcopy(rows)
        try:
            actual = functions['choose_classes'](supplied, budget)
            ok = type(actual) is list and actual == expected and supplied == rows
            error = None
        except Exception as exc:
            actual, ok, error = None, False, type(exc).__name__+': '+str(exc)
        checks.append(dict(name=name, passed=ok, expected=expected,
                           actual=actual if isinstance(actual,(list,str,int,float,bool,type(None))) else str(actual), error=error))
    passed = sum(c['passed'] for c in checks)
    output = dict(checks=checks, passed=passed, total=len(checks), source_sha256=stamp(source))
    if request.get('rows') is not None and passed == len(checks):
        labelled = request['rows']
        rows = [{k:r[k] for k in ('name','loc','p')} for r in labelled]
        before = copy.deepcopy(rows)
        selected = functions['choose_classes'](rows, int(request['budget']))
        by_name = {r['name']:r for r in labelled}
        if (type(selected) is not list or any(type(n) is not str or n not in by_name for n in selected)
                or len(set(selected)) != len(selected) or rows != before):
            raise ValueError('Return unique class names from the input rows without changing the input.')
        used = sum(by_name[n]['loc'] for n in selected)
        if used > request['budget']:
            raise ValueError('Your selection exceeds the available lines.')
        output['selection'] = dict(names=selected, classes=len(selected), used=used,
                                   found=sum(by_name[n]['defects']>0 for n in selected),
                                   selected=[by_name[n] for n in selected])
        output['prediction_sha256'] = stamp([before, request['budget']])
        def inspect(order):
            selected, used = [], 0
            for row in order:
                if used+row['loc'] <= request['budget']:
                    selected.append(row)
                    used += row['loc']
            return dict(classes=len(selected),used=used,found=sum(r['defects']>0 for r in selected))
        smallest=inspect(sorted(labelled,key=lambda r:(r['loc'],r['name'])))
        random_plans=[]
        for seed in range(200):
            order=labelled[:]
            random.Random(1017+seed).shuffle(order)
            random_plans.append(inspect(order))
        output['comparisons']=[dict(strategy='Your Python',classes=len(selected),used=used,found=output['selection']['found']),
            dict(strategy='Smallest classes first',**smallest),
            dict(strategy='Random order (200 runs)',**{k:statistics.mean(r[k] for r in random_plans) for k in ('classes','used','found')})]
        output['budget']=int(request['budget'])

    return output


def review_budget_study(request):
    if not request.get('rows'):
        raise ValueError('Train the model before comparing review budgets.')
    total_lines=sum(row['loc'] for row in request['rows'])
    points=[]
    first=None
    for percent in (10,20,30):
        result=check_review_policy(dict(source=request['source'],rows=request['rows'],budget=math.floor(total_lines*percent/100)))
        if first is None: first=result
        if result['passed'] != result['total']:
            return dict(checks=result['checks'],passed=result['passed'],total=result['total'],points=[],source_sha256=result['source_sha256'])
        points.append(dict(percent=percent,budget=result['budget'],comparisons=result['comparisons']))
    return dict(checks=first['checks'],passed=first['passed'],total=first['total'],points=points,
                total_defective=sum(row['defects']>0 for row in request['rows']),source_sha256=stamp(request['source']),
                prediction_sha256=stamp([{k:row[k] for k in ('name','loc','p')} for row in request['rows']]))


def audit_workbook(request):
    source = request['source']
    function = load_student(source, 'exposure_check.py', ['check_exposure'])['check_exposure']
    def expected(rows, reported, limit):
        total, wrong = 0.0, []
        for row in rows:
            amount = max(0, row['requested']-row['filled'])*row['price']
            total += amount
            if abs(row['reported_exposure']-amount) >= 1e-6:
                wrong.append(row['server'])
        return dict(total=total, wrong_rows=wrong, total_matches=abs(reported-total)<1e-6, within_limit=total<=limit)
    row = lambda name,q,f,p,r: dict(server=name,requested=q,filled=f,price=p,reported_exposure=r)
    cases = [
        ('Correct row and total', [row('A',100,40,2,120)], 120, 200),
        ('Wrong row amount', [row('A',100,40,2,200)], 200, 200),
        ('Wrong total only', [row('A',100,40,2,120)], 100, 200),
        ('Filled exceeds requested', [row('A',40,50,2,0)], 0, 100),
        ('Exactly at the limit', [row('A',100,40,2,120)], 120, 120),
        ('Above the limit', [row('A',100,40,2,120)], 120, 119),
        ('No rows', [], 0, 0),
        ('Check every row', [row('A',100,40,2,200),row('B',80,50,3,90),row('C',60,50,5,0)], 340, 200),
        ('Decimal prices', [row('A',7,4,12.5,37.5)], 37.5, 40),
        ('Round-off in a reported amount', [row('A',3,0,.1,.3)], .3, 1),
    ]
    checks=[]
    def run(rows, reported, limit):
        supplied=copy.deepcopy(rows)
        actual=function(supplied, reported, limit)
        want=expected(rows, reported, limit)
        ok=(type(actual) is dict and set(actual)==set(want)
            and type(actual['total']) in (int,float) and math.isfinite(actual['total'])
            and abs(actual['total']-want['total'])<1e-6
            and actual['wrong_rows']==want['wrong_rows']
            and type(actual['total_matches']) is bool and actual['total_matches']==want['total_matches']
            and type(actual['within_limit']) is bool and actual['within_limit']==want['within_limit']
            and supplied==rows)
        return actual,want,ok
    for name,rows,reported,limit in cases:
        try:
            actual,want,ok=run(rows,reported,limit)
            error=None
        except Exception as exc:
            actual,want,ok,error=None,expected(rows,reported,limit),False,type(exc).__name__+': '+str(exc)
        checks.append(dict(name=name,passed=ok,actual=actual,expected=want,error=error))
    book=workbook({'formulas':request.get('formulas',{})})
    rows=[dict(server=book['cells']['A'+str(i)],requested=book['values']['B'+str(i)],
               filled=book['values']['C'+str(i)],price=book['values']['D'+str(i)],
               reported_exposure=book['values']['F'+str(i)]) for i in range(2,10)]
    actual=None
    if all(c['passed'] for c in checks):
        actual,want,ok=run(rows,book['values']['F11'],book['limit'])
        checks.append(dict(name='Current spreadsheet',passed=ok,actual=actual,expected=want,error=None))
    return dict(checks=checks,passed=sum(c['passed'] for c in checks),total=len(checks),
                audit=actual,rows=rows,workbook=book,source_sha256=stamp(source),formula_sha256=book['formula_sha256'])


def student_tests(request):
    source=request['source']
    tests=request['tests']
    module_name=request.get('module_name','order_guard')
    if module_name not in ('order_guard','review_policy'): raise ValueError('Unknown test module.')
    test_file='test_'+module_name+'.py'
    tree=ast.parse(tests,test_file)
    methods=[n for n in ast.walk(tree) if isinstance(n,ast.FunctionDef) and n.name.startswith('test_')]
    minimum=request.get('minimum_tests',2)
    if type(minimum) is not int or not 2<=minimum<=12: raise ValueError('Invalid minimum test count.')
    if not minimum<=len(methods)<=12:
        raise ValueError('Keep the starter test and add your own test_ methods. Run between '+str(minimum)+' and 12 test methods.')
    def run(handler):
        module=types.ModuleType(module_name)
        exec(compile(handler,module_name+'.py','exec'),module.__dict__)
        previous=sys.modules.get(module_name)
        sys.modules[module_name]=module
        namespace={'__name__':'student_boundary_tests'}
        try:
            exec(compile(tests,test_file,'exec'),namespace)
            suite=unittest.TestSuite()
            for value in namespace.values():
                if isinstance(value,type) and issubclass(value,unittest.TestCase) and value is not unittest.TestCase:
                    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(value))
            output=io.StringIO()
            result=unittest.TextTestRunner(stream=output,verbosity=2).run(suite)
            if result.testsRun<minimum: raise ValueError('The file must execute at least '+str(minimum)+' tests.')
            return dict(passed=result.testsRun-len(result.failures)-len(result.errors)-len(result.skipped),total=result.testsRun,ok=result.wasSuccessful() and not result.skipped,output=output.getvalue())
        finally:
            if previous is None: sys.modules.pop(module_name,None)
            else: sys.modules[module_name]=previous
    return dict(candidate=run(source),baseline=run(request['baseline_source']),source_sha256=stamp(source),tests_sha256=stamp(tests))



def release_functions(source, guard_source):
    guard=types.ModuleType('order_guard')
    exec(compile(guard_source,'order_guard.py','exec'),guard.__dict__)
    previous=sys.modules.get('order_guard')
    sys.modules['order_guard']=guard
    try:
        return load_student(source,'release_review.py',['rank_lines','review_orders'])
    finally:
        if previous is None: sys.modules.pop('order_guard',None)
        else: sys.modules['order_guard']=previous


def reference_order_review(orders, context):
    # Independent oracle: no calls to the candidate order-control functions.
    running=context['initial_exposure']
    processed=set()
    accepted_by_parent=Counter()
    output=[]
    rollout=len(context['versions'])==8 and bool(context['expected']) and all(v==context['expected'] for v in context['versions'])
    for item in orders:
        identity=item['id']
        reason='DUPLICATE'
        if identity not in processed:
            processed.add(identity)
            available=max(0,item['total']-item['filled']-item['pending']-accepted_by_parent[item['parent']])
            reason=('DEPLOYMENT' if not rollout else 'HALTED' if context['halted'] else
                    'QUANTITY' if item['quantity']<=0 or item['quantity']>available else
                    'LIMIT' if running+item['quantity']*item['price']>context['limit'] else 'ACCEPTED')
            if reason=='ACCEPTED':
                accepted_by_parent[item['parent']]+=item['quantity']
                running+=item['quantity']*item['price']
        output.append(dict(id=identity,accepted=reason=='ACCEPTED',reason=reason,exposure=running))
    return dict(decisions=output,exposure=running)


def release_checks(functions):
    checks=[]
    ranking_cases=[([],0),([dict(line=9,failed=1,passed=0),dict(line=3,failed=1,passed=0)],2),
                   ([dict(line=4,failed=0,passed=0),dict(line=8,failed=0,passed=3)],0),
                   ([dict(line=5,failed=2,passed=0),dict(line=2,failed=1,passed=4)],3)]
    for i,(rows,total) in enumerate(ranking_cases):
        expected=[r['line'] for r in sorted(rows,key=lambda r:(-(r['failed']/math.sqrt(total*(r['failed']+r['passed'])) if total*(r['failed']+r['passed']) else 0),r['line']))]
        original=copy.deepcopy(rows)
        try:
            actual=functions['rank_lines'](rows,total)
            ok=type(actual) is list and actual==expected and rows==original
            error=None
        except Exception as exc: actual=None;ok=False;error=type(exc).__name__+': '+str(exc)
        checks.append(dict(name='Line ranking '+str(i+1),passed=ok,expected=expected,actual=actual,error=error))
    base=dict(versions=['R2']*8,expected='R2',initial_exposure=100,limit=200,halted=False)
    item=dict(id='A',at='09:30:01',parent='P',total=100,filled=20,pending=10,quantity=5,price=10)
    cases=[('One accepted request',[item],base),('Exact exposure limit',[dict(item,quantity=10)],base),
           ('Aggregate limit',[dict(item,quantity=11)],base),('Duplicate request',[item,dict(item)],base),
           ('Reserve shares between child orders',[dict(item,quantity=40,price=1),dict(item,id='B',quantity=40,price=1)],dict(base,limit=1000)),
           ('Rejected order does not reserve shares',[dict(item,quantity=70),dict(item,id='B')],base),
           ('Separate parents',[dict(item,quantity=50,price=1),dict(item,id='B',parent='Q',quantity=50,price=1)],dict(base,limit=1000)),
           ('Mixed rollout',[item],dict(base,versions=['R2']*7+['R1'])),
           ('Missing server',[item],dict(base,versions=['R2']*7)),('Halt',[item],dict(base,halted=True)),
           ('Zero quantity',[dict(item,quantity=0)],base),('Repeated rejected ID',[dict(item,quantity=11),item],base)]
    for name,orders,context in cases:
        expected=reference_order_review(orders,context)
        before=copy.deepcopy([orders,context])
        try:
            actual=functions['review_orders'](orders,context)
            ok=actual==expected and [orders,context]==before
            # Python's True == 1 must not make an invalid decision type pass.
            ok=ok and isinstance(actual,dict) and all(type(d.get('accepted')) is bool for d in actual.get('decisions',[]))
            error=None
        except Exception as exc: actual=None;ok=False;error=type(exc).__name__+': '+str(exc)
        checks.append(dict(name=name,passed=ok,expected=expected,actual=actual,error=error))
    return checks


def investigate_release(request):
    functions=release_functions(request['review_source'],request['source'])
    checks=release_checks(functions)
    result=dict(revision=1,checks=checks,passed=sum(c['passed'] for c in checks),total=len(checks),
                source_sha256=stamp(request['source']),review_sha256=stamp(request['review_source']),
                formula_sha256=stamp(request.get('formulas',{})),options=request.get('options',{}))
    # Ranking is measured even if replay checks have not all passed yet.
    diagnostic=debug_guard(dict(source=request.get('diagnosis_source',request['source'])))
    failed=diagnostic['total']-diagnostic['passed']
    try:
        rows=[{k:r[k] for k in ('line','failed','passed')} for r in diagnostic['spectra']]
        ranking=functions['rank_lines'](copy.deepcopy(rows),failed)
        if type(ranking) is not list or sorted(ranking)!=sorted(r['line'] for r in rows):
            raise ValueError('Return each covered line exactly once.')
        by_line={r['line']:r for r in diagnostic['spectra']}
        result['ranking']=[by_line[line] for line in ranking]
    except Exception as exc: result['ranking_error']=str(exc)
    if result['passed']!=result['total']: return result
    options=request.get('options',{})
    limit=options.get('limit',100000)
    if type(limit) not in (int,float) or not math.isfinite(limit) or not 10000<=limit<=1000000: raise ValueError('Use a limit between 10,000 and 1,000,000.')
    scenario=options.get('scenario','updated')
    if scenario not in ('updated','old-server','halted'): raise ValueError('Choose a listed scenario.')
    basis=options.get('basis','independent')
    if basis not in ('spreadsheet','independent'): raise ValueError('Choose a listed exposure basis.')
    if options.get('workbook','original') not in ('original','current'): raise ValueError('Choose a listed workbook snapshot.')
    book=workbook(dict(formulas={} if options.get('workbook','original')=='original' else request.get('formulas',{})))
    initial=book['values']['F11'] if basis=='spreadsheet' else book['expected_total']
    context=dict(versions=['R2']*7+(['R1'] if scenario=='old-server' else ['R2']),expected='R2',
                 halted=scenario=='halted',initial_exposure=initial,limit=limit)
    orders=request.get('orders')
    if not isinstance(orders,list) or not 1<=len(orders)<=200: raise ValueError('Use the order trace of 1 to 200 requests.')
    # Input-format validation is outside the student batch-controller exercise.
    for order in orders:
        if not all(type(order.get(k)) is int and order[k]>=0 for k in ('total','filled','pending','quantity','price')) or order['price']==0:
            raise ValueError('Order quantities and prices must be non-negative whole numbers; price must be positive.')
        if not all(isinstance(order.get(k),str) and order[k] for k in ('id','parent','at')): raise ValueError('Each order needs id, parent and at strings.')
    before=copy.deepcopy([orders,context])
    actual=functions['review_orders'](copy.deepcopy(orders),copy.deepcopy(context))
    expected=reference_order_review(orders,context)
    if actual!=expected: raise ValueError('Your replay differs from the independent oracle on the selected trace. Check cumulative reservations and exposure.')
    true_exposure=book['expected_total']
    trace=[dict(step=0,at='Start',reported_exposure=initial,independent_exposure=true_exposure,limit=limit)]
    accepted=unsafe=0
    for i,(order,decision) in enumerate(zip(orders,actual['decisions']),1):
        if decision['accepted']:
            accepted+=1;true_exposure+=order['quantity']*order['price']
            if true_exposure>limit: unsafe+=1
        trace.append(dict(step=i,at=order['at'],reported_exposure=decision['exposure'],independent_exposure=true_exposure,limit=limit,**decision))
    result.update(replay=actual,trace=trace,accepted=accepted,blocked=len(orders)-accepted,unsafe_accepted=unsafe,
                  initial_reported=initial,initial_independent=book['expected_total'],orders_sha256=stamp(orders),context=context)
    return result

def dispatch(request):
    action=request.get('action')
    if action=='train': result=train(request)
    elif action=='review': result=check_review_policy(request)
    elif action=='review_sweep': result=review_budget_study(request)
    elif action=='audit': result=audit_workbook(request)
    elif action=='workbook': result=workbook(request)
    elif action=='debug': result=debug_guard(request)
    elif action=='student_tests': result=student_tests(request)
    elif action=='investigate_release': result=investigate_release(request)
    else: raise ValueError('Unknown experiment action.')
    return dict(action=action,engine_version=VERSION,completed_at=datetime.now(timezone.utc).isoformat(),**result)


if __name__=='__main__':
    request=json.load(sys.stdin)
    print(json.dumps(dispatch(request),allow_nan=False))
