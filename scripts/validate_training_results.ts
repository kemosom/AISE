import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {TrainingRunHistory} from '../src/components/TrainingRunHistory';
import {compareTrainingRuns,trainingTime,recentTrainingRuns,formatTrainingHistory} from '../src/lib/training-results';
const before={engine_version:4,data_sha256:'unchanged-data',run_id:'old-run',settings:{features:'all',epochs:250,seed:17},rows:[{name:'A',loc:100,p:.7},{name:'B',loc:200,p:.2}]};
const repeat={...before,run_id:'new-run',settings:{...before.settings},rows:before.rows.map(r=>({...r}))};
const identical=compareTrainingRuns(before,repeat)!;
assert(identical.same_inputs);
assert.equal(identical.changed,0);
assert.equal(identical.compared,2);
assert.equal(identical.previous_run_id,'old-run');
assert.equal(identical.examples[0].previous,.7);
const shorter={...repeat,settings:{...repeat.settings,epochs:30},rows:[{name:'B',loc:200,p:.2},{name:'A',loc:100,p:.5}]};
const changed=compareTrainingRuns(before,shorter)!;
assert(!changed.same_inputs);
assert.equal(changed.changed,1);
assert.equal(changed.examples[1].previous,.7,'Compare classes by name, not their row position');
assert.equal(before.rows[0].p,.7,'Comparison must not change the old result');
assert(!compareTrainingRuns(before,{...repeat,settings:{...repeat.settings,seed:23}})!.same_inputs);
assert(!compareTrainingRuns({...before,settings:{...before.settings,train_percent:80}},{...repeat,settings:{...repeat.settings,train_percent:60}})!.same_inputs);
const history=[{epoch:0,train:.69,validation:.69},{epoch:30,train:.53,validation:.56}];
assert.deepEqual(compareTrainingRuns({...before,history},repeat)!.previous_history,history);
assert(!compareTrainingRuns(before,{...repeat,data_sha256:'changed-data'})!.same_inputs);
assert(compareTrainingRuns({...before,settings:{...before.settings,budget:10}},{...repeat,settings:{...repeat.settings,budget:20}})!.same_inputs,'Review budget does not change model training');
assert.equal(compareTrainingRuns(null,repeat),null);
assert.equal(compareTrainingRuns({...before,rows:[]},repeat),null);
assert(trainingTime('2026-12-16T06:00:00Z').includes('14:00:00'));
assert.equal(trainingTime(undefined),'time unavailable');
console.log('Training comparisons: repeated settings, changed rounds, class alignment and saved timestamps passed.');

// Earlier versions saved metrics and settings, but removed the learning history.
// They never wrote validation_loss or run_number. Rendering these records after
// a new training run used to throw undefined.toFixed and remove the whole page.
const legacy={action:'train',run_id:'earlier-run',engine_version:1,
  settings:{epochs:250,seed:17,features:'all',budget:20},metrics:{accuracy:.73}};
const current={...legacy,run_id:'new-run',run_number:2,engine_version:5,
  settings:{...legacy.settings,train_percent:80},validation_loss:.555};
const snapshot=JSON.stringify(legacy);
const historyRows=recentTrainingRuns([legacy,current]);
assert.equal(historyRows[0].validationLoss,null);
assert.equal(historyRows[0].runNumber,null);
assert.equal(historyRows[0].trainPercent,null);
assert.equal(historyRows[1].validationLoss,.555);
assert.equal(historyRows[1].runNumber,2);
let rendered='';
assert.doesNotThrow(()=>{rendered=renderToStaticMarkup(React.createElement(TrainingRunHistory,{runs:[legacy,current]}));});
assert(rendered.includes('Not recorded'));
assert(rendered.includes('Earlier run'));
assert(rendered.includes('0.555'));
assert(rendered.includes('73.0%'));
assert.equal(JSON.stringify(legacy),snapshot,'Opening old results must not rewrite them');
assert.equal(recentTrainingRuns([{...legacy,history:[{validation:.42}]}])[0].validationLoss,.42);
for(const value of [undefined,null,NaN,Infinity,'0.5'])assert.equal(formatTrainingHistory(value),'Not recorded');
assert.equal(formatTrainingHistory(0),'0.000');
assert.deepEqual(recentTrainingRuns(null),[]);
assert.doesNotThrow(()=>renderToStaticMarkup(React.createElement(TrainingRunHistory,{runs:[null,{action:'train',metrics:null,settings:null,validation_loss:'bad'}]})));
assert.equal(recentTrainingRuns(Array.from({length:8},(_,i)=>({...current,run_id:String(i)}))).length,5);
console.log('Legacy and mixed saved training runs render without a crash and keep missing values honest.');
