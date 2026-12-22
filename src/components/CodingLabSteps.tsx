import React from 'react';
import {Check,BookOpen,ArrowRight} from 'lucide-react';
import type {LabManifest} from '../../labs/types';
import './before-bell.css';
type Props={manifest:LabManifest;completedStepIds:string[];onToggleStep:(id:string)=>void;onOpenTask:(id:string)=>void;onOpenReport:()=>void;onOpenTheory:()=>void;onTrainingHost:(node:HTMLDivElement|null)=>void;onSelectionHost:(node:HTMLDivElement|null)=>void};
export function CodingLabSteps({manifest,completedStepIds,onToggleStep,onOpenTask,onOpenReport,onOpenTheory,onTrainingHost,onSelectionHost}:Props){
  const risk=manifest.labNumber===9;
  const tasks=risk?[
    {id:'risk-model',title:'Train and compare models',text:'Choose the training rounds, measurements and training data share below. Train once, change one setting and train again. Use the learning graph to compare the runs.',action:'Open the training explanation'},
    {id:'risk-code',title:'Write the class-selection functions',text:'Open review_policy.py. Complete the priority calculation and selection loop. Check that your code skips a class that does not fit and continues to later classes.',action:'Edit review_policy.py'},
    {id:'risk-test',title:'Test your code and compare review budgets',text:'Add exact-fit and skip-and-continue tests in test_review_policy.py. Then use your current Python below to compare the review methods at the same line budget.',action:'Edit test_review_policy.py'},
    {id:'risk-report',title:'Record your findings',text:'Attach the code and measured results from Code, then answer the report questions. Explain what changed when you changed a setting.',action:'Open report'}
  ]:[
    {id:'bell-checker',title:'Write the spreadsheet checker',text:'Complete check_exposure in exposure_check.py. Calculate the correct amounts from requested shares, filled shares and price, then flag wrong rows.',action:'Edit exposure_check.py'},
    {id:'bell-formulas',title:'Repair the spreadsheet',text:'Use your checker to identify wrong rows. Edit the formulas and run the checks again. Record the corrected total and compare it with the limit.',action:'Open the spreadsheet'},
    {id:'bell-repair',title:'Repair the order-control functions',text:'Run the original order tests. Repair the version, pending-share and total-exposure rules one at a time. Run again after each change.',action:'Edit order_guard.py'},
    {id:'bell-own-test',title:'Write tests for the repairs',text:'Keep the starter test and add tests for mixed versions, pending shares and an order that exceeds the total limit. Compare the original and repaired code.',action:'Edit test_order_guard.py'},
    {id:'bell-ranking',title:'Calculate the fault ranking',text:'Complete rank_lines in release_review.py. Rank lines using failed and passed execution counts, then compare the result with one hand calculation.',action:'Edit the ranking function'},
    {id:'bell-replay',title:'Write and compare the batch controller',text:'Complete review_orders in the same file. Handle repeats, reserve shares and update exposure. Compare workbook totals, rollout states and the halt using the replay graph.',action:'Open the batch experiment'},
    {id:'bell-report',title:'Explain the release decision',text:'Attach your code and results from Code. Explain the errors, repairs and tests, then decide whether more orders should be allowed.',action:'Open report'}
  ];
  return <div className="bell bell-linear bell-steps"><div className="bell-steps-body"><header className="bell-steps-header"><div><p className="bell-eyebrow">{risk?'LAB 09':'LABS 10 + 11'}</p><h1>Lab tasks</h1><p>Work through the tasks in order. Mark each one when you finish.</p><span className="bell-small">{tasks.filter(t=>completedStepIds.includes(t.id)).length} of {tasks.length} marked complete</span></div><button className="bell-btn bell-btn-outline" onClick={onOpenTheory}><BookOpen size={16}/>Read the case</button></header>
    {tasks.map((task,i)=><section className="bell-step-card" key={task.id}><div className="bell-step-card-heading"><button className={'bell-check-task '+(completedStepIds.includes(task.id)?'complete':'')} aria-label={(completedStepIds.includes(task.id)?'Mark incomplete: ':'Mark complete: ')+task.title} onClick={()=>onToggleStep(task.id)}>{completedStepIds.includes(task.id)?<Check size={18}/>:i+1}</button><div><h2>{task.title}</h2><p>{task.text}</p></div></div>
      <button className="bell-btn bell-btn-outline" onClick={()=>task.id.endsWith('report')?onOpenReport():onOpenTask(task.id)}>{task.action}<ArrowRight size={15}/></button>
      {risk&&i===0&&<div className="bell-step-experiment" ref={onTrainingHost}/>}
      {risk&&i===2&&<div className="bell-step-experiment" ref={onSelectionHost}/>}
    </section>)}
  </div></div>;
}
