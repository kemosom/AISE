import React from 'react';
import {formatTrainingHistory,recentTrainingRuns} from '../lib/training-results';

export function TrainingRunHistory({runs}:{runs:unknown}){
  return <details><summary>Compare recent training runs</summary><div className="bell-table-scroll"><table><thead><tr><th>Run</th><th>Rounds</th><th>Training share</th><th>Measurements</th><th>Validation error</th><th>Later accuracy</th></tr></thead><tbody>{recentTrainingRuns(runs).map(r=><tr key={r.id}><td>{r.runNumber??'Earlier run'}</td><td>{r.rounds??'Not recorded'}</td><td>{r.trainPercent===null?'Not recorded':r.trainPercent+'%'}</td><td>{r.measurements}</td><td>{formatTrainingHistory(r.validationLoss)}</td><td>{r.accuracy===null?'Not recorded':(100*r.accuracy).toFixed(1)+'%'}</td></tr>)}</tbody></table></div></details>;
}
