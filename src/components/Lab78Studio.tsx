import React, {useEffect, useRef, useState} from 'react';
import Editor from '@monaco-editor/react';
import engine from '../../labs/lab07-08-smart-room/engine.py?raw';
import dataset from '../../labs/lab07-08-smart-room/dataset.json';
import {loadRoomCsv} from '../lib/lab78-data';

type Command = {light:boolean;fan:boolean};
type Memory = Command & {fan_seconds:number;empty_seconds:number;occupied:boolean};
type Frame = {timestamp:string;co2:number|null;temperature:number;humidity:number;light_lux:number;occupied:boolean;age_seconds:number;dt_seconds:number;duration_seconds:number;source:string;source_id:string};
type TraceRow = {frame:Frame;before:Memory;command:Command;after:Memory};
type Stats = {estimated_wh:number;fan_minutes:number;light_minutes:number;switches:number;objective:number;violations:unknown[]};
type Witness = {fault:string;scenario:string;origin:string;timestamp:string;frame:Frame;before:Memory;command:Command;violations:string[];oracle:string};
type Comparison = {method:string;scenarios:number;frames:number;coverage:number;found:number;total_faults:number;mutation_score:number;detected:string[];false_alarms:number;missed_unsafe_outputs:number;unsafe_outputs:number;executions:number;uncovered:string[];witnesses:Witness[]};
type Scenario = {id:string;title:string;origin:string;source_timestamp:string;changed_fields:string[];conditions:string[]};
type Result = {ok:boolean;mode:'worked'|'student';completed_at:string;stage?:string;error?:string;checks:{passed:number;total:number;failures:unknown[]};
  spec:{co2_on:number;co2_off:number;switch_cost:number;[key:string]:number};seed:number;window:{id:string;index:number;label:string};injection:string;
  generated:{source:string;sha256:string;states:number;passed:number;total:number};
  plan:{route:TraceRow[];expanded:number;edges:number;stats:Stats};baseline:{stats:Stats};
  oracle:{seed:number;depth:number;training_frames:number;training_examples:number;training_available:number;test_frames:number;test_examples:number;train_start:string;train_end:string;test_start:string;test_end:string;rules:string;note:string;training_indices_sha256:string;
    metrics:{accuracy:number;precision:number;recall:number;f1:number;tp:number;fp:number;fn:number;tn:number};mistakes:{timestamp:string;co2:number;occupied:boolean;command:Command;expected:string;predicted:string}[]};
  catalog:Scenario[];manual_ids:string[];generated_ids:string[];conditions:string[];comparisons:Comparison[];
  search:{explored:number;budget:number;selected:string[];criterion:string};faults:{id:string;title:string;change:string}[];
  data:{rows:number;train_rows:number;test_rows:number;csv_sha256:string};
};
type Props = {source:string;onSourceChange:(source:string)=>void;isInstructorPreview?:boolean;onOpenReport:()=>void;onAttachEvidence:(text:string)=>void;onVerification:(passed:number,total:number)=>void;onInvalidateVerification:()=>void};
const primary='rounded-lg bg-blue-900 px-4 py-2.5 text-base font-semibold text-white disabled:opacity-50';
const secondary='rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-base font-medium text-slate-800 disabled:opacity-50';
const input='rounded-lg border border-slate-300 bg-white px-3 py-2 text-base';
const panel='rounded-xl border border-slate-200 bg-white p-5 sm:p-6';
const percentage=(n:number)=>(100*n).toFixed(2)+'%';
const device=(n:boolean)=>n?'ON':'OFF';
const decimal=(n:number)=>n.toFixed(2);

