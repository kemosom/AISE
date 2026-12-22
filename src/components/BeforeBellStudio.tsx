import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {LearningCurve,SelectionBars,BudgetCurve} from './LabExperimentCharts';
import {ReleaseInvestigation,releaseDefaults} from './ReleaseInvestigation';
import initialRelease from '../../labs/lab09-11-before-the-bell/starter/release_review.py?raw';
import releaseSolution from '../../labs/lab09-11-before-the-bell/solutions/release_review.py?raw';
import orderTrace from '../../labs/lab09-11-before-the-bell/data/order-review.json';
import {TrainingRunHistory} from './TrainingRunHistory';
import {GitBranch,Play,RotateCcw,Terminal} from 'lucide-react';
import engine from '../../labs/lab09-11-before-the-bell/engine.py?raw';
import trainCSV from '../../labs/lab09-11-before-the-bell/data/poi-2.5.csv?raw';
import testCSV from '../../labs/lab09-11-before-the-bell/data/poi-3.0.csv?raw';
import initialGuard from '../../labs/lab09-11-before-the-bell/starter/order_guard.py?raw';
import initialGuardTests from '../../labs/lab09-11-before-the-bell/starter/test_order_guard.py?raw';
import initialPolicy from '../../labs/lab09-11-before-the-bell/starter/review_policy.py?raw';
import initialPolicyTests from '../../labs/lab09-11-before-the-bell/starter/test_review_policy.py?raw';
import initialAudit from '../../labs/lab09-11-before-the-bell/starter/exposure_check.py?raw';
import theoryNotes from '../../labs/lab09-11-before-the-bell/theory.md?raw';
import riskNotes from '../../labs/lab09-11-before-the-bell/risk-theory.md?raw';
import {CodeQuestionInsert} from './CodeQuestionInsert';
import {compareTrainingRuns,trainingTime} from '../lib/training-results';
import policySolution from '../../labs/lab09-11-before-the-bell/solutions/review_policy.py?raw';
import policyTestSolution from '../../labs/lab09-11-before-the-bell/solutions/test_review_policy_complete.py?raw';
import auditSolution from '../../labs/lab09-11-before-the-bell/solutions/exposure_check.py?raw';
import guardSolution from '../../labs/lab09-11-before-the-bell/solutions/order_guard_complete.py?raw';
import guardTestSolution from '../../labs/lab09-11-before-the-bell/solutions/test_order_guard_complete.py?raw';
import './before-bell.css';

type LabMode='risk'|'debugging';
const defaults={epochs:250,seed:17,budget:20,features:'all',train_percent:80};
const engineVersion=Number(engine.match(/^VERSION = (\d+)/m)?.[1]||0);
const pct=(n:number)=>(100*n).toFixed(1)+'%';
const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
function TaskTitle({number,title,children,taskId}:{number:number;title:string;children:React.ReactNode;taskId?:string}){
  return <section className="bell-task-heading" data-lab-task={taskId}><h2>{number}. {title}</h2>{children}</section>;
}
function TheoryNotes({mode}:{mode:LabMode}){
  const inline=(text:string)=>text.split(/(\[[^\]]+\]\([^)]+\)|`[^`]+`)/g).filter(Boolean).map((token,i)=>{
    const link=token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    return link?<a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>:token.startsWith('`')?<code key={i}>{token.slice(1,-1)}</code>:<React.Fragment key={i}>{token}</React.Fragment>;
  });
  return <div className="bell-theory-notes">{(mode==='risk'?riskNotes:theoryNotes).split(/\n\n+/).map((block,i)=>block.startsWith('## ')?<h3 key={i}>{block.slice(3)}</h3>:block.startsWith('# ')?null:<p key={i}>{inline(block)}</p>)}</div>;
}
export function BeforeBellBriefing({onBegin,mode}:{onBegin:()=>void;mode:LabMode}){
  return <div className="bell bell-intro bell-linear" data-labsheet-print-root>
    <div className="bell-case-cover"><p className="bell-eyebrow">{mode==='risk'?'LAB 09 · APACHE POI':'LABS 10 + 11 · KNIGHT CAPITAL'}</p><h1>{mode==='risk'?'Choose what to test.':'Find the fault. Fix the code.'}</h1><p className="bell-deck">{mode==='risk'?'Write Python that helps a team decide where to spend its testing time.':'Investigate the spreadsheet, repair the guards, and build a batch-order controller.'}</p><button className="bell-btn bell-btn-lime" onClick={onBegin}>Open the coding task <Play size={17}/></button></div>
    <div className="bell-intro-content"><section className="bell-card"><TheoryNotes mode={mode}/></section></div>
  </div>;
}
function Checks({result}:{result:any}){
  if(!result)return null;
  const failed=result.checks.filter((c:any)=>!c.passed);
  return <section className="bell-card"><h3>Code checks: {result.passed}/{result.total}</h3>
    {failed.length?failed.slice(0,6).map((c:any)=><div className="bell-failure" key={c.name}><b>{c.name}</b>{c.error?<pre>{c.error}</pre>:<p>Expected <code>{JSON.stringify(c.expected)}</code><br/>Your code returned <code>{JSON.stringify(c.actual)}</code></p>}</div>):<p className="bell-success">All examples passed.</p>}
    <details><summary>Show every check</summary>{result.checks.map((c:any)=><div className="bell-check-row" key={c.name}><span className={c.passed?'pass':'fail'}>{c.passed?'PASS':'FAIL'}</span><span>{c.name}</span></div>)}</details>
  </section>;
}
function CodeEditor({value,onChange,label}:{value:string;onChange:(v:string)=>void;label:string}){
  const gutter=useRef<HTMLPreElement>(null);
  return <div className="bell-editor"><div className="bell-editor-title"><Terminal size={16}/><span>{label}</span><span>PYTHON</span></div><div className="bell-editor-body"><pre aria-hidden="true" ref={gutter}>{value.split('\n').map((_,i)=>i+1).join('\n')}</pre><textarea spellCheck={false} aria-label={label} value={value} onChange={e=>onChange(e.target.value)} onScroll={e=>{if(gutter.current)gutter.current.scrollTop=e.currentTarget.scrollTop;}} onKeyDown={e=>{if(e.key==='Tab'){e.preventDefault();const el=e.currentTarget,start=el.selectionStart,end=el.selectionEnd;onChange(value.slice(0,start)+'    '+value.slice(end));requestAnimationFrame(()=>{el.selectionStart=el.selectionEnd=start+4;});}}}/></div></div>;
}

type Props={visible?:boolean;requestedTask?:string|null;trainingTarget?:HTMLDivElement|null;selectionTarget?:HTMLDivElement|null;mode:LabMode;source:string;tests:string;auditSource:string;releaseSource?:string;onReleaseChange?:(v:string)=>void;onSourceChange:(v:string)=>void;onTestsChange:(v:string)=>void;onAuditChange:(v:string)=>void;onReplaceFiles:(source:string,tests:string,audit?:string,release?:string)=>void;onAttachEvidence:(v:string)=>void;onOpenReport:()=>void;onVerification:(passed:number,total:number)=>void;onInvalidate:()=>void;isInstructorPreview?:boolean};

