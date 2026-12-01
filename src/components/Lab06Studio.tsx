import React, {useEffect, useRef, useState} from 'react';
import Editor from '@monaco-editor/react';
import engine from '../../labs/lab06-software-fusion/engine.py?raw';

type Item = {id: string; name: string; module: string; description: string; owner?: string};
type Edge = [string, string];
type Metrics = {accuracy: number; precision: number; recall: number; f1: number; top1: number; pairs: number; tp: number; fp: number; fn: number};
type Training = {
  model: Record<string, unknown>; history: {epoch: number; train: number; validation: number}[];
  settings: {seed: number; epochs: number; learning_rate: number};
  test: Metrics; baseline: Metrics; train_pairs: number; validation_pairs: number;
  split_families: Record<string,string[]>; dataset_sha256: string; weights_changed: number;
  classes: Item[]; responsibilities: Item[]; node_ids: string[];
  scores: {class_id: string; responsibility_id: string; probability: number; overlap: number}[];
  presets: Record<string,Edge[]>;
};
type GraphResult = {
  edges: Edge[]; adjacency: number[][]; laplacian: number[][]; eigenvalues: number[];
  zero_eigenvalues: number; components: string[][]; violations: string[]; passed: boolean; coverage: number; boundary_violations: number; missing_owners: number; unused_classes: number;
};
type Verification = {checks: {name: string; passed: boolean}[]; error: string | null; suite: {design: string; checks: {name: string; passed: boolean}[]; error: string | null}[]};
type Props = {
  source: string; onSourceChange: (source: string) => void; isInstructorPreview?: boolean;
  onOpenReport: () => void; onAttachEvidence: (evidence: string) => void;
  onVerification: (passed: number, total: number) => void; onInvalidateVerification: () => void;
};
const styleInput = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-base';
const primary = 'rounded-lg bg-blue-900 px-4 py-2.5 text-base font-semibold text-white disabled:opacity-50';
const secondary = 'rounded-lg border border-slate-300 bg-white px-4 py-2 text-base font-medium text-slate-800 disabled:opacity-50';
const colors: Record<string,string> = {Reporting:'#2563eb', Maintenance:'#7c3aed', Notifications:'#047857'};
const pct = (value: number) => (100*value).toFixed(1)+'%';

function LossPlot({history}: {history: Training['history']}) {
  const top = Math.max(...history.map(row => Math.max(row.train,row.validation)),0.1)*1.08;
  const last = Math.max(history[history.length-1].epoch,1);
  const points = (field: 'train'|'validation') => history.map(row =>
    (65+row.epoch/last*470)+','+(235-row[field]/top*195)).join(' ');
  return <svg viewBox="0 0 570 295" className="w-full" role="img" aria-label="Measured training and validation cross-entropy by epoch">
    <rect width="570" height="295" fill="white"/>
    {[0,0.5,1].map(t=><g key={t}><line x1="65" x2="535" y1={235-t*195} y2={235-t*195} stroke="#cbd5e1"/><text x="55" y={240-t*195} fontSize="14" textAnchor="end">{(t*top).toFixed(2)}</text></g>)}
    <polyline points={points('train')} fill="none" stroke="#1e3a8a" strokeWidth="3"/>
    <polyline points={points('validation')} fill="none" stroke="#b45309" strokeWidth="3" strokeDasharray="7 4"/>
    <text x="65" y="258" fontSize="14">0</text><text x="535" y="258" fontSize="14" textAnchor="end">{last}</text>
    <text x="275" y="280" fontSize="15">Epoch</text><text x="65" y="22" fontSize="15">Cross-entropy</text>
    <text x="275" y="22" fontSize="14" fill="#1e3a8a">Training</text><text x="380" y="22" fontSize="14" fill="#b45309">Validation</text>
  </svg>;
}
function DesignGraph({training,graph}: {training: Training; graph: GraphResult}) {
  const {classes,responsibilities} = training;
  return <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
    <svg viewBox="0 0 1080 520" className="w-full min-w-[760px]" role="img" aria-label={'Class and responsibility graph with '+graph.edges.length+' assignments'}>
      <title>Campus maintenance design</title>
      <desc>Classes on the left support responsibilities on the right. Red links cross a required module boundary. All twelve nodes remain visible.</desc>
      <text x="25" y="28" fontSize="17" fontWeight="700">Classes</text>
      <text x="765" y="28" fontSize="17" fontWeight="700">Responsibilities</text>
      {graph.edges.map(([c,r])=>{
        const ci = classes.findIndex(item=>item.id===c), ri=responsibilities.findIndex(item=>item.id===r);
        const invalid=classes[ci].module!==responsibilities[ri].module;
        return <line key={c+':'+r} x1="310" y1={72+ci*75} x2="755" y2={72+ri*75}
          stroke={invalid?'#dc2626':colors[classes[ci].module]} strokeWidth={invalid?4:2} opacity={invalid?1:0.55}>
          <title>{classes[ci].name+' supports '+responsibilities[ri].name}</title></line>;
      })}
      {[classes,responsibilities].map((items,side)=>items.map((item,i)=><g key={item.id}>
        <rect x={side===0?20:755} y={47+i*75} width="305" height="51" rx="8" fill="#f8fafc" stroke={colors[item.module]} strokeWidth="2"/>
        <text x={side===0?33:768} y={69+i*75} fontSize="16" fontWeight="600" fill="#0f172a">{item.name}</text>
        <text x={side===0?33:768} y={88+i*75} fontSize="14" fill={colors[item.module]}>{item.module}</text>
      </g>))}
    </svg>
  </div>;
}

