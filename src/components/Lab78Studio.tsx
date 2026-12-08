import React, {useEffect, useRef, useState} from 'react';
import Editor from '@monaco-editor/react';
import engine from '../../labs/lab07-08-greenhouse/engine.py?raw';

type Reading={moisture:number;tank:number;rain:boolean};
type Row={method:string;tests:number;coverage:number;found:number;total_faults:number;mutation_score:number;false_alarms:number;executions:number;covered:string[];uncovered:string[];detected:string[];witnesses:{fault:string;state:Reading;expected:string;actual:string;oracle:string}[]};
type Result={ok:boolean;mode:'worked'|'student';error?:string;stage?:string;spec:{target:number;maximum:number;horizon:number};initial:Reading;seed:number;
  guard_checks?:{passed:number;total:number;failures:unknown[]};generated:{code:string;sha256:string;states:number;expanded:number;checked:number;passed:number;failures:unknown[]};
  plan:{found:boolean;steps:{before:Reading;action:string;after:Reading}[];expanded:number};
  oracle:{train_count:number;test_count:number;seed:number;depth:number;metrics:{accuracy:number;precision:number;recall:number;f1:number;tp:number;fp:number;fn:number;tn:number};rules:string;mistakes:{state:Reading;expected:string;predicted:string}[]};
  manual_cases:(Reading&{expected:string;learned:string;conditions:string[]})[];generated_cases:(Reading&{expected:string;learned:string;conditions:string[]})[];
  partitions:string[];comparisons:Row[];test_search:{explored:number};fault_catalog:{id:string;title:string;code:string}[];
};
type Props={source:string;onSourceChange:(source:string)=>void;isInstructorPreview?:boolean;onOpenReport:()=>void;onAttachEvidence:(text:string)=>void;onVerification:(passed:number,total:number)=>void;onInvalidateVerification:()=>void};
const primary='rounded-lg bg-blue-900 px-4 py-2.5 text-base font-semibold text-white disabled:opacity-50';
const secondary='rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-base font-medium text-slate-800 disabled:opacity-50';
const input='rounded-lg border border-slate-300 bg-white px-3 py-2 text-base';
const panel='rounded-xl border border-slate-200 bg-white p-5';
const percent=(n:number)=>(n*100).toFixed(1)+'%';
const reading=(s:Reading)=>`moisture ${s.moisture}, tank ${s.tank}, rain ${s.rain?'Yes':'No'}`;

function CaseTable({title,cases}:{title:string;cases:Result['manual_cases']}){
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="mb-3 text-left text-base font-semibold">{title}</caption><thead><tr className="border-b"><th className="py-2">Moisture</th><th>Tank</th><th>Rain</th><th>Contract</th><th>Learned</th></tr></thead><tbody>{cases.map((s,i)=><tr key={i} className="border-b"><td className="py-2">{s.moisture}</td><td>{s.tank}</td><td>{s.rain?'Yes':'No'}</td><td>{s.expected}</td><td className={s.expected!==s.learned?'font-bold text-red-800':''}>{s.learned}</td></tr>)}</tbody></table></div>;
}

