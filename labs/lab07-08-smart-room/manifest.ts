import type {LabManifest} from '../types';
import theory from './theory.md?raw';
import steps from './lab-sheet.md?raw';
import student from './student_room.py?raw';

export const lab78Manifest: LabManifest = {
  id:'lab07-software-auto-generation',labNumber:7,combinedLabNumbers:[7,8],week:11,
  title:'Smart-Room Controller: Generate, Test and Review',
  shortDescription:'Use 20,560 real office-room readings to generate a timed lighting and ventilation service. Test ten software faults and examine a learned test oracle before deciding whether to release it.',
  estimatedDuration:'100 minutes',language:'python',runner:'pyodide',packages:['numpy'],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:false,reportEditor:true,webPreview:false},
  learningOutcomes:[
    'Translate a cyber-physical specification into timed state transitions and synthesize executable controller software using search.',
    'Use recorded sensor traces, controlled fault injection and generated scenario tests to verify software requirements.',
    'Evaluate a learned test oracle on a later recording period and compare testing methods using confirmed faults, condition coverage and false alarms.',
  ],
  tasks:[
    {id:'l78-room-1',title:'Replay the real office-room data',description:'Follow occupancy and CO2 changes, then compare the conventional and planned service.',category:'analysis',action:'code'},
    {id:'l78-room-2',title:'Implement the timed controller',description:'Complete the command constraints and state updates. Inspect the generated Python service.',category:'code',action:'code'},
    {id:'l78-room-3',title:'Check sensor failure and recovery',description:'Inject three stale or missing readings and trace the fail-safe response.',category:'test',action:'code'},
    {id:'l78-room-4',title:'Improve tests and examine the oracle',description:'Choose eight useful scenarios, inspect fault counterexamples and compare model depths.',category:'test',action:'code'},
    {id:'l78-room-5',title:'Make a release decision',description:'Capture the measured result and answer four short report questions.',category:'report',action:'report'},
  ],
  starterFiles:[{name:'student_room.py',language:'python',content:student}],
  reportTemplate:{title:'Labs 7 and 8: Smart-Room Software Release Review',sections:[
    {id:'implementation',title:'1. Requirements and generated service',required:true,placeholder:'Explain how your functions represent occupancy, departure grace, minimum fan time and hysteresis. Give the input, output and stored state of the generated service. Compare one planned recording with the conventional controller. State the recording dates and explain the device-energy assumptions.'},
    {id:'results',title:'2. Software testing evidence',required:true,placeholder:'Attach the four-row comparison. Explain your eight scenario choices and compare them with the generated suite using the contract oracle. Give one timestamped counterexample with the state, command and violated requirement. Distinguish measured recordings from injected cases. Explain any remaining missed fault.'},
    {id:'oracle',title:'3. Learned oracle',required:true,placeholder:'State the training/test dates, seed, model depth, held-out accuracy and unsafe-command F1. Compare depths 3 and 6. Explain a missed unsafe command or false alarm. What do the normal-recording metrics tell you, and what do they leave untested?'},
    {id:'conclusion',title:'4. Release decision',required:true,placeholder:'Would you release this service for a supervised pilot? Explain the evidence, the next test you would add and the extra work needed for physical devices. Address the use of known future readings in offline planning. Keep all four answers to about 450–600 words, excluding captured results and code.'},
  ]},
  snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:steps,instructionsMarkdown:theory+'\n\n---\n\n'+steps,
};
