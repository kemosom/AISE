import React,{useEffect,useRef,useState} from 'react';
import Editor from '@monaco-editor/react';
import JSZip from 'jszip';
import runtime from '../../labs/lab07-08-amazon/lab78_runtime.py?raw';
import quality from '../../labs/lab07-08-amazon/lab78_quality.py?raw';
import planning from '../../labs/lab07-08-amazon/lab78_planning.py?raw';
import testing from '../../labs/lab07-08-amazon/lab78_testing.py?raw';
import engine from '../../labs/lab07-08-amazon/lab78_engine.py?raw';
import baselineSource from '../../labs/lab07-08-amazon/dispatcher.py?raw';
import starterTests from '../../labs/lab07-08-amazon/test_dispatcher.py?raw';
import serviceServer from '../../labs/lab07-08-amazon/service/server.py?raw';
import servicePage from '../../labs/lab07-08-amazon/service/service.html?raw';
import serviceVerifier from '../../labs/lab07-08-amazon/service/verify_service.py?raw';
import serviceApi from '../../labs/lab07-08-amazon/service/API.md?raw';
import serviceReadme from '../../labs/lab07-08-amazon/service/README.md?raw';
import dataset from '../../labs/lab07-08-amazon/dataset.json';
import {loadAmazonData} from '../lib/lab78-data';
import {Lab78SolutionChallenge} from './Lab78SolutionChallenge';

const sources={lab78_runtime:runtime,lab78_quality:quality,lab78_planning:planning,lab78_testing:testing,lab78_engine:engine};
const engineVersion=Object.values(sources).join('').split('').reduce((hash,c)=>(Math.imul(hash,31)+c.charCodeAt(0))|0,0);
type Event={event_id:string;kind:string;stop_id:string;package_id?:string;at:number;delay_seconds?:number};
type State={cursor:number;arrived:boolean;unique_completed:number;ledger_entries:number;attempts:number;clock:number;last_outcome:string};
type TraceRow={event:Event;before:State;state:State;expected:State;problems:string[]};
type Failure={case?:string;step:number;event:Event;events?:Event[];actual?:unknown;expected?:unknown;problems?:string[];error?:string};
type Case={id:string;events:Event[];conditions:string[]};
type Audit={passed:number;total:number;events:number;failures:Failure[]};
type Metric={sequence:string[];travel_seconds:number;service_seconds:number;waiting_seconds:number;duration_seconds:number;late_packages:number;late_package_seconds:number;objective:number;quality_scores:number[];predicted_quality:string;schedule:{stop_id:string;arrival_seconds:number;finish_seconds:number;packages:{package_id:string;finish_seconds:number;late_seconds:number}[]}[]};
type Mutation={suite:string;scenarios:number;events:number;coverage:number;found:number;total_faults:number;detected:string[];uncovered:string[];witnesses:(Failure&{fault:string;title:string;change:string})[]};
type Model={seed:number;depth:number;train_count:number;test_count:number;train_counts:Record<string,number>;test_counts:Record<string,number>;feature_names:string[];rules:string;note:string;
  metrics:{accuracy:number;macro_f1:number;per_class:{label:string;support:number;precision:number;recall:number;f1:number}[];confusion:number[][]};
  majority_baseline:{accuracy:number;macro_f1:number};majority_class:string;mistakes:{route_id:string;depot:string;date:string;actual:string;predicted:string}[];
  displayed_record:{known_quality:string;predicted:string;scores:number[];held_out:boolean}};
type Scenario={route_id:string;date:string;depot:string;quality:string;departure_utc:string;capacity_cm3:number;station_id:string;stop_ids:string[];stops:{id:string;lat:number;lon:number;type:string;packages:{id:string;volume_cm3:number;service_seconds:number;window_start:string|null;window_end:string|null;status:string}[]}[]};
type Result={ok:boolean;completed_at:string;stage?:string;error?:string;mode:string;scenario:Scenario;spec:Settings;seed:number;
  planning:{selected:Metric;nearest:Metric;historical:Metric;expanded:number;edges:number;completed_candidates:number;volume_cm3:number;capacity_cm3:number;status:string;note:string};
  mission:{ordered_stops:string[];packages_by_stop:Record<string,string[]>};fixture:{ordered_stops:string[];packages_by_stop:Record<string,string[]>;fixture_note:string};
  generated:{source:string;sha256:string};unit:{count:number;passed:number;failures:number;output:string;error?:string};
  manual_cases:Case[];generated_cases:Case[];test_search:{explored:number;budget:number;criterion:string};baseline_audit:Audit;candidate_audit:Audit;functional_ok:boolean;
  mutation:Mutation[]|null;faults:{id:string;title:string;change:string}[];conditions:string[];model:Model;
  lesson_trace?:{variant:string;events:Event[];failure:Failure|null;state:unknown;expected:unknown};
  replay:{variant:string;rows:TraceRow[];failure_count:number;failures:Failure[];final:State};normal_checks:{passed:number;total:number};
  patch:string;snapshot:Record<string,unknown>;project:Record<string,string>;data:{subset_routes:number;planning_routes:number;sha256:string}};
type Settings={route_id:string;beam_width:number;late_penalty:number;quality_weight:number;capacity_fraction:number;strict_windows:boolean;seed:number;depth:number;replay:string};
type BaselineEvidence={route_id:string;data_sha256:string;engine_version:number;completed_at:string;seed:number;replay:string;unit_passed:number;unit_count:number;regression_passed:number;regression_total:number;example:Failure|null};
type ModelRun={route_id:string;data_sha256:string;engine_version:number;completed_at:string;seed:number;depth:number;train_count:number;test_count:number;accuracy:number;macro_f1:number;low_recall:number};
type HttpCheck={name:string;passed:boolean;error?:string;details?:Record<string,unknown>};
type HttpReport={schema_version:number;kind:string;completed_at:string;fingerprint:{source_sha256:string;tests_sha256:string;mission_sha256:string;route_id:string;server_sha256:string};checks:HttpCheck[];passed:number;total:number;http_requests:number;functional_ok:boolean;tests_count:number;release_ready:boolean;mutation:{suite:string;scenarios:number;events:number;found:number;total_faults:number;detected:string[];witnesses:unknown[]}[]|null};
type HttpEvidence={mode:string;template_version:number;report:HttpReport};
type StudioWorkspace={settings:Settings;result:Result|null;stamp:string;guide_step:number;guide_version:number;http_evidence:HttpEvidence|null;http_baseline:HttpEvidence|null;baseline_evidence:BaselineEvidence|null;model_runs:ModelRun[]};
type ResetBackup={version:1;source:string;testsSource:string;workspace:StudioWorkspace};
type Props={source:string;testsSource:string;onSourceChange:(source:string)=>void;onTestsChange:(source:string)=>void;onReplaceFiles:(source:string,tests:string)=>Promise<void>;isInstructorPreview?:boolean;onOpenReport:()=>void;onAttachEvidence:(text:string)=>void;onVerification:(passed:number,total:number)=>void;onInvalidateVerification:()=>void};
const defaultSettings:Settings={route_id:dataset.scenarios[0].route_id,beam_width:24,late_penalty:5,quality_weight:0,capacity_fraction:1,strict_windows:false,seed:17,depth:4,replay:'retry'};
const primary='rounded-lg bg-blue-900 px-4 py-2.5 text-base font-semibold text-white disabled:opacity-50';
const secondary='rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-base font-medium text-slate-800 disabled:opacity-50';
const input='rounded-lg border border-slate-300 bg-white px-3 py-2 text-base';
const panel='rounded-xl border border-slate-200 bg-white p-5 sm:p-6';
const percent=(n:number)=>(100*n).toFixed(1)+'%';
const hours=(n:number)=>(n/3600).toFixed(2)+' h';
const clock=(departure:string,seconds:number)=>new Date(Date.parse(departure.replace(' ','T')+'Z')+seconds*1000).toISOString().slice(11,19)+' UTC';
const explainState=(value:unknown)=>{if(!value||typeof value!=='object')return 'Invalid state';const state=value as Record<string,unknown>;const completed=Array.isArray(state.completed)?state.completed:[];const attempts=state.attempts&&typeof state.attempts==='object'?Object.values(state.attempts).reduce<number>((sum,n)=>sum+(typeof n==='number'?n:0),0):0;return `Stop index ${String(state.cursor)}; ${completed.length} package ${completed.length===1?'entry':'entries'}, ${new Set(completed).size} unique; failed attempts ${attempts}; clock ${String(state.clock)} s; arrived ${state.arrived?'yes':'no'}; outcome ${String(state.last_outcome)}`;};
const short=(text:string)=>text.length>24?text.slice(0,20)+'…':text;

