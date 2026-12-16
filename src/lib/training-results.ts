type ModelRun={engine_version:number;data_sha256:string;run_id?:string;settings:{features:string;epochs:number;seed:number;budget?:number;train_percent?:number};rows:{name:string;loc:number;p:number}[];history?:{epoch:number;train:number;validation:number}[]};
const recordedNumber=(value:unknown):number|null=>typeof value==='number'&&Number.isFinite(value)?value:null;
export function formatTrainingHistory(value:unknown){
  const number=recordedNumber(value);
  return number===null?'Not recorded':number.toFixed(3);
}
export function recentTrainingRuns(runs:unknown){
  if(!Array.isArray(runs))return [];
  return runs.filter(r=>r&&r.action==='train').slice(-5).map((r,index)=>{
    const last=Array.isArray(r.history)?r.history.at(-1):null;
    return {
      id:typeof r.run_id==='string'?r.run_id:'saved-training-'+index,
      runNumber:recordedNumber(r.run_number),rounds:recordedNumber(r.settings?.epochs),
      trainPercent:recordedNumber(r.settings?.train_percent),
      measurements:r.settings?.features==='size'?'Size only':r.settings?.features==='all'?'All':'Not recorded',
      validationLoss:recordedNumber(r.validation_loss)??recordedNumber(last?.validation),
      accuracy:recordedNumber(r.metrics?.accuracy),
    };
  });
}
export function compareTrainingRuns(previous:ModelRun|null|undefined,current:ModelRun){
  if(!previous||!Array.isArray(previous.rows))return null;
  const oldRows=new Map(previous.rows.map(row=>[row.name,row]));
  const matching=current.rows.filter(row=>oldRows.has(row.name));
  if(!matching.length)return null;
  const changed=matching.filter(row=>oldRows.get(row.name)!.p!==row.p).length;
  const sameInputs=previous.engine_version===current.engine_version&&previous.data_sha256===current.data_sha256&&
    (['features','epochs','seed','train_percent'] as const).every(key=>previous.settings?.[key]===current.settings?.[key]);
  return {previous_run_id:previous.run_id,previous_history:previous.history??null,previous_settings:previous.settings,same_inputs:sameInputs,compared:matching.length,changed,
    examples:current.rows.slice(0,5).map(row=>({name:row.name,previous:oldRows.get(row.name)?.p??null}))};
}
export function trainingTime(value:string|undefined){
  if(!value||!Number.isFinite(Date.parse(value)))return 'time unavailable';
  return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kuala_Lumpur',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date(value))+' MYT';
}