function TraceChart({rows,at,threshold,onSelect}:{rows:TraceRow[];at:number;threshold:number;onSelect:(index:number)=>void}) {
  const left=64,right=1040,width=right-left,max=Math.max(1400,threshold+100,...rows.map(r=>r.frame.co2||0));
  const x=(i:number)=>left+i/(rows.length-1)*width;
  const y=(value:number)=>190-value/max*160;
  let path='';let active=false;
  rows.forEach((row,i)=>{if(row.frame.co2===null){active=false;return;}path+=(active?' L':' M')+x(i)+','+y(row.frame.co2);active=true;});
  return <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
    <svg viewBox="0 0 1080 350" className="w-full min-w-[660px]" role="img" aria-label="Recorded CO2, occupancy, light and fan commands over the selected recording">
      {[0,max/2,max].map(value=><g key={value}><line x1={left} x2={right} y1={y(value)} y2={y(value)} stroke="#e2e8f0"/><text x={left-8} y={y(value)+5} textAnchor="end" fontSize="13" fill="#475569">{Math.round(value)}</text></g>)}
      <text x={left} y="17" fontSize="14" fill="#334155">CO₂ (ppm)</text>
      <line x1={left} x2={right} y1={y(threshold)} y2={y(threshold)} stroke="#b45309" strokeDasharray="6 5"/>
      <text x={right-2} y={y(threshold)-6} textAnchor="end" fontSize="13" fill="#92400e">Fan request {threshold} ppm</text>
      <path d={path} fill="none" stroke="#1e40af" strokeWidth="2.5"/>
      {[{label:'Occupied',value:(r:TraceRow)=>r.frame.occupied,color:'#475569'},
        {label:'Light',value:(r:TraceRow)=>r.command.light,color:'#a16207'},
        {label:'Fan',value:(r:TraceRow)=>r.command.fan,color:'#047857'}].map((track,t)=><g key={track.label}>
        <text x={left-8} y={228+t*30} textAnchor="end" fontSize="13" fill="#334155">{track.label}</text>
        <rect x={left} y={214+t*30} width={width} height="18" fill="#f1f5f9"/>
        {rows.map((row,i)=>track.value(row)&&<rect key={i} x={x(i)} y={214+t*30} width={width/rows.length+1} height="18" fill={track.color}/>)}
      </g>)}
      {rows.map((row,i)=>row.frame.age_seconds>120||row.frame.co2===null?<rect key={i} x={x(i)} y="26" width={width/rows.length+1} height="280" fill="#b91c1c" opacity=".14"/>:null)}
      <line x1={x(at)} x2={x(at)} y1="26" y2="305" stroke="#0f172a" strokeWidth="1.5"/>
      {[0,Math.floor(rows.length/2),rows.length-1].map(i=><text key={i} x={x(i)} y="334" textAnchor="middle" fontSize="14" fill="#475569">{rows[i].frame.timestamp.slice(11)}</text>)}
      {rows.map((_,i)=><rect key={i} x={x(i)-3} y="25" width={Math.max(8,width/rows.length)} height="285" fill="transparent" onClick={()=>onSelect(i)} style={{cursor:'pointer'}}/>) }
    </svg>
  </div>;
}

