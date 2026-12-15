# Choosing what to test

## The Apache POI case

Apache POI is an open-source Java library for reading and writing Microsoft document formats. Imagine that your team is reviewing its next release. There are too many classes to inspect within the available time. Which classes should you inspect first?

Use published measurements and recorded defect counts from two real POI releases. Train on version 2.5 and evaluate on version 3.0. Your task is to compare testing priorities using historical evidence, rather than claim that you have found new faults in the current product.

## What the AI does

Logistic regression learns a relationship between class measurements and a yes/no defect label. Inputs include lines of code, complexity and coupling. A higher score means the model considers that class more likely to have a recorded defect. The original defect count supplies the label; it is never used as an input.

The older release is split into fitting and validation rows. Only fitting rows update the weights and determine input scaling. The later release is kept for evaluation. Zero-line classes and unchanged class/metric matches are excluded from that evaluation.

Training and validation loss measure prediction error. Lower is better. A decreasing training curve does not guarantee good later-release predictions. ROC AUC measures whether defective classes tend to receive higher scores. AUC 0.5 represents chance-level ordering. Recall is the proportion of defective classes predicted positive at the stated threshold.

## The software engineering decision

An accurate classifier may still produce an expensive inspection plan. A large, risky class can consume most of the budget. Risk per line divides the predicted score by class size. Smallest-first is a useful baseline because it can cover many classes cheaply. Compare both with risk-first, largest-first and 200 seeded random orders using the same budget.

Lines of code are a proxy for inspection effort. Historically defective classes covered are a proxy for inspection yield. This experiment does not execute Apache POI tests or measure actual debugging time. Also consider impact. A lower-scoring class that corrupts a customer's workbook may deserve a test before a higher-scoring class with a minor display problem.

## Sources

[Apache POI project](https://poi.apache.org/). Dataset: [Marian Jureckzo, DOI 10.5281/zenodo.322443](https://zenodo.org/records/322443), CC BY 4.0. The source CSV files are preserved unchanged in the project download.
