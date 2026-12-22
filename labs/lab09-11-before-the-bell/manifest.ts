import type {LabManifest} from '../types';
import riskTheory from './risk-theory.md?raw';
import riskSheet from './risk-lab-sheet.md?raw';
import theory from './theory.md?raw';
import sheet from './lab-sheet.md?raw';
import guard from './starter/order_guard.py?raw';
import tests from './starter/test_order_guard.py?raw';
import policy from './starter/review_policy.py?raw';
import policyTests from './starter/test_review_policy.py?raw';
import audit from './starter/exposure_check.py?raw';
import releaseReview from './starter/release_review.py?raw';

export const riskTestingManifest:LabManifest={
  id:'lab09-risk-based-testing',labNumber:9,week:12,
  title:'Choosing What to Test: Apache POI Release Review',
  shortDescription:'Write and test Python that selects classes for review using a trained model and a fixed code budget.',
  estimatedDuration:'75–90 minutes',language:'python',runner:'pyodide',packages:[],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:true,reportEditor:true,webPreview:true},
  learningOutcomes:[
    'Train a defect-prediction model on an older release and evaluate it on a later release.',
    'Implement and test a selection algorithm that respects a review budget.',
    'Explain how defect likelihood and the consequence of failure affect testing priorities.'
  ],starterFiles:[{name:'review_policy.py',language:'python',content:policy},{name:'test_review_policy.py',language:'python',content:policyTests}],
  reportTemplate:{title:'Lab 9: Apache POI Release Review',sections:[
    {id:'model',title:'1. How does your code choose classes?',required:true,placeholder:'Explain your priority calculation and selection loop. Use a small example to show how your code skips a class that does not fit.'},
    {id:'strategy',title:'2. Was your plan useful?',required:true,placeholder:'Compare your Python with smallest-first and random selection at the same budget. Give the measured counts at two budgets from the graph. Explain one limit of using past defect labels.'},
    {id:'impact',title:'3. How did you test your code?',required:true,placeholder:'Explain your two added tests and a mistake they would catch. If you used AI, describe one suggestion and how you checked it.'},
    {id:'results',title:'Results and code',required:true,placeholder:'Use Attach results and code on the Code tab.'}
  ]},
  tasks:[
    {id:'risk-model',title:'Train the model',description:'Change one setting and compare the measured learning curves.',category:'analysis',action:'code'},
    {id:'risk-code',title:'Complete the selection functions',description:'Write priority and budget-selection logic.',category:'code',action:'code'},
    {id:'risk-test',title:'Write tests and compare budgets',description:'Check exact-fit and oversized classes.',category:'test',action:'code'},
    {id:'risk-report',title:'Explain your work',description:'Attach results and Python code.',category:'report',action:'report'}
  ],snippets:[],tests:[],theoryMarkdown:riskTheory,labSheetMarkdown:riskSheet,instructionsMarkdown:riskTheory+'\n\n'+riskSheet
};

export const beforeBellManifest:LabManifest={
  id:'lab10-spreadsheet-debugging',labNumber:10,combinedLabNumbers:[10,11],week:13,
  title:'Before the Bell: Spreadsheet and Software Debugging',
  shortDescription:'Write a Python spreadsheet checker, fix its formulas and repair the order-control code using tests.',
  estimatedDuration:'180–240 minutes',language:'python',runner:'pyodide',packages:[],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:true,reportEditor:true,webPreview:true},
  learningOutcomes:[
    'Trace spreadsheet dependencies and distinguish root formula faults from downstream symptoms.',
    'Use passing and failing test executions to rank suspicious source lines.',
    'Evaluate repairs using regression, generated boundary and student-written tests.'
  ],starterFiles:[{name:'order_guard.py',language:'python',content:guard},{name:'test_order_guard.py',language:'python',content:tests},{name:'exposure_check.py',language:'python',content:audit},{name:'release_review.py',language:'python',content:releaseReview}],
  reportTemplate:{title:'Labs 10 + 11: Before the Bell',sections:[
    {id:'workbook',title:'1. What did your checker find?',required:true,placeholder:'Explain your Python calculation and one wrong row. Identify the three formula errors and give the original and corrected totals.'},
    {id:'diagnosis',title:'2. What did you change in the order code?',required:true,placeholder:'Explain each repaired rule using an input and expected answer. Describe how a failed test or the line list helped you locate a mistake.'},
    {id:'repair',title:'3. How do your tests catch the mistakes?',required:true,placeholder:'Explain the three tests you added. Compare their results on the original and repaired code. State how you checked any AI suggestion.'},
    {id:'decision',title:'4. What changed in the batch replay?',required:true,placeholder:'Give a settings-and-results table for the original spreadsheet total, independent calculation, repaired workbook, one old server and halt. Explain duplicate handling, parent reservations and the running exposure. State whether more orders should be allowed.'},
    {id:'ranking',title:'5. How reliable were the rankings and repairs?',required:true,placeholder:'Give the original workbook Top-3 hits, calculate one Ochiai score, compare two repair candidates by edit count and checks passed, and explain one limitation of this evidence.'},
    {id:'results',title:'Results and code',required:true,placeholder:'Use Attach results and code on the Code tab.'}
  ]},
  tasks:[
    {id:'bell-checker',title:'Write the spreadsheet checker',description:'Calculate amounts independently in Python.',category:'code',action:'code'},
    {id:'bell-formulas',title:'Fix the spreadsheet formulas',description:'Use your checker to verify the changes.',category:'test',action:'code'},
    {id:'bell-repair',title:'Repair the order-control code',description:'Edit and test the three rules.',category:'code',action:'code'},
    {id:'bell-own-test',title:'Write tests for the repairs',description:'Add one test for each rule.',category:'test',action:'code'},
    {id:'bell-ranking',title:'Calculate a fault ranking',description:'Implement Ochiai ranking from test execution counts.',category:'code',action:'code'},
    {id:'bell-replay',title:'Write and test the batch controller',description:'Check duplicate IDs, cumulative reservations and exposure on an order trace.',category:'code',action:'code'},
    {id:'bell-report',title:'Explain your work',description:'Attach results and Python code.',category:'report',action:'report'}
  ],snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:sheet,instructionsMarkdown:theory+'\n\n'+sheet
};
