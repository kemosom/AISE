import type {LabManifest} from '../types';
import theory from './theory.md?raw';
import sheet from './lab-sheet.md?raw';
import guard from './starter/order_guard.py?raw';
import tests from './starter/test_order_guard.py?raw';

export const beforeBellManifest:LabManifest={
  id:'lab09-risk-based-testing',labNumber:9,combinedLabNumbers:[9,10,11],week:12,
  title:'Before the Bell: Risk, Spreadsheet Errors and Software Repair',
  shortDescription:'Investigate the Knight Capital case. Train on published software-defect data, trace an exposure workbook and repair an order guard.',
  estimatedDuration:'Three practical parts',language:'python',runner:'pyodide',packages:[],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:true,reportEditor:true,webPreview:true},
  learningOutcomes:[
    'Train and evaluate a software-defect model across historical releases without using future defect labels as inputs.',
    'Compare inspection yield under the same effort budget and distinguish likelihood from operational impact.',
    'Rank suspicious spreadsheet formulas, trace dependencies and verify corrected calculations.',
    'Collect real execution spectra, compare fault rankings and test candidate repairs against regression and boundary cases.'
  ],
  starterFiles:[{name:'order_guard.py',language:'python',content:guard},{name:'test_order_guard.py',language:'python',content:tests}],
  reportTemplate:{title:'Before the Bell: Engineering Review',sections:[
    {id:'risk',title:'1. Which inspection strategy would you choose?',required:true,placeholder:'Compare at least two model runs and the five strategies at the same budget. Give measured values. Explain why smallest-first is an important baseline and why accuracy alone is insufficient.'},
    {id:'impact',title:'2. What needs testing before release?',required:true,placeholder:'Explain likelihood versus impact. Give your boundary-test inputs and expected result. Explain what the Apache POI experiment can and cannot establish for this order-control case.'},
    {id:'workbook',title:'3. Why was the workbook total wrong?',required:true,placeholder:'Identify the three root formulas, one downstream symptom, the original and repaired totals, the original Precision@3 and the final check count. Explain the release consequence.'},
    {id:'repair',title:'4. Which code changes resolved the failures?',required:true,placeholder:'Explain the changes, a suspicious-line ranking with ties, one partial candidate and your extra test. Compare the original and repaired regression and generated-check counts.'},
    {id:'decision',title:'5. Would you approve this release?',required:true,placeholder:'Use the experiment evidence. Describe one remaining limitation and where an AI tool helped. Explain how you verified its suggestion. Passing guard tests does not make an over-limit workbook safe.'},
    {id:'results',title:'Experiment evidence',required:true,placeholder:'Use Attach results in each workstation. Each entry records the run settings and the code/formula fingerprint for that run.'}
  ]},
  tasks:[
    {id:'bell-brief',title:'Read the incident and the three control requirements',description:'Understand the failure before changing code.',category:'analysis',action:'theory'},
    {id:'bell-risk',title:'Train and compare risk models',description:'Use the same inspection budget for all strategies.',category:'analysis',action:'code'},
    {id:'bell-sheet',title:'Find and repair the workbook formulas',description:'Trace root causes and check the whole ledger.',category:'test',action:'code'},
    {id:'bell-guard',title:'Trace failures and repair the order guard',description:'Run regression, generated and your own boundary tests.',category:'code',action:'code'},
    {id:'bell-report',title:'Explain the evidence and release decision',description:'Attach your runs and answer the report questions.',category:'report',action:'report'}
  ],snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:sheet,instructionsMarkdown:theory+'\n\n'+sheet
};