export function Lab78Studio({source,onSourceChange,isInstructorPreview,onOpenReport,onAttachEvidence,onVerification,onInvalidateVerification}:Props){
  const storageKey='aise:lab78:greenhouse:v1:'+(isInstructorPreview?'instructor':'student');
  const [saved]=useState(()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{return {};}});
  const [moisture,setMoisture]=useState<number>(saved.moisture??2),[tank,setTank]=useState<number>(saved.tank??4),[rain,setRain]=useState<boolean>(saved.rain??false);
  const [target,setTarget]=useState<number>(saved.target??6),[seed,setSeed]=useState<number>(saved.seed??17),[depth,setDepth]=useState<number>(saved.depth??3);
  const [result,setResult]=useState<Result|null>(saved.result??null),[stamp,setStamp]=useState<string>(saved.stamp??'');
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[storageError,setStorageError]=useState(false);
  const [step,setStep]=useState(0),[fault,setFault]=useState('empty'),[method,setMethod]=useState(2);
  const worker=useRef<Worker|null>(null),pending=useRef<{resolve:(r:Result)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}|null>(null);
  const mounted=useRef(true);
  const signature=JSON.stringify({source,moisture,tank,rain,target,seed,depth});
  const current=!!result&&stamp===signature;
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify({moisture,tank,rain,target,seed,depth,result,stamp}));setStorageError(false);}catch{setStorageError(true);}},[moisture,tank,rain,target,seed,depth,result,stamp,storageKey]);
  useEffect(()=>{if(current&&result?.ok&&result.mode==='student')onVerification(396,396);else onInvalidateVerification();},[current,result]);
  const stop=()=>{
    worker.current?.terminate();worker.current=null;
    if(pending.current){clearTimeout(pending.current.timer);pending.current.reject(new Error('Python execution stopped.'));pending.current=null;}
  };
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stop();};},[]);
  const execute=(request:unknown):Promise<Result>=>{
    if(!worker.current){
      worker.current=new Worker(new URL('../workers/lab78-python.worker.ts',import.meta.url),{type:'module'});
      worker.current.onmessage=event=>{
        if(event.data.type==='progress'){if(mounted.current)setStatus(event.data.text);return;}
        const task=pending.current;if(!task)return;
        clearTimeout(task.timer);pending.current=null;
        if(event.data.error)task.reject(new Error(event.data.error));else task.resolve(event.data.result);
      };
      worker.current.onerror=event=>{setError(event.message||'Python could not start.');stop();};
    }
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(stop,120000);pending.current={resolve,reject,timer};
      worker.current!.postMessage({id:1,engine,request});
    });
  };
  const run=async(mode:'worked'|'student')=>{
    if(![moisture,tank,target,seed,depth].every(Number.isInteger)||moisture<0||moisture>10||tank<0||tank>5||target<4||target>7||seed<0||seed>1000000||depth<1||depth>6){setError('Use whole numbers within the ranges shown beside the controls.');return;}
    const snapshot=signature;
    setBusy(true);setError('');setStatus('Starting Python…');
    try{
      const value=await execute({action:'run',source,mode,initial:{moisture,tank,rain},target,seed,depth});
      if(!mounted.current)return;
      setResult(value);setStamp(snapshot);setStep(0);
      setStatus(value.ok?'Experiment complete. The plan, generated code and testing figures below were calculated in this run.':'Correct the issue shown below, then run your code again.');
    }catch(reason){if(mounted.current)setError(String(reason));}
    finally{if(mounted.current)setBusy(false);}
  };
  const file=(name:string,content:string,type:string)=>{
    const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const exportResult=()=>{
    if(!result?.ok||!current)return;
    file(`Lab07_08_${result.mode}_seed${result.seed}_target${result.spec.target}.json`,JSON.stringify({schema_version:1,experiment:'Labs 7 and 8 greenhouse',saved_at:new Date().toISOString(),implementation:result.mode,spec:result.spec,initial:result.initial,seed:result.seed,source_used:result.mode==='student'?source:'Supplied worked example',controller_sha256:result.generated.sha256,plan:result.plan,oracle:result.oracle,conventional_tests:result.manual_cases,generated_tests:result.generated_cases,comparisons:result.comparisons},null,2),'application/json');
  };
  const attach=()=>{
    if(!result?.ok||!current)return;
    const lines=['Labs 7 and 8: current greenhouse experiment',`Implementation: ${result.mode==='student'?'My Python functions':'Supplied worked example'}`,`Reading: ${reading(result.initial)}. Target: ${result.spec.target}. Seed: ${result.seed}. Tree depth: ${result.oracle.depth}.`,
      `Safety checks: ${result.guard_checks!.passed}/264. Generated-command checks: ${result.generated.passed}/132.`,
      `Plan: ${result.plan.found?(result.plan.steps.map(s=>s.action).join(', ')||'Already at the target'):'No safe plan within the horizon; controller stays OFF'}. Search expanded ${result.plan.expanded} states for this reading.`,
      `Learned oracle: ${result.oracle.train_count} training and ${result.oracle.test_count} held-out states. Accuracy ${percent(result.oracle.metrics.accuracy)}, precision ${percent(result.oracle.metrics.precision)}, recall ${percent(result.oracle.metrics.recall)}, F1 ${percent(result.oracle.metrics.f1)}.`,
      'Tests and oracle | Input-condition coverage | Confirmed faults | False alarms'];
    for(const row of result.comparisons)lines.push(`${row.method} | ${percent(row.coverage)} | ${row.found}/8 | ${row.false_alarms}/${row.executions}`);
    lines.push((result.mode==='worked'?'Supplied six inputs: ':'My six inputs: ')+JSON.stringify(result.manual_cases.map(({moisture,tank,rain})=>({moisture,tank,rain}))));
    const witness=result.comparisons[method]?.witnesses.find(w=>w.fault===fault);
    if(witness)lines.push('Selected fault example: '+JSON.stringify(witness));
    onAttachEvidence(lines.join('\n'));setStatus('This labelled result was added to Results in your report.');
  };
  const active=result?.ok?(step===0?result.initial:result.plan.steps[Math.min(step,result.plan.steps.length)-1]?.after||result.initial):{moisture,tank,rain};
  const witness=result?.ok?result.comparisons[method]?.witnesses.find(item=>item.fault===fault):null;

  return <div className="h-full overflow-y-auto bg-slate-50 text-base text-slate-800"><div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-8">
    <header><p className="text-sm font-semibold uppercase tracking-wider text-blue-900">Labs 07 and 08</p><h2 className="mt-2 text-3xl font-semibold text-slate-950">Generate and test a greenhouse controller</h2><p className="mt-3 max-w-3xl leading-7">A pump should water dry soil, stop at the target and stay off when rain or water shortage makes pumping unsuitable. Generate the program from these requirements, then find out which tests actually catch faulty decisions.</p></header>
    <section className={panel}><h3 className="text-xl font-semibold">Choose the starting reading</h3><p className="my-3 leading-7">Moisture uses a 0–10 model scale. A dry pumping step adds 2 and uses one water unit; waiting loses 1. During rain, waiting adds 1. The upper watering limit is 8 and a plan can use at most six steps.</p>
      <div className="flex flex-wrap gap-4">{[{label:'Moisture (0–10)',value:moisture,set:setMoisture,min:0,max:10},{label:'Tank (0–5 units)',value:tank,set:setTank,min:0,max:5},{label:'Target (4–7)',value:target,set:setTarget,min:4,max:7}].map(item=><label key={item.label} className="grid gap-1 text-sm">{item.label}<input className={input+' w-36'} type="number" min={item.min} max={item.max} value={item.value} disabled={busy} onChange={event=>item.set(Number(event.target.value))}/></label>)}
      <label className="grid gap-1 text-sm">Rain<select className={input} value={rain?'yes':'no'} disabled={busy} onChange={event=>setRain(event.target.value==='yes')}><option value="no">No</option><option value="yes">Yes</option></select></label></div>
      <details className="mt-4"><summary className="cursor-pointer font-semibold">Oracle settings</summary><div className="mt-3 flex gap-4"><label className="grid gap-1 text-sm">Random seed<input className={input+' w-36'} type="number" min="0" max="1000000" value={seed} disabled={busy} onChange={e=>setSeed(Number(e.target.value))}/></label><label className="grid gap-1 text-sm">Tree depth (1–6)<input className={input+' w-36'} type="number" min="1" max="6" value={depth} disabled={busy} onChange={e=>setDepth(Number(e.target.value))}/></label></div></details>
      <div className="mt-5 flex flex-wrap gap-3"><button className={primary} disabled={busy} onClick={()=>run('worked')}>Run worked example</button>{busy&&<button className={secondary} onClick={stop}>Stop Python</button>}</div>
      <p role="status" className="mt-3 text-sm leading-6 text-slate-600">{status||'The first run loads Python and NumPy. No API key or hardware is needed.'}</p>{storageError&&<p className="mt-2 text-amber-900">Browser saving is unavailable. Download your result before closing this page.</p>}{error&&<p role="alert" className="mt-3 whitespace-pre-wrap text-red-800">{error}</p>}
    </section>
    <details className={panel}><summary className="cursor-pointer text-xl font-semibold">Edit your two Python functions</summary><p className="my-3 leading-7">Complete <code>allow_action()</code>, then replace the six readings in <code>conventional_tests()</code> with cases you want to investigate. Your safety function is checked before a controller is generated.</p><div className="my-4 h-[390px]"><Editor height="100%" language="python" theme="vs-dark" value={source} onChange={value=>onSourceChange(value||'')} options={{fontSize:15,minimap:{enabled:false},wordWrap:'on',scrollBeyondLastLine:false,automaticLayout:true,readOnly:busy}}/></div><button className={primary} disabled={busy} onClick={()=>run('student')}>Run my code</button><details className="mt-4"><summary className="cursor-pointer font-semibold">Help with the safety conditions</summary><p className="mt-2 leading-7">Return True for OFF. For ON, combine four checks with <code>and</code>: <code>state["tank"] &gt; 0</code>, <code>not state["rain"]</code>, moisture below <code>spec["target"]</code>, and moisture + 2 no greater than <code>spec["maximum"]</code>. Unknown commands should return False. Test inputs must use integer moisture/tank values and Boolean rain values.</p></details></details>
    {result&&!current&&<div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950"><p className="font-semibold">Code or settings changed after this result.</p><p className="mt-2">The figures below belong to the previous labelled run. Run again before capturing or downloading a result.</p></div>}
    {result&&!result.ok&&<section className={panel+' border-red-300'}><h3 className="text-xl font-semibold text-red-900">{result.stage}</h3><p role="alert" className="my-3 whitespace-pre-wrap text-red-800">{result.error}</p>{result.guard_checks&&<><p>{result.guard_checks.passed}/{result.guard_checks.total} safety decisions matched the requirements.</p><pre className="mt-3 overflow-x-auto rounded bg-slate-950 p-4 text-sm text-slate-100">{JSON.stringify(result.guard_checks.failures,null,2)}</pre></>}</section>}
    {result?.ok&&<>
      <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-semibold">The generated controller</h3><span className="rounded bg-slate-100 px-3 py-1 text-sm font-semibold">{result.mode==='worked'?'Supplied worked example':'Your Python implementation'}</span></div><p className="my-3 leading-7">{result.guard_checks!.passed}/264 safety decisions and {result.generated.passed}/132 generated commands matched the finite-model contract. Breadth-first search explored {result.generated.expanded} states while building the full policy.</p>
      {!result.plan.found?<p className="rounded-lg bg-amber-50 p-4 text-amber-950">No safe plan reaches the target with this reading within six steps. The controller stays OFF. Check the water reserve and weather rather than forcing the pump to run.</p>:<>
        <div className="grid gap-4 sm:grid-cols-3"><div className="rounded-xl border border-slate-200 p-4"><p className="font-semibold">Soil moisture</p><p className="my-2 text-3xl font-semibold">{active.moisture}<span className="text-base font-normal"> / 10</span></p><div className="h-4 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Simulated soil moisture" aria-valuemin={0} aria-valuemax={10} aria-valuenow={active.moisture}><div className="h-full bg-emerald-700" style={{width:active.moisture*10+'%'}}/></div><p className="mt-2 text-sm">Target band {result.spec.target}–{result.spec.maximum}</p></div><div className="rounded-xl border border-slate-200 p-4"><p className="font-semibold">Water left in the tank</p><p className="my-2 text-3xl font-semibold">{active.tank}<span className="text-base font-normal"> / 5 units</span></p><div className="flex gap-1" aria-label={'Tank has '+active.tank+' water units'}>{[1,2,3,4,5].map(i=><span key={i} className={'h-5 flex-1 rounded '+(i<=active.tank?'bg-blue-800':'bg-slate-100')}/>)}</div><p className="mt-2 text-sm">Rain {active.rain?'Yes':'No'}</p></div><div className="rounded-xl border border-slate-200 p-4"><p className="font-semibold">Next pump command</p><p className="my-2 text-3xl font-semibold">{result.plan.steps[step]?.action||'OFF'}</p><p className="text-sm leading-6">{step===result.plan.steps.length?'The target band is reached.':`Step ${step+1} of ${result.plan.steps.length}.`}</p></div></div>
        <div className="mt-4 flex flex-wrap items-center gap-3"><button className={primary} disabled={!current||busy||step>=result.plan.steps.length} onClick={()=>setStep(n=>n+1)}>Next plan step</button><button className={secondary} disabled={!current||busy} onClick={()=>setStep(0)}>Restart plan</button><p className="text-sm">Showing state {step}; {result.plan.expanded} states explored for this plan.</p></div>
      </>}
      <details className="mt-4"><summary className="cursor-pointer font-semibold">Inspect the calculated plan and generated Python</summary><p className="my-3 text-sm">The downloaded program contains the policy found by search, followed by a control(state) function.</p><pre className="max-h-72 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(result.plan.steps,null,2)}</pre><pre className="mt-3 max-h-80 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.generated.code}</pre></details>
      </section>
      <section className={panel}><h3 className="text-xl font-semibold">Which tests found the faults?</h3><p className="my-3 leading-7">Both suites contain six inputs. The generator explored {result.test_search.explored} sensor states and selected cases using uncovered input conditions and the learned tree’s uncertainty. The supplied starting suite mostly covers normal watering; improve it in your code.</p><div className="overflow-x-auto"><table className="w-full text-left"><caption className="mb-2 text-left text-sm">Measured execution of eight faulty controller variants</caption><thead><tr className="border-b"><th className="py-2 pr-3">Test suite</th><th className="pr-3">Oracle</th><th className="pr-3">Condition coverage</th><th className="pr-3">Confirmed faults</th><th>False alarms</th></tr></thead><tbody>{result.comparisons.map(row=><tr key={row.method} className="border-b"><td className="py-3 pr-3">{row.method.split(' / ')[0]}</td><td className="pr-3">{row.method.split(' / ')[1]}</td><td className="pr-3">{percent(row.coverage)}</td><td className="pr-3 font-semibold">{row.found}/8 ({percent(row.mutation_score)})</td><td>{row.false_alarms}/{row.executions}</td></tr>)}</tbody></table></div><p className="mt-3 text-sm leading-6">Coverage counts nine named input conditions, not code lines. A confirmed fault needs an actually wrong output and a matching alarm. A false alarm flags an output that agrees with the contract. Each row executes 6 inputs × 8 variants = 48 comparisons.</p>
      <details className="mt-4"><summary className="cursor-pointer font-semibold">See the two sets of inputs and covered conditions</summary><div className="mt-4 grid gap-6 md:grid-cols-2"><CaseTable title={result.mode==='worked'?'Supplied conventional inputs':'Your conventional inputs'} cases={result.manual_cases}/><CaseTable title="Search-generated inputs" cases={result.generated_cases}/></div><p className="mt-4 text-sm leading-6">Conditions: {result.partitions?.join(', ')||'dry soil, at target, above target, empty tank, one water unit, rain, just below target, exact water reserve, insufficient reserve'}.</p>{[result.comparisons[0],result.comparisons[2]].map(row=><p key={row.method} className="mt-2 text-sm leading-6">{row.method.split(' / ')[0]} misses: {row.uncovered.join(', ')||'none of the named conditions'}.</p>)}</details>
      <div className="mt-5 border-t border-slate-200 pt-4"><h4 className="text-lg font-semibold">Inspect one fault</h4><div className="mt-3 flex flex-wrap gap-3"><label className="grid gap-1 text-sm">Fault<select className={input+' max-w-full'} value={fault} onChange={e=>setFault(e.target.value)}>{result.fault_catalog.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label><label className="grid gap-1 text-sm">Testing method<select className={input+' max-w-full'} value={method} onChange={e=>setMethod(Number(e.target.value))}>{result.comparisons.map((row,i)=><option key={i} value={i}>{row.method}</option>)}</select></label></div>{witness?<p className="mt-3 rounded-lg bg-amber-50 p-4 leading-7">Reading: {reading(witness.state)}. Expected {witness.expected}; faulty program returned {witness.actual}; the selected oracle expected {witness.oracle}. This test confirmed the fault.</p>:<p className="mt-3 leading-7">This suite and oracle did not confirm this fault. Inspect the conditions and try a different input in your six tests.</p>}<details className="mt-3"><summary className="cursor-pointer font-semibold">Show the actual code change</summary><pre className="mt-3 overflow-x-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.fault_catalog.find(item=>item.id===fault)?.code}</pre><p className="mt-2 text-sm">Each variant wraps the generated control function as original(state).</p></details></div>
      </section>
      <section className={panel}><h3 className="text-xl font-semibold">How accurate was the learned oracle?</h3><p className="my-3 leading-7">The decision tree was fitted to {result.oracle.train_count} trusted examples and evaluated on {result.oracle.test_count} separate states. It predicts the expected ON/OFF command. Labels come from the contract, not from the faulty programs.</p><div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{(['accuracy','precision','recall','f1'] as const).map(name=><div key={name}><p className="text-sm font-semibold uppercase">{name}</p><p className="mt-1 text-2xl font-semibold">{percent(result.oracle.metrics[name])}</p></div>)}</div><p className="mt-4 text-sm leading-6">Seed {result.oracle.seed}; tree depth {result.oracle.depth}. Precision, recall and F1 refer to ON. Held-out confusion counts: TP {result.oracle.metrics.tp}, FP {result.oracle.metrics.fp}, FN {result.oracle.metrics.fn}, TN {result.oracle.metrics.tn}. Examples come from the finite simulation, so these metrics do not establish performance on physical sensor data.</p><details className="mt-4"><summary className="cursor-pointer font-semibold">Read its learned rules and mistakes</summary><pre className="my-3 overflow-x-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.oracle.rules}</pre>{result.oracle.mistakes.length?result.oracle.mistakes.map((item,i)=><p className="my-2 text-sm leading-6" key={i}>{reading(item.state)}: contract {item.expected}, learned {item.predicted}.</p>):<p className="mt-3">No held-out mistakes in this run.</p>}</details></section>
      <section className={panel}><h3 className="text-xl font-semibold">Save this experiment</h3><p className="my-3 leading-7">Capture this labelled run before trying another setting. The JSON contains only this experiment. The controller download is executable Python. Use four short report answers and the measured comparison table.</p><div className="flex flex-wrap gap-3"><button className={primary} disabled={!current||busy} onClick={attach}>Add this result to report</button><button className={secondary} disabled={!current||busy} onClick={()=>file('greenhouse_controller.py',result.generated.code,'text/x-python')}>Download controller.py</button><button className={secondary} disabled={!current||busy} onClick={exportResult}>Download this result JSON</button><button className={secondary} onClick={onOpenReport}>Open report</button></div></section>
    </>}
  </div></div>;
}
