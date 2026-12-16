type ModelRun={engine_version:number;data_sha256:string;run_id?:string;settings:{features:string;epochs:number;seed:number;budget?:number;train_percent?:number};rows:{name:string;loc:number;p:number}[];history?:{epoch:number;train:number;validation:number}[]};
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
