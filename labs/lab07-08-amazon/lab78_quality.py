"""A learned quality oracle. It never judges package-accounting correctness."""
import collections
import math
import numpy as np

CLASSES=['Low','Medium','High']


def route_features(scenario,sequence):
    stops={s['id']:s for s in scenario['stops']};n=len(sequence)
    packages=[p for identifier in sequence for p in stops[identifier]['packages']]
    index={s:i for i,s in enumerate(scenario['matrix_stop_ids'])}
    matrix=scenario['travel_seconds'];path=[scenario['station_id']]+list(sequence)+[scenario['station_id']]
    legs=np.array([matrix[index[a]][index[b]] for a,b in zip(path,path[1:])],dtype=float)
    zones=[stops[s]['zone'] if isinstance(stops[s]['zone'],str) else '__missing__:'+s for s in sequence]
    runs=[]
    for zone in zones:
        if not runs or runs[-1]!=zone:runs.append(zone)
    return [float(n),len(packages)/n,sum(p['volume_cm3'] for p in packages)/scenario['capacity_cm3'],
        sum(p['service_seconds'] for p in packages)/n,
        sum(isinstance(p['window_start'],str) and isinstance(p['window_end'],str) for p in packages)/max(1,len(packages)),
        float(legs.sum()/n),float(legs.std()/max(1e-9,legs.mean())),float(np.quantile(legs,.9)),
        max(0,len(runs)-1)/max(1,n-1),(len(runs)-len(set(runs)))/max(1,len(runs)),
        n/max(1,len(runs)),float(np.mean(legs>600))]


def fit_tree(x,y,depth,maximum):
    counts=np.bincount(y,minlength=3);p=counts/max(1,len(y))
    node=dict(scores=p.tolist(),samples=len(y),counts=counts.tolist())
    impurity=1-float(np.sum(p*p))
    if depth>=maximum or impurity==0 or len(y)<10:return node
    best=None
    for feature in range(x.shape[1]):
        values=np.unique(x[:,feature]);thresholds=(values[:-1]+values[1:])/2
        if len(thresholds)>24:thresholds=thresholds[np.unique(np.linspace(0,len(thresholds)-1,24).astype(int))]
        for threshold in thresholds:
            left=x[:,feature]<=threshold;nl=int(left.sum());nr=len(y)-nl
            if min(nl,nr)<5:continue
            pl=np.bincount(y[left],minlength=3)/nl;pr=np.bincount(y[~left],minlength=3)/nr
            score=(nl*(1-float(np.sum(pl*pl)))+nr*(1-float(np.sum(pr*pr))))/len(y)
            if best is None or score<best[0]-1e-12:best=score,feature,float(threshold),left
    if best is None or impurity-best[0]<1e-12:return node
    _,feature,threshold,left=best
    node.update(feature=feature,threshold=threshold,left=fit_tree(x[left],y[left],depth+1,maximum),right=fit_tree(x[~left],y[~left],depth+1,maximum))
    return node


def scores(tree,values):
    while 'feature' in tree:tree=tree['left'] if values[tree['feature']]<=tree['threshold'] else tree['right']
    return list(tree['scores'])


def rules(tree,names,indent=''):
    if 'feature' not in tree:
        return [indent+'predict '+CLASSES[int(np.argmax(tree['scores']))]+'; class counts '+str(tree['counts'])]
    return ([indent+'if '+names[tree['feature']]+' <= '+format(tree['threshold'],'.4f')+':']+
        rules(tree['left'],names,indent+'  ')+[indent+'else:']+rules(tree['right'],names,indent+'  '))


def classification_metrics(truth,prediction):
    matrix=np.zeros((3,3),dtype=int)
    for actual,predicted in zip(truth,prediction):matrix[int(actual),int(predicted)]+=1
    rows=[]
    for i,label in enumerate(CLASSES):
        tp=int(matrix[i,i]);support=int(matrix[i].sum());predicted=int(matrix[:,i].sum())
        precision=tp/max(1,predicted);recall=tp/max(1,support)
        rows.append(dict(label=label,support=support,precision=precision,recall=recall,f1=2*precision*recall/max(1e-12,precision+recall)))
    return dict(accuracy=float(np.trace(matrix)/max(1,matrix.sum())),macro_f1=float(np.mean([r['f1'] for r in rows])),
        per_class=rows,confusion=matrix.tolist())


def train_quality(bundle,seed=17,depth=4):
    records=bundle['quality_routes'];rng=np.random.default_rng(seed)
    demonstration={s['route_id'] for s in bundle['scenarios']}
    training=[];testing=[]
    for label in CLASSES:
        group=[i for i,r in enumerate(records) if r['quality']==label]
        perm=rng.permutation(group).tolist();test_count=max(1,round(len(group)*.3))
        test=set(perm[:test_count])|{i for i in group if records[i]['route_id'] in demonstration}
        testing.extend(sorted(test));training.extend(i for i in group if i not in test)
    assert set(training).isdisjoint(testing)
    x=np.array([r['features'] for r in records],dtype=float);y=np.array([CLASSES.index(r['quality']) for r in records])
    tree=fit_tree(x[training],y[training],0,depth)
    predicted=[int(np.argmax(scores(tree,x[i]))) for i in testing]
    metrics=classification_metrics(y[testing],predicted)
    majority=int(np.argmax(np.bincount(y[training],minlength=3)))
    baseline=classification_metrics(y[testing],[majority]*len(testing))
    mistakes=[dict(route_id=records[i]['route_id'],date=records[i]['date'],depot=records[i]['depot'],actual=CLASSES[int(y[i])],predicted=CLASSES[p])
              for i,p in zip(testing,predicted) if y[i]!=p][:8]
    return tree,dict(seed=seed,depth=depth,train_count=len(training),test_count=len(testing),
        train_counts=dict(collections.Counter(records[i]['quality'] for i in training)),test_counts=dict(collections.Counter(records[i]['quality'] for i in testing)),
        metrics=metrics,majority_baseline=baseline,majority_class=CLASSES[majority],mistakes=mistakes,
        train_ids=[records[i]['route_id'] for i in training],test_ids=[records[i]['route_id'] for i in testing],
        feature_names=bundle['feature_names'],rules='\n'.join(rules(tree,bundle['feature_names'])),
        note='Disjoint, stratified route-ID split. Every displayed planning case is held out. Dates and depots can occur in both sets; this does not establish new-city performance. Generated routes have no Amazon quality label.')
