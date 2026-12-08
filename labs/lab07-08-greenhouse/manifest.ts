import type {LabManifest} from '../types';
import theory from './theory.md?raw';
import steps from './lab-sheet.md?raw';
import student from './student_greenhouse.py?raw';

export const lab78Manifest: LabManifest = {
  id:'lab07-software-auto-generation',labNumber:7,combinedLabNumbers:[7,8],week:11,
  title:'Generate and Test a Greenhouse Controller',
  shortDescription:'Build a watering controller from requirements, generate six test inputs and measure which software faults the tests and learned oracle actually detect.',
  estimatedDuration:'90 minutes',language:'python',runner:'pyodide',packages:['numpy'],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:false,reportEditor:true,webPreview:false},
  learningOutcomes:[
    'Use state-space search to generate executable controller behaviour from a cyber-physical specification.',
    'Design conventional tests and compare them with coverage-guided, model-assisted test generation.',
    'Evaluate a learned test oracle using held-out prediction metrics, confirmed fault detection and false alarms.',
  ],
  tasks:[
    {id:'l78-1',title:'Follow the generated watering plan',description:'Run the supplied example, inspect the state changes and try rain or an empty tank.',category:'analysis',action:'code'},
    {id:'l78-2',title:'Implement the safety requirements',description:'Complete allow_action and generate your controller after the safety checks pass.',category:'code',action:'code'},
    {id:'l78-3',title:'Improve six conventional tests',description:'Replace normal readings with useful boundary cases and compare confirmed fault detection.',category:'test',action:'code'},
    {id:'l78-4',title:'Examine the learned oracle',description:'Inspect its rules and mistakes, then compare tree depths with the same seed.',category:'analysis',action:'code'},
    {id:'l78-5',title:'Capture the result and answer four questions',description:'Attach a labelled experiment and explain the plan, tests, oracle and one remaining limitation.',category:'report',action:'report'},
  ],
  starterFiles:[{name:'student_greenhouse.py',language:'python',content:student}],
  reportTemplate:{title:'Labs 7 and 8: Greenhouse Controller Report',sections:[
    {id:'implementation',title:'1. Controller and plan',required:true,placeholder:'Explain your safety conditions and the plan calculated for one chosen initial reading. What changed when rain was present or the tank lacked enough water? State the target and include your safety-check result.'},
    {id:'results',title:'2. Testing results',required:true,placeholder:'Attach the four-row comparison. Which six readings did you choose, and why? Compare your tests with the generated tests using the contract oracle. Give one actual input, expected command and faulty output. If a fault was missed despite high condition coverage, explain the missing combination.'},
    {id:'oracle',title:'3. Learned oracle',required:true,placeholder:'State the seed, tree depth, held-out accuracy and F1. Explain one wrong prediction or false alarm. What changed between depths 2 and 4? Distinguish the quality of the test inputs from the accuracy of the oracle.'},
    {id:'conclusion',title:'4. Engineering decision',required:true,placeholder:'Which testing approach would you retain and what would you improve next? Explain why the simulation checks do not establish that a physical greenhouse is safe. Keep all four answers to about 350–500 words, excluding captured output.'},
  ]},
  snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:steps,instructionsMarkdown:theory+'\n\n---\n\n'+steps,
};
