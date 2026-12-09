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
    {id:'amazon-1',title:'Understand the Amazon delivery case',description:'Inspect a complete source route, its constraints and the planning results.',category:'analysis',action:'code'},
    {id:'amazon-2',title:'Reproduce the candidate failure',description:'Trace a repeated confirmation or failed attempt through the generated dispatcher.',category:'test',action:'code'},
    {id:'amazon-3',title:'Write tests and repair the event handler',description:'Implement safe delivery state transitions and add two to four executable tests.',category:'code',action:'code'},
    {id:'amazon-4',title:'Evaluate testing and the learned oracle',description:'Compare mutation results and inspect route-quality predictions on held-out records.',category:'analysis',action:'code'},
    {id:'amazon-5',title:'Submit the release evidence',description:'Download the project, capture the measured result and answer four report questions.',category:'report',action:'report'},
  ],
  starterFiles:[{name:'dispatcher.py',language:'python',content:dispatcher},{name:'test_dispatcher.py',language:'python',content:tests}],
  reportTemplate:{title:'Labs 7 and 8: Amazon Delivery Software Release Review',sections:[
    {id:'implementation',title:'1. Amazon case and generated software',required:true,placeholder:'Identify the source route and explain the requirements, planning method and generated dispatcher interface. Compare the selected route with a baseline. Distinguish source measurements, estimated schedules and constructed software events. Explain how this work implements Lab 7.'},
    {id:'results',title:'2. Failure, repair and executable tests',required:true,placeholder:'Capture the release results. Explain one event sequence that broke the baseline, the incorrect state transition and your source correction. Describe the assertions you added and their regression results. Compare your test inputs with the generated inputs using the common contract checker. Include one mutation counterexample.'},
    {id:'oracle',title:'3. Learned route-quality oracle',required:true,placeholder:'State the split sizes, class supports, seed and model depth. Compare macro-F1 with the majority baseline and explain a model mistake. Compare depths 3 and 6. Explain why a predicted High-quality route does not establish correct package accounting. Identify the Lab 8 AI components.'},
    {id:'conclusion',title:'4. Release decision',required:true,placeholder:'Would you release this candidate for a supervised pilot? Justify the decision using remaining tests, delivery-window feasibility and model limits. State one next engineering task. Your evidence should include the generated project, test file and source patch. Keep all four answers to about 450–650 words, excluding captured results and code.'},
  ]},
  snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:steps,instructionsMarkdown:theory+'\n\n---\n\n'+steps,
};
