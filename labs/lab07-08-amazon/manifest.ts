import type {LabManifest} from '../types';
import theory from './theory.md?raw';
import steps from './lab-sheet.md?raw';
import dispatcher from './dispatcher.py?raw';
import tests from './test_dispatcher.py?raw';

export const lab78Manifest:LabManifest={
  id:'lab07-software-auto-generation',labNumber:7,combinedLabNumbers:[7,8],week:11,
  title:'Amazon Delivery Software: Build, Test and Repair',
  shortDescription:'Use real Amazon delivery routes to generate a dispatcher, implement safe event handling, write executable tests and review a learned route-quality oracle.',
  estimatedDuration:'120 minutes',language:'python',runner:'pyodide',packages:['numpy'],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:false,reportEditor:true,webPreview:false},
  video:{youtubeId:'k9KiFDz8UCE',title:'Last Mile Route Planning',credit:'Inside Amazon',
    prompt:'Watch how a delivery-routing problem connects customer orders, operational constraints and software decisions. Then identify which parts our dispatcher must enforce.',
    sourceUrl:'https://registry.opendata.aws/amazon-last-mile-challenges/'},
  learningOutcomes:[
    'Use AI planning on an industrial routing problem and generate executable dispatch software from the resulting plan.',
    'Implement delivery-event state transitions and validate retry, failure and ordering requirements using executable tests.',
    'Compare manual and search-generated tests, evaluate a learned quality oracle and justify a software release decision.',
  ],
  tasks:[
    {id:'amazon-guide-1',title:'1. Your delivery mission',description:'In Code, build the baseline mission and compare the real route plans.',category:'analysis',action:'code'},
    {id:'amazon-guide-2',title:'2. Follow the failure',description:'Replay repeated confirmations and failed attempts. Compare the expected and actual states.',category:'test',action:'code'},
    {id:'amazon-guide-3',title:'3. Write the tests',description:'Edit test_dispatcher.py and run four to six executable tests against the faulty handler.',category:'code',action:'code'},
    {id:'amazon-guide-4',title:'4. Repair the dispatcher',description:'Edit dispatcher.py and rerun until the functional checks pass.',category:'code',action:'code'},
    {id:'amazon-guide-5',title:'5. Challenge your tests',description:'Compare manual and search-generated inputs on eight deliberately faulty releases.',category:'analysis',action:'code'},
    {id:'amazon-guide-6',title:'6. Evaluate the learned model',description:'Train at depths 3 and 6 with the same seed. Compare the measured results and inspect a mistake.',category:'analysis',action:'code'},
    {id:'amazon-guide-7',title:'7. Prepare your report',description:'Run final checks, attach the evidence, download the project and answer the four report questions.',category:'report',action:'report'},
  ],
  starterFiles:[{name:'dispatcher.py',language:'python',content:dispatcher},{name:'test_dispatcher.py',language:'python',content:tests}],
  reportTemplate:{title:'Labs 7 and 8: Amazon Delivery Software Release Review',sections:[
    {id:'implementation',title:'1. The delivery mission',required:true,placeholder:'Use Step 1. Which route did you use, and what must its dispatcher do? Compare the selected plan with the nearest-neighbor baseline using your measured duration and late-package count. Explain how the plan becomes an executable mission. Identify the real data and the constructed replay events.'},
    {id:'results',title:'2. The failure, tests and repair',required:true,placeholder:'Use Steps 2–5. Explain one failing event sequence, what the state should have been and what the baseline did. Describe the assertions you added and the handler change that fixes the problem. Compare the before/after checks and your test inputs with the generated inputs. Discuss one fault detected or missed. Step 7 attaches your labelled evidence here.'},
    {id:'oracle',title:'3. The route-quality model',required:true,placeholder:'Use Step 6. State the seed and train/test sizes. Compare your depth 3 and depth 6 measurements, including macro-F1, the majority baseline and Low-class recall. Explain one prediction mistake. Why does a High-quality prediction fail to prove that your dispatcher handles packages correctly?' },
    {id:'conclusion',title:'4. Release decision',required:true,placeholder:'Use Step 7. Would you release your candidate for a supervised pilot? Support your decision with the functional checks, remaining testing gaps, late deliveries and model results. Give one engineering task needed next. Submit the Word report and project ZIP. Keep all four answers to about 450–650 words, excluding captured results and code.'},
  ]},
  snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:steps,instructionsMarkdown:theory+'\n\n---\n\n'+steps,
};