function RouteMap({scenario,sequence,current}:{scenario:Scenario;sequence:string[];current?:string}){
  const stops=scenario.stops;const xs=stops.map(s=>s.lon),ys=stops.map(s=>s.lat);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const point=(s:Scenario['stops'][number])=>({x:45+(s.lon-minX)/Math.max(1e-7,maxX-minX)*810,y:430-(s.lat-minY)/Math.max(1e-7,maxY-minY)*380});
  const lookup=new Map(stops.map(s=>[s.id,s]));const ordered=[scenario.station_id,...sequence,scenario.station_id].map(id=>lookup.get(id)!);
  const path=ordered.map((s,i)=>{const p=point(s);return (i?'L':'M')+p.x+','+p.y;}).join(' ');
  const active=lookup.get(current||'');
  return <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"><svg viewBox="0 0 900 475" className="w-full" role="img" aria-label="Complete delivery route using Amazon's anonymized stop coordinates">
    {[1,2,3,4,5].map(i=><g key={i}><line x1={i*150} x2={i*150} y1="20" y2="450" stroke="#e2e8f0"/><line x1="25" x2="875" y1={i*80} y2={i*80} stroke="#e2e8f0"/></g>)}
    <path d={path} stroke="#1e40af" strokeWidth="1.4" strokeOpacity=".65" fill="none"/>
    {stops.map(s=>{const p=point(s);return <g key={s.id}><title>{s.id+' · '+s.packages.length+' packages'}</title>{s.type==='Station'?<><rect x={p.x-7} y={p.y-7} width="14" height="14" fill="#0f172a"/><text x={p.x+11} y={p.y+4} fontSize="13" fill="#0f172a">Depot</text></>:<circle cx={p.x} cy={p.y} r={current===s.id?6:3.5} fill={current===s.id?'#b45309':'#ffffff'} stroke="#1e40af" strokeWidth="1.4"/>}</g>;})}
    {active&&(()=>{const p=point(active);return <g><circle cx={p.x} cy={p.y} r="11" fill="none" stroke="#b45309" strokeWidth="2.5"/><text x={p.x+14} y={p.y-13} fontSize="14" fill="#92400e">Event at {active.id}</text></g>;})()}
    <text x="30" y="465" fontSize="13" fill="#475569">Full source stop set · lines show stop order, not road geometry</text>
  </svg></div>;
}

const serviceFiles={'server.py':serviceServer,'service.html':servicePage,'verify_service.py':serviceVerifier,'API.md':serviceApi,'README.md':serviceReadme,'delivery_contract.py':runtime,'mutation_faults.py':testing.replace('from lab78_runtime import','from delivery_contract import')};
const serviceVersion=Object.values(serviceFiles).join('').split('').reduce((hash,c)=>(Math.imul(hash,31)+c.charCodeAt(0))|0,0);
const guideSteps=[
  {title:'Build and download the service',short:'Build',time:'10 minutes'},
  {title:'Run the delivery service',short:'Run',time:'20 minutes'},
  {title:'Edit the delivery rules',short:'Edit',time:'20 minutes'},
  {title:'Write and run your tests',short:'Test',time:'20 minutes'},
  {title:'Check the updated service',short:'Verify',time:'25 minutes'},
  {title:'Complete your report',short:'Report',time:'10 minutes'},
];
const retryTestExample=`    def test_retry_with_new_message_id(self):
        result = replay([
            make_event('arrive', 'ARRIVE', STOP_A, at=1),
            make_event('first', 'DELIVERED', STOP_A, PACKAGE_A, at=2),
            make_event('retry', 'DELIVERED', STOP_A, PACKAGE_A, at=3),
        ])
        self.assertEqual(result['completed'], [PACKAGE_A])
        self.assertEqual(result['cursor'], 0)`;
const aiPrompt=`Help me update this Python delivery handler. Keep apply_event(state, event, mission) and all state fields. Return a new dictionary without changing the inputs. Count each package once. A known event ID returns last_outcome='duplicate' without changing progress or clock. A DELIVERED event for a valid package already in completed also returns 'duplicate', records its new event ID and leaves progress and clock unchanged. Check this package retry before timestamp and current-stop checks, including after the vehicle has moved. For a valid DELIVERY_ATTEMPTED event, increment attempts[package_id] without adding the package to completed. Advance only after all packages at the current stop are delivered. Apply stale-time, wrong-stop, unknown-package and arrival checks to new events. Use seconds for delays. Explain your changes and suggest two unittest methods. I will run and review the tests.

Current dispatcher.py:
`;
const hashText=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text.replace(/\r\n/g,'\n'))))).map(byte=>byte.toString(16).padStart(2,'0')).join('');