export function Lab78Studio({source,onSourceChange,isInstructorPreview,onOpenReport,onAttachEvidence,onVerification,onInvalidateVerification}:Props) {
  const key='aise:lab78:smart-room:v1:'+(isInstructorPreview?'instructor':'student');
  const [saved]=useState(()=>{try{return JSON.parse(localStorage.getItem(key)||'{}');}catch{return {};}});
  const [windowId,setWindowId]=useState(saved.windowId??'busy');
  const [co2,setCo2]=useState<number>(saved.co2??1000),[switchCost,setSwitchCost]=useState<number>(saved.switchCost??1);
  const [injection,setInjection]=useState(saved.injection??'none');
  const [seed,setSeed]=useState<number>(saved.seed??17),[depth,setDepth]=useState<number>(saved.depth??4);
  const [result,setResult]=useState<Result|null>(saved.result??null),[stamp,setStamp]=useState(saved.stamp??'');
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[savingError,setSavingError]=useState(false);
  const [at,setAt]=useState(0),[playing,setPlaying]=useState(false),[fault,setFault]=useState('stale'),[method,setMethod]=useState(2);
  const worker=useRef<Worker|null>(null),pending=useRef<{resolve:(r:Result)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}|null>(null);
  const mounted=useRef(true);
  const signature=JSON.stringify({source,windowId,co2,switchCost,injection,seed,depth});
  const current=!!result&&stamp===signature;
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify({windowId,co2,switchCost,injection,seed,depth,result,stamp}));setSavingError(false);}catch{setSavingError(true);}},[windowId,co2,switchCost,injection,seed,depth,result,stamp,key]);
  useEffect(()=>{if(current&&result?.ok&&result.mode==='student')onVerification(result.checks.passed+result.generated.passed,result.checks.total+result.generated.total);else onInvalidateVerification();},[current,result]);
  useEffect(()=>{
    if(!playing||!current||!result?.ok)return;
    const timer=setInterval(()=>setAt(index=>{if(index>=result.plan.route.length-1){setPlaying(false);return index;}return index+1;}),250);
    return()=>clearInterval(timer);
  },[playing,current,result]);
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
      worker.current.onerror=event=>{if(mounted.current)setError(event.message||'Python could not start.');stop();};
    }
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(stop,180000);pending.current={resolve,reject,timer};
      worker.current!.postMessage({id:1,engine,request,metadata:dataset,datasetUrl:new URL('/data/lab78/room-readings.csv.gz',location.href).href});
    });
  };
  const run=async(mode:'worked'|'student')=>{
    if(!Number.isInteger(co2)||co2<900||co2>1400||!Number.isFinite(switchCost)||switchCost<0||switchCost>4||!Number.isInteger(seed)||seed<0||seed>1000000||!Number.isInteger(depth)||depth<1||depth>7){setError('Use the values within the ranges shown beside the controls.');return;}
    const snapshot=signature;setBusy(true);setPlaying(false);setError('');setStatus('Starting Python…');
    try{
      const value=await execute({mode,source,window:windowId,co2_on:co2,switch_cost:switchCost,injection,seed,depth});
      if(!mounted.current)return;
      value.completed_at=new Date().toISOString();setResult(value);setStamp(snapshot);setAt(0);
      setStatus(value.ok?'Experiment complete. The trace, generated service, fitted model and fault counts below belong to this run.':'Read the counterexample, correct your function and run again.');
    }catch(reason){if(mounted.current)setError(String(reason));}
    finally{if(mounted.current)setBusy(false);}
  };
  const download=(name:string,content:string,type:string)=>{
    const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const exportExperiment=()=>{
    if(!result?.ok||!current)return;
    const rows=result.comparisons.map(({witnesses,...row})=>row);
    const witness=result.comparisons[method].witnesses.find(w=>w.fault===fault)||null;
    download(`Labs07_08_smart_room_${result.mode}_seed${result.seed}.json`,JSON.stringify({schema_version:2,experiment:'Smart-room software release review',completed_at:result.completed_at,
      implementation:result.mode,spec:result.spec,window:result.window,injection:result.injection,data:result.data,
      source_used:result.mode==='student'?source:'Supplied controller implementation',generated_service_sha256:result.generated.sha256,
      checks:result.checks,compiled_service_checks:{passed:result.generated.passed,total:result.generated.total},
      planned_service:result.plan.stats,conventional_service:result.baseline.stats,
      oracle:result.oracle,manual_scenarios:result.manual_ids,generated_scenarios:result.generated_ids,comparisons:rows,selected_counterexample:witness},null,2),'application/json');
  };
  const exportTrace=()=>{
    if(!result?.ok||!current)return;
    const header='timestamp,source_file,source_row,CO2_ppm,temperature_C,occupied,sensor_age_seconds,light,fan,fan_seconds,vacant_seconds';
    const lines=result.plan.route.map(r=>[r.frame.timestamp,r.frame.source,r.frame.source_id,r.frame.co2??'',r.frame.temperature,+r.frame.occupied,r.frame.age_seconds,+r.command.light,+r.command.fan,r.after.fan_seconds,r.after.empty_seconds].join(','));
    download('smart_room_replay.csv',[header,...lines].join('\n'),'text/csv');
  };
  const downloadData=async()=>{
    try{
      const text=await loadRoomCsv('/data/lab78/room-readings.csv.gz');
      download('UCI_occupancy_detection_all_20560_records.csv',text,'text/csv');
    }catch(reason){setError(String(reason));}
  };
  const capture=()=>{
    if(!result?.ok||!current)return;
    const lines=['Labs 7 and 8: smart-room software experiment',`Completed: ${result.completed_at}. Implementation: ${result.mode==='student'?'My functions':'Supplied service'}.`,
      `Data: ${result.data.rows} original recordings. Window: ${result.plan.route[0].frame.timestamp} to ${result.plan.route.at(-1)!.frame.timestamp}. Replay injection: ${result.injection}.`,
      `CO2 ON/OFF: ${result.spec.co2_on}/${result.spec.co2_off} ppm. Seed ${result.seed}; depth ${result.oracle.depth}; switching penalty ${result.spec.switch_cost} Wh-equivalent.`,
      `Function checks ${result.checks.passed}/${result.checks.total}; compiled-service trace checks ${result.generated.passed}/${result.generated.total}.`,
      `Planned service: ${decimal(result.plan.stats.estimated_wh)} estimated Wh, ${result.plan.stats.switches} device switches, objective ${decimal(result.plan.stats.objective)}, ${result.plan.stats.violations.length} requirement violations.`,
      `Conventional service: ${decimal(result.baseline.stats.estimated_wh)} estimated Wh, ${result.baseline.stats.switches} device switches, objective ${decimal(result.baseline.stats.objective)}.`,
      'Power assumptions: 40 W light and 60 W fan. The recorded sensor values do not respond to these virtual commands.',
      `Oracle: ${result.oracle.training_frames} training frames / ${result.oracle.training_examples} candidate examples from ${result.oracle.train_start} to ${result.oracle.train_end}; ${result.oracle.test_frames} held-out frames / ${result.oracle.test_examples} candidate examples from ${result.oracle.test_start} to ${result.oracle.test_end}.`,
      `Unsafe-command metrics: accuracy ${percentage(result.oracle.metrics.accuracy)}, precision ${percentage(result.oracle.metrics.precision)}, recall ${percentage(result.oracle.metrics.recall)}, F1 ${percentage(result.oracle.metrics.f1)}.`,
      'Suite and oracle | Condition coverage | Confirmed faults | False alarms'];
    result.comparisons.forEach(row=>lines.push(`${row.method} | ${percentage(row.coverage)} | ${row.found}/${row.total_faults} | ${row.false_alarms}/${row.executions}`));
    lines.push('Conventional scenarios: '+result.manual_ids.join(', '),'Generated scenarios: '+result.generated_ids.join(', '));
    const witness=result.comparisons[method].witnesses.find(w=>w.fault===fault);
    if(witness)lines.push('Selected counterexample: '+JSON.stringify(witness));
    onAttachEvidence(lines.join('\n'));setStatus('This labelled experiment was added to Testing evidence in your report.');
  };
  const row=result?.ok?result.plan.route[at]:null;
  const witness=result?.ok?result.comparisons[method].witnesses.find(w=>w.fault===fault):null;
  return <div className="h-full overflow-y-auto bg-slate-50 text-base text-slate-800"><div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-8">
    <header><p className="text-sm font-semibold uppercase tracking-wider text-blue-900">Labs 07 and 08</p><h2 className="mt-2 text-3xl font-semibold text-slate-950">Smart-room software release review</h2><p className="mt-3 max-w-4xl leading-7">A building team needs a lighting and ventilation service that behaves correctly when people leave, CO₂ changes and sensors stop reporting. Generate the service from its requirements, replay a real office recording and use testing evidence to decide whether it is ready to release.</p></header>
    <section className={panel}>
      <div className="grid gap-4 sm:grid-cols-3">{[{value:'20,560',label:'original sensor records'},{value:'10,808 / 9,752',label:'earlier training / later test records'},{value:'10',label:'executable software faults'}].map(item=><div key={item.label}><p className="text-2xl font-semibold text-slate-950">{item.value}</p><p className="mt-1 text-sm text-slate-600">{item.label}</p></div>)}</div>
      <details className="mt-5 border-t border-slate-200 pt-4"><summary className="cursor-pointer font-semibold">Read the data source and download the measurements</summary><p className="mt-3 leading-7">{dataset.name}, Luis Candanedo, DOI {dataset.doi}, {dataset.license}. Temperature, humidity, light and CO₂ were recorded in an office. Occupancy labels came from timestamped photographs. Original numbers are preserved; the rows are sorted by time and retain their source file and row ID.</p><p className="mt-3 leading-7">Training period: {dataset.train_start} to {dataset.train_end}. Test period: {dataset.test_start} to {dataset.test_end}. The learned oracle uses requirement-derived command labels. The data contains no measured fan commands. No physical device is controlled by this website.</p><div className="mt-4 flex flex-wrap items-center gap-4"><button className={secondary} onClick={downloadData}>Download all 20,560 readings</button><a className="font-medium text-blue-900 underline" href={dataset.source_url} target="_blank" rel="noreferrer">UCI dataset and attribution</a></div></details>
    </section>
    <section className={panel}><h3 className="text-xl font-semibold">Run a room recording</h3>
      <p className="my-3 leading-7">The service keeps lights on during occupancy and a 120-second departure grace period. The fan has a 120-second minimum run time and separate ON/OFF thresholds. A stale or missing required value commands both devices ON. Read R1 to R5 in Theory before changing the service.</p>
      <div className="grid gap-4 md:grid-cols-2"><label className="grid gap-1 text-sm">Held-out recording<select className={input+' min-w-0'} value={windowId} disabled={busy} onChange={e=>{setWindowId(e.target.value);setPlaying(false);}}>{dataset.windows.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Sensor fault during replay<select className={input} value={injection} disabled={busy} onChange={e=>{setInjection(e.target.value);setPlaying(false);}}><option value="none">None: original measurements</option><option value="stale">Inject three stale readings</option><option value="missing">Inject three missing CO₂ values</option></select></label>
        <label className="grid gap-1 text-sm">CO₂ ON trigger (900–1,400 ppm)<input className={input} type="number" min={900} max={1400} step={50} value={co2} disabled={busy} onChange={e=>setCo2(Number(e.target.value))}/><span className="text-slate-600">OFF threshold is 200 ppm lower.</span></label>
        <label className="grid gap-1 text-sm">Switching penalty (0–4 Wh-equivalent)<input className={input} type="number" min={0} max={4} step={0.5} value={switchCost} disabled={busy} onChange={e=>setSwitchCost(Number(e.target.value))}/><span className="text-slate-600">The planner balances estimated energy and device switching.</span></label>
      </div>
      <details className="mt-4"><summary className="cursor-pointer font-semibold">Learned-oracle settings</summary><div className="mt-3 flex flex-wrap gap-4"><label className="grid gap-1 text-sm">Random seed<input className={input+' w-36'} type="number" min={0} max={1000000} value={seed} disabled={busy} onChange={e=>setSeed(Number(e.target.value))}/></label><label className="grid gap-1 text-sm">Tree depth (1–7)<input className={input+' w-36'} type="number" min={1} max={7} value={depth} disabled={busy} onChange={e=>setDepth(Number(e.target.value))}/></label></div></details>
      <div className="mt-5 flex flex-wrap gap-3"><button className={primary} disabled={busy} onClick={()=>run('worked')}>Run supplied service</button>{busy&&<button className={secondary} onClick={stop}>Stop Python</button>}</div><p role="status" className="mt-3 text-sm leading-6 text-slate-600">{status||'The first run loads Python, NumPy and the bundled room recordings. No API key is needed.'}</p>{savingError&&<p className="mt-3 text-amber-900">Browser saving is unavailable. Download your work before closing this page.</p>}{error&&<p role="alert" className="mt-3 whitespace-pre-wrap text-red-800">{error}</p>}
    </section>
    <details className={panel}><summary className="cursor-pointer text-xl font-semibold">Implement and test your Python service</summary><p className="my-3 leading-7">Complete the command constraints in <code>is_allowed()</code> and the timer/state update in <code>advance_state()</code>. The supplied <code>fresh()</code> and <code>observe()</code> helpers handle input validity and elapsed time. Use the scenario catalog below to improve your eight conventional tests.</p><div className="my-4 h-[470px]"><Editor height="100%" language="python" theme="vs-dark" value={source} onChange={value=>onSourceChange(value||'')} options={{fontSize:15,minimap:{enabled:false},wordWrap:'on',scrollBeyondLastLine:false,automaticLayout:true,readOnly:busy}}/></div><button className={primary} disabled={busy} onClick={()=>run('student')}>Run my service</button><details className="mt-4"><summary className="cursor-pointer font-semibold">Help with state and timing</summary><p className="mt-2 leading-7"><code>observe(state, frame, spec)</code> returns the vacancy and fan timers at this timestamp. A newly started fan has run for zero seconds. A continuing fan keeps the elapsed value. Store the current occupancy so the next frame can distinguish a new departure from an already empty room. Evaluate fresh input before comparing a possibly missing CO₂ value.</p></details></details>
    {result&&!current&&<div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950"><p className="font-semibold">Code or settings changed after this result.</p><p className="mt-2">The figures below belong to the previous run. Run again before replaying, capturing or downloading this experiment.</p></div>}
    {result&&!result.ok&&<section className={panel+' border-red-300'}><h3 className="text-xl font-semibold text-red-900">{result.stage}</h3><p role="alert" className="my-3 whitespace-pre-wrap text-red-800">{result.error}</p>{result.checks&&<><p>{result.checks.passed}/{result.checks.total} command and elapsed-time checks passed.</p><pre className="mt-3 overflow-x-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(result.checks.failures,null,2)}</pre></>}</section>}
    {result?.ok&&row&&<>
      <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-semibold">Replay the generated service</h3><span className="rounded bg-slate-100 px-3 py-1 text-sm font-semibold">{result.mode==='worked'?'Supplied implementation':'Your Python implementation'}</span></div><p className="my-3 leading-7">{result.plan.route[0].frame.timestamp} to {result.plan.route.at(-1)!.frame.timestamp}. Occupancy and CO₂ are recorded inputs. The light and fan tracks are commands issued by the compiled service. Red bands identify injected sensor failures.</p>
        <TraceChart rows={result.plan.route} at={at} threshold={result.spec.co2_on} onSelect={i=>{if(current&&!busy){setAt(i);setPlaying(false);}}}/>
        <div className="mt-4 flex flex-wrap items-center gap-3"><button className={primary} disabled={!current||busy} onClick={()=>{if(at===result.plan.route.length-1)setAt(0);setPlaying(value=>!value);}}>{playing?'Pause replay':'Play replay'}</button><button className={secondary} disabled={!current||busy||at>=result.plan.route.length-1} onClick={()=>{setPlaying(false);setAt(i=>i+1);}}>Next reading</button><button className={secondary} disabled={!current||busy} onClick={()=>{setPlaying(false);setAt(0);}}>Restart</button><span className="text-sm">Reading {at+1} / {result.plan.route.length}</span></div>
        <input className="mt-4 w-full accent-blue-900" aria-label="Replay position" type="range" min={0} max={result.plan.route.length-1} value={at} disabled={!current||busy} onChange={e=>{setPlaying(false);setAt(Number(e.target.value));}}/>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{label:row.frame.timestamp,value:row.frame.occupied?'Room occupied':'Room vacant'},
          {label:`Temperature ${decimal(row.frame.temperature)} °C; CO₂`,value:row.frame.co2===null?'Missing':decimal(row.frame.co2)+' ppm'},
          {label:'Light / fan commands',value:device(row.command.light)+' / '+device(row.command.fan)},
          {label:'Vacant / fan elapsed seconds',value:row.after.empty_seconds+' / '+row.after.fan_seconds}].map(item=><div className="rounded-lg border border-slate-200 p-4" key={item.label}><p className="text-sm text-slate-600">{item.label}</p><p className="mt-2 text-lg font-semibold">{item.value}</p></div>)}</div>
        <p className="mt-3 text-sm leading-6">Source: {row.frame.source}, row {row.frame.source_id}. Replay sensor age: {row.frame.age_seconds} seconds (assumed fresh unless a fault is injected). The timers use the recorded timestamps, including their second-level variation.</p>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">Inspect this software transition</summary><pre className="mt-3 max-h-80 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(row,null,2)}</pre></details>
      </section>
      <section className={panel}><h3 className="text-xl font-semibold">Planning and generated software</h3><p className="my-3 leading-7">Search explored {result.plan.expanded.toLocaleString()} time/state nodes and {result.plan.edges.toLocaleString()} allowed transitions. It generated an executable Python service using {result.generated.states} abstract input/state combinations. Function checks: {result.checks.passed}/{result.checks.total}. Compiled-service replay checks: {result.generated.passed}/{result.generated.total}.</p>
        <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b"><th className="py-2 pr-3">Controller</th><th className="pr-3">Estimated Wh</th><th className="pr-3">Device switches</th><th className="pr-3">Objective</th><th>Requirement violations</th></tr></thead><tbody>{[{name:'Conventional reactive service',stats:result.baseline.stats},{name:'Search-planned service',stats:result.plan.stats}].map(item=><tr className="border-b" key={item.name}><td className="py-3 pr-3">{item.name}</td><td>{decimal(item.stats.estimated_wh)}</td><td>{item.stats.switches}</td><td>{decimal(item.stats.objective)}</td><td>{item.stats.violations.length}</td></tr>)}</tbody></table></div>
        <p className="mt-3 text-sm leading-6">Objective = estimated Wh + switching penalty × device switches. The model assumes a 40 W light and 60 W fan. The conventional service chooses the lowest-power allowed command now; search considers the whole known recording. Matching results are possible. This offline comparison does not establish savings in a real building.</p>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">Inspect the generated Python service</summary><p className="mt-3 leading-7">The generated <code>step(frame, state)</code> interface returns a command and next state. Verified command constraints are compiled into a decision table. Readings outside the planned path use an allowed fallback.</p><pre className="mt-3 max-h-96 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.generated.source}</pre></details>
      </section>
      <section className={panel}><h3 className="text-xl font-semibold">Which tests catch the software faults?</h3><p className="my-3 leading-7">Each suite has eight scenarios of eight frames. The generator searched {result.search.explored} candidate scenarios using condition coverage and the learned tree’s uncertainty. The faulty programs are then executed against both suites.</p><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b"><th className="py-2 pr-3">Suite</th><th className="pr-3">Oracle</th><th className="pr-3">Condition coverage</th><th className="pr-3">Confirmed faults</th><th>False alarms</th></tr></thead><tbody>{result.comparisons.map(item=><tr key={item.method} className="border-b"><td className="py-3 pr-3">{item.method.split(' / ')[0]}</td><td className="pr-3">{item.method.split(' / ')[1]}</td><td className="pr-3">{percentage(item.coverage)}</td><td className="pr-3 font-semibold">{item.found}/{item.total_faults}</td><td>{item.false_alarms}/{item.executions}</td></tr>)}</tbody></table></div>
        <p className="mt-3 text-sm leading-6">Coverage counts ten named input/state conditions, not code lines. A confirmed fault needs both an invalid output and an oracle alarm. A false alarm flags an acceptable output. Each row executes 8 scenarios × 8 frames × 10 faulty versions = {result.comparisons[0].executions} checks.</p>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">Choose and inspect test scenarios</summary><p className="my-3 leading-7">Copy eight distinct IDs into <code>conventional_tests()</code>. Measured scenarios preserve the recorded readings. Injected scenarios change sensor values or starting memory to test a particular requirement; their timestamps identify the source recording.</p><p className="my-2 text-sm leading-6">Conventional suite: {result.manual_ids.join(', ')}.</p><p className="my-2 text-sm leading-6">Generated suite: {result.generated_ids.join(', ')}.</p><div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="py-2 pr-3">ID</th><th className="pr-3">Scenario</th><th className="pr-3">Origin</th><th>Conditions</th></tr></thead><tbody>{result.catalog.map(s=><tr key={s.id} className="border-b"><td className="py-3 pr-3 font-mono">{s.id}</td><td className="pr-3">{s.title}<span className="mt-1 block text-slate-600">{s.source_timestamp}</span></td><td className="pr-3">{s.origin}</td><td>{s.conditions.join(', ')}</td></tr>)}</tbody></table></div><p className="mt-4 text-sm leading-6">Conditions: {result.conditions.join(', ')}.</p>{[result.comparisons[0],result.comparisons[2]].map(item=><p key={item.method} className="mt-2 text-sm leading-6">{item.method.split(' / ')[0]} does not cover: {item.uncovered.join(', ')||'none of the named conditions'}.</p>)}</details>
        <div className="mt-5 border-t border-slate-200 pt-4"><h4 className="text-lg font-semibold">Read a timestamped counterexample</h4><div className="mt-3 flex flex-wrap gap-3"><label className="grid gap-1 text-sm">Software fault<select className={input+' max-w-full'} value={fault} onChange={e=>setFault(e.target.value)}>{result.faults.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select></label><label className="grid gap-1 text-sm">Testing method<select className={input+' max-w-full'} value={method} onChange={e=>setMethod(Number(e.target.value))}>{result.comparisons.map((m,i)=><option key={i} value={i}>{m.method}</option>)}</select></label></div><p className="mt-3 text-sm leading-6">Faulty change: {result.faults.find(f=>f.id===fault)?.change}.</p>{witness?<><p className="mt-3 rounded-lg bg-amber-50 p-4 leading-7">{witness.timestamp}, scenario {witness.scenario} ({witness.origin}). The faulty service issued light {device(witness.command.light)}, fan {device(witness.command.fan)}. It violated {witness.violations.join(', ')}. The selected oracle flagged this output.</p><details className="mt-3"><summary className="cursor-pointer font-semibold">See the input and monitored state</summary><pre className="mt-3 overflow-x-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(witness,null,2)}</pre></details></>:<p className="mt-3 leading-7">This suite and oracle did not confirm this fault. Check whether the required sequence is in the suite and whether the oracle recognises the invalid output.</p>}</div>
      </section>
      <section className={panel}><h3 className="text-xl font-semibold">Does the learned oracle judge commands correctly?</h3><p className="my-3 leading-7">The tree was fitted to {result.oracle.training_frames.toLocaleString()} sampled frames from the earlier recordings, with four candidate commands per frame ({result.oracle.training_examples.toLocaleString()} examples). It was tested on all {result.oracle.test_frames.toLocaleString()} later frames ({result.oracle.test_examples.toLocaleString()} examples). Training labels come from R1 to R5, not faulty-program outputs. Controller memory is reconstructed by replaying the conventional service; it is not a device measurement.</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{(['accuracy','precision','recall','f1'] as const).map(name=><div key={name}><p className="text-sm font-semibold uppercase">{name}</p><p className="mt-1 text-2xl font-semibold">{percentage(result.oracle.metrics[name])}</p></div>)}</div>
        <p className="mt-4 text-sm leading-6">Positive means an unsafe command. TP {result.oracle.metrics.tp}, FP {result.oracle.metrics.fp}, FN {result.oracle.metrics.fn}, TN {result.oracle.metrics.tn}. Seed {result.oracle.seed}; depth {result.oracle.depth}. Training ends {result.oracle.train_end}; testing begins {result.oracle.test_start}. Injected outages and boundary tests are excluded from these normal-recording metrics.</p>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">Read the learned rules and held-out mistakes</summary><pre className="my-3 max-h-96 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.oracle.rules}</pre>{result.oracle.mistakes.length?result.oracle.mistakes.map((m,i)=><p key={i} className="my-2 text-sm leading-6">{m.timestamp}; CO₂ {decimal(m.co2)} ppm; occupied {m.occupied?'Yes':'No'}; light {device(m.command.light)}, fan {device(m.command.fan)}. Contract: {m.expected}. Learned: {m.predicted}.</p>):<p className="mt-3">No normal-recording mistakes in this run. Examine the injected-case fault results before drawing a release conclusion.</p>}</details>
      </section>
      <section className={panel}><h3 className="text-xl font-semibold">Save the software and release evidence</h3><p className="my-3 leading-7">Capture this labelled experiment before changing settings. The JSON contains the current run’s settings, counts, model results and selected counterexample. The replay CSV contains the full 120-reading trace. Keep your report to four answers, about 450–600 words altogether, excluding captured results and code.</p><div className="flex flex-wrap gap-3"><button className={primary} disabled={!current||busy} onClick={capture}>Add this result to report</button><button className={secondary} disabled={!current||busy} onClick={()=>download('smart_room_controller.py',result.generated.source,'text/x-python')}>Download generated service.py</button><button className={secondary} disabled={!current||busy} onClick={exportExperiment}>Download this experiment JSON</button><button className={secondary} disabled={!current||busy} onClick={exportTrace}>Download replay CSV</button><button className={secondary} onClick={onOpenReport}>Open report</button></div></section>
    </>}
  </div></div>;
}
