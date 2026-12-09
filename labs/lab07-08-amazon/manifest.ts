import type {LabManifest} from '../types';
import theory from './theory.md?raw';
import steps from './lab-sheet.md?raw';
import dispatcher from './dispatcher.py?raw';
import tests from './test_dispatcher.py?raw';

export const lab78Manifest:LabManifest={
  id:'lab07-software-auto-generation',labNumber:7,combinedLabNumbers:[7,8],week:11,
  title:'Amazon Delivery Service: Build and Test',
  shortDescription:'Generate a delivery mission, run its API and dashboard, edit the handler with AI help and test saved records, concurrent updates and restart recovery.',
  estimatedDuration:'120 minutes',language:'python',runner:'pyodide',packages:['numpy'],
  features:{visualDesigner:false,blockly:false,functionPalette:false,testRunner:false,reportEditor:true,webPreview:false},
  video:{youtubeId:'k9KiFDz8UCE',title:'Last Mile Route Planning',credit:'Inside Amazon',
    prompt:'Watch how a delivery-routing problem connects customer orders, operational constraints and software decisions. Then identify which parts our dispatcher must enforce.',
    sourceUrl:'https://registry.opendata.aws/amazon-last-mile-challenges/'},
  learningOutcomes:[
    'Use AI planning on an industrial routing problem and generate executable dispatch software from the resulting plan.',
    'Implement delivery-event rules and verify actual HTTP requests, concurrent updates and database recovery after restart.',
    'Review AI-assisted code changes, compare manual and search-generated tests and justify a software release decision.',
  ],
  tasks:[
    {id:'amazon-service-1',title:'1. Build and download',description:'Build the baseline mission and download the runnable delivery service.',category:'analysis',action:'code'},
    {id:'amazon-service-2',title:'2. Run the service',description:'Open the driver and dashboard, run the retry check and import baseline service results.',category:'test',action:'code'},
    {id:'amazon-service-3',title:'3. Edit the delivery rules',description:'Use AI if needed to update dispatcher.py. Review and test the patch.',category:'code',action:'code'},
    {id:'amazon-service-4',title:'4. Write and run tests',description:'Add repeated-confirmation and failed-attempt tests, then download the updated project.',category:'code',action:'code'},
    {id:'amazon-service-5',title:'5. Check the updated service',description:'Verify actual HTTP requests, database persistence, concurrency and generated test inputs.',category:'test',action:'code'},
    {id:'amazon-service-6',title:'6. Complete the report',description:'Attach the results and submit the report with the final project ZIP.',category:'report',action:'report'},
  ],
  starterFiles:[{name:'dispatcher.py',language:'python',content:dispatcher},{name:'test_dispatcher.py',language:'python',content:tests}],
  reportTemplate:{title:'Labs 7 and 8: Delivery Service Report',sections:[
    {id:'implementation',title:'1. The delivery service',required:true,placeholder:'Describe the driver, API, database and dashboard. State the source route and compare the planned duration with nearest-neighbor routing. Explain how the generated mission is used by the service.'},
    {id:'results',title:'2. Code changes and test results',required:true,placeholder:'Explain the baseline failure, your handler changes and the assertions you added. Compare the baseline and repaired service checks. Discuss concurrency or restart recovery. Include one screenshot. State how AI helped and how you checked its suggestion. Attach the measured results from Step 6 here.'},
    {id:'oracle',title:'3. AI planning and testing',required:true,placeholder:'Compare your test inputs with the search-generated inputs against the faulty HTTP services. Explain one detected or missed fault. Read the route-quality model results and explain one mistake. Why must package accounting be checked separately from route-quality predictions?'},
    {id:'conclusion',title:'4. Release decision',required:true,placeholder:'Would you use this version for a supervised pilot? Support your answer with the service checks and remaining limitations. State one engineering task needed next. Submit the Word report and project ZIP. Keep all four answers to about 450–650 words, excluding captured output and code.'},
  ]},
  snippets:[],tests:[],theoryMarkdown:theory,labSheetMarkdown:steps,instructionsMarkdown:theory+'\n\n---\n\n'+steps,
};
