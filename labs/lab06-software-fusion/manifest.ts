import type { LabManifest } from '../types';
import theory from './theory.md?raw';
import steps from './lab-sheet.md?raw';
import student from './student_design.py?raw';

export const lab06Manifest: LabManifest = {
  id: 'lab06-software-fusion', labNumber: 6, week: 7,
  title: 'Software Fusion: Design Learning and Laplacian Verification',
  shortDescription: 'Train a neural compatibility model, inspect a campus maintenance design graph, and implement deterministic ownership and connectivity checks.',
  estimatedDuration: '2–3 hours · take-home practical',
  language: 'python', runner: 'pyodide', packages: ['numpy'],
  features: { visualDesigner: false, blockly: false, functionPalette: false, testRunner: false, reportEditor: true, webPreview: false },
  learningOutcomes: [
    'Train and evaluate a neural compatibility model against a word-overlap baseline using measured loss and held-out pairs.',
    'Construct a class–responsibility adjacency matrix and compute its combinatorial Laplacian in Python.',
    'Distinguish graph connectivity from responsibility coverage, required ownership and module-boundary compliance.',
    'Evaluate a learned proposal, repair the design and report reproducible experimental evidence and limitations.',
  ],
  tasks: [
    { id:'l6-t1', title:'Train and measure the compatibility model', description:'Run 250 epochs, inspect the actual loss curve and compare held-out metrics with the baseline.', category:'analysis', action:'code' },
    { id:'l6-t2', title:'Investigate the four design alternatives', description:'Inspect the initial design, learned proposal, ownership trap and contract-complete reference.', category:'design', action:'code' },
    { id:'l6-t3', title:'Implement your Python graph checker', description:'Construct adjacency and Laplacian matrices; calculate coverage, boundary violations, missing owners and components.', category:'code', action:'verify' },
    { id:'l6-t4', title:'Compare training settings and repair the design', description:'Compare 30 and 250 epochs, then produce a valid nine-edge architecture.', category:'test', action:'code' },
    { id:'l6-t5', title:'Write the report and export evidence', description:'Answer the report questions, justify the final design and export the measured experiment.', category:'report', action:'report' },
  ],
  starterFiles: [{name:'student_design.py',language:'python',content:student}],
  reportTemplate: {
    title: 'Lab 06: Software Fusion Experiment Report',
    sections: [
      {id:'objective',title:'1. Problem and design contract',required:true,placeholder:'What problem does the campus maintenance system solve? Define the graph nodes and edge meaning. State the ownership, coverage, boundary and connectivity requirements. What is the difference between compatible support and required ownership?'},
      {id:'methodology',title:'2. Experimental method',required:true,placeholder:'How are the examples, eight features and labels constructed? State the model, split sizes, held-out families, seed, epochs and learning rate. Explain training-only normalization and the controlled 30-versus-250-epoch comparison. What limits the independence and realism of this dataset?'},
      {id:'implementation',title:'3. Python implementation',required:true,placeholder:'Explain your three functions. How do you retain isolated nodes, deduplicate edges, construct D-A and count near-zero eigenvalues? Include relevant code and explain one bug or edge case you checked.'},
      {id:'results',title:'4. Results and captured evidence',required:true,placeholder:'Attach measured results for both training settings and the graph alternatives. Report training and validation loss, baseline/neural metrics, coverage, component count, missing owners and boundary violations. Include the final nine-edge design and your Python verification results. Interpret the evidence rather than only pasting output.'},
      {id:'discussion',title:'5. Analysis and limitations',required:true,placeholder:'Did the neural model improve every metric over word overlap? Why can the learned proposal fail the graph contract? Why does the Ownership trap have three components but fail ownership? Why does passing this structural contract not prove application correctness? Explain the consequences of shared synthetic wording and one-seed evaluation.'},
      {id:'conclusion',title:'6. Final design and project application',required:true,placeholder:'Which nine edges did you retain, and why? Which measured findings support your decision? How would your final group project combine learned recommendations with explicit checks? Propose one independently collected dataset and one behavioural test you would need before making a stronger correctness claim.'},
    ],
  },
  video: {youtubeId:'IHZwWFHWa-w',title:'Gradient descent, how neural networks learn',credit:'3Blue1Brown · Grant Sanderson',prompt:'Watch how a loss function guides weight updates. Then identify the loss, weights and learning rate in this lab’s executable NumPy model.',sourceUrl:'https://www.3blue1brown.com/lessons/gradient-descent/'},
  snippets: [], tests: [], theoryMarkdown: theory, labSheetMarkdown: steps,
  instructionsMarkdown: theory+'\n\n---\n\n'+steps,
};