export function Lab78Studio({source,testsSource,onSourceChange,onTestsChange,onReplaceFiles,isInstructorPreview,onOpenReport,onAttachEvidence,onVerification,onInvalidateVerification}:Props){
  const storageKey='aise:lab78:amazon:v1:'+(isInstructorPreview?'instructor':'student');
  const backupKey=storageKey+':before-reset';
  const [saved]=useState(()=>{try{return JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{return {};}});
  const [resetBackup,setResetBackup]=useState<ResetBackup|null>(()=>{try{const value=JSON.parse(localStorage.getItem(backupKey)||'null');return value?.version===1&&typeof value.source==='string'&&typeof value.testsSource==='string'&&value.workspace?.settings&&Number.isInteger(value.workspace.guide_step)?value:null;}catch{return null;}});
  const [settings,setSettings]=useState<Settings>(saved.settings??defaultSettings);
  const [result,setResult]=useState<Result|null>(saved.result??null),[stamp,setStamp]=useState(saved.stamp??'');
  const [step,setStep]=useState<number>(saved.guide_version===3&&Number.isInteger(saved.guide_step)?Math.max(0,Math.min(5,saved.guide_step)):0);
  const [baselineEvidence,setBaselineEvidence]=useState<BaselineEvidence|null>(saved.baseline_evidence??null);
  const [httpEvidence,setHttpEvidence]=useState<HttpEvidence|null>(saved.http_evidence??null);
  const [httpBaseline,setHttpBaseline]=useState<HttpEvidence|null>(saved.http_baseline??null);
  const [importError,setImportError]=useState(''),[copyStatus,setCopyStatus]=useState('');
  const [modelRuns,setModelRuns]=useState<ModelRun[]>(Array.isArray(saved.model_runs)?saved.model_runs:[]);
  const scroller=useRef<HTMLDivElement|null>(null),stepHeading=useRef<HTMLHeadingElement|null>(null);
  const go=(next:number)=>{setPlaying(false);setStep(Math.max(0,Math.min(5,next)));};
  useEffect(()=>{scroller.current?.scrollTo({top:0,behavior:'smooth'});stepHeading.current?.focus({preventScroll:true});},[step]);
  const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[storageError,setStorageError]=useState(false);
  const [at,setAt]=useState(0),[playing,setPlaying]=useState(false),[mapOrder,setMapOrder]=useState<'selected'|'nearest'|'historical'>('selected');
  const [failureIndex,setFailureIndex]=useState(0),[fault,setFault]=useState('retry');
  const worker=useRef<Worker|null>(null),pending=useRef<{resolve:(r:Result)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}|null>(null),mounted=useRef(true);
  const signature=JSON.stringify({source,testsSource,settings,dataVersion:dataset.bundle_sha256,engineVersion});
  const current=!!result&&stamp===signature;
  const update=(values:Partial<Settings>)=>{setPlaying(false);setSettings(s=>({...s,...values}));};
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify({settings,result,stamp,guide_step:step,guide_version:3,http_evidence:httpEvidence,http_baseline:httpBaseline,baseline_evidence:baselineEvidence,model_runs:modelRuns}));setStorageError(false);}catch{setStorageError(true);}},[settings,result,stamp,step,baselineEvidence,modelRuns,httpEvidence,httpBaseline,storageKey]);
  useEffect(()=>{if(!playing||!current||!result?.ok)return;const timer=setInterval(()=>setAt(i=>{if(i>=result.replay.rows.length-1){setPlaying(false);return i;}return i+1;}),140);return()=>clearInterval(timer);},[playing,current,result]);
  const stop=()=>{worker.current?.terminate();worker.current=null;if(pending.current){clearTimeout(pending.current.timer);pending.current.reject(new Error('Python execution stopped.'));pending.current=null;}};
  const restoreWorkspace=(value:StudioWorkspace)=>{
    setSettings(value.settings);setResult(value.result);setStamp(value.stamp);setStep(value.guide_step);
    setHttpEvidence(value.http_evidence);setHttpBaseline(value.http_baseline);setBaselineEvidence(value.baseline_evidence);setModelRuns(value.model_runs);
    setPlaying(false);setAt(0);setFailureIndex(0);setFault('retry');setMapOrder('selected');setError('');setImportError('');setCopyStatus('');
    onInvalidateVerification();scroller.current?.scrollTo({top:0,behavior:'smooth'});
  };
  const resetLab=async()=>{
    if(busy)return;
    const backup:ResetBackup={version:1,source,testsSource,workspace:{settings,result,stamp,guide_step:step,guide_version:3,http_evidence:httpEvidence,http_baseline:httpBaseline,baseline_evidence:baselineEvidence,model_runs:modelRuns}};
    const fresh:StudioWorkspace={settings:{...defaultSettings},result:null,stamp:'',guide_step:0,guide_version:3,http_evidence:null,http_baseline:null,baseline_evidence:null,model_runs:[]};
    setBusy(true);stop();
    try{
      await onReplaceFiles(baselineSource,starterTests);
      setResetBackup(backup);restoreWorkspace(fresh);
      let savedBackup=true;
      try{localStorage.setItem(storageKey,JSON.stringify(fresh));localStorage.setItem(backupKey,JSON.stringify(backup));}catch{savedBackup=false;setStorageError(true);}
      setStatus('Starter code and two tests restored. Old results cleared. Click Build baseline project to begin.'+(savedBackup?'':' Undo reset is available until you close this page.'));
    }catch(reason){setError('The reset could not be saved. Your previous files were kept. '+String(reason));}finally{setBusy(false);}
  };
  const undoReset=async()=>{
    if(busy||!resetBackup)return;
    setBusy(true);stop();
    try{
      await onReplaceFiles(resetBackup.source,resetBackup.testsSource);
      restoreWorkspace(resetBackup.workspace);setResetBackup(null);
      try{localStorage.removeItem(backupKey);}catch{setStorageError(true);}
      setStatus('Your previous code, tests and saved results were restored.');
    }catch(reason){setError('The previous files could not be restored. '+String(reason));}finally{setBusy(false);}
  };
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stop();};},[]);
  const execute=(request:unknown):Promise<Result>=>{
    if(!worker.current){
      worker.current=new Worker(new URL('../workers/lab78-python.worker.ts',import.meta.url),{type:'module'});
      worker.current.onmessage=event=>{
        if(event.data.type==='progress'){if(mounted.current)setStatus(event.data.text);return;}
        const task=pending.current;if(!task)return;clearTimeout(task.timer);pending.current=null;
        if(event.data.error)task.reject(new Error(event.data.error));else task.resolve(event.data.result);
      };
      worker.current.onerror=event=>{const task=pending.current;if(task){clearTimeout(task.timer);pending.current=null;task.reject(new Error(event.message||'Python could not start.'));}stop();};
    }
    return new Promise((resolve,reject)=>{const timer=setTimeout(stop,240000);pending.current={resolve,reject,timer};worker.current!.postMessage({id:1,sources,request,metadata:dataset,baselineSource,datasetUrl:new URL('/data/lab78/amazon-delivery.json.gz',location.href).href});});
  };
  const run=async(mode:'baseline'|'student',overrides:Partial<Settings>={})=>{
    const runSettings={...settings,...overrides};
    if(!Number.isInteger(runSettings.seed)||runSettings.seed<0||runSettings.seed>1000000||!Number.isInteger(runSettings.depth)||runSettings.depth<2||runSettings.depth>7){setError('Use a whole-number seed from 0 to 1,000,000 and a tree depth from 2 to 7.');return;}
    const runStamp=JSON.stringify({source,testsSource,settings:runSettings,dataVersion:dataset.bundle_sha256,engineVersion});
    setSettings(runSettings);setBusy(true);setStamp('');setPlaying(false);setError('');setStatus('Building the mission and running Python checks…');
    try{
      const value=await execute({...runSettings,mode,source,tests_source:testsSource});if(!mounted.current)return;
      value.completed_at=new Date().toISOString();setResult(value);setStamp(runStamp);setAt(0);setFailureIndex(0);
      if(value.ok){
        setStatus(mode==='baseline'?'The baseline project is ready. Download it and continue to Step 2.':value.functional_ok?value.unit.count<4?'Your code passes the browser checks. Continue to Step 4 to add your tests.':'Your code and tests pass the browser checks. Download the updated project and continue to the service checks.':'Some checks failed. The failed event and expected result are shown below. Edit the code and run again.');
        if(mode==='baseline')setBaselineEvidence({route_id:value.scenario.route_id,data_sha256:value.data.sha256,engine_version:engineVersion,completed_at:value.completed_at,seed:runSettings.seed,replay:runSettings.replay,unit_passed:value.unit.passed,unit_count:value.unit.count,regression_passed:value.candidate_audit.passed,regression_total:value.candidate_audit.total,example:value.lesson_trace?.failure??value.candidate_audit.failures[0]??null});
        if([3,6].includes(value.model.depth)){
          const measured:ModelRun={route_id:value.scenario.route_id,data_sha256:value.data.sha256,engine_version:engineVersion,completed_at:value.completed_at,seed:value.model.seed,depth:value.model.depth,train_count:value.model.train_count,test_count:value.model.test_count,accuracy:value.model.metrics.accuracy,macro_f1:value.model.metrics.macro_f1,low_recall:value.model.metrics.per_class.find(c=>c.label==='Low')?.recall??0};
          setModelRuns(previous=>[...previous.filter(r=>!(r.route_id===measured.route_id&&r.seed===measured.seed&&r.depth===measured.depth)),measured].slice(-12));
        }
      }else setStatus('The run stopped. Correct the error shown here and run this step again.');
    }catch(reason){if(mounted.current){setError(String(reason));setStatus('The run stopped. Correct the error shown here and run this step again.');}}finally{if(mounted.current)setBusy(false);}
  };
  const baselineForRoute=baselineEvidence?.route_id===settings.route_id&&baselineEvidence.data_sha256===dataset.bundle_sha256&&baselineEvidence.engine_version===engineVersion?baselineEvidence:null;
  const comparison=modelRuns.filter(r=>r.route_id===settings.route_id&&r.seed===settings.seed&&r.data_sha256===dataset.bundle_sha256&&r.engine_version===engineVersion).sort((a,b)=>a.depth-b.depth);
  const matches=(evidence:HttpEvidence|null)=>!!(evidence&&evidence.template_version===serviceVersion&&result?.ok&&current&&evidence.report.fingerprint.source_sha256===result.snapshot.source_sha256&&evidence.report.fingerprint.tests_sha256===result.snapshot.tests_sha256&&evidence.report.fingerprint.mission_sha256===result.snapshot.mission_sha256);
  const currentHttp=matches(httpEvidence)?httpEvidence!.report:null;
  const baselineHttp=httpBaseline?.template_version===serviceVersion&&httpBaseline.report.fingerprint.route_id===settings.route_id?httpBaseline.report:null;
  const exportEvidence=()=>result?.ok?{...result.snapshot,completed_at:result.completed_at,service_evidence:{baseline:baselineHttp,current:currentHttp},guided_lab_evidence:{baseline:baselineForRoute,model_depth_comparison:comparison}}:{completed_at:result?.completed_at,stage:result?.stage,error:result?.error,settings};
  const download=(name:string,text:string,type:string)=>{const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const zip=async()=>{
    if(!result?.ok||!current)return;
    const archive=new JSZip();const files={...result.project,...serviceFiles,'test_support.py':result.project['test_support.py'].replace('from generated_dispatcher import apply_event, new_state','from dispatcher import apply_event\nfrom delivery_contract import new_state'),'experiment.json':JSON.stringify(exportEvidence(),null,2)};
    Object.entries(files).forEach(([name,text])=>archive.file(name,text));
    if(currentHttp)archive.file('service-results.json',JSON.stringify(currentHttp,null,2));
    if(baselineHttp)archive.file('baseline-service-results.json',JSON.stringify(baselineHttp,null,2));
    const blob=await archive.generateAsync({type:'blob'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Delivery_Service_'+result.scenario.depot+'_'+result.mode+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const exportExperiment=()=>{if(!result||!current)return;download('Delivery_Service_Experiment.json',JSON.stringify(exportEvidence(),null,2),'application/json');};
  const importService=async(file:File|undefined)=>{
    setImportError('');if(!file)return;
    try{
      if(!result?.ok||!current)throw new Error('Build the current code first, then import its service results.');
      if(file.size>2_000_000)throw new Error('Choose a service-results.json file smaller than 2MB.');
      const value=JSON.parse(await file.text()) as HttpReport;
      if(value.schema_version!==1||value.kind!=='delivery-http-verification'||!Array.isArray(value.checks)||value.checks.length<8||value.checks.length>40||value.checks.some(c=>typeof c.name!=='string'||typeof c.passed!=='boolean')||value.total!==value.checks.length||value.passed!==value.checks.filter(c=>c.passed).length||!Number.isInteger(value.http_requests)||value.http_requests<1||!Number.isInteger(value.tests_count))throw new Error('This is not a valid service verification report. Run python verify_service.py again.');
      if(value.functional_ok!==value.checks.every(c=>c.passed)||value.release_ready!==(value.functional_ok&&value.tests_count>=4&&value.tests_count<=6))throw new Error('The verification totals do not match the recorded checks.');
      const fingerprint=value.fingerprint;
      if(!fingerprint||fingerprint.source_sha256!==result.snapshot.source_sha256||fingerprint.tests_sha256!==result.snapshot.tests_sha256||fingerprint.mission_sha256!==result.snapshot.mission_sha256||fingerprint.route_id!==result.scenario.route_id||fingerprint.server_sha256!==await hashText(serviceServer))throw new Error('This report belongs to different code or mission files. Download the current project, run its verification script and import the new JSON. If you edited locally, copy both edited files into the website and build them first.');
      if(value.mutation!==null&&(!Array.isArray(value.mutation)||value.mutation.length!==2||value.mutation.some(row=>!Array.isArray(row.detected)||!Array.isArray(row.witnesses)||row.found!==row.detected.length||row.total_faults!==8||row.scenarios!==value.tests_count)))throw new Error('The HTTP test comparison is incomplete. Run the verification script without --skip-mutations.');
      const evidence={mode:result.mode,template_version:serviceVersion,report:value};setHttpEvidence(evidence);if(result.mode==='baseline')setHttpBaseline(evidence);
      setStatus(`Imported ${value.passed}/${value.total} local service checks from ${value.completed_at}.`);
    }catch(error){setImportError(error instanceof Error?error.message:String(error));}
  };
  useEffect(()=>{if(current&&result?.ok&&result.mode==='student'&&result.unit.count>=4&&currentHttp)onVerification(result.candidate_audit.passed+result.unit.passed+result.normal_checks.passed+currentHttp.passed,result.candidate_audit.total+result.unit.count+result.normal_checks.total+currentHttp.total);else onInvalidateVerification();},[current,result,currentHttp]);
  const capture=()=>{
    if(!result||!current)return;
    if(!result.ok){onAttachEvidence('Amazon dispatch experiment: build rejected\n'+result.completed_at+'\n'+result.stage+': '+result.error+'\nSettings: '+JSON.stringify(settings));setStatus('The labelled rejection was added to your report.');return;}
    const p=result.planning.selected,m=result.model;
    const lines=['Labs 7 and 8: Amazon delivery software release review',`Completed: ${result.completed_at}. Code used: ${result.mode==='baseline'?'Supplied faulty baseline':'My candidate release'}.`,
      `Source route ${result.scenario.route_id}; depot ${result.scenario.depot}; date ${result.scenario.date}; ${result.mission.ordered_stops.length} full source dropoffs.`,
      `Dataset subset: ${result.data.subset_routes} historical summaries, ${result.data.planning_routes} complete planning cases. Data SHA-256: ${result.data.sha256}.`,
      `Planning: beam ${settings.beam_width}, lateness penalty ${settings.late_penalty}, quality weight ${settings.quality_weight}, strict windows ${settings.strict_windows}. Explored ${result.planning.expanded} nodes.`,
      `Estimated duration: selected ${hours(p.duration_seconds)}, nearest neighbor ${hours(result.planning.nearest.duration_seconds)}, historical order ${hours(result.planning.historical.duration_seconds)}. Selected late packages ${p.late_packages}.`,
      `Executable unittest: ${result.unit.passed}/${result.unit.count}. Independent regressions: baseline ${result.baseline_audit.passed}/${result.baseline_audit.total}, candidate ${result.candidate_audit.passed}/${result.candidate_audit.total}.`,
      `Normal compiled-service replay ${result.normal_checks.passed}/${result.normal_checks.total}. Replay scenario ${result.replay.variant}; ${result.replay.failure_count} invalid transitions.`,
      `Input search explored ${result.test_search.explored} scenarios, selected ${result.generated_cases.length}.`,
      `Quality oracle: seed ${m.seed}, depth ${m.depth}, ${m.train_count} train routes and ${m.test_count} disjoint test routes. Accuracy ${percent(m.metrics.accuracy)}, macro-F1 ${m.metrics.macro_f1.toFixed(3)}; majority macro-F1 ${m.majority_baseline.macro_f1.toFixed(3)}.`];
    m.metrics.per_class.forEach(row=>lines.push(`${row.label}: test support ${row.support}, recall ${percent(row.recall)}, F1 ${row.f1.toFixed(3)}.`));
    if(result.mutation){lines.push('Input suite | Scenarios | Events | Condition coverage | Mutants detected');result.mutation.forEach(row=>lines.push(`${row.suite} | ${row.scenarios} | ${row.events} | ${percent(row.coverage)} | ${row.found}/${row.total_faults}`));}else lines.push('Mutation score withheld because the unmodified candidate still fails.');
    if(baselineForRoute){lines.push(`Earlier baseline, ${baselineForRoute.completed_at}: ${baselineForRoute.unit_passed}/${baselineForRoute.unit_count} unittest; ${baselineForRoute.regression_passed}/${baselineForRoute.regression_total} regression scenarios. Source: supplied baseline; seed ${baselineForRoute.seed}; replay ${baselineForRoute.replay}.`);if(baselineForRoute.example)lines.push('Baseline failure example: '+JSON.stringify(baselineForRoute.example));}
    if(comparison.length){lines.push('Separately measured model comparison, same route/data and seed '+settings.seed+':');comparison.forEach(row=>lines.push(`Depth ${row.depth}, ${row.completed_at}: train ${row.train_count}, test ${row.test_count}, accuracy ${percent(row.accuracy)}, macro-F1 ${row.macro_f1.toFixed(3)}, Low recall ${percent(row.low_recall)}.`));}
    if(selectedFailure)lines.push('Selected failed check: '+JSON.stringify(selectedFailure));
    if(baselineHttp)lines.push(`Baseline HTTP service: ${baselineHttp.passed}/${baselineHttp.total} checks; ${baselineHttp.http_requests} requests; completed ${baselineHttp.completed_at}.`);
    if(currentHttp){lines.push(`Current local HTTP service: ${currentHttp.passed}/${currentHttp.total} checks; ${currentHttp.http_requests} requests; completed ${currentHttp.completed_at}.`);currentHttp.checks.forEach(check=>lines.push(`${check.passed?'PASS':'FAIL'}: ${check.name}${check.error?' | '+check.error:''}`));currentHttp.mutation?.forEach(row=>lines.push(`HTTP ${row.suite} inputs: ${row.scenarios} scenarios, ${row.events} events, ${row.found}/${row.total_faults} faults detected.`));}
    lines.push('Source patch:\n'+(result.patch||'No source changes from the baseline.'));
    onAttachEvidence(lines.join('\n'));setStatus('Your code, browser checks and imported service results were attached to report question 2.');
  };
  const active=result?.ok?result.replay.rows[at]:null;
  const failureOptions:Failure[]=result?.ok?[
    ...(result.lesson_trace?.failure?[{...result.lesson_trace.failure,case:'Short retry / attempt check',events:result.lesson_trace.events}]:[]),
    ...result.candidate_audit.failures,
    ...(result.replay.failures.length?[{...result.replay.failures[0],case:'Full-route replay',events:result.replay.rows.map(row=>row.event)}]:[]),
  ]:[];
  const selectedFailure=failureOptions[Math.min(failureIndex,failureOptions.length-1)];
  const tested=!!(current&&result?.ok&&result.mode==='student'&&result.unit.count>=4&&result.functional_ok);
  const ready=[!!(current&&result?.ok),!!baselineHttp,!!(current&&result?.ok&&result.mode==='student'&&result.functional_ok),tested,!!(tested&&currentHttp?.release_ready&&currentHttp.mutation),true][step];
  const beforeNext=['Build and download the baseline project.','Import the baseline service JSON after running the local verification command. Failed baseline checks are expected.','Check your edited code and resolve the failing browser checks.','Run four to six tests and resolve the failing browser checks.','Import a passing service report with four to six tests and the HTTP mutation comparison.',''][step];
  const unitView=result?.ok&&current&&!busy?<section className={panel}>
    <h3 className="text-xl font-semibold">Your test run and the separate regression checks</h3>
    <div className="mt-4 grid gap-4 sm:grid-cols-3">{[
      {label:'Your unit tests',value:result.unit.passed+' / '+result.unit.count},
      {label:'Supplied faulty baseline: regression checks',value:result.baseline_audit.passed+' / '+result.baseline_audit.total},
      {label:'Your edited code: regression checks',value:result.candidate_audit.passed+' / '+result.candidate_audit.total},
    ].map(item=><div key={item.label}><p className="text-sm text-slate-600">{item.label}</p><p className="mt-2 text-3xl font-semibold">{item.value}</p></div>)}</div>
    <p className="mt-4 text-sm leading-6">The baseline is the supplied faulty code, so its checks can still fail after your repair. Next depends on your edited code passing the unit tests, separate regression checks and route replay.</p>
    {!result.functional_ok?<p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 leading-7 text-red-900">Your edited code still has failing checks. Passing the starter tests is not enough. Compare the failed event below with its expected result.</p>:<p className="mt-4 rounded-lg bg-emerald-50 p-4 text-emerald-950">Your edited code passes all browser checks.{step===2?' Continue to Step 4 to write your tests.':result.unit.count<4?' Add tests so that your file contains four to six test methods.':' Continue to check the updated service.'}</p>}
    {failureOptions.length>0&&<>
      <label className="mt-4 grid gap-1 text-sm">Inspect a failed check<select className={input} value={Math.min(failureIndex,failureOptions.length-1)} onChange={e=>setFailureIndex(Number(e.target.value))}>{failureOptions.map((f,i)=><option key={i} value={i}>{f.case}: event {f.step+1}, {f.event.kind}</option>)}</select></label>
      {selectedFailure&&<>
        <p className="mt-3 leading-7">Event {selectedFailure.step+1}, <strong>{selectedFailure.event.kind}</strong>, failed: {(selectedFailure.problems||[]).join(', ')||selectedFailure.error}.</p>
        <div className="mt-3 max-h-72 overflow-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="py-2">Event</th><th>Type</th><th>Stop</th><th>Time (s)</th><th>Package</th></tr></thead><tbody>{selectedFailure.events?.map((e,i)=><tr className={'border-b '+(i===selectedFailure.step?'bg-red-50 font-semibold':'')} key={i}><td className="py-2">{i+1}</td><td>{e.kind}</td><td>{e.stop_id}</td><td>{e.at}</td><td title={e.package_id}>{e.package_id?short(e.package_id):'None'}</td></tr>)}</tbody></table></div>
        <div className="mt-4 space-y-2 rounded-lg bg-slate-50 p-4 leading-7"><p><strong>Expected:</strong> {explainState(selectedFailure.expected)}</p><p><strong>Your code:</strong> {selectedFailure.error||explainState(selectedFailure.actual)}</p></div>
        <details className="mt-3"><summary className="cursor-pointer font-semibold">Full event and state values</summary><pre className="mt-3 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify({event:selectedFailure.event,expected:selectedFailure.expected,actual:selectedFailure.actual,error:selectedFailure.error},null,2)}</pre></details>
      </>}
    </>}
    <details className="mt-4" open={result.unit.passed!==result.unit.count}><summary className="cursor-pointer font-semibold">Unit test output: {result.unit.passed}/{result.unit.count} passed</summary><pre className="mt-3 max-h-80 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.unit.output}</pre></details>
    {result.unit.count<4&&<p className="mt-3 rounded-lg bg-amber-50 p-4 text-amber-950">{step===2?'The starter tests cover two ordinary cases. You can finish this editing step once your code passes the browser checks. In Step 4, add tests for repeated confirmations and failed attempts.':'Add tests for repeated confirmations and failed attempts, then run your tests again. Your file needs four to six test methods to continue.'}</p>}
  </section>:null;
  const planView=result?.ok?(        <section className={panel}><div className="flex flex-wrap justify-between gap-3"><h3 className="text-xl font-semibold">The generated delivery mission</h3><span className="rounded bg-slate-100 px-3 py-1 text-sm font-semibold">{result.mode==='baseline'?'Supplied faulty baseline':'Your candidate handler'}</span></div><p className="my-3 leading-7">{result.scenario.route_id} · {result.scenario.date} · depot {result.scenario.depot}. The plan contains all {result.mission.ordered_stops.length} source dropoffs. Search expanded {result.planning.expanded.toLocaleString()} nodes and considered {result.planning.edges.toLocaleString()} transitions. It compared {result.planning.completed_candidates} complete candidates.</p>
          <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b"><th className="py-2 pr-3">Route order</th><th className="pr-3">Estimated duration</th><th className="pr-3">Late packages</th><th className="pr-3">Objective</th><th>Predicted quality</th></tr></thead><tbody>{[{key:'nearest',label:'Nearest-neighbor baseline'},{key:'historical',label:'Historical driver order'},{key:'selected',label:'Search-selected plan'}].map(({key,label})=>{const m=result.planning[key as 'nearest'|'historical'|'selected'];return <tr className="border-b" key={key}><td className="py-3 pr-3">{label}</td><td>{hours(m.duration_seconds)}</td><td>{m.late_packages}</td><td>{m.objective.toFixed(0)}</td><td>{m.predicted_quality}</td></tr>;})}</tbody></table></div>
          <p className="mt-3 text-sm leading-6">Objective = estimated elapsed seconds + lateness penalty × overdue package seconds + quality weight × (1−High class score). Timing includes waiting and planned service. Historical order is benchmark-only. Bounded search can miss better plans; its result is not a claim of global optimality.</p><p className="mt-2 text-sm leading-6">Manifest volume {(result.planning.volume_cm3/1e6).toFixed(2)} m³; selected capacity {(result.planning.capacity_cm3/1e6).toFixed(2)} m³. Amazon's known historical quality label is {result.scenario.quality}; newly generated orders have no Amazon label.</p>
        </section>
):null;
  const replayView=result?.ok?(        <section className={panel}><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-semibold">Replay the compiled dispatcher</h3><label className="grid gap-1 text-sm">Draw route order<select className={input} value={mapOrder} onChange={e=>setMapOrder(e.target.value as typeof mapOrder)}><option value="selected">Search-selected</option><option value="nearest">Nearest neighbor</option><option value="historical">Historical</option></select></label></div>
          <RouteMap scenario={result.scenario} sequence={result.planning[mapOrder].sequence} current={active?.event.stop_id}/><p className="mt-3 text-sm leading-6">This is a constructed software replay using real source IDs and estimated schedule times. The marker identifies the current event's stop; it is not a live vehicle position.</p>
          <div className="mt-4 flex flex-wrap gap-3"><button className={primary} disabled={!current||busy||!result.replay.rows.length} onClick={()=>{if(at>=result.replay.rows.length-1)setAt(0);setPlaying(v=>!v);}}>{playing?'Pause replay':'Play replay'}</button><button className={secondary} disabled={!current||busy||at>=result.replay.rows.length-1} onClick={()=>{setPlaying(false);setAt(i=>i+1);}}>Next event</button><button className={secondary} disabled={!current||busy} onClick={()=>{setPlaying(false);setAt(0);}}>Restart</button><span className="self-center text-sm">Event {result.replay.rows.length?at+1:0} / {result.replay.rows.length}</span></div><input aria-label="Delivery replay position" type="range" className="mt-4 w-full accent-blue-900" min={0} max={Math.max(0,result.replay.rows.length-1)} value={at} disabled={!current||busy} onChange={e=>{setPlaying(false);setAt(Number(e.target.value));}}/>
          {active&&<><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{label:'Event',value:active.event.kind},{label:'Estimated clock',value:clock(result.scenario.departure_utc,active.state.clock)},{label:'Unique completed packages',value:active.state.unique_completed+' / '+Object.values(result.mission.packages_by_stop).flat().length},{label:'Candidate / expected stop index',value:active.state.cursor+' / '+active.expected.cursor}].map(item=><div key={item.label} className="rounded-lg border border-slate-200 p-4"><p className="text-sm text-slate-600">{item.label}</p><p className="mt-2 text-lg font-semibold">{item.value}</p></div>)}</div><p className="mt-3 break-all text-sm leading-6">Stop {active.event.stop_id}; message {active.event.event_id}; package {active.event.package_id||'not applicable'}. Candidate outcome: {active.state.last_outcome}.</p>{active.problems.length>0&&<p className="mt-3 rounded-lg bg-red-50 p-4 text-red-900">Contract differences: {active.problems.join(', ')}.</p>}<details className="mt-3"><summary className="cursor-pointer font-semibold">Inspect event and state</summary><pre className="mt-3 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(active,null,2)}</pre></details></>}
          <p className="mt-4 font-semibold">Replay contract failures: {result.replay.failure_count}. Normal-delivery checks: {result.normal_checks.passed}/{result.normal_checks.total}.</p><button className={secondary+' mt-3'} onClick={()=>go(3)}>Continue to the test file</button>
        </section>
):null;
  const mutationView=result?.ok?(        <section className={panel}><h3 className="text-xl font-semibold">Compare test inputs using a common checker</h3><p className="my-3 leading-7">Search explored {result.test_search.explored} event sequences and selected {result.generated_cases.length}, matching your {result.unit.count} executable tests. Each scenario has at most ten events. Fault counts use the same independent contract checker for both input sets; your unittest assertion results are reported in Step 4.</p>
          {result.mutation?<><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b"><th className="py-2 pr-3">Input suite</th><th className="pr-3">Scenarios</th><th className="pr-3">Events</th><th className="pr-3">Condition coverage</th><th>Faults detected</th></tr></thead><tbody>{result.mutation.map(row=><tr className="border-b" key={row.suite}><td className="py-3 pr-3">{row.suite}</td><td>{row.scenarios}</td><td>{row.events}</td><td>{percent(row.coverage)}</td><td className="font-semibold">{row.found}/{row.total_faults}</td></tr>)}</tbody></table></div><label className="mt-4 grid gap-1 text-sm">Inspect a mutated release<select className={input} value={fault} onChange={e=>setFault(e.target.value)}>{result.faults.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select></label><p className="mt-3 text-sm leading-6">Faulty change: {result.faults.find(f=>f.id===fault)?.change}</p>{result.mutation.map(row=>{const witness=row.witnesses.find(w=>w.fault===fault);return <div key={row.suite} className="mt-3 rounded-lg border border-slate-200 p-4"><p className="font-semibold">{row.suite}</p><p className="mt-2 leading-7">{witness?`Detected at ${witness.event.kind}: ${(witness.problems||[]).join(', ')}.`:'This input suite did not expose the selected fault.'}</p>{witness&&<details className="mt-2"><summary className="cursor-pointer text-sm font-semibold">Show counterexample</summary><pre className="mt-3 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(witness,null,2)}</pre></details>}</div>;})}</>:<p className="rounded-lg bg-amber-50 p-4 leading-7 text-amber-950">Mutation scores are withheld while the unmodified candidate has failing checks. Repair the candidate and rerun before interpreting a mutation score.</p>}
          <details className="mt-4"><summary className="cursor-pointer font-semibold">Inspect manual and generated event sequences</summary><p className="mt-3 text-sm leading-6">{result.test_search.criterion} Conditions: {result.conditions.join(', ')}. This is input/state-condition coverage, not line coverage.</p><div className="mt-3 grid gap-4 md:grid-cols-2">{[{label:'Your inputs',cases:result.manual_cases},{label:'Generated inputs',cases:result.generated_cases}].map(group=><div key={group.label}><h4 className="font-semibold">{group.label}</h4>{group.cases.map(c=><details key={c.id} className="mt-3 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">{c.id}: {c.events.length} events</summary><p className="mt-2 text-sm leading-6">{c.conditions.join(', ')}</p><pre className="mt-2 overflow-auto text-sm leading-6">{JSON.stringify(c.events,null,2)}</pre></details>)}</div>)}</div></details>
        </section>
):null;
  const modelView=result?.ok?(<section className={panel}><h3 className="text-xl font-semibold">Latest model run: depth {result.model.depth}</h3><p className="my-3 leading-7">The decision tree learns Amazon's historical High, Medium and Low quality labels. It judges route quality; the event-contract checker separately judges software correctness. The split has {result.model.train_count} training routes and {result.model.test_count} disjoint test routes. All six displayed cases are held out. Source scan outcomes are excluded from the inputs.</p>
        <div className="grid gap-4 sm:grid-cols-3">{[{label:'Held-out accuracy',value:percent(result.model.metrics.accuracy)},{label:'Held-out macro-F1',value:result.model.metrics.macro_f1.toFixed(3)},{label:'Majority baseline macro-F1',value:result.model.majority_baseline.macro_f1.toFixed(3)}].map(item=><div key={item.label}><p className="text-sm text-slate-600">{item.label}</p><p className="mt-2 text-3xl font-semibold">{item.value}</p></div>)}</div>
        <div className="mt-5 grid gap-6 lg:grid-cols-2"><div className="overflow-x-auto"><table className="w-full text-left"><caption className="mb-2 text-left font-semibold">Class support and performance</caption><thead><tr className="border-b"><th className="py-2">Class</th><th>Train</th><th>Test</th><th>Recall</th><th>F1</th></tr></thead><tbody>{result.model.metrics.per_class.map(c=><tr key={c.label} className="border-b"><td className="py-3">{c.label}</td><td>{result.model.train_counts[c.label]||0}</td><td>{c.support}</td><td>{percent(c.recall)}</td><td>{c.f1.toFixed(3)}</td></tr>)}</tbody></table></div><div className="overflow-x-auto"><table className="w-full text-left"><caption className="mb-2 text-left font-semibold">Confusion matrix: actual rows, predicted columns</caption><thead><tr className="border-b"><th className="py-2">Actual</th>{['Low','Medium','High'].map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{result.model.metrics.confusion.map((values,i)=><tr className="border-b" key={i}><td className="py-3">{['Low','Medium','High'][i]}</td>{values.map((n,j)=><td key={j}>{n}</td>)}</tr>)}</tbody></table></div></div>
        <p className="mt-4 text-sm leading-6">Macro-F1 averages the three class F1 scores equally. The Low class has few records; inspect its support and recall. Majority baseline predicts {result.model.majority_class} for every test route. Seed {result.model.seed}; depth {result.model.depth}. The split tests unseen route IDs, not unseen cities.</p>
        <h4 className="mt-5 text-lg font-semibold">The displayed historical record</h4><p className="mt-2 leading-7">Amazon's label: {result.model.displayed_record.known_quality}. Model prediction: {result.model.displayed_record.predicted}. This record was {result.model.displayed_record.held_out?'held out from fitting':'used for fitting'}. The generated order is a different candidate and has no Amazon rating.</p>
        <details className="mt-4"><summary className="cursor-pointer font-semibold">Model features, learned rules and mistakes</summary><p className="mt-3 text-sm leading-6">Features: {result.model.feature_names.join(', ')}. Manifest features are known before dispatch; sequence features describe the proposed order.</p><pre className="mt-3 max-h-80 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{result.model.rules}</pre>{result.model.mistakes.map(m=><p key={m.route_id} className="mt-3 text-sm leading-6">{m.depot}, {m.date}, {m.route_id}: actual {m.actual}, predicted {m.predicted}.</p>)}</details>
      </section>):null;

  const runError=error||(!busy&&current&&result&&!result.ok?`${result.stage||'Python check'}: ${result.error||'The check could not finish.'}`:'');
  const runNotice=<div className="rounded-lg border border-slate-200 bg-white p-4 text-sm leading-6">
    <p role="status" aria-live="polite">{!busy&&result&&!current&&!error?'Your files or settings have changed. Run this step again to check the current version.':status||'The first build loads Python and the Amazon data.'}{busy&&<button className={secondary+' ml-3'} onClick={stop}>Stop run</button>}</p>
    {runError&&<div role="alert" className="mt-3 rounded-lg bg-red-50 p-4 text-red-900"><p className="font-semibold">Check stopped</p><p className="mt-2 whitespace-pre-wrap">{runError}</p>{current&&result&&!result.ok&&result.unit?.output&&<pre className="mt-3 max-h-80 overflow-auto rounded bg-slate-950 p-4 text-sm text-slate-100">{result.unit.output}</pre>}</div>}
  </div>;
  const editor=(name:'dispatcher.py'|'test_dispatcher.py')=><section className={panel}><h3 className="mb-3 text-lg font-semibold">{name}</h3><div className="h-[510px]"><Editor key={name} path={'amazon-'+name} height="100%" language="python" theme="vs-dark" value={name==='dispatcher.py'?source:testsSource} onChange={value=>name==='dispatcher.py'?onSourceChange(value??''):onTestsChange(value??'')} options={{fontSize:15,minimap:{enabled:false},wordWrap:'on',scrollBeyondLastLine:false,automaticLayout:true,readOnly:busy}}/></div></section>;
  const importBox=<section className={panel}><label className="grid gap-3 font-semibold">Import service results<input type="file" accept=".json,application/json" disabled={busy||!current||!result?.ok} className="block max-w-full text-base font-normal" onChange={e=>{void importService(e.target.files?.[0]);e.target.value='';}}/></label><p className="mt-2 text-sm leading-6">Choose the JSON written by verify_service.py in your extracted project folder. The code and mission must match this website run.</p>{importError&&<p role="alert" className="mt-3 text-red-800">{importError}</p>}</section>;
  const httpView=currentHttp?<section className={panel}><h3 className="text-lg font-semibold">Local service: {currentHttp.passed}/{currentHttp.total} checks passed</h3><p className="mt-2 leading-7">{currentHttp.http_requests} actual HTTP requests. Recorded {currentHttp.completed_at}. Code and mission fingerprints match this build.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b"><th className="py-2">Check</th><th>Result</th></tr></thead><tbody>{currentHttp.checks.map(check=><tr key={check.name} className="border-b"><td className="py-3 pr-4">{check.name}{check.error&&<p className="mt-1 text-sm text-red-800">{check.error}</p>}</td><td className={check.passed?'text-emerald-800':'text-red-800'}>{check.passed?'PASS':'FAIL'}</td></tr>)}</tbody></table></div>{currentHttp.mutation&&<><h4 className="mt-5 font-semibold">Test inputs against eight faulty HTTP services</h4><table className="mt-3 w-full text-left"><thead><tr className="border-b"><th className="py-2">Inputs</th><th>Scenarios</th><th>Events</th><th>Faults detected</th></tr></thead><tbody>{currentHttp.mutation.map(row=><tr key={row.suite} className="border-b"><td className="py-3">{row.suite==='manual'?'Your tests':'Search-generated tests'}</td><td>{row.scenarios}</td><td>{row.events}</td><td>{row.found}/{row.total_faults}</td></tr>)}</tbody></table>{currentHttp.mutation.map(row=><details className="mt-3" key={row.suite}><summary className="cursor-pointer font-medium">Inspect {row.suite} fault evidence</summary><pre className="mt-3 max-h-80 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{JSON.stringify(row.witnesses,null,2)}</pre></details>)}</>}</section>:null;
  return <div ref={scroller} className="h-full overflow-y-auto bg-slate-50 text-base text-slate-800"><div className="mx-auto max-w-7xl px-4 py-7 sm:px-8">
    <header className="mb-6"><p className="text-sm font-semibold text-blue-900">Labs 07 + 08 · Amazon delivery case</p><h2 className="mt-2 text-3xl font-semibold text-slate-950">Build and test a delivery service</h2><p className="mt-3 max-w-4xl leading-7">Build a delivery mission, run its API and dashboard, edit two Python files, then test the updated service. Follow the steps below. Use Python 3.10 or newer on your computer.</p></header>
    <section aria-label="Restart this lab" className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <button className={secondary} disabled={busy} onClick={resetLab}>Reset lab</button>
      {resetBackup&&<button className={secondary} disabled={busy} onClick={undoReset}>Undo reset</button>}
      <p className="max-w-3xl text-sm leading-6">Reset restores both starter files, clears saved runs and returns to Step 1. Your report is kept. Use Undo reset to restore your previous work.</p>
    </section>
    <div className="grid items-start gap-6 lg:grid-cols-[190px_minmax(0,1fr)]"><nav aria-label="Laboratory steps" className="grid grid-cols-2 gap-2 lg:sticky lg:top-0 lg:grid-cols-1">{guideSteps.map((item,index)=><button key={item.short} type="button" aria-current={step===index?'step':undefined} disabled={busy} className={'flex items-center gap-3 rounded-lg border px-3 py-3 text-left text-base disabled:opacity-50 '+(step===index?'border-blue-900 bg-blue-900 font-semibold text-white':'border-slate-200 bg-white text-slate-700')} onClick={()=>go(index)}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border">{index+1}</span>{item.short}</button>)}</nav>
    <main className="min-w-0 space-y-5" aria-labelledby="amazon-step-heading"><div><p className="text-sm font-semibold text-blue-900">Step {step+1} of 6 · {guideSteps[step].time}</p><h2 id="amazon-step-heading" ref={stepHeading} tabIndex={-1} className="mt-2 text-2xl font-semibold text-slate-950 focus:outline-none">{guideSteps[step].title}</h2></div>
    {storageError&&<p className="rounded-lg bg-amber-50 p-4 text-amber-950">Browser saving is unavailable. Download your project before closing the page.</p>}
    {!busy&&result&&!current&&<p role="status" className="rounded-lg bg-amber-50 p-4 leading-7 text-amber-950">These saved results are from an earlier file, setting or lab version. Build your current files before downloading or attaching results.</p>}

    {step===0&&<>
      <section className={panel}><p className="leading-7">A delivery company needs to receive driver updates and keep an accurate package record. A repeated confirmation must count once. A failed attempt must leave the package pending. Records must remain after the service restarts.</p><ol className="mt-4 list-decimal space-y-3 pl-6 leading-7"><li>Keep Case 1 selected. Click <strong>Build baseline project</strong>.</li><li>Compare the selected route with the nearest-neighbor plan. Note the stop count, duration and late packages.</li><li>Download the project ZIP and extract it into a folder named <code>delivery_baseline</code>.</li></ol></section>
      <section className={panel}><label className="grid gap-2 font-medium">Amazon source route<select className={input} value={settings.route_id} disabled={busy} onChange={e=>update({route_id:e.target.value})}>{dataset.scenarios.map((route,i)=><option key={route.route_id} value={route.route_id}>Case {i+1}: {route.depot} · {route.n_stops} stops · {route.n_packages} packages</option>)}</select></label><div className="mt-4 flex flex-wrap gap-3"><button className={primary} disabled={busy} onClick={()=>run('baseline')}>Build baseline project</button><button className={secondary} disabled={busy||!current||!result?.ok} onClick={zip}>Download project ZIP</button></div></section>{runNotice}{planView}
      <details className={panel}><summary className="cursor-pointer font-semibold">Data and planning settings</summary><p className="mt-3 leading-7">The lab uses {dataset.subset_routes} real Amazon route summaries and {dataset.planning_routes} complete route cases. Driver updates are entered during this lab. Travel times are estimates. {dataset.creators}. {dataset.license}. DOI {dataset.doi}.</p><a className="text-blue-900 underline" href={dataset.source_url} target="_blank" rel="noreferrer">Source dataset</a><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="grid gap-1">Beam width<select className={input} value={settings.beam_width} disabled={busy} onChange={e=>update({beam_width:Number(e.target.value)})}>{[12,24,48].map(n=><option key={n}>{n}</option>)}</select></label><label className="grid gap-1">Capacity<select className={input} value={settings.capacity_fraction} disabled={busy} onChange={e=>update({capacity_fraction:Number(e.target.value)})}><option value={1}>100%</option><option value={.75}>75%</option><option value={.5}>50%</option></select></label></div></details>
    </>}
    {step===1&&<>
      <section className={panel}><ol className="list-decimal space-y-3 pl-6 leading-7"><li>Open a terminal inside <code>delivery_baseline</code>. On Windows, open the folder in File Explorer, type <code>cmd</code> in the address bar and press Enter.</li><li>Run the command below. Keep this terminal open.</li></ol><pre className="mt-4 rounded bg-slate-950 p-4 text-slate-100">python server.py --db delivery.sqlite</pre><p className="mt-3 leading-7">Use <code>python3</code> if that is your computer's Python command. No extra packages are required.</p><ol start={3} className="mt-4 list-decimal space-y-3 pl-6 leading-7"><li>Open <a className="text-blue-900 underline" href="http://127.0.0.1:8765/driver" target="_blank" rel="noreferrer">the driver page</a> and <a className="text-blue-900 underline" href="http://127.0.0.1:8765/dashboard" target="_blank" rel="noreferrer">the dashboard</a> in separate tabs.</li><li>Click <strong>Run retry check</strong> on the driver page. Watch the stop index, completed packages and ledger entries. Inspect the HTTP response and request history.</li><li>Open a second terminal in the same project folder. Run:</li></ol><pre className="mt-4 overflow-auto rounded bg-slate-950 p-4 text-slate-100">python verify_service.py --output baseline-service-results.json</pre><p className="mt-3 leading-7">Import <code>baseline-service-results.json</code> below. Some checks should fail. Keep the file and one screenshot for your report.</p></section>{importBox}{runNotice}{httpView}
    </>}
    {step===2&&<>
      <section className={panel}><ol className="list-decimal space-y-3 pl-6 leading-7"><li>Edit <code>apply_event</code> in <strong>dispatcher.py</strong> below.</li><li>Handle a repeated package confirmation without counting the package again. Return <code>duplicate</code> and leave the clock unchanged for a valid package already in <code>completed</code>, even if the message has a new ID or the vehicle has moved. Record the new ID in <code>seen</code>.</li><li>For a valid failed attempt, increase <code>attempts[package_id]</code> without completing the package. Keep the stop open until all its packages are delivered. Check duplicate confirmations before the arrival, current-stop and timestamp checks for new events.</li><li>You may use AI to suggest a patch. Read the changes, paste them into the editor and click <strong>Check my changes</strong>.</li></ol><details className="mt-4"><summary className="cursor-pointer font-semibold">Use AI to help with the change</summary><p className="mt-3 leading-7">Copy the prompt and current code into your AI tool. Ask it to explain the patch. Review the code before using it.</p><button className={secondary+' mt-3'} onClick={async()=>{try{await navigator.clipboard.writeText(aiPrompt+source);setCopyStatus('Prompt and current code copied.');}catch{setCopyStatus('Select and copy the prompt below, then include dispatcher.py.');}}}>Copy AI prompt and code</button><p className="mt-2 text-sm">{copyStatus}</p><pre className="mt-3 overflow-auto whitespace-pre-wrap rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{aiPrompt.replace('\n\nCurrent dispatcher.py:\n','')}</pre></details></section>{editor('dispatcher.py')}<div className="flex flex-wrap items-center gap-3"><button className={primary} disabled={busy} onClick={()=>run('student')}>Check my changes</button><Lab78SolutionChallenge kind="rules" source={source} onInsert={onSourceChange} disabled={busy} storageKey={storageKey}/></div>{runNotice}{unitView}
    </>}
    {step===3&&<>
      <section className={panel}><ol className="list-decimal space-y-3 pl-6 leading-7"><li>Keep the two starter tests in <strong>test_dispatcher.py</strong>.</li><li>Add the repeated-confirmation test below inside <code>DeliveryTests</code>.</li><li>Add a failed-attempt test. Assert that <code>completed</code> is empty, <code>attempts[PACKAGE_A]</code> is 1 and <code>cursor</code> is 0. You may ask AI to draft it.</li><li>Click <strong>Run my tests</strong>. Fix failures. Keep four to six test methods, with one <code>replay</code> call and at most ten events per method.</li></ol><p className="mt-3 leading-7">The helper fixture has two real source stops. STOP_A has PACKAGE_A and PACKAGE_B. STOP_B has PACKAGE_NEXT.</p><pre className="mt-4 overflow-auto rounded bg-slate-950 p-4 text-sm leading-6 text-slate-100">{retryTestExample}</pre></section>{editor('test_dispatcher.py')}<div className="flex flex-wrap gap-3"><button className={primary} disabled={busy} onClick={()=>run('student')}>Run my tests</button><Lab78SolutionChallenge kind="tests" source={testsSource} onInsert={onTestsChange} disabled={busy} storageKey={storageKey}/><button className={secondary} disabled={busy||!current||!result?.ok} onClick={zip}>Download updated project ZIP</button></div>{runNotice}{unitView}
    </>}
    {step===4&&<>
      <section className={panel}><ol className="list-decimal space-y-3 pl-6 leading-7"><li>Extract the updated ZIP into a new folder named <code>delivery_repaired</code>.</li><li>Stop the old server with Ctrl+C. Open a terminal inside the new folder and run:</li></ol><pre className="mt-4 rounded bg-slate-950 p-4 text-slate-100">python server.py --db repaired.sqlite</pre><ol start={3} className="mt-4 list-decimal space-y-3 pl-6 leading-7"><li>Reload the driver and dashboard pages. Run the retry check again. The remaining package should stay pending.</li><li>Stop and start this server using the same command. Reload the dashboard and check that its progress remains.</li><li>In a second terminal inside <code>delivery_repaired</code>, run:</li></ol><pre className="mt-4 overflow-auto rounded bg-slate-950 p-4 text-slate-100">{'python -m unittest -v\npython verify_service.py --output service-results.json'}</pre><ol start={6} className="mt-4 list-decimal space-y-3 pl-6 leading-7"><li>Import <code>service-results.json</code> below. Inspect the concurrent-request, restart and complete-route checks.</li><li>Compare your test inputs with the search-generated inputs against the eight faulty services. Explain one missed fault.</li></ol><p className="mt-3 leading-7">The verification script uses separate temporary databases. Your practice database is kept.</p></section>{importBox}{runNotice}{httpView}
      <details className={panel}><summary className="cursor-pointer font-semibold">Inspect the AI route-quality model</summary><p className="mt-3 leading-7">Read the model's held-out results and one mistake. Its route-quality prediction supports route review. Functional checks establish whether the service handles packages correctly.</p><div className="mt-4">{modelView}</div></details><details className={panel}><summary className="cursor-pointer font-semibold">Inspect the browser test search</summary><div className="mt-4">{mutationView}</div></details>
    </>}
    {step===5&&<>
      <section className={panel}><ol className="list-decimal space-y-3 pl-6 leading-7"><li>Check that the imported service report matches your current files and all required checks pass.</li><li>Click <strong>Attach results to report</strong>. Answer the four report questions in about 450–650 words altogether.</li><li>Download the Word report and the final project ZIP. Include one driver/dashboard screenshot and explain how you used AI.</li></ol><div className="mt-5 flex flex-wrap gap-3"><button className={primary} disabled={busy||!tested||!currentHttp} onClick={capture}>Attach results to report</button><button className={secondary} disabled={busy||!current||!result?.ok} onClick={zip}>Download final project ZIP</button><button className={secondary} disabled={busy||!current||!result?.ok} onClick={exportExperiment}>Download experiment JSON</button><button className={secondary} onClick={onOpenReport}>Open report</button></div></section>{runNotice}{httpView}<section className={panel}><h3 className="text-lg font-semibold">Submit</h3><ul className="mt-3 list-disc space-y-2 pl-6 leading-7"><li>Your Word report.</li><li>The project ZIP with your code, tests and service-results.json.</li></ul><p className="mt-3 leading-7">Include the code changes, test results and instructions needed to run your service.</p></section>
    </>}
    <footer className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5"><button className={secondary} disabled={busy||step===0} onClick={()=>go(step-1)}>Previous step</button><p className="max-w-xl flex-1 text-sm leading-6">{step===5?'Finish the report and download your submission files.':ready?'Read your results, then continue.':beforeNext}</p>{step<5&&<button className={primary} disabled={busy||!ready} onClick={()=>go(step+1)}>Next: {guideSteps[step+1].title}</button>}</footer>
    </main></div></div></div>;
}
