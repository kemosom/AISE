# Lab 06 practical: campus maintenance architecture

Allow approximately 2–3 hours. Work in a current desktop browser with internet access for the first Python and NumPy download. No API key, paid AI service or hardware is required. Code, training results and report drafts are kept in this browser. Export your work before changing devices.

## Part A. Establish the experiment

Read Theory, then open Code. Set seed 17, 250 epochs and learning rate 0.08. Select Train neural model and wait for the measured results. The first run loads Python and NumPy; the training itself executes in your browser. If loading fails, read the visible error and retry. Do not substitute example numbers for a failed run.

Record the initial and final training loss, final validation loss, split sizes and weight-change norm. Explain what evidence shows that parameter updates actually occurred. Compare the neural and overlap baseline precision, recall, F1 and top-1 compatibility. Identify one metric where your preferred method performs worse, if applicable.

## Part B. Examine the architecture

Select Initial design. Identify the red cross-module relationship and the missing required-owner edge. Record responsibility coverage, connected components and near-zero eigenvalues. Open the Laplacian matrix and spectrum. Explain why the graph has that number of components.

Select Neural proposal. Inspect the learned ranking for each responsibility. Identify which contract requirements this proposal satisfies and which it misses. A lower classification loss does not automatically imply a valid architecture.

Select Ownership trap. Record the three component count and identify the missing required owner. Explain why neither full coverage nor three zero eigenvalues detects this requirement by itself.

Select Contract-complete design. All checks should pass. Use the checkbox matrix to remove unnecessary support edges while preserving the contract. Keep all required-owner edges. At least three edges per four-node module are needed to connect that module. Construct a valid design with nine total edges and explain your choices. The graph and spectrum recalculate after every edit.

## Part C. Implement the graph checker

Complete student_design.py in Code. The starter describes each function's inputs and outputs. Use NumPy; no graph library is needed.

1. In build_design_graph, map each supplied node identifier to an index, create a square zero matrix using all nodes, and set both directions of each edge to one. Do not count duplicate edges twice.
2. In build_laplacian, calculate row degrees, build a diagonal degree matrix, and subtract the adjacency matrix.
3. In verify_design, deduplicate the edge list, count covered responsibilities, count cross-module edges and count missing required-owner pairs. Build the graph from all class and responsibility identifiers. Use numpy.linalg.eigvalsh on your Laplacian and count eigenvalues with absolute value below 10⁻⁸. Return the four named integer counts specified in the starter.

Select Run my Python verification. The selected design and four contrasting designs are checked. A correct verifier should pass even when it correctly reports that a design violates the contract. Passing a code check means that your diagnostic result is correct; it does not mean the selected architecture is valid. The results table shows the actual counts returned by your Python beside the required values. The separate design verdict identifies any contract violations. For example, a correct checker can report one missing owner while all implementation checks match. After changing any checkbox, run your Python again; old results are marked out of date. Some optional-edge edits preserve all four counts, so also inspect the assignment count and your calculated matrices.

The public suite includes an empty graph and duplicate relationships as additional edge cases. An empty graph must retain twelve isolated nodes, report coverage zero and report six missing owners. If you edit source or edges after verification, run it again before capturing evidence.

## Part D. Investigate a training setting

Export the 250-epoch experiment first. Keep seed 17 and learning rate 0.08, change epochs to 30, then train again. Record the measured losses and metrics. Use the training run history to compare your controlled experiment. Explain whether the additional training helped, and distinguish pair-classification performance from graph-contract compliance.

Return to your chosen training setting, train again, rebuild your final nine-edge design and verify your functions. Do not claim that one seed establishes statistical reliability. Suggest a stronger follow-up experiment using several seeds and independently written descriptions.

## Part E. Preserve the evidence and write the report

Select Export experiment JSON for each training setting. The file contains the engine, trained parameters, measured learning curve, scores, your code, graph matrices and verification results. Select Attach results to report to capture a numerical snapshot. Repeat for graph variants you want to discuss. Use Open report or the Report tab to answer the questions in complete technical paragraphs.

Include a screenshot of the measured curve and final graph, or reproduce them from your exported numbers. Explain the numbers you attach. Submit the exported report and experiment files using the course's usual submission route. The website does not upload a submission automatically.
