import React,{useEffect,useRef,useState} from 'react';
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
import './before-bell.css';

type LabMode='risk'|'debugging';
const defaults={epochs:250,seed:17,budget:20,features:'all'};
const engineVersion=Number(engine.match(/^VERSION = (\d+)/m)?.[1]||0);
const pct=(n:number)=>(100*n).toFixed(1)+'%';
const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
function TaskTitle({number,title,children}:{number:number;title:string;children:React.ReactNode}){
  return <section className="bell-task-heading"><h2>{number}. {title}</h2>{children}</section>;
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
    <div className="bell-case-cover"><p className="bell-eyebrow">{mode==='risk'?'LAB 09 · APACHE POI':'LABS 10 + 11 · KNIGHT CAPITAL'}</p><h1>{mode==='risk'?'Choose what to test.':'Find the fault. Fix the code.'}</h1><p className="bell-deck">{mode==='risk'?'Write Python that helps a team decide where to spend its testing time.':'Write a spreadsheet checker, then repair the rules that control orders.'}</p><button className="bell-btn bell-btn-lime" onClick={onBegin}>Open the coding task <Play size={17}/></button></div>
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
function LearningCurve({history}:{history:any[]}){
  const max=Math.max(.1,...history.flatMap(r=>[r.train,r.validation]));const last=history.at(-1)?.epoch||1;
  const points=(key:string)=>history.map(r=>`${58+r.epoch/last*642},${185-r[key]/max*145}`).join(' ');
  return <svg className="bell-chart" viewBox="0 0 740 235" role="img" aria-label="Measured training and validation loss by epoch"><title>Measured logistic-regression learning curve</title>{[0,.5,1].map(v=><g key={v}><line x1="58" x2="700" y1={185-v*145} y2={185-v*145} stroke="#dde3e7"/><text x="48" y={190-v*145} textAnchor="end" fontSize="18" fill="#54636c">{(v*max).toFixed(2)}</text></g>)}<polyline points={points('train')} stroke="#12696b" strokeWidth="3" fill="none"/><polyline points={points('validation')} stroke="#b65b19" strokeWidth="3" strokeDasharray="6 4" fill="none"/><text x="58" y="22" fontSize="18" fill="#12696b">Training</text><text x="165" y="22" fontSize="18" fill="#b65b19">Validation</text><text x="58" y="207" fontSize="18">0</text><text x="700" y="207" fontSize="18" textAnchor="end">{last}</text><text x="350" y="230" fontSize="18">Epoch</text></svg>;
}

function CodeEditor({value,onChange,label}:{value:string;onChange:(v:string)=>void;label:string}){
  const gutter=useRef<HTMLPreElement>(null);
  return <div className="bell-editor"><div className="bell-editor-title"><Terminal size={16}/><span>{label}</span><span>PYTHON</span></div><div className="bell-editor-body"><pre aria-hidden="true" ref={gutter}>{value.split('\n').map((_,i)=>i+1).join('\n')}</pre><textarea spellCheck={false} aria-label={label} value={value} onChange={e=>onChange(e.target.value)} onScroll={e=>{if(gutter.current)gutter.current.scrollTop=e.currentTarget.scrollTop;}} onKeyDown={e=>{if(e.key==='Tab'){e.preventDefault();const el=e.currentTarget,start=el.selectionStart,end=el.selectionEnd;onChange(value.slice(0,start)+'    '+value.slice(end));requestAnimationFrame(()=>{el.selectionStart=el.selectionEnd=start+4;});}}}/></div></div>;
}

type Props={mode:LabMode;source:string;tests:string;auditSource:string;onSourceChange:(v:string)=>void;onTestsChange:(v:string)=>void;onAuditChange:(v:string)=>void;onReplaceFiles:(source:string,tests:string,audit?:string)=>void;onAttachEvidence:(v:string)=>void;onOpenReport:()=>void;onVerification:(passed:number,total:number)=>void;onInvalidate:()=>void;isInstructorPreview?:boolean};

export function BeforeBellStudio({mode,source,tests,auditSource,onSourceChange,onTestsChange,onAuditChange,onReplaceFiles,onAttachEvidence,onOpenReport,onVerification,onInvalidate,isInstructorPreview}:Props){
  const risk=mode==='risk';
  const initialSource=risk?initialPolicy:initialGuard;
  const initialTests=risk?initialPolicyTests:initialGuardTests;
  const key='aise:before-bell:v1:'+(isInstructorPreview?'instructor':'student')+':'+mode;
  const [saved]=useState<any>(()=>{try{return JSON.parse(localStorage.getItem(key)||'{}');}catch{return {};}});
  const [settings,setSettings]=useState({...defaults,...saved.settings,budget:[10,20,30].includes(saved.settings?.budget)?saved.settings.budget:20});
  const [formulas,setFormulas]=useState<Record<string,string>>(saved.formulas||{});
  const [model,setModel]=useState<any>(saved.model||null);
  const [review,setReview]=useState<any>(saved.review||null);
  const [audit,setAudit]=useState<any>(saved.audit||null);
  const [book,setBook]=useState<any>(saved.book||null);
  const [debug,setDebug]=useState<any>(saved.debug||null);
  const [extra,setExtra]=useState<any>(saved.extra||null);
  const [runs,setRuns]=useState<any[]>((saved.runs||[]).filter((r:any)=>risk?['train','review','student_tests'].includes(r.action):r.action!=='train'&&r.action!=='review'));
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
  const snapshot={settings,formulas,model,review,audit,book,debug,extra,runs};
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(snapshot));setStorageError(false);}catch{setStorageError(true);}},[settings,formulas,model,review,audit,book,debug,extra,runs,key]);
  useEffect(()=>{setFormulaDraft(book?.cells[selectedCell]||'');},[selectedCell,book]);
  useEffect(()=>()=>{worker.current?.terminate();for(const p of pending.current.values()){clearTimeout(p.timer);p.reject(new Error('The coding page was closed.'));}pending.current.clear();},[]);
  const currentModel=model?.engine_version===engineVersion&&['features','seed','epochs'].every(k=>model.settings[k]===settings[k]);
  const budget=model?Math.floor(model.rows.reduce((n:number,r:any)=>n+r.loc,0)*settings.budget/100):0;
  const currentReview=review?.engine_version===engineVersion&&review.input_source===source&&review.input_model_id===model?.run_id&&review.input_budget===budget&&currentModel;
  const currentAudit=audit?.engine_version===engineVersion&&audit.input_source===auditSource&&audit.input_formulas===JSON.stringify(formulas);
  const currentDebug=debug?.engine_version===engineVersion&&debug.input_source===source;
  const currentExtra=extra?.engine_version===engineVersion&&extra.input_source===source&&extra.input_tests===tests;
  useEffect(()=>{
    if(risk){
      if(!currentReview){onInvalidate();return;}
      onVerification(review.passed+(currentExtra?extra.candidate.passed:0),review.total+(currentExtra?extra.candidate.total:3));
    }else{
      if(!currentAudit&&!currentDebug){onInvalidate();return;}
      onVerification((currentAudit?audit.passed+book.passed:0)+(currentDebug?debug.passed+debug.generated_passed:0)+(currentExtra?extra.candidate.passed:0),11+17+19+65+(currentExtra?extra.candidate.total:4));
    }
  },[mode,source,tests,auditSource,review,audit,book,debug,extra,model,settings,formulas]);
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
    setBusy(true);setError('');setStatus(action==='train'?'Training the model…':'Running your Python…');
    const request:any=action==='train'?{action,...settings,train_csv:trainCSV,test_csv:testCSV}:
      action==='review'?{action,source,...(currentModel?{rows:model.rows,budget}: {})}:
      action==='audit'?{action,source:auditSource,formulas}:
      action==='debug'?{action,source}:
      {action,source,tests,baseline_source:initialSource,module_name:risk?'review_policy':'order_guard',minimum_tests:risk?3:4};
    try{
      const r=await call(request);
      const record={...r,run_id:'LAB-'+Date.now(),input_source:request.source,input_tests:request.tests,input_formulas:action==='audit'?JSON.stringify(formulas):undefined,input_model_id:action==='review'?model?.run_id:undefined,input_budget:action==='review'?budget:undefined};
      if(action==='train')setModel(record);
      if(action==='review')setReview(record);
      if(action==='audit'){setAudit(record);setBook(r.workbook);}
      if(action==='debug')setDebug(record);
      if(action==='student_tests')setExtra(record);
      const compact={action:r.action,engine_version:r.engine_version,run_id:record.run_id,completed_at:r.completed_at,source_sha256:r.source_sha256,formula_sha256:r.formula_sha256,passed:r.passed,total:r.total,budget:r.budget,comparisons:r.comparisons?.map(({selected,...c}:any)=>c),audit:r.audit,reported_total:r.workbook?.values.F11,guard_passed:r.generated_passed,guard_total:r.generated_total,tests_sha256:r.tests_sha256};
      setRuns(previous=>[...previous,compact].slice(-15));
      setStatus(action==='train'?'Model ready. Use its scores in your Python below.':'Run finished.');
    }catch(e){setError(e instanceof Error?e.message:String(e));setStatus('');}
    finally{setBusy(false);}
  };
  const editSource=(v:string)=>{onSourceChange(v);onInvalidate();setStatus('');};
  const reset=()=>{
    setBackup({source,tests,auditSource,...snapshot});onReplaceFiles(initialSource,initialTests,risk?undefined:initialAudit);
    setSettings(defaults);setFormulas({});setModel(null);setReview(null);setAudit(null);setBook(null);setDebug(null);setExtra(null);setRuns([]);setError('');setStatus('Starter code restored. Your report is kept.');onInvalidate();
  };
  const undo=()=>{
    if(!backup)return;onReplaceFiles(backup.source,backup.tests,backup.auditSource);setSettings(backup.settings);setFormulas(backup.formulas);setModel(backup.model);setReview(backup.review);setAudit(backup.audit);setBook(backup.book);setDebug(backup.debug);setExtra(backup.extra);setRuns(backup.runs);setBackup(null);onInvalidate();setStatus('Previous code restored.');
  };
  const attach=()=>{
    const lines=[risk?'Lab 9: Apache POI':'Labs 10 + 11: Before the Bell'];
    if(risk){
      if(currentModel)lines.push(`Model ${model.run_id}: ${model.train_count} training rows, ${model.validation_count} validation rows, ${model.test_count} later-release rows. Accuracy ${pct(model.metrics.accuracy)}; recall ${pct(model.metrics.recall)}. Data ${model.data_sha256}.`);
      if(currentReview){lines.push(`My code ${review.run_id}: ${review.passed}/${review.total} checks. Source ${review.source_sha256}. Budget ${review.input_budget} lines.`);for(const c of review.comparisons||[])lines.push(`${c.strategy}: ${c.classes.toFixed(0)} classes, ${c.used.toFixed(0)} lines, ${c.found.toFixed(2)} historically defective classes covered.`);}
      lines.push('Historical defect labels are used to evaluate the selection only. The experiment does not execute Apache POI tests.');
    }else{
      if(currentAudit)lines.push(`Checker ${audit.run_id}: ${audit.passed}/${audit.total} checks. My total ${audit.audit?.total??'not yet correct'}, reported total ${book.values.F11}, limit ${book.limit}. Wrong rows ${JSON.stringify(audit.audit?.wrong_rows??[])}. Source ${audit.source_sha256}; formulas ${audit.formula_sha256}.`);
      if(currentDebug)lines.push(`Guard ${debug.run_id}: ${debug.passed}/${debug.total} fixed examples and ${debug.generated_passed}/${debug.generated_total} extra examples passed. Source ${debug.source_sha256}.`);
    }
    if(currentExtra)lines.push(`My tests ${extra.run_id}: current code ${extra.candidate.passed}/${extra.candidate.total}; original code ${extra.baseline.passed}/${extra.baseline.total}. Tests ${extra.tests_sha256}.`);
    lines.push('Run comparison:');
    for(const r of runs.filter(r=>risk?r.action==='review':r.action==='audit'||r.action==='debug').slice(-6)){
      const plan=r.comparisons?.[0];
      lines.push(`${r.run_id}: ${r.action}, ${r.passed}/${r.total} checks${r.budget!==undefined?', budget '+r.budget:''}${plan?', selected '+plan.classes+' classes using '+plan.used+' lines; '+plan.found+' historically defective classes covered':''}${r.reported_total!==undefined?', spreadsheet '+r.reported_total:''}${r.audit?', Python total '+r.audit.total:''}${r.guard_total!==undefined?', extra inputs '+r.guard_passed+'/'+r.guard_total:''}. Code ${r.source_sha256}.`);
    }
    onAttachEvidence(lines.join('\n'));setStatus('Results and current code added to your report.');
  };
  const aiPrompt=risk?`Help me complete review_priority and choose_classes. Explain why a high defect score alone can be a poor choice under a line budget. Give a small example to check my code. Do not use the recorded defect label.\n${source}`:`Help me explain one failed check before changing this Python. Propose a small repair and a test that would catch the same mistake.\n${source}\nFailed examples: ${JSON.stringify(debug?.results.filter((r:any)=>!r.passed)||[])}`;
  const copyPrompt=async()=>{try{await navigator.clipboard.writeText(aiPrompt);setStatus('Prompt copied.');}catch{setError('Select and copy the prompt text below.');}};
  return <div className="bell bell-studio bell-linear bell-coding">
    <header className="bell-studio-header"><div><p className="bell-eyebrow">{risk?'LAB 09 · APACHE POI':'LABS 10 + 11 · KNIGHT CAPITAL'}</p><h1>{risk?'Write a testing plan.':'Check the numbers. Repair the code.'}</h1></div><div className="bell-header-actions"><button className="bell-btn bell-btn-quiet" disabled={busy} onClick={reset}><RotateCcw size={16}/>Reset code</button>{backup&&<button className="bell-btn bell-btn-quiet" disabled={busy} onClick={undo}>Undo reset</button>}</div></header>
    <div className="bell-studio-body">
      {storageError&&<p className="bell-alert">Your browser could not save this work. Copy your code before leaving.</p>}
      {error&&<div className="bell-alert bell-alert-error" role="alert"><pre>{error}</pre></div>}
      {status&&<p className="bell-run-status" role="status" aria-live="polite">{busy&&<span className="bell-spinner"/>}{status}</p>}
      {risk?<>
        <TaskTitle number={1} title="Train the model"><p>Apache POI is a Java library used to read and write Office files. Your team can review only part of its code. Train the supplied model on POI 2.5, then use its scores to choose classes from POI 3.0.</p><p>The model predicts a defect score from code measurements. You will write the Python that turns those scores into a testing plan.</p></TaskTitle>
        <section className="bell-card"><p>Keep the supplied settings for the first run.</p><button className="bell-btn" disabled={busy} onClick={()=>run('train')}><Play size={16}/>Train model</button><details className="bell-model-settings"><summary>Model settings</summary><div className="bell-controls"><label>Measurements<select value={settings.features} onChange={e=>setSettings({...settings,features:e.target.value})}><option value="all">Size, complexity and coupling</option><option value="size">Size only</option></select></label><label>Training rounds<input type="number" min="10" max="1000" value={settings.epochs} onChange={e=>setSettings({...settings,epochs:Number(e.target.value)})}/></label><label>Random seed<input type="number" value={settings.seed} onChange={e=>setSettings({...settings,seed:Number(e.target.value)})}/></label></div></details></section>
        {model&&<section className="bell-card">{!currentModel&&<p className="bell-alert">Train again to use the changed settings.</p>}<h3>The model's output</h3><p>One row is one Java class. <code>p</code> is the predicted defect score. <code>loc</code> is its size in lines of code.</p><div className="bell-table-scroll"><table><thead><tr><th>name</th><th>loc</th><th>p</th></tr></thead><tbody>{model.rows.slice(0,5).map((r:any)=><tr key={r.name}><td className="bell-code-text">{r.name}</td><td>{r.loc}</td><td>{r.p.toFixed(4)}</td></tr>)}</tbody></table></div><details><summary>See how the model learned</summary><LearningCurve history={model.history}/><p>Lower loss means fewer prediction errors. The later release contains {model.test_count} evaluated classes. Accuracy is {pct(model.metrics.accuracy)}. Defect recall is {pct(model.metrics.recall)}, meaning this share of defective classes was predicted positive. The recorded defect count is never an input to your selection code.</p></details></section>}
        <TaskTitle number={2} title="Complete the selection code"><p>In <code>review_policy.py</code>, complete <code>review_priority</code> and the loop in <code>choose_classes</code>.</p><ol><li>Calculate priority as defect score divided by lines of code.</li><li>Review classes from highest priority to lowest. Keep the input order for equal priorities.</li><li>Add a class only when it fits the remaining budget. If it does not fit, skip it and check the next one.</li><li>Return the selected class names. Keep the input rows unchanged.</li></ol><p>Example: A has score 0.9 and 900 lines. B has score 0.6 and 100 lines. With a 100-line budget, your code should select B.</p></TaskTitle>
        <CodeEditor value={source} onChange={editSource} label="review_policy.py"/>
        <div className="bell-actions"><label className="bell-budget-label">Review budget<select aria-label="Review budget" value={settings.budget} onChange={e=>{setSettings({...settings,budget:Number(e.target.value)});setStatus('');}}><option value={10}>10% of lines</option><option value={20}>20% of lines</option><option value={30}>30% of lines</option></select></label><button className="bell-btn" disabled={busy} onClick={()=>run('review')}>Run my selection code</button></div>
        {review&&!currentReview&&<p className="bell-alert">Run again to check the current code, model and budget.</p>}<Checks result={review}/>
        {currentReview&&review.selection&&<section className="bell-card"><h3>Your plan on the POI data</h3><p>Your code selected {review.selection.classes} classes using {review.selection.used.toLocaleString()} of {budget.toLocaleString()} available lines. Compare it with the simple alternatives.</p><div className="bell-table-scroll"><table><thead><tr><th>Selection method</th><th>Classes selected</th><th>Lines used</th><th>Defective classes covered</th></tr></thead><tbody>{review.comparisons.map((c:any)=><tr key={c.strategy}><td>{c.strategy}</td><td>{c.classes.toFixed(0)}</td><td>{c.used.toFixed(0)}</td><td>{c.found.toFixed(2)}</td></tr>)}</tbody></table></div><p className="bell-small">Defective classes are counted from historical labels after selection. These are not newly discovered bugs. The random row is the average of 200 runs.</p><details><summary>Show selected classes</summary><div className="bell-table-scroll"><table><thead><tr><th>Class</th><th>Lines</th><th>Model score</th></tr></thead><tbody>{review.selection.selected.map((r:any)=><tr key={r.name}><td className="bell-code-text">{r.name}</td><td>{r.loc}</td><td>{r.p.toFixed(4)}</td></tr>)}</tbody></table></div></details></section>}
        <TaskTitle number={3} title="Write tests and try a smaller budget"><p>Keep the starter test below. Add two tests: one class exactly fills the budget, and one large class must be skipped so a smaller class can fit. Use <code>self.assertEqual</code> to check the returned names.</p><p>Run your tests. Then change the review budget from 20% to 10% and run your selection code again. Compare the two plans. You do not need to retrain the model.</p></TaskTitle>
      </>:<>
        <TaskTitle number={1} title="Write a spreadsheet checker"><p>Knight Capital lost more than $460 million after a faulty software release in 2012. In this exercise, eight example servers report how many shares were requested and filled. Write a separate Python calculation to check their spreadsheet.</p><p>Complete <code>check_exposure</code> in <code>exposure_check.py</code>. For each row, calculate <code>max(0, requested - filled) * price</code>. Add it to the total and record the server name when its reported amount is wrong. Finish the two checks in the returned dictionary.</p><p>Example: 100 shares requested, 40 filled, price $2. The correct exposure is $120. If the row reports $200, include that server in <code>wrong_rows</code>.</p></TaskTitle>
        <CodeEditor value={auditSource} onChange={v=>{onAuditChange(v);onInvalidate();setStatus('');}} label="exposure_check.py"/>
        <button className="bell-btn" disabled={busy} onClick={()=>run('audit')}>Run my spreadsheet checker</button>
        {audit&&!currentAudit&&<p className="bell-alert">Run your checker again after the code or formulas change.</p>}<Checks result={audit}/>
        {currentAudit&&audit.audit&&<section className="bell-card"><h3>What your checker found</h3><p>Spreadsheet reports <b>{money(book.values.F11)}</b>. Your Python calculates <b>{money(audit.audit.total)}</b>. Limit: <b>{money(book.limit)}</b>.</p><p>Wrong rows: <b>{audit.audit.wrong_rows.join(', ')||'none'}</b>. Total matches: <b>{String(audit.audit.total_matches)}</b>. Within limit: <b>{String(audit.audit.within_limit)}</b>.</p></section>}
        <TaskTitle number={2} title="Fix the spreadsheet formulas"><p>Use the wrong rows found by your checker. Select a formula cell, change its formula in the bar and save it. A wrong exposure can come from the remaining-shares formula before it.</p><p>Remaining shares are requested minus filled, with a minimum of zero. Exposure is remaining shares times price. The total must include all eight servers. Repair the three formula faults, then run your checker again. A correct spreadsheet should agree with your Python, even when the result is above the limit.</p></TaskTitle>
        {!book&&<p className="bell-note">Run your checker above to load the spreadsheet.</p>}
        {book&&<section className="bell-workbook"><div className="bell-workbook-toolbar"><b>Exposure spreadsheet</b><small>Input values are fixed. Edit the formulas.</small></div><div className="bell-formula-bar"><label htmlFor="bell-formula">{selectedCell}</label><span>fx</span><input id="bell-formula" aria-label={'Formula for '+selectedCell} value={formulaDraft} onChange={e=>setFormulaDraft(e.target.value)}/><button className="bell-btn" disabled={busy} onClick={()=>{setFormulas({...formulas,[selectedCell]:formulaDraft});setStatus('Formula saved. Run your checker to recalculate.');}}>Save formula</button></div><div className="bell-table-scroll"><table className="bell-sheet"><thead><tr><th>Row</th><th>A: Server</th><th>B: Requested</th><th>C: Filled</th><th>D: Price</th><th>E: Remaining</th><th>F: Exposure</th></tr></thead><tbody>{Array.from({length:8},(_,i)=>i+2).map(row=><tr key={row}><th>{row}</th>{['A','B','C','D','E','F'].map(col=>{const ref=col+row,editable=col==='E'||col==='F',value=book.values[ref]??book.cells[ref];return <td key={col} className={(editable?'formula ':'')+(selectedCell===ref?'selected':'')}>{editable?<button aria-label={'Edit '+ref} title={book.cells[ref]} onClick={()=>setSelectedCell(ref)}>{col==='F'?money(value):value}</button>:col==='D'?money(value):value}</td>;})}</tr>)}<tr className="bell-total"><th>11</th><td colSpan={4}>Total exposure</td><td colSpan={2}><button aria-label="Edit F11" onClick={()=>setSelectedCell('F11')}>{money(book.values.F11)} · F11</button></td></tr></tbody></table></div><details className="bell-cell-details"><summary>Trace the selected formula</summary><p><code>{selectedCell}: {book.cells[selectedCell]}</code></p><p>Reads: {book.dependencies.filter((e:any)=>e.target===selectedCell).map((e:any)=>e.source).join(', ')||'none'}.</p><p>Used by: {book.dependencies.filter((e:any)=>e.source===selectedCell).map((e:any)=>e.target).join(', ')||'none'}.</p><p>The website also compares repeated formula patterns. Cells to inspect: {book.ranking.map((r:any)=>r.cell).join(', ')||'none'}.</p></details></section>}
        <div className="bell-actions"><button className="bell-btn bell-btn-outline" disabled={busy} onClick={()=>run('audit')}>Check my formulas</button>{currentAudit&&<span className="bell-small">Spreadsheet checks: {book.passed}/{book.total}</span>}</div>
        <TaskTitle number={3} title="Repair the order-control code"><p>Run <code>order_guard.py</code> before editing. Read one failed example, then repair the three TODO lines below.</p><ol><li><code>deployment_ready</code>: all eight servers must have the expected version.</li><li><code>remaining_quantity</code>: subtract filled shares and shares already in pending orders.</li><li><code>can_send</code>: current exposure plus the new order must fit the limit. An exact-limit order is allowed. A halt blocks every order.</li></ol><p>Keep the input checks. Run again after each repair. You may ask an AI tool to explain a failure and suggest a change, then check its suggestion using the tests.</p></TaskTitle>
        <CodeEditor value={source} onChange={editSource} label="order_guard.py"/>
        <button className="bell-btn" disabled={busy} onClick={()=>run('debug')}>Run order tests</button>
        {debug&&<section className="bell-card">{!currentDebug&&<p className="bell-alert">You edited the code. Run the tests again.</p>}<h3>Order tests: {debug.passed}/{debug.total}</h3><p>Extra test inputs: {debug.generated_passed}/{debug.generated_total} passed. These check more versions, quantities and values near the limit.</p>{debug.results.filter((r:any)=>!r.passed).slice(0,6).map((r:any)=><div className="bell-failure" key={r.name}><b>{r.name}</b><p><code>{r.function}</code><br/>Expected {JSON.stringify(r.expected)} · your code returned {JSON.stringify(r.actual)}</p>{r.error&&<pre>{r.error}</pre>}</div>)}<details><summary>Which lines should I investigate?</summary><p>The runner records which lines each test executes. Lines often used by failing tests appear near the top. A high position is a clue, not proof. Two lines can tie because the same tests run both.</p><div className="bell-table-scroll"><table><thead><tr><th>Line</th><th>Failed tests using it</th><th>Passed tests using it</th><th>Code</th></tr></thead><tbody>{debug.spectra.slice(0,8).map((r:any)=><tr key={r.line}><td>{r.line}</td><td>{r.failed}</td><td>{r.passed}</td><td className="bell-code-text">{r.code.trim()}</td></tr>)}</tbody></table></div></details></section>}
        <TaskTitle number={4} title="Write tests for your repairs"><p>Keep the starter test below. Add one test for each repaired rule: a mixed server version, shares already pending, and an order that would push total exposure above the limit. Each method should call the function and assert the expected answer.</p><p>Run your tests against the original and current code. Your current code should pass every test. Your new tests should expose the original mistakes.</p></TaskTitle>
      </>}
      <CodeEditor value={tests} onChange={v=>{onTestsChange(v);onInvalidate();setStatus('');}} label={risk?'test_review_policy.py':'test_order_guard.py'}/>
      <button className="bell-btn" disabled={busy} onClick={()=>run('student_tests')}>Run my tests</button>
      {extra&&<section className="bell-card">{!currentExtra&&<p className="bell-alert">The code or tests changed. Run your tests again.</p>}<p><b>Your code: {extra.candidate.passed}/{extra.candidate.total} passed.</b> Original code: {extra.baseline.passed}/{extra.baseline.total} passed.</p><pre className="bell-console">{extra.candidate.output}</pre></section>}
      <TaskTitle number={risk?4:5} title="Explain your work"><p>{risk?'Explain how your two functions choose classes, which test caught a mistake, and whether your plan beats smallest-first at the same budget. Give the results for 20% and 10%.':'Explain one spreadsheet error, the three Python repairs and how your tests catch the original mistakes. State whether more orders should be allowed when the corrected exposure is above the limit.'}</p><p>Attach your results and code. Answer the report questions in 250–400 words and export the Word report.</p></TaskTitle>
      <div className="bell-actions"><button className="bell-btn" disabled={busy||(risk?!currentReview:!currentAudit&&!currentDebug)} onClick={attach}>Attach results and code</button><button className="bell-btn bell-btn-outline" onClick={onOpenReport}>Open report</button></div>
      <details className="bell-card bell-ai-help"><summary>Use an AI tool if you need help</summary><p>Ask it to explain the failed example before suggesting code. Check the change yourself and mention its help in your report.</p><pre>{aiPrompt}</pre><button className="bell-btn bell-btn-outline" onClick={copyPrompt}>Copy prompt</button></details>
    </div>
  </div>;
}
