import type {LabManifest} from '../types';
import riskTheory from './risk-theory.md?raw';
import riskSheet from './risk-lab-sheet.md?raw';
import theory from './theory.md?raw';
import sheet from './lab-sheet.md?raw';
import guard from './starter/order_guard.py?raw';
import tests from './starter/test_order_guard.py?raw';

export const riskTestingManifest:LabManifest={
  id:'lab09-risk-based-testing',labNumber:9,week:12,
  title:'Choosing What to Test: Apache POI Release Review',
  shortDescription:'Use published Apache POI defect data to decide which classes to inspect when testing time is limited.',
  estimatedDuration:'75–90 minutes',language:'python',runner:'pyodide',packages:[],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:true,reportEditor:true,webPreview:true},
  learningOutcomes:[
    'Train a defect-prediction model on an older release and evaluate it on a later release.',
    'Compare inspection yield against simple baselines under the same effort budget.',
    'Explain how defect likelihood and the consequence of failure affect testing priorities.'
  ],starterFiles:[],
  reportTemplate:{title:'Lab 9: Apache POI Release Review',sections:[
    {id:'model',title:'1. What did the model learn?',required:true,placeholder:'Compare the all-feature and size-only runs at the same seed, epochs and budget. Give AUC, recall and one confusion-matrix result. Explain why the defect label must not be an input.'},
    {id:'strategy',title:'2. Which inspection order would you choose?',required:true,placeholder:'Compare risk per line with smallest-first and random selection at the same LOC budget. Give defective-class counts and LOC used. Explain whether the model adds enough value to justify your choice.'},
    {id:'impact',title:'3. What would you test next?',required:true,placeholder:'Give your Apache POI test scenario, exact inputs and expected result. Explain the consequence of failure and one limit of this experiment. State how you checked any AI suggestion.'},
    {id:'results',title:'Experiment evidence',required:true,placeholder:'Attach each run before changing settings. Include the all-feature, size-only and changed-budget runs.'}
  ]},
  tasks:[
    {id:'risk-case',title:'Step 1: Read the Apache POI case',description:'Identify the data, prediction target and testing budget.',category:'analysis',action:'theory'},
    {id:'risk-model',title:'Step 2: Train and read the results',description:'Run the default model and attach its measured results.',category:'analysis',action:'code'},
    {id:'risk-compare',title:'Step 3: Compare the alternatives',description:'Repeat with size only, then change the budget.',category:'test',action:'code'},
    {id:'risk-test',title:'Step 4: Write a test scenario',description:'State the inputs, expected result and consequence of failure.',category:'design',action:'code'},
    {id:'risk-report',title:'Step 5: Complete the report',description:'Use the attached runs to support your choice.',category:'report',action:'report'}
  ],snippets:[],tests:[],theoryMarkdown:riskTheory,labSheetMarkdown:riskSheet,instructionsMarkdown:riskTheory+'\n\n'+riskSheet
};

export const beforeBellManifest:LabManifest={
  id:'lab10-spreadsheet-debugging',labNumber:10,combinedLabNumbers:[10,11],week:13,
  title:'Before the Bell: Spreadsheet and Software Debugging',
  shortDescription:'Study the Knight Capital incident, trace an exposure workbook and repair the Python rules that control orders.',
  estimatedDuration:'100–120 minutes',language:'python',runner:'pyodide',packages:[],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:true,reportEditor:true,webPreview:true},
  learningOutcomes:[
    'Trace spreadsheet dependencies and distinguish root formula faults from downstream symptoms.',
    'Use passing and failing test executions to rank suspicious source lines.',
    'Evaluate repairs using regression, generated boundary and student-written tests.'
  ],starterFiles:[{name:'order_guard.py',language:'python',content:guard},{name:'test_order_guard.py',language:'python',content:tests}],
  reportTemplate:{title:'Labs 10 + 11: Before the Bell',sections:[
    {id:'workbook',title:'1. Why was the workbook total wrong?',required:true,placeholder:'Identify the three root formulas and one downstream symptom. Give original and repaired totals, the limit and final check count. Explain whether the repaired workbook supports sending more orders.'},
    {id:'diagnosis',title:'2. How did you find the Python faults?',required:true,placeholder:'Use a failed test, its expected and actual result, and the suspicious-line ranking. Compare Ochiai with Tarantula and explain a tie. Explain how workbook dependencies and execution spectra help locate faults in different ways.'},
    {id:'repair',title:'3. How did you check the repair?',required:true,placeholder:'Explain the three changes and your added boundary test. Compare original and final regression, generated and own-test counts. Describe one partial patch and how you checked any AI suggestion.'},
    {id:'decision',title:'4. Would you approve the release?',required:true,placeholder:'Use workbook and guard evidence. State what is safe to approve, what must remain blocked and one limitation of the checks.'},
    {id:'results',title:'Experiment evidence',required:true,placeholder:'Attach original and repaired workbook results, then original and repaired guard results. Each entry identifies the exact checked inputs.'}
  ]},
  tasks:[
    {id:'bell-case',title:'Step 1: Inspect the exposure workbook',description:'Record the original totals.',category:'analysis',action:'code'},
    {id:'bell-formulas',title:'Step 2: Trace and repair the formulas',description:'Follow dependencies and run all 17 checks.',category:'test',action:'code'},
    {id:'bell-baseline',title:'Step 3: Run the original Python',description:'Record failures before editing.',category:'test',action:'code'},
    {id:'bell-repair',title:'Step 4: Locate and repair the faults',description:'Compare rankings and check each change.',category:'code',action:'code'},
    {id:'bell-own-test',title:'Step 5: Add your own test',description:'Run your assertion against original and repaired code.',category:'test',action:'code'},
    {id:'bell-report',title:'Step 6: Replay and report',description:'Review both parts and make the release decision.',category:'report',action:'report'}
  ],snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:sheet,instructionsMarkdown:theory+'\n\n'+sheet
};