export function Lab06Studio({source,onSourceChange,isInstructorPreview,onOpenReport,onAttachEvidence,onVerification,onInvalidateVerification}: Props) {
  const storageKey='aise:lab06:studio:v1:'+(isInstructorPreview?'instructor':'student');
  const [saved] = useState(()=>{
    try { return JSON.parse(localStorage.getItem(storageKey)||'{}'); } catch { return {}; }
  });
  const [seed,setSeed]=useState<number>(saved.seed??17);
  const [epochs,setEpochs]=useState<number>(saved.epochs??250);
  const [rate,setRate]=useState<number>(saved.rate??0.08);
  const [training,setTraining]=useState<Training|null>(saved.training??null);
  const [edges,setEdges]=useState<Edge[]>(saved.edges??[]);
  const [graph,setGraph]=useState<GraphResult|null>(null);
  const [verification,setVerification]=useState<Verification|null>(null);
  const [verifiedSource,setVerifiedSource]=useState('');
  const [verifiedEdges,setVerifiedEdges]=useState('');
  const [runs,setRuns]=useState<any[]>(saved.runs??[]);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const [storageError,setStorageError]=useState(false);
  const [graphBusy,setGraphBusy]=useState(false);
  const [selectedResponsibility,setSelectedResponsibility]=useState('assign');
  const worker=useRef<Worker|null>(null);
  const pending=useRef(new Map<number,{resolve:(v:any)=>void; reject:(e:Error)=>void; timer:ReturnType<typeof setTimeout>}>());
  const serial=useRef(0);
  const inspection=useRef(0);
  const mounted=useRef(true);

  useEffect(()=>{
    try { localStorage.setItem(storageKey,JSON.stringify({seed,epochs,rate,training,edges,runs})); setStorageError(false); }
    catch { setStorageError(true); }
  },[seed,epochs,rate,training,edges,runs,storageKey]);
  const stopWorker=()=>{
    worker.current?.terminate(); worker.current=null;
    for(const item of pending.current.values()) {clearTimeout(item.timer);item.reject(new Error('Python execution stopped.'));}
    pending.current.clear();
  };
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stopWorker();};},[]);
  const request=(data: unknown): Promise<any>=>{
    if(!worker.current) {
      worker.current=new Worker(new URL('../workers/lab06-python.worker.ts',import.meta.url),{type:'module'});
      worker.current.onmessage=(event)=>{
        if(event.data.type==='progress') {if(mounted.current)setStatus(event.data.text);return;}
        const item=pending.current.get(event.data.id);
        if(!item)return;
        clearTimeout(item.timer);pending.current.delete(event.data.id);
        if(event.data.error)item.reject(new Error(event.data.error));else item.resolve(event.data.result);
      };
      worker.current.onerror=(event)=>{setError(event.message||'Python worker could not start.');stopWorker();};
    }
    const id=++serial.current;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{stopWorker();},120000);
      pending.current.set(id,{resolve,reject,timer});
      worker.current!.postMessage({id,engine,request:data});
    });
  };
  useEffect(()=>{onInvalidateVerification();},[source,edges,training]);
  useEffect(()=>{
    if(!training)return;
    const version=++inspection.current;
    setGraphBusy(true);
    const timer=setTimeout(()=>{
      request({action:'inspect',edges}).then(result=>{
        if(mounted.current&&version===inspection.current){setGraph(result);setGraphBusy(false);setStatus("Design updated. Graph checks and spectrum reflect the selected edges.");}
      }).catch(reason=>{if(mounted.current&&version===inspection.current){setError(String(reason));setGraphBusy(false);}});
    },100);
    return()=>clearTimeout(timer);
  },[edges,training]);

  const train=async()=>{
    if(!Number.isInteger(seed)||seed<0||seed>1000000||!Number.isInteger(epochs)||epochs<1||epochs>1000||!Number.isFinite(rate)||rate<0.001||rate>0.3) {
      setError('Use an integer seed from 0 to 1,000,000, 1–1,000 epochs, and learning rate 0.001–0.3.');return;
    }
    setBusy(true);setError('');setVerification(null);
    try {
      const result:Training=await request({action:'train',seed,epochs,learning_rate:rate});
      if(!mounted.current)return;
      setTraining(result);setEdges(result.presets.initial);
      setRuns(previous=>[...previous,{at:new Date().toISOString(),settings:result.settings,test:result.test,baseline:result.baseline,
        first_loss:result.history[0].train,last_loss:result.history.at(-1)!.train,dataset_sha256:result.dataset_sha256}]);
      setStatus('Training finished. Scores and plots come from this run.');
    }catch(reason){if(mounted.current)setError(String(reason));}
    finally{if(mounted.current)setBusy(false);}
  };
  const verify=async()=>{
    if(!training)return;
    setBusy(true);setError('');
    try{
      const result:Verification=await request({action:'verify',training,edges,source});
      if(!mounted.current)return;
      setVerification(result);setVerifiedSource(source);setVerifiedEdges(JSON.stringify(edges));
      const total=result.suite.reduce((sum,item)=>sum+6,0);
      const passed=result.suite.reduce((sum,item)=>sum+item.checks.filter(check=>check.passed).length,0);
      onVerification(passed,total);
      setStatus('Your Python functions were tested on the selected design and four contrasting designs plus empty and duplicate-edge cases.');
    }catch(reason){if(mounted.current)setError(String(reason));}
    finally{if(mounted.current)setBusy(false);}
  };
  const download=()=>{
    const blob=new Blob([JSON.stringify({schema_version:1,training,edges,graph,verification,student_source:source,training_engine:engine,
      verification_current:!!verification&&verifiedSource===source&&verifiedEdges===JSON.stringify(edges),runs},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='MAI5124_Lab06_Experiment.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const attach=()=>{
    if(!training||!graph||graphBusy)return;
    const evidence=[
      'Lab 06 experiment evidence',
      'Training settings: '+JSON.stringify(training.settings),
      'Dataset SHA-256: '+training.dataset_sha256,
      'Training / validation / test pairs: '+training.train_pairs+' / '+training.validation_pairs+' / '+training.test.pairs,
      'First / last training loss: '+training.history[0].train+' / '+training.history.at(-1)!.train,
      'Final validation loss: '+training.history.at(-1)!.validation,
      'Boundary violations / missing owners / unused classes: '+graph.boundary_violations+' / '+graph.missing_owners+' / '+graph.unused_classes,
      'Neural test metrics: '+JSON.stringify(training.test),
      'Overlap baseline test metrics: '+JSON.stringify(training.baseline),
      'Selected design edges: '+JSON.stringify(graph.edges),
      'Coverage: '+graph.coverage+'/6. Connected components: '+graph.components.length,
      'Laplacian eigenvalues: '+JSON.stringify(graph.eigenvalues),
      'Structural and ownership violations: '+JSON.stringify(graph.violations),
      'Student verification current: '+String(!!verification&&verifiedSource===source&&verifiedEdges===JSON.stringify(edges)),
      'Student verification: '+JSON.stringify(verification),
    ].join('\n');
    onAttachEvidence(evidence);
    setStatus("Results were added to the Results section of your report.");
  };
  const verificationCurrent=!!verification&&verifiedSource===source&&verifiedEdges===JSON.stringify(edges);
  const sortedScores=training?.scores.filter(pair=>pair.responsibility_id===selectedResponsibility).sort((a,b)=>b.probability-a.probability)||[];

  return <div className="h-full overflow-y-auto bg-slate-50 text-base text-slate-800">
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-8">
      <header><p className="text-sm font-semibold uppercase tracking-wider text-blue-900">Lab 06 · Software Fusion</p>
        <h2 className="mt-2 text-3xl font-semibold text-slate-950">Campus maintenance architecture</h2>
        <p className="mt-3 max-w-3xl leading-7">Train a compatibility model, inspect its proposed assignments, and check the design against explicit responsibilities and module boundaries. Complete the three Python functions below and attach your results to the report.</p>
      </header>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-xl font-semibold">Train the model</h3>
        <p className="my-3 leading-7">An 8-input, 12-hidden-unit neural network learns from authored synthetic class–responsibility examples. Module labels provide training targets and verification rules; they are excluded from the input features. New application families are held out for testing.</p>
        <div className="flex flex-wrap items-end gap-4">
          <label className="grid gap-1 text-sm">Random seed<input aria-label="Random seed" className={styleInput+' w-32'} type="number" min="0" max="1000000" value={seed} onChange={e=>setSeed(Number(e.target.value))}/></label>
          <label className="grid gap-1 text-sm">Epochs<input aria-label="Epochs" className={styleInput+' w-32'} type="number" min="1" max="1000" value={epochs} onChange={e=>setEpochs(Number(e.target.value))}/></label>
          <label className="grid gap-1 text-sm">Learning rate<input aria-label="Learning rate" className={styleInput+' w-36'} type="number" min="0.001" max="0.3" step="0.01" value={rate} onChange={e=>setRate(Number(e.target.value))}/></label>
          <button type="button" className={primary} disabled={busy||graphBusy} onClick={train}>{busy?'Python is running…':'Train neural model'}</button>
          {busy&&<button className={secondary} onClick={stopWorker}>Stop execution</button>}
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-600" role="status">{status||'The first run downloads Python and NumPy. Subsequent runs reuse the runtime.'}</p>
        {storageError&&<p className="mt-3 text-amber-900">Browser storage is unavailable. Export your experiment before closing this page.</p>}
        {error&&<p role="alert" className="mt-3 whitespace-pre-wrap rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
      </section>
      <details className="rounded-xl border border-slate-200 bg-white p-5"><summary className="cursor-pointer font-semibold">Read the complete training and verification engine</summary><p className="my-3 leading-7">This is the Python source executed by the browser worker, including the dataset generator, gradients and graph checks. The experiment export includes this source and the fitted weights.</p><pre className="max-h-[480px] overflow-auto rounded-lg bg-slate-950 p-4 text-sm leading-6 text-slate-100"><code>{engine}</code></pre></details>
      {training&&<>
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-xl font-semibold">Measured learning curve</h3><LossPlot history={training.history}/>
            <p className="text-sm leading-6">Run settings · seed {training.settings.seed}, {training.settings.epochs} epochs, learning rate {training.settings.learning_rate}. Weight change norm {training.weights_changed.toFixed(4)}. Controls affect the next training run.</p>
            <p className="mt-2 text-sm leading-6">Training loss {training.history[0].train.toFixed(5)} → {training.history.at(-1)!.train.toFixed(5)} · final validation loss {training.history.at(-1)!.validation.toFixed(5)}.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-xl font-semibold">Held-out test results</h3>
            <table className="mt-4 w-full text-left"><caption className="mb-2 text-left text-sm">{training.test.pairs} pairs from {training.split_families.test.join(' and ')} applications</caption><thead><tr className="border-b"><th className="py-2">Metric</th><th>Neural</th><th>Overlap</th></tr></thead>
              <tbody>{(['accuracy','precision','recall','f1','top1'] as const).map(key=><tr key={key} className="border-b"><th className="py-2 font-medium">{key==='top1'?'Top-1 compatibility':key.toUpperCase()}</th><td>{pct(training.test[key])}</td><td>{pct(training.baseline[key])}</td></tr>)}</tbody>
            </table>
            <p className="mt-3 text-sm leading-6">Train {training.train_pairs} pairs · validation {training.validation_pairs}. Positive means the pair belongs to the same authored responsibility group. Top-1 evaluates that compatibility label; the required owner is checked separately.</p>
            <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Dataset and model details</summary><p className="mt-2">Train families: {training.split_families.train.join(', ')}. Validation: {training.split_families.validation.join(', ')}. Template wording is shared across families, which limits generalisation claims.</p><p className="mt-2 break-all">Dataset fingerprint {training.dataset_sha256}</p><p className="mt-2">Features measure token overlap, coverage, cosine similarity, character-trigram overlap, length similarity, shared-token count and exact phrase inclusion. The overlap baseline uses Jaccard ≥ 0.15 for classification.</p></details>
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-xl font-semibold">Compare and edit the design</h3>
          <p className="my-3 leading-7">An edge means a class supports a responsibility. The module colours describe the required ownership boundaries. Runtime API calls between modules are outside this graph.</p>
          <div className="mb-4 flex flex-wrap gap-2">{Object.entries({initial:'Initial design',model:'Neural proposal',trap:'Ownership trap',contract:'Contract-complete design'}).map(([id,label])=><button key={id} className={secondary} disabled={busy} onClick={()=>setEdges(training.presets[id])}>{label}</button>)}</div>
          {graph&&<DesignGraph training={training} graph={graph}/>}
          <p role="status" className="my-3 text-sm text-slate-600">{graphBusy?'Updating graph and Laplacian…':'Every edge edit recalculates the graph, Laplacian and checks in Python.'}</p>
          {graph&&!graphBusy&&<div className={'rounded-lg p-4 '+(graph.passed?'bg-emerald-50 text-emerald-950':'bg-amber-50 text-amber-950')}>
            <p className="font-semibold">Coverage {graph.coverage}/6 · components {graph.components.length} · near-zero eigenvalues {graph.zero_eigenvalues}</p>
            <p className="mt-1">Boundary violations {graph.boundary_violations} · missing owners {graph.missing_owners} · unused classes {graph.unused_classes}</p>
            {graph.violations.length?<ul className="mt-2 list-disc space-y-1 pl-5">{graph.violations.map(item=><li key={item}>{item}</li>)}</ul>:<p className="mt-2">The selected design satisfies the stated structural and ownership contract.</p>}
          </div>}
          <div className="mt-5 overflow-x-auto"><table className="w-full text-left"><caption className="mb-3 text-left font-semibold">Edit class–responsibility assignments</caption><thead><tr><th className="p-2">Class</th>{training.responsibilities.map(r=><th key={r.id} className="p-2 text-sm font-medium">{r.name}</th>)}</tr></thead><tbody>{training.classes.map(c=><tr key={c.id} className="border-t"><th className="p-2 font-medium">{c.name}</th>{training.responsibilities.map(r=><td key={r.id} className="p-3"><input type="checkbox" className="h-5 w-5 accent-blue-900" aria-label={c.name+' supports '+r.name} checked={edges.some(([a,b])=>a===c.id&&b===r.id)} disabled={busy} onChange={event=>setEdges(previous=>event.target.checked?[...previous,[c.id,r.id] as Edge]:previous.filter(([a,b])=>a!==c.id||b!==r.id))}/></td>)}</tr>)}</tbody></table></div>
          <details className="mt-4"><summary className="cursor-pointer font-semibold">Inspect the Laplacian matrix and spectrum</summary>{graph&&<div className="overflow-x-auto"><p className="my-2 text-sm">Rows and columns follow {training.node_ids.join(', ')}. Isolated nodes are retained.</p><table className="text-sm"><tbody>{graph.laplacian.map((row,i)=><tr key={i}><th className="pr-3 text-left">{training.node_ids[i]}</th>{row.map((v,j)=><td className="px-2 py-1 font-mono" key={j}>{v}</td>)}</tr>)}</tbody></table><p className="mt-3 break-words text-sm">Eigenvalues {graph.eigenvalues.map(v=>v.toFixed(5)).join(', ')}</p></div>}</details>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-xl font-semibold">Inspect the learned ranking</h3><label className="mt-3 flex flex-wrap items-center gap-3">Responsibility<select className={styleInput} value={selectedResponsibility} onChange={e=>setSelectedResponsibility(e.target.value)}>{training.responsibilities.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <table className="mt-4 w-full text-left"><thead><tr className="border-b"><th className="py-2">Candidate class</th><th>Learned score</th><th>Word overlap</th></tr></thead><tbody>{sortedScores.map(pair=><tr key={pair.class_id} className="border-b"><td className="py-2">{training.classes.find(c=>c.id===pair.class_id)!.name}</td><td>{pair.probability.toFixed(4)}</td><td>{pair.overlap.toFixed(4)}</td></tr>)}</tbody></table>
        </section>
      </>}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="p-5"><h3 className="text-xl font-semibold">Complete student_design.py</h3>
          <p className="my-3 leading-7">Implement the adjacency matrix, Laplacian and verifier. The graph inspector above is a supplied worked tool. This check executes your editable Python and compares it with independently calculated results on contrasting designs.</p>
          <button className={primary} disabled={busy||graphBusy||!training} onClick={verify}>Run my Python verification</button>
          {!training&&<p className="mt-2 text-sm">Train once to load the case study and enable verification.</p>}
        </div>
        <div className="h-[420px]"><Editor height="100%" language="python" theme="vs-dark" value={source} onChange={value=>onSourceChange(value||'')} options={{fontSize:15,minimap:{enabled:false},wordWrap:'on',scrollBeyondLastLine:false,automaticLayout:true}}/></div>
        {verification&&<div className="space-y-2 p-5">
          {!verificationCurrent&&<p className="rounded bg-amber-50 p-3">Code or edges changed after verification. Run verification again.</p>}
          {verification.error&&<p className="whitespace-pre-wrap text-red-800" role="alert">{verification.error}</p>}
          {verification.checks.map(item=><p key={item.name}>{item.passed?'PASS':'FAIL'} · {item.name}</p>)}
          <details><summary className="cursor-pointer font-semibold">Checks on six design cases</summary>{verification.suite.map(item=><p key={item.design} className="my-2">{item.design} · {item.checks.filter(check=>check.passed).length}/6 passed {item.error&&' · '+item.error}</p>)}</details>
        </div>}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-xl font-semibold">Preserve your experiment</h3>
        <p className="my-3 leading-7">Export the full experiment, including trained weights, measured loss, scores, selected edges, source code and verification results. Attach a numerical snapshot to Results and explain your decisions in the normal Report tab.</p>
        <div className="flex flex-wrap gap-3"><button className={secondary} disabled={!training||!graph||graphBusy||busy} onClick={download}>Export experiment JSON</button><button className={primary} disabled={!training||!graph||graphBusy||busy} onClick={attach}>Attach results to report</button><button className={secondary} onClick={onOpenReport}>Open report</button></div>
        {runs.length>0&&<details className="mt-4"><summary className="cursor-pointer font-semibold">Training run history ({runs.length})</summary><div className="overflow-x-auto"><table className="mt-3 w-full text-left text-sm"><thead><tr><th>Seed</th><th>Epochs</th><th>Rate</th><th>Initial loss</th><th>Final loss</th><th>Test F1</th></tr></thead><tbody>{runs.map((run,i)=><tr className="border-t" key={i}><td className="py-2">{run.settings.seed}</td><td>{run.settings.epochs}</td><td>{run.settings.learning_rate}</td><td>{run.first_loss.toFixed(4)}</td><td>{run.last_loss.toFixed(4)}</td><td>{pct(run.test.f1)}</td></tr>)}</tbody></table></div></details>}
      </section>
    </div>
  </div>;
}