export function BeforeBellStudio({visible=true,requestedTask,trainingTarget,selectionTarget,mode,source,tests,auditSource,releaseSource=initialRelease,onReleaseChange,onSourceChange,onTestsChange,onAuditChange,onReplaceFiles,onAttachEvidence,onOpenReport,onVerification,onInvalidate,isInstructorPreview}:Props){
  const risk=mode==='risk';
  const initialSource=risk?initialPolicy:initialGuard;
  const initialTests=risk?initialPolicyTests:initialGuardTests;
  const key='aise:before-bell:v1:'+(isInstructorPreview?'instructor':'student')+':'+mode;
  const [saved]=useState<any>(()=>{try{return JSON.parse(localStorage.getItem(key)||'{}');}catch{return {};}});
  const [settings,setSettings]=useState({...defaults,...saved.settings,budget:[5,10,20,30,40,50].includes(saved.settings?.budget)?saved.settings.budget:20});
  const [formulas,setFormulas]=useState<Record<string,string>>(saved.formulas||{});
  const [model,setModel]=useState<any>(null);
  const [savedModel,setSavedModel]=useState<any>(saved.model||null);
  const [modelOrigin,setModelOrigin]=useState<'trained'|'restored'|null>(null);
  const [trainingRuns,setTrainingRuns]=useState<number>(saved.trainingRuns||saved.model?.run_number||0);
  const [training,setTraining]=useState(false);
  const [review,setReview]=useState<any>(saved.review||null);
  const [budgetStudy,setBudgetStudy]=useState<any>(saved.budgetStudy||null);
  const [lastAction,setLastAction]=useState('');
  const studioRoot=useRef<HTMLDivElement>(null);
  const [audit,setAudit]=useState<any>(saved.audit||null);
  const [book,setBook]=useState<any>(saved.book||null);
  const [debug,setDebug]=useState<any>(saved.debug||null);
  const [investigation,setInvestigation]=useState<any>(saved.investigation||null);
  const [releaseOptions,setReleaseOptions]=useState({...releaseDefaults,...saved.releaseOptions});
  const [extra,setExtra]=useState<any>(saved.extra||null);
  const [runs,setRuns]=useState<any[]>((saved.runs||[]).filter((r:any)=>risk?['train','review','review_sweep','student_tests'].includes(r.action):r.action!=='train'&&r.action!=='review'));
  const [selectedCell,setSelectedCell]=useState('E5');
  const [formulaDraft,setFormulaDraft]=useState('');
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const [storageError,setStorageError]=useState(false);
  const [backup,setBackup]=useState<any>(null);
  const worker=useRef<Worker|null>(null);
  const pending=useRef(new Map<number,{resolve:(v:any)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>());
  const serial=useRef(0);
  const snapshot={settings,formulas,model:savedModel,trainingRuns,review,budgetStudy,audit,book,debug,extra,runs,investigation,releaseOptions};
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(snapshot));setStorageError(false);}catch{setStorageError(true);}},[settings,formulas,savedModel,trainingRuns,review,budgetStudy,audit,book,debug,extra,runs,investigation,releaseOptions,key]);
  useEffect(()=>{setFormulaDraft(book?.cells[selectedCell]||'');},[selectedCell,book]);
  useEffect(()=>()=>{worker.current?.terminate();for(const p of pending.current.values()){clearTimeout(p.timer);p.reject(new Error('The coding page was closed.'));}pending.current.clear();},[]);
  useEffect(()=>{
    if(!visible||!requestedTask)return;
    const target=Array.from(studioRoot.current?.querySelectorAll<HTMLElement>('[data-lab-task]')||[]).find(node=>node.dataset.labTask===requestedTask);
    target?.scrollIntoView({block:'start'});
  },[visible,requestedTask]);
  const currentModel=model?.engine_version===engineVersion&&['features','seed','epochs','train_percent'].every(k=>model.settings[k]===settings[k]);
  const budget=model?Math.floor(model.rows.reduce((n:number,r:any)=>n+r.loc,0)*settings.budget/100):0;
  const currentReview=review?.engine_version===engineVersion&&review.input_source===source&&review.input_model_id===model?.run_id&&review.input_budget===budget&&currentModel;
  const currentStudy=budgetStudy?.engine_version===engineVersion&&budgetStudy.input_source===source&&budgetStudy.input_model_id===model?.run_id&&currentModel;
  const checkedSource=review?.engine_version===engineVersion&&review.input_source===source&&review.passed===review.total;
  const currentAudit=audit?.engine_version===engineVersion&&audit.input_source===auditSource&&audit.input_formulas===JSON.stringify(formulas);
  const currentDebug=debug?.engine_version===engineVersion&&debug.input_source===source;
  const currentInvestigation=investigation?.revision===1&&investigation.input_source===source&&investigation.input_release_source===releaseSource&&investigation.input_formulas===JSON.stringify(formulas)&&investigation.input_options===JSON.stringify(releaseOptions);
  const currentExtra=extra?.engine_version===engineVersion&&extra.input_source===source&&extra.input_tests===tests;
  useEffect(()=>{
    if(risk){
      if(!currentReview){onInvalidate();return;}
      onVerification(review.passed+(currentExtra?extra.candidate.passed:0),review.total+(currentExtra?extra.candidate.total:3));
    }else{
      if(!currentAudit&&!currentDebug){onInvalidate();return;}
      onVerification((currentAudit?audit.passed+book.passed:0)+(currentDebug?debug.passed+debug.generated_passed:0)+(currentExtra?extra.candidate.passed:0)+(currentInvestigation?investigation.passed:0),11+17+19+65+16+(currentExtra?extra.candidate.total:4));
    }
  },[mode,source,tests,auditSource,review,audit,book,debug,extra,model,settings,formulas,investigation,releaseSource,releaseOptions]);
  const call=(request:any)=>new Promise<any>((resolve,reject)=>{
    if(!worker.current){
      const w=new Worker(new URL('../workers/before-bell.worker.ts',import.meta.url),{type:'module'});
      w.onmessage=e=>{const m=e.data;if(m.type==='progress'){setStatus(m.text);return;}const p=pending.current.get(m.id);if(!p)return;clearTimeout(p.timer);pending.current.delete(m.id);m.error?p.reject(new Error(m.error)):p.resolve(m.result);};
      w.onerror=()=>{for(const p of pending.current.values()){clearTimeout(p.timer);p.reject(new Error('Python could not start. Check your connection and run again.'));}pending.current.clear();w.terminate();worker.current=null;};
      worker.current=w;
    }
    const id=++serial.current;
    const timer=setTimeout(()=>{worker.current?.terminate();worker.current=null;pending.current.delete(id);reject(new Error('Your code took too long. Check that each loop can finish.'));},120000);
    pending.current.set(id,{resolve,reject,timer});worker.current.postMessage({id,engine,request});
  });
  const run=async(action:string)=>{
    if(busy)return;
    setLastAction(action);
    if(action==='train'&&(!Number.isInteger(settings.epochs)||settings.epochs<10||settings.epochs>1000||!Number.isSafeInteger(settings.seed))){setError('Use a whole number from 10 to 1000 for training rounds, and a whole number for the seed.');return;}
    const started=performance.now();
    const previousModel=savedModel;
    setBusy(true);setError('');setStatus(action==='train'?'Training the model…':'Running your Python…');
    if(action==='train'){setTraining(true);setModel(null);setModelOrigin(null);}
    const request:any=action==='train'?{action,...settings,train_csv:trainCSV,test_csv:testCSV}:
      action==='review'?{action,source,...(currentModel?{rows:model.rows,budget}: {})}:
      action==='review_sweep'?{action,source,rows:currentModel?model.rows:[]}:
      action==='audit'?{action,source:auditSource,formulas}:
      action==='investigate_release'?{action,source,review_source:releaseSource,diagnosis_source:initialGuard,formulas,options:releaseOptions,orders:orderTrace.orders}:
      action==='debug'?{action,source}:
      {action,source,tests,baseline_source:initialSource,module_name:risk?'review_policy':'order_guard',minimum_tests:risk?3:4};
    try{
      const r=await call(request);
      const record={...r,run_id:'LAB-'+Date.now(),input_source:request.source,input_tests:request.tests,input_formulas:action==='audit'?JSON.stringify(formulas):undefined,input_model_id:['review','review_sweep'].includes(action)?model?.run_id:undefined,input_budget:action==='review'?budget:undefined};
      if(action==='train'){
        Object.assign(record,{run_number:trainingRuns+1,duration_ms:performance.now()-started,comparison:compareTrainingRuns(previousModel,record)});
        setTrainingRuns(trainingRuns+1);setModel(record);setSavedModel(record);setModelOrigin('trained');
      }
      if(action==='review')setReview(record);
      if(action==='review_sweep')setBudgetStudy(record);
      if(action==='audit'){setAudit(record);setBook(r.workbook);}
      if(action==='debug')setDebug(record);
      if(action==='student_tests')setExtra(record);
      if(action==='investigate_release'){Object.assign(record,{input_release_source:releaseSource,input_formulas:JSON.stringify(formulas),input_options:JSON.stringify(releaseOptions)});setInvestigation(record);}
      const compact={action:r.action,engine_version:r.engine_version,run_id:record.run_id,completed_at:r.completed_at,source_sha256:r.source_sha256,formula_sha256:r.formula_sha256,passed:r.passed,total:r.total,budget:r.budget,comparisons:r.comparisons?.map(({selected,...c}:any)=>c),audit:r.audit,reported_total:r.workbook?.values.F11,guard_passed:r.generated_passed,guard_total:r.generated_total,tests_sha256:r.tests_sha256,settings:r.settings,metrics:r.metrics,run_number:record.run_number,train_count:r.train_count,validation_count:r.validation_count,training_loss:r.history?.at(-1)?.train,validation_loss:r.history?.at(-1)?.validation,points:r.points,review_sha256:r.review_sha256,orders_sha256:r.orders_sha256,release_summary:r.replay?{accepted:r.accepted,blocked:r.blocked,unsafe:r.unsafe_accepted,options:r.options}:undefined};
      setRuns(previous=>[...previous,compact].slice(-15));
      setStatus(action==='train'?`Training run ${record.run_number} finished. ${record.comparison?.changed===0?'The scores match the previous run.':'Read the scores below.'}`:'Run finished.');
    }catch(e){setError(e instanceof Error?e.message:String(e));setStatus('');}
    finally{setBusy(false);if(action==='train')setTraining(false);}
  };
  const editSource=(v:string)=>{onSourceChange(v);onInvalidate();setStatus('');};
  const reset=()=>{
    setBackup({source,tests,auditSource,releaseSource,...snapshot,activeModel:model,modelOrigin});onReplaceFiles(initialSource,initialTests,risk?undefined:initialAudit,risk?undefined:initialRelease);
    setSettings(defaults);setFormulas({});setModel(null);setSavedModel(null);setModelOrigin(null);setTrainingRuns(0);setReview(null);setBudgetStudy(null);setAudit(null);setBook(null);setDebug(null);setExtra(null);setRuns([]);setInvestigation(null);setReleaseOptions(releaseDefaults);setError('');setStatus('Starter code restored. Your report is kept.');onInvalidate();
  };
  const undo=()=>{
    if(!backup)return;onReplaceFiles(backup.source,backup.tests,backup.auditSource,backup.releaseSource);setSettings(backup.settings);setFormulas(backup.formulas);setModel(backup.activeModel);setSavedModel(backup.model);setTrainingRuns(backup.trainingRuns||0);setModelOrigin(backup.modelOrigin);setReview(backup.review);setBudgetStudy(backup.budgetStudy||null);setAudit(backup.audit);setBook(backup.book);setDebug(backup.debug);setExtra(backup.extra);setRuns(backup.runs);setInvestigation(backup.investigation||null);setReleaseOptions(backup.releaseOptions||releaseDefaults);setBackup(null);onInvalidate();setStatus('Previous code restored.');
  };
  const restoreTraining=()=>{
    if(!savedModel||busy)return;
    setSettings((previous:typeof defaults)=>({...previous,features:savedModel.settings.features,epochs:savedModel.settings.epochs,seed:savedModel.settings.seed,train_percent:savedModel.settings.train_percent??80}));
    setModel(savedModel);setModelOrigin('restored');setStatus('Earlier training result restored. This did not run training again.');
  };
  const clearTraining=()=>{
    setModel(null);setSavedModel(null);setModelOrigin(null);setReview(null);setBudgetStudy(null);setTrainingRuns(0);setRuns(previous=>previous.filter(r=>!['train','review','review_sweep'].includes(r.action)));onInvalidate();
    setError('');setStatus('Training results cleared. Your Python code and report are kept.');
  };
  const attach=()=>{
    const lines=[risk?'Lab 9: Apache POI':'Labs 10 + 11: Before the Bell'];
    if(risk){
      if(currentModel)lines.push(`Model ${model.run_id}, finished ${model.completed_at}, ${model.settings.epochs} rounds, seed ${model.settings.seed}, ${model.settings.train_percent??80}% training share: ${model.train_count} training rows, ${model.validation_count} validation rows, ${model.test_count} later-release rows. Accuracy ${pct(model.metrics.accuracy)}; recall ${pct(model.metrics.recall)}. Data ${model.data_sha256}.`);
      if(currentReview){lines.push(`My code ${review.run_id}: ${review.passed}/${review.total} checks. Source ${review.source_sha256}. Budget ${review.input_budget} lines.`);for(const c of review.comparisons||[])lines.push(`${c.strategy}: ${c.classes.toFixed(0)} classes, ${c.used.toFixed(0)} lines, ${c.found.toFixed(2)} historically defective classes covered.`);}
      lines.push('Historical defect labels are used to evaluate the selection only. The experiment does not execute Apache POI tests.');
    }else{
      if(currentAudit)lines.push(`Checker ${audit.run_id}: ${audit.passed}/${audit.total} checks. My total ${audit.audit?.total??'not yet correct'}, reported total ${book.values.F11}, limit ${book.limit}. Wrong rows ${JSON.stringify(audit.audit?.wrong_rows??[])}. Source ${audit.source_sha256}; formulas ${audit.formula_sha256}.`);
      if(currentInvestigation)lines.push(`Release review ${investigation.run_id}: ${investigation.passed}/${investigation.total} checks. Guard ${investigation.source_sha256}; review ${investigation.review_sha256}; formulas ${investigation.formula_sha256}; trace ${investigation.orders_sha256??'not replayed'}. Options ${JSON.stringify(investigation.options)}. Accepted ${investigation.accepted??'not replayed'}, blocked ${investigation.blocked??'not replayed'}, accepted above independent limit ${investigation.unsafe_accepted??'not replayed'}.`);
      if(currentDebug)lines.push(`Guard ${debug.run_id}: ${debug.passed}/${debug.total} fixed examples and ${debug.generated_passed}/${debug.generated_total} extra examples passed. Source ${debug.source_sha256}.`);
    }
    if(currentExtra)lines.push(`My tests ${extra.run_id}: current code ${extra.candidate.passed}/${extra.candidate.total}; original code ${extra.baseline.passed}/${extra.baseline.total}. Tests ${extra.tests_sha256}.`);
    if(risk&&currentStudy)for(const point of budgetStudy.points)for(const method of point.comparisons)lines.push(`Budget study ${point.percent}% (${point.budget} lines): ${method.strategy}, ${method.found.toFixed(2)} defective classes covered, ${method.used.toFixed(0)} lines used. Source ${budgetStudy.source_sha256}.`);
    if(!risk)for(const r of runs.filter(r=>r.action==='investigate_release'&&r.release_summary).slice(-8))lines.push(`Replay history ${r.run_id}: ${JSON.stringify(r.release_summary)}. Guard ${r.source_sha256}; review ${r.review_sha256}; trace ${r.orders_sha256}.`);
    lines.push('Run comparison:');
    for(const r of runs.filter(r=>risk?r.action==='review':r.action==='audit'||r.action==='debug').slice(-6)){
      const plan=r.comparisons?.[0];
      lines.push(`${r.run_id}: ${r.action}, ${r.passed}/${r.total} checks${r.budget!==undefined?', budget '+r.budget:''}${plan?', selected '+plan.classes+' classes using '+plan.used+' lines; '+plan.found+' historically defective classes covered':''}${r.reported_total!==undefined?', spreadsheet '+r.reported_total:''}${r.audit?', Python total '+r.audit.total:''}${r.guard_total!==undefined?', extra inputs '+r.guard_passed+'/'+r.guard_total:''}. Code ${r.source_sha256}.`);
    }
    onAttachEvidence(lines.join('\n'));setStatus('Results and current code added to your report.');
  };
  const aiPrompt=risk?`Help me complete review_priority and choose_classes. Explain why a high defect score alone can be a poor choice under a line budget. Give a small example to check my code. Do not use the recorded defect label.\n${source}`:`Help me explain one failed check before changing this Python. Propose a small repair and a test that would catch the same mistake.\n${source}\nFailed examples: ${JSON.stringify(debug?.results.filter((r:any)=>!r.passed)||[])}`;
  const copyPrompt=async()=>{try{await navigator.clipboard.writeText(aiPrompt);setStatus('Prompt copied.');}catch{setError('Select and copy the prompt text below.');}};
  const trainingPanel=(<>
  <section className="bell-card" aria-label="Training controls"><h3>Experiment settings</h3><p>Change one setting at a time and click Train model. The graphs show the values calculated in that run.</p>
    <div className="bell-experiment-settings">
      <label>Training rounds<input aria-label="Training rounds" type="number" min="10" max="1000" disabled={busy} value={settings.epochs} onChange={e=>setSettings({...settings,epochs:Number(e.target.value)})}/><small>How many times the model updates its weights. Compare 30 with 250.</small></label>
      <label>Code measurements<select aria-label="Code measurements" disabled={busy} value={settings.features} onChange={e=>setSettings({...settings,features:e.target.value})}><option value="all">Size, complexity and connections</option><option value="size">Size only</option></select><small>Choose what information the model can use.</small></label>
      <label>Training data share<select aria-label="Training data share" disabled={busy} value={settings.train_percent} onChange={e=>setSettings({...settings,train_percent:Number(e.target.value)})}><option value={60}>60% training / 40% validation</option><option value={80}>80% training / 20% validation</option></select><small>Use part of the older release to learn and the rest to check learning.</small></label>
      <label>Random seed<input aria-label="Random seed" type="number" disabled={busy} value={settings.seed} onChange={e=>setSettings({...settings,seed:Number(e.target.value)})}/><small>Keep 17 when comparing rounds. Changing it chooses a different split.</small></label>
    </div>
    <div className="bell-actions"><button className="bell-btn" disabled={busy} aria-busy={training} onClick={()=>run('train')}><Play size={16}/>{training?'Training…':'Train model'}</button>{(model||savedModel)&&<button className="bell-btn bell-btn-outline" disabled={busy} onClick={clearTraining}>Clear training results</button>}</div>
    {trainingTarget&&lastAction==='train'&&error&&<div className="bell-alert bell-alert-error" role="alert">{error}</div>}
    {training&&<p className="bell-note" role="status">Training run {trainingRuns+1} is running. Python is calculating the model and its scores.</p>}
    {!model&&!savedModel&&!training&&<p className="bell-small">Train the model to draw the learning graph. No result has been opened.</p>}
    {!model&&savedModel&&!training&&<div className="bell-saved-training">{savedModel.engine_version===engineVersion?<><p>An earlier training result is saved. It finished at {trainingTime(savedModel.completed_at)}. Choose it to resume, or train again for a new run.</p><button className="bell-btn bell-btn-outline" disabled={busy} onClick={restoreTraining}>Use saved training result</button></>:<p>A result from an older version of the lab is saved. Click Train model to use the new experiment settings.</p>}</div>}
  </section>
  {model&&<section className="bell-card" aria-label="Training result" data-testid="training-result">
    {!currentModel&&<p className="bell-alert">Settings changed. Train again to update the graphs and scores.</p>}
    <h3>Learning curve</h3><p className="bell-training-record" data-testid="training-record"><b>{modelOrigin==='restored'?'Saved training result':`Training run ${model.run_number}`}</b> · Finished {trainingTime(model.completed_at)}{model.duration_ms!==undefined?` · Completed in ${(model.duration_ms/1000).toFixed(2)} seconds`:''}<br/>{model.settings.epochs} rounds · Seed {model.settings.seed} · {model.settings.train_percent??80}% training share · {model.settings.features==='size'?'Size only':'All measurements'}</p>
    <p>Lower error means closer predictions. Training uses the examples that update the model; validation uses examples kept aside. The dotted purple line, when present, is the previous run's validation error.</p>
    <LearningCurve history={model.history} previous={model.comparison?.previous_history}/>
    <div className="bell-experiment-metrics"><div><span>Training error</span><b>{model.history.at(-1).train.toFixed(3)}</b></div><div><span>Validation error</span><b>{model.history.at(-1).validation.toFixed(3)}</b></div><div><span>Later-release accuracy</span><b>{pct(model.metrics.accuracy)}</b></div></div>
    <p className="bell-small">{model.train_count} classes used for training · {model.validation_count} for validation · {model.test_count} later-release classes for evaluation. Changing the training share or seed also changes the validation examples.</p>
    {modelOrigin==='restored'&&<p className="bell-note">This is a saved result. Click Train model to run training again.</p>}
    {modelOrigin==='trained'&&model.comparison&&<p className="bell-note" data-testid="training-comparison">{model.comparison.changed===0?'The compared scores match the earlier run. Identical data and training settings should reproduce the scores.':`Scores changed for ${model.comparison.changed} of ${model.comparison.compared} classes compared with the previous run.`}</p>}
    <h3>Read the model's scores</h3><p>These are the first five of {model.test_count} classes. Your Python receives all {model.test_count} rows. The name identifies a class, loc is its number of lines, and p is its predicted defect score between 0 and 1.</p>
    <div className="bell-table-scroll"><table data-testid="model-score-table"><thead><tr><th>Class name (name)</th><th>Lines (loc)</th>{model.comparison&&<th>Previous score</th>}<th>Current score (p)</th></tr></thead><tbody>{model.rows.slice(0,5).map((r:any)=><tr key={r.name}><td className="bell-code-text">{r.name}</td><td>{r.loc}</td>{model.comparison&&<td>{model.comparison.examples.find((e:any)=>e.name===r.name)?.previous?.toFixed(4)??'n/a'}</td>}<td>{r.p.toFixed(4)}</td></tr>)}</tbody></table></div>
    <TrainingRunHistory runs={runs}/>
  </section>}
</>);
  const selectionPanel=(<>
        <div className="bell-actions"><label className="bell-budget-label">Review budget<select aria-label="Review budget" disabled={busy} value={settings.budget} onChange={e=>{setSettings({...settings,budget:Number(e.target.value)});setStatus('');}}><option value={5}>5% of lines</option><option value={10}>10% of lines</option><option value={20}>20% of lines</option><option value={30}>30% of lines</option><option value={40}>40% of lines</option><option value={50}>50% of lines</option></select></label><button className="bell-btn" disabled={busy} onClick={()=>run('review')}>Run my selection code</button><CodeQuestionInsert kind="review" filename="review_policy.py" source={source} solution={policySolution} onInsert={editSource} disabled={busy} storageKey={key+':code-question:review'}/></div>
        {review&&!currentReview&&<p className="bell-alert">Run again to check the current code, model and budget.</p>}<Checks result={review}/>
        {currentReview&&review.selection&&<section className="bell-card"><h3>Your plan on the POI data</h3><SelectionBars comparisons={review.comparisons} total={model.test_positive}/><p>Your code selected {review.selection.classes} classes using {review.selection.used.toLocaleString()} of {budget.toLocaleString()} available lines. All methods below use the same line budget. Smallest classes first chooses short classes before long ones. Random order tries 200 shuffled orders and shows their average. Compare these with the plan produced by your Python.</p><div className="bell-table-scroll"><table><thead><tr><th>Selection method</th><th>Classes selected</th><th>Lines used</th><th>Defective classes covered</th></tr></thead><tbody>{review.comparisons.map((c:any)=><tr key={c.strategy}><td>{c.strategy}</td><td>{c.classes.toFixed(0)}</td><td>{c.used.toFixed(0)}</td><td>{c.found.toFixed(2)}</td></tr>)}</tbody></table></div><p className="bell-small">Classes selected counts the components in the review list. Lines used is their total size. Defective classes covered counts how many selected classes have a defect recorded in the historical data. A class with several recorded defects still counts as one defective class. Your code receives only names, sizes and model scores; the recorded defects are checked afterwards to judge the plan. The code checks and this comparison answer different questions: whether your functions follow the rules, and whether their selection is useful.</p><details><summary>Show selected classes</summary><div className="bell-table-scroll"><table><thead><tr><th>Class</th><th>Lines</th><th>Model score</th></tr></thead><tbody>{review.selection.selected.map((r:any)=><tr key={r.name}><td className="bell-code-text">{r.name}</td><td>{r.loc}</td><td>{r.p.toFixed(4)}</td></tr>)}</tbody></table></div></details></section>}

  <section className="bell-card"><h3>Compare review budgets</h3><p>Run your current selection code at 10%, 20% and 30% without retraining the model. Each point comes from a separate call to your Python using the same model scores.</p><button className="bell-btn bell-btn-outline" disabled={busy||!currentModel||!checkedSource} onClick={()=>run('review_sweep')}>Compare 10%, 20% and 30%</button>
  {busy&&lastAction==='review_sweep'&&<p className="bell-note" role="status">Running your Python at three budgets…</p>}
  {!checkedSource&&<p className="bell-small">First complete your functions and pass Run my selection code.</p>}
  {selectionTarget&&lastAction!=='train'&&error&&<div className="bell-alert bell-alert-error" role="alert">{error}</div>}
  {budgetStudy&&!currentStudy&&<p className="bell-alert">The code or model changed. Run the budget comparison again.</p>}
  {currentStudy&&budgetStudy.points.length>0&&<><BudgetCurve points={budgetStudy.points} total={budgetStudy.total_defective}/><p className="bell-small">The vertical axis counts historically defective classes covered. Each method uses the same line limit at each point.</p><div className="bell-table-scroll"><table><thead><tr><th>Budget</th><th>Line limit</th><th>Your Python</th><th>Smallest first</th><th>Random average</th></tr></thead><tbody>{budgetStudy.points.map((p:any)=><tr key={p.percent}><td>{p.percent}%</td><td>{p.budget}</td>{p.comparisons.map((c:any)=><td key={c.strategy}>{Number.isInteger(c.found)?c.found:c.found.toFixed(2)}</td>)}</tr>)}</tbody></table></div></>}
  </section>

</>);
  return <div className="bell bell-studio bell-linear bell-coding" ref={studioRoot}>
    <header className="bell-studio-header"><div><p className="bell-eyebrow">{risk?'LAB 09 · APACHE POI':'LABS 10 + 11 · KNIGHT CAPITAL'}</p><h1>{risk?'Write a testing plan.':'Investigate the release. Test the repairs.'}</h1></div><div className="bell-header-actions"><button className="bell-btn bell-btn-quiet" disabled={busy} onClick={reset}><RotateCcw size={16}/>Reset code</button>{backup&&<button className="bell-btn bell-btn-quiet" disabled={busy} onClick={undo}>Undo reset</button>}</div></header>
    <div className="bell-studio-body">
      {storageError&&<p className="bell-alert">Your browser could not save this work. Copy your code before leaving.</p>}
      {error&&<div className="bell-alert bell-alert-error" role="alert"><pre>{error}</pre></div>}
      {status&&<p className="bell-run-status" role="status" aria-live="polite">{busy&&<span className="bell-spinner"/>}{status}</p>}
      {risk?<>
        <TaskTitle number={1} title="Train the model" taskId="risk-model"><p>Apache POI is a collection of Java code that other programs use to read and write Microsoft Office files, such as Excel workbooks. A collection like this is called a library. POI 2.5 and POI 3.0 are two versions of the same library.</p>
        <p>The code is organised into classes. A class groups related data and functions, for example code that handles cells in a workbook. A defect is a mistake that can make the program behave incorrectly, such as reading a cell value wrongly.</p>
        <p>Imagine that you are preparing a new release and have limited time to check its code. You need to choose which classes to review first. In this lab, you will train a model to estimate which classes may contain a defect, then write Python that uses those estimates to make a review list.</p>
        <p>Click <b>Train model</b> below. The model learns from measurements of POI 2.5 classes and their recorded defects. It then gives a score to classes from POI 3.0. A higher score means the model considers a class more likely to contain a defect. You will use those scores in the next task.</p></TaskTitle>
        {trainingTarget?createPortal(trainingPanel,trainingTarget):trainingPanel}
        <TaskTitle number={2} title="Complete the selection code" taskId="risk-code"><p>Write your code in the <code>review_policy.py</code> editor below. There are two functions to complete. A function takes inputs, performs a task and returns an answer.</p>
        <p><code>review_priority(row)</code> receives one class as a Python dictionary. A dictionary stores values under names called keys. Read the score with <code>row["p"]</code> and the size with <code>row["loc"]</code>. Replace the line containing <code>NotImplementedError</code> with a calculation that returns the score divided by the number of lines.</p>
        <p>For example, class A has score 0.9 and 900 lines, while B has score 0.6 and 100 lines. Their priorities are 0.001 and 0.006. B comes first because it offers a higher score for each line the team reviews. Use this priority to order the classes.</p>
        <p><code>choose_classes(rows, budget)</code> receives the full list of class dictionaries and the maximum number of lines you may select. With a 100-line budget, the example above should return <code>["B"]</code>. Complete the loop after <code>used = 0</code>:</p>
        <ol><li>The sorting line already puts classes from highest priority to lowest. Keep the input order when priorities are equal.</li><li>Go through that list one class at a time. Check whether its lines plus <code>used</code> stay within <code>budget</code>.</li><li>If it fits, add its name to <code>chosen</code> and increase <code>used</code> by its lines. If it does not fit, keep checking the next class.</li><li>Return <code>chosen</code> after the loop finishes. Returning inside the loop would stop the function before all classes have been checked. Keep the original input rows unchanged.</li></ol>
        <p>The review budget is measured in lines, rather than the number of classes. If the evaluated code has 1,000 lines, a 20% budget allows 200 lines. The website calculates this limit for you.</p>
        <p>Click <b>Run my selection code</b>. Read a failed example and compare the expected names with the names returned by your function. Edit the code and run again. When the checks pass, your functions also run on the POI scores from the model.</p></TaskTitle>
        <CodeEditor value={source} onChange={editSource} label="review_policy.py"/>
        {selectionTarget?createPortal(selectionPanel,selectionTarget):selectionPanel}
        <TaskTitle number={3} title="Write tests and try a smaller budget" taskId="risk-test"><p>A test runs your function with an input for which you already know the correct answer. It helps catch a mistake before you use the function on hundreds of classes.</p>
        <p>In <code>test_review_policy.py</code>, keep <code>test_empty_input</code>. This checks that an empty list of classes returns an empty list of names. Add two methods inside <code>ReviewTests</code>. Start each name with <code>test_</code> so the test runner can find it.</p>
        <ol><li><b>Exact fit:</b> create a 100-line class and a budget of 100. Check that the class is selected. This catches a condition that wrongly rejects a class when it exactly fills the budget.</li><li><b>Skip and continue:</b> create a high-priority class that is too large for the budget, followed by a lower-priority class that fits. Check that the smaller class is selected. This catches a loop that stops too early.</li></ol>
        <p>Use <code>self.assertEqual(actual, expected)</code> to compare the names your function returns with the names it should return. Click <b>Run my tests</b>. Your code is the version in the editor. Original code is the starter version with the unfinished functions. The new tests should pass on your completed code and reveal the gaps in the original.</p>
        <p>Read the bar graph at a 20% budget. Then select 10% and click <b>Run my selection code</b> again. The model scores stay the same, so you can study the effect of having less review capacity. Record classes selected, lines used and defective classes covered for each method. Click <b>Compare 10%, 20% and 30%</b> to draw all three methods across three budgets using your current Python.</p></TaskTitle>
      </>:<>
        <TaskTitle number={1} title="Write a spreadsheet checker" taskId="bell-checker"><p>Knight Capital lost more than $460 million after a faulty software release in 2012. Here you will work with an example spreadsheet and order-control program to practise checking the rules that should prevent an unsafe order.</p>
        <p>An order requests a number of shares to be traded. Filled shares are shares whose trades have completed. Each spreadsheet row describes one server. For this exercise, exposure is the value of requested shares that have not yet been filled.</p>
        <p>Write your calculation in <code>check_exposure</code> in the <code>exposure_check.py</code> editor. Each row is a dictionary containing <code>server</code>, <code>requested</code>, <code>filled</code>, <code>price</code> and <code>reported_exposure</code>. Calculate each row from its input values, then compare your answer with the amount reported by the spreadsheet.</p>
        <p>For example, 100 shares requested, 40 filled and a price of $2 give <code>max(0, 100 - 40) * 2 = 120</code>. If the spreadsheet reports $200, add that server name to <code>wrong_rows</code>. Add each correct amount to <code>total</code>.</p>
        <p>Complete the two checks in the returned dictionary. <code>total_matches</code> says whether the reported total agrees with your calculation. <code>within_limit</code> says whether your total is at most the allowed limit. Both answers must be <code>True</code> or <code>False</code>. Use a difference smaller than <code>1e-6</code>, which means 0.000001, when comparing calculated amounts with reported amounts. This avoids treating a tiny rounding difference as a wrong calculation.</p>
        <p>Click <b>Run my spreadsheet checker</b>. First, the website checks your function on small examples. Once these pass, it uses your function on the eight spreadsheet rows and shows what it found.</p></TaskTitle>
        <CodeEditor value={auditSource} onChange={v=>{onAuditChange(v);onInvalidate();setStatus('');}} label="exposure_check.py"/>
        <div className="bell-actions"><button className="bell-btn" disabled={busy} onClick={()=>run('audit')}>Run my spreadsheet checker</button><CodeQuestionInsert kind="exposure" filename="exposure_check.py" source={auditSource} solution={auditSolution} onInsert={v=>{onAuditChange(v);onInvalidate();setStatus('');}} disabled={busy} storageKey={key+':code-question:exposure'}/></div>
        {audit&&!currentAudit&&<p className="bell-alert">Run your checker again after the code or formulas change.</p>}<Checks result={audit}/>
        {currentAudit&&audit.audit&&<section className="bell-card"><h3>What your checker found</h3><p>Spreadsheet reports <b>{money(book.values.F11)}</b>. Your Python calculates <b>{money(audit.audit.total)}</b>. Limit: <b>{money(book.limit)}</b>.</p><p>Wrong rows: <b>{audit.audit.wrong_rows.join(', ')||'none'}</b>. Total matches: <b>{String(audit.audit.total_matches)}</b>. Within limit: <b>{String(audit.audit.within_limit)}</b>.</p></section>}
        <TaskTitle number={2} title="Fix the spreadsheet formulas" taskId="bell-formulas"><p>Use the server names in <code>wrong_rows</code> to find the rows worth checking. In the table below, columns B, C and D contain the original inputs. Column E calculates remaining shares, and column F calculates exposure. A wrong value in F can come from an earlier mistake in E.</p>
        <p>Click an E or F cell to show its formula in the bar above the table. Change the formula and click <b>Save formula</b>. Remaining shares are requested minus filled, with a minimum of zero. Exposure is remaining shares multiplied by price. Cell F11 must add the exposure from all eight rows.</p>
        <p>Repair the three formula mistakes. Click <b>Check my formulas</b> after each change. This reruns your Python checker on the updated spreadsheet. You can open <b>Trace the selected formula</b> to see which cells it reads and which cells use its answer.</p>
        <p>Finish when the 17 spreadsheet checks pass and the spreadsheet total agrees with your Python. An answer of <code>False</code> for <code>within_limit</code> can be correct: the calculation may be right while the amount is above the allowed limit. Record what the corrected total means for sending more orders.</p></TaskTitle>
        {!book&&<p className="bell-note">Run your checker above to load the spreadsheet.</p>}
        {book&&<section className="bell-workbook"><div className="bell-workbook-toolbar"><b>Exposure spreadsheet</b><small>Input values are fixed. Edit the formulas.</small></div><div className="bell-formula-bar"><label htmlFor="bell-formula">{selectedCell}</label><span>fx</span><input id="bell-formula" aria-label={'Formula for '+selectedCell} value={formulaDraft} onChange={e=>setFormulaDraft(e.target.value)}/><button className="bell-btn" disabled={busy} onClick={()=>{setFormulas({...formulas,[selectedCell]:formulaDraft});setStatus('Formula saved. Run your checker to recalculate.');}}>Save formula</button></div><div className="bell-table-scroll"><table className="bell-sheet"><thead><tr><th>Row</th><th>A: Server</th><th>B: Requested</th><th>C: Filled</th><th>D: Price</th><th>E: Remaining</th><th>F: Exposure</th></tr></thead><tbody>{Array.from({length:8},(_,i)=>i+2).map(row=><tr key={row}><th>{row}</th>{['A','B','C','D','E','F'].map(col=>{const ref=col+row,editable=col==='E'||col==='F',value=book.values[ref]??book.cells[ref];return <td key={col} className={(editable?'formula ':'')+(selectedCell===ref?'selected':'')}>{editable?<button aria-label={'Edit '+ref} title={book.cells[ref]} onClick={()=>setSelectedCell(ref)}>{col==='F'?money(value):value}</button>:col==='D'?money(value):value}</td>;})}</tr>)}<tr className="bell-total"><th>11</th><td colSpan={4}>Total exposure</td><td colSpan={2}><button aria-label="Edit F11" onClick={()=>setSelectedCell('F11')}>{money(book.values.F11)} · F11</button></td></tr></tbody></table></div><details className="bell-cell-details"><summary>Trace the selected formula</summary><p><code>{selectedCell}: {book.cells[selectedCell]}</code></p><p>Reads: {book.dependencies.filter((e:any)=>e.target===selectedCell).map((e:any)=>e.source).join(', ')||'none'}.</p><p>Used by: {book.dependencies.filter((e:any)=>e.source===selectedCell).map((e:any)=>e.target).join(', ')||'none'}.</p><p>The reasoning tool compares formulas after converting row references into relative positions. Its scores are ordering hints, not defect probabilities. On the original workbook, record how many of the three known formula faults appear in the first three suggestions.</p><p>Top-3 fault hits: {book.top_3_hits}/3. After repairs, fewer suggestions are expected; this is not a prediction failure.</p><div className="bell-table-scroll"><table><thead><tr><th>Rank</th><th>Cell</th><th>Reason</th><th>Candidate formula</th></tr></thead><tbody>{book.ranking.map((r:any,i:number)=><tr key={r.cell}><td>{i+1}</td><td>{r.cell}</td><td>{r.reason}</td><td><code>{r.suggestion}</code></td></tr>)}</tbody></table></div></details></section>}
        <div className="bell-actions"><button className="bell-btn bell-btn-outline" disabled={busy} onClick={()=>run('audit')}>Check my formulas</button>{currentAudit&&<span className="bell-small">Spreadsheet checks: {book.passed}/{book.total}</span>}</div>
        <TaskTitle number={3} title="Repair the order-control code" taskId="bell-repair"><p>The order-control program decides whether another order may be sent. Run <code>order_guard.py</code> before editing so you can see its current mistakes. Each failed example shows the answer the rule requires and the answer the code returned.</p>
        <p>Before editing, open <b>Compare repair candidates</b> after your first test run. Record the edit count and passed checks for one partial patch and the three-rule patch. Then repair one rule at a time in the editor below:</p><ol><li><code>deployment_ready</code> checks the software version on eight servers. Every server must have the expected version. Seven correct servers and one old server must return <code>False</code>.</li><li><code>remaining_quantity</code> calculates how many shares can still be sent. Pending shares are already in orders that are waiting to complete. With 100 requested, 40 filled and 20 pending, only 40 remain available.</li><li><code>can_send</code> checks the value of the next order together with current exposure. For example, $1,800 already exposed plus a $300 order exceeds a $2,000 limit. An exact-limit order is allowed. A halt is an emergency stop, so it must block every order.</li></ol>
        <p>Keep the checks at the start of each function. They reject inputs such as negative share counts. Change one rule, click <b>Run order tests</b> and see which failures disappear. The target is 19/19 order tests and 65/65 extra test inputs passing.</p>
        <p>You may ask an AI tool to explain a failed example and suggest a repair. Check the suggestion against the rule and rerun the tests. The line list under <b>Which lines should I investigate?</b> can also help you decide where to look.</p></TaskTitle>
        <CodeEditor value={source} onChange={editSource} label="order_guard.py"/>
        <div className="bell-actions"><button className="bell-btn" disabled={busy} onClick={()=>run('debug')}>Run order tests</button><CodeQuestionInsert kind="guard" filename="order_guard.py" source={source} solution={guardSolution} onInsert={editSource} disabled={busy} storageKey={key+':code-question:guard'}/></div>
        {debug&&<section className="bell-card">{!currentDebug&&<p className="bell-alert">You edited the code. Run the tests again.</p>}<h3>Order tests: {debug.passed}/{debug.total}</h3><p>Extra test inputs: {debug.generated_passed}/{debug.generated_total} passed. These check more versions, quantities and values near the limit.</p>{debug.results.filter((r:any)=>!r.passed).slice(0,6).map((r:any)=><div className="bell-failure" key={r.name}><b>{r.name}</b><p><code>{r.function}</code><br/>Expected {JSON.stringify(r.expected)} · your code returned {JSON.stringify(r.actual)}</p>{r.error&&<pre>{r.error}</pre>}</div>)}<details><summary>Which lines should I investigate?</summary><p>The runner records which lines each test executes. Lines often used by failing tests appear near the top. A high position is a clue, not proof. Two lines can tie because the same tests run both.</p><div className="bell-table-scroll"><table><thead><tr><th>Line</th><th>Failed tests using it</th><th>Passed tests using it</th><th>Ochiai</th><th>Code</th></tr></thead><tbody>{debug.spectra.slice(0,8).map((r:any)=><tr key={r.line}><td>{r.line}</td><td>{r.failed}</td><td>{r.passed}</td><td>{r.ochiai.toFixed(3)}</td><td className="bell-code-text">{r.code.trim()}</td></tr>)}</tbody></table></div></details><details><summary>Compare repair candidates</summary><p>The search tries every combination of three rule changes found in this program. It runs the 19 regression checks for each candidate and sorts by checks passed, then number of edits. Read a candidate before editing. A high score on these checks is not a guarantee on unseen inputs.</p><div className="bell-table-scroll"><table><thead><tr><th>Candidate</th><th>Edits</th><th>Regression checks passed</th></tr></thead><tbody>{debug.proposals.map((p:any)=><tr key={p.title}><td><details><summary>{p.title}</summary><pre className="bell-console">{p.source}</pre></details></td><td>{p.edits}</td><td>{p.passed}/{p.total}</td></tr>)}</tbody></table></div>{debug.proposals.length===0&&<p>No matching faulty statements remain for this bounded search. Compare the candidates from your original run before making the repairs.</p>}</details></section>}
        <TaskTitle number={4} title="Write tests for your repairs" taskId="bell-own-test"><p>Write tests that would catch the original mistakes if someone accidentally brought them back. In <code>test_order_guard.py</code>, keep the starter method and add three methods inside the test class. Start their names with <code>test_</code>.</p>
        <ol><li>Pass eight server versions with one different version. Use <code>self.assertFalse</code> to check that the deployment is rejected.</li><li>Pass requested, filled and pending shares. Use <code>self.assertEqual</code> to check the correct remaining quantity.</li><li>Pass an order whose value, when added to current exposure, exceeds the limit. Use <code>self.assertFalse</code> to check that it is blocked.</li></ol>
        <p>Click <b>Run my tests</b>. The website runs your test file against the original program and your current program. Your completed program should pass all four methods, including the starter method. The three added tests should expose the original mistakes. If a test fails, compare its expected answer with the rule before changing either the test or the program.</p></TaskTitle>
      </>}
      <CodeEditor value={tests} onChange={v=>{onTestsChange(v);onInvalidate();setStatus('');}} label={risk?'test_review_policy.py':'test_order_guard.py'}/>
      <div className="bell-actions"><button className="bell-btn" disabled={busy} onClick={()=>run('student_tests')}>Run my tests</button><CodeQuestionInsert kind={risk?'review-tests':'guard-tests'} filename={risk?'test_review_policy.py':'test_order_guard.py'} source={tests} solution={risk?policyTestSolution:guardTestSolution} onInsert={v=>{onTestsChange(v);onInvalidate();setStatus('');}} disabled={busy} storageKey={key+':code-question:tests'}/></div>
      {extra&&<section className="bell-card">{!currentExtra&&<p className="bell-alert">The code or tests changed. Run your tests again.</p>}<p><b>Your code: {extra.candidate.passed}/{extra.candidate.total} passed.</b> Original code: {extra.baseline.passed}/{extra.baseline.total} passed.</p><pre className="bell-console">{extra.candidate.output}</pre></section>}
      {!risk&&<>
        <TaskTitle number={5} title="Calculate your own fault ranking" taskId="bell-ranking"><p>Open <code>release_review.py</code> below. Complete <code>rank_lines</code>. The input contains line numbers and two counts: how many failing tests used that line, and how many passing tests used it. It does not contain known fault locations.</p><ol><li>For each row, calculate <code>failed / sqrt(failed_total * (failed + passed))</code>. Use zero when the denominator is zero.</li><li>Sort scores from highest to lowest. Break a tie using the smaller line number.</li><li>Return the line numbers, keeping each covered line exactly once. Keep the input rows unchanged.</li></ol><p>For example, two failing tests exist. Line 10 appears in both and in no passing tests: its score is 1. Line 20 appears in one failing and three passing tests: its score is about 0.354. Investigate line 10 first, then confirm the actual rule. When all tests pass, there is no failing-test evidence to distinguish lines.</p></TaskTitle>
        <CodeEditor value={releaseSource} onChange={v=>{onReleaseChange?.(v);onInvalidate();}} label="release_review.py"/>
        <div className="bell-actions"><CodeQuestionInsert kind="guard" filename="release_review.py" source={releaseSource} solution={releaseSolution} onInsert={v=>{onReleaseChange?.(v);onInvalidate();}} disabled={busy} storageKey={key+':code-question:release'}/></div>
        <TaskTitle number={6} title="Write the batch-order controller" taskId="bell-replay"><p>Complete <code>review_orders</code> in the same file. Passing each guard on its own is not enough: the next request must see the exposure and share reservations left by earlier accepted requests.</p><ol><li>Start exposure from <code>context["initial_exposure"]</code>. Create an empty set of seen IDs, an empty reservation dictionary and an empty decision list.</li><li>Loop through requests in their received order. A repeated ID must be rejected as <code>DUPLICATE</code>, including a repeated request that failed earlier.</li><li>For a new ID, remember it. Check the eight-server deployment and halt. Use the matching reason in the function instructions.</li><li>For this parent, add your new reservations to the starting pending shares. Call <code>remaining_quantity</code> with that total. Reject a non-positive or excessive quantity.</li><li>Call <code>can_send</code> using the running exposure. If accepted, reserve the quantity for that parent and increase exposure by quantity times price before the next request.</li><li>Append a decision for every received row. Rejections leave exposure and reservations unchanged. Return the decision list and final exposure using the keys shown in the function instructions.</li></ol><p>Run the ranking and batch checks below. While the batch function is unfinished, your ranking can still appear. The replay opens after all 16 checks pass. Read failures instead of changing the expected answers.</p><p>Then do four comparisons in order: original workbook with its spreadsheet total at $100,000; the same run with the independent total; your repaired workbook at $120,000; and that final run with one old server, then with a halt. Keep a table of settings, accepted and blocked requests, and accepted requests above the independent limit. Explain why a correct guard can still make an unsafe decision when its starting total is wrong. The graph counts outstanding exposure in this fixed batch; it does not model completed trades or profit.</p></TaskTitle>
        <ReleaseInvestigation result={investigation} current={Boolean(currentInvestigation)} busy={busy} options={releaseOptions} onOptions={setReleaseOptions} onRun={()=>run('investigate_release')}/>
        {currentInvestigation&&<Checks result={investigation}/>}
      </>}
      <TaskTitle number={risk?4:7} title="Explain your work" taskId={risk?'risk-report':'bell-report'}><p>{risk?'Explain how your two functions choose classes, which test caught a mistake, and whether your plan beats smallest-first at the same budget. Give the results for 20% and 10%.':'Explain your independent checker, formula repairs, guard tests and fault-ranking calculation. Compare two repair candidates and the six replay configurations. State which code and settings your release decision applies to.'}</p><p>Click Attach results and code to copy the current Python files and run results into the report. Then click Open report, answer the questions in {risk?'250–400':'800–1,200'} words and export the Word file. Explain what your code did and use the measured results to support your answer.</p></TaskTitle>
      <div className="bell-actions"><button className="bell-btn" disabled={busy||(risk?!currentReview:!currentAudit&&!currentDebug)} onClick={attach}>Attach results and code</button><button className="bell-btn bell-btn-outline" onClick={onOpenReport}>Open report</button></div>
      <details className="bell-card bell-ai-help"><summary>Use an AI tool if you need help</summary><p>Ask it to explain the failed example before suggesting code. Check the change yourself and mention its help in your report.</p><pre>{aiPrompt}</pre><button className="bell-btn bell-btn-outline" onClick={copyPrompt}>Copy prompt</button></details>
    </div>
  </div>;
}
