# Software Fusion: learning a design and checking its contract

A campus maintenance system receives fault reports, assigns technicians and sends progress messages. A plausible class diagram can still put work in the wrong place. For example, IncidentService might assign technicians even though scheduling belongs to TechnicianScheduler. A model can suggest assignments from descriptions. The design contract determines which assignments are acceptable.

Software Fusion brings these two activities together: learn candidate design relationships and check explicit structural requirements. This practical uses a small, fully inspectable neural network for compatibility prediction and a graph Laplacian for connectivity analysis. It is a teaching adaptation of design learning with deterministic verification. It does not reproduce the full research architecture or train a graph neural network.

## The design contract

There are six classes and six responsibilities. Reporting contains IncidentService and IncidentArchive. Maintenance contains WorkOrderService and TechnicianScheduler. Notifications contains NotificationService and DeliveryLog. The colours in the practical identify these three required modules.

- IncidentService must support Validate fault report.
- IncidentArchive must support Store incident report.
- TechnicianScheduler must support Assign technician.
- WorkOrderService must support Update work order.
- NotificationService must support Send status message.
- DeliveryLog must support Record delivery receipt.

Every responsibility must have support, every class must participate, and each required owner must have its specified edge. Additional support is permitted within the same module. Each module must form one connected class–responsibility component, giving three components overall. These are the stated requirements for this exercise. A different application could require different boundaries or connectivity.

An edge represents **support for a responsibility**, not a runtime API call, inheritance relationship or message exchange. Modules may communicate at runtime. This graph only constrains which module implements each responsibility.

## What the model learns

Each training example contains a class description, a responsibility description and a binary compatibility label. Positive pairs belong to the same authored responsibility group. Negative pairs belong to different groups. The model receives eight numerical text similarity features: token Jaccard similarity, coverage of each text, binary token cosine similarity, character-trigram Jaccard similarity, relative text length, log shared-token count and exact phrase inclusion.

The model receives neither the module identifier nor the required-owner identifier. It predicts group compatibility from text. Two classes in one module can both be compatible with a responsibility. A high compatibility score therefore cannot establish that a class is its required owner.

The eight features pass through twelve hidden tanh units and one sigmoid output. The output is a learned compatibility score between zero and one. It has not been calibrated as a real-world probability. The parameters start from a seeded random initialization and are updated by full-batch gradient descent.

\[
h=\tanh(XW_1+b_1),\qquad p=\sigma(hW_2+b_2)
\]

\[
J=-\frac{1}{N}\sum_{i=1}^{N}\left[y_i\log p_i+(1-y_i)\log(1-p_i)\right]
\]

An epoch is one complete training update using all training pairs. The learning rate controls the size of that update. The seed controls initialization. The displayed loss curve is calculated from the model at recorded epochs, including epoch zero before any updates. It is not a prepared animation. The exported experiment contains the learned weights and measured history.

## Evaluate the learning experiment

The dataset is generated from authored synthetic text templates. Five application families provide 1,080 training pairs. Equipment provides 216 validation pairs. Warehouse and events provide 432 test pairs. A family belongs to only one split. Feature means and standard deviations are fitted on the training split and reused elsewhere.

Validation loss helps diagnose learning behaviour. The test split evaluates the final model after the chosen number of epochs. The lab does not automatically select a checkpoint. Use validation results to justify a setting, and reserve the test results for your final comparison. Repeatedly choosing settings from test scores would make that comparison optimistic.

The same wording templates occur across application families. Held-out families therefore measure transfer within this synthetic template generator. They do not establish generalization to real software repositories, unfamiliar writing styles or other architectures. The campus design is a separate illustrative case, not an independently collected industry benchmark.

A word-overlap baseline predicts a positive pair when token Jaccard similarity is at least 0.15. The neural classifier uses a threshold of 0.5. Both thresholds are fixed for this exercise. Accuracy measures all pair decisions. Precision measures how often a positive prediction is compatible. Recall measures how many compatible pairs were found. F1 combines precision and recall. Top-1 compatibility asks whether the highest-ranked candidate for a responsibility has a compatible group label, using continuous scores for ranking.

A higher F1 need not produce a higher top-1 score. Neither metric measures compliance with the required-owner contract. Compare the baseline and neural results before deciding whether the learned model adds value.

## Represent the software design as a graph

The design is an undirected bipartite graph. One node set contains classes and the other contains responsibilities. Only class–responsibility edges are permitted. All twelve nodes stay in the matrix, including nodes without edges. Dropping an isolated class would hide a design defect.

The adjacency matrix A has a one in positions (i,j) and (j,i) when an edge exists. Other entries are zero. Duplicate input edges still represent one relationship. The degree of a node is the sum of its adjacency row. The degree matrix D puts these degrees on the diagonal.

\[
L=D-A
\]

L is the combinatorial graph Laplacian. For an undirected graph it is symmetric and positive semidefinite. The number of zero eigenvalues equals the number of connected components, including isolated nodes. Numerical eigensolvers produce values close to zero, so use an absolute tolerance of 10⁻⁸ when counting them.

For a two-node graph with one edge, A has rows [0,1] and [1,0]. Its Laplacian has rows [1,-1] and [-1,1], with eigenvalues 0 and 2. Removing the edge produces a zero matrix and two zero eigenvalues, representing two isolated components.

## Why connectivity is insufficient

The Ownership trap has three connected components, full responsibility coverage and no boundary violations. Nevertheless, its TechnicianScheduler–Assign technician edge is missing. Another Maintenance class supports that responsibility, so the component remains connected. The Laplacian correctly reports connectivity; it cannot infer a missing ownership requirement from the component count.

The verifier therefore checks responsibility coverage, required owners, module boundaries, unused classes and component count separately. A graph can pass the connectivity test while failing the design contract. Passing this contract also does not prove that application code implements the responsibilities correctly, meets performance targets or is secure. Those claims require additional specifications and tests.

## From a recommendation to a checked design

The Neural proposal chooses the highest-scoring class for each responsibility. This local ranking rule does not optimize the complete architecture. It may leave classes isolated, split a module into multiple components, or omit a required owner. Inspect the scores, identify each violation, then edit the graph and rerun the checks.

The Contract-complete design includes all permitted within-module support edges. It is one reference design, not a claim that more relationships are always better. Try satisfying the same contract with fewer edges. Remove a relationship only when coverage, required ownership, class participation and connectivity remain valid. Explain the maintenance consequences of the relationships you retain.

## What you implement and report

You will write three Python functions: construct the adjacency matrix, compute the Laplacian, and return the design-check counts. The supplied inspector is a worked tool. The verification button executes your own functions against contrasting designs, so inspecting a correct diagram does not complete the programming task.

A useful report separates the experimental setup, measured results and interpretation. Record your seed, epochs, learning rate, split sizes and dataset fingerprint. Report the baseline and neural metrics, compare the graph alternatives, explain a failure that a component count misses, and justify your final design. Export the experiment JSON so the model weights, source code and numerical evidence remain available.

## Further reading

The Software Fusion research paper introduces the combination of probabilistic design learning and deterministic Laplacian verification: https://www.scitepress.org/PublishedPapers/2019/79558/pdf/index.html

The executable engine supplied in the Code tab contains the complete dataset generator, feature calculations, gradients, metrics and reference graph checks. Read it alongside the equations above.
