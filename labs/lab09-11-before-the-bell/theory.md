# Before the Bell

## The case

On 1 August 2012, Knight Capital's order router generated millions of unintended orders. One of eight servers had missed a deployment. Old code remained callable, and a quantity-tracking failure allowed orders to continue after the intended quantity had been filled. The incident lasted about 45 minutes and caused a loss of more than $460 million.

You are reviewing an order-control release before it can be used. Your job is to decide where to spend testing effort, check the exposure calculation and repair the controls that decide whether another order may be sent.

The historical case comes from the [SEC's findings, paragraphs 12–18](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf). The trading records, workbook and Python service in this lab were written for this exercise. The risk experiment uses a separate, published Apache POI dataset, not Knight's internal records.

## 1. Choose what to test

A risk model estimates which software components are more likely to contain a defect. This is different from estimating how serious the defect would be. A rarely failing component may still need urgent attention if its failure can cause substantial harm.

Train logistic regression using software measurements from Apache POI 2.5. Its inputs include lines of code, method complexity and coupling between classes. The target is whether a class has a recorded defect. The original `bug` count becomes a yes/no label and is never included among the input features.

The engine splits the older release into fitting and validation data. It transforms and standardises the inputs using fitting data only. It then evaluates POI 3.0. Zero-line classes and unchanged class/metric matches are excluded from the newer-release evaluation. The CSV files are preserved unchanged.

Training loss measures prediction error on the examples used to update the model. Validation loss uses examples excluded from those updates. ROC AUC measures whether defective classes tend to receive higher scores than non-defective classes. AUC 0.5 is chance-level ordering; 1.0 is perfect ordering in that evaluation.

You cannot inspect all the newer release within the budget. Compare risk-first, risk per line, smallest-first, largest-first and 200 random orders. Lines of code are an effort proxy. Historical defective classes covered by the selected set are an inspection-yield proxy. This experiment does not execute tests on Apache POI or establish actual testing time. Do not report the proxy as newly discovered production faults.

The source is [Marian Jureckzo's POI dataset, DOI 10.5281/zenodo.322443](https://zenodo.org/records/322443), licensed CC BY 4.0. [Apache POI](https://poi.apache.org/) is software for reading and writing Microsoft document formats. Historical labels and measurements can be imperfect, and results on this project do not establish performance on a trading system.

## 2. Follow the spreadsheet calculation

Each row describes one server's outstanding shares. Remaining shares equal requested minus filled, with a lower bound of zero. Exposure equals remaining shares multiplied by price. The total must include all eight servers.

An incorrect total can be a symptom of an earlier formula error. Follow the cell dependencies before changing the total. The formula inspector compares relative-reference patterns in repeated rows and checks whether the total includes the required range. This is explicit automated reasoning, not a trained language model.

The inspector proposes suspicious cells and candidate formulas. It does not prove that its suggestions are correct. Compare the ranking with the seeded root faults, then check repaired calculations against independent requirements. Precision@3 is the number of actual root-fault cells among the first three suggestions, divided by three.

## 3. Locate and repair the Python faults

The order guard makes three decisions: is the release deployed everywhere, how many shares remain after allowing for orders already in flight, and is the next order within the aggregate exposure limit?

Run the original file. The engine records which source lines execute in every passing and failing test. This is an execution spectrum. Ochiai assigns higher suspiciousness to lines associated with failures. A high score is a place to investigate, not proof that the line is wrong. Several lines can tie because they always execute together.

The patch search tries bounded replacement templates for the three documented rules and actually executes each candidate. A candidate that passes the visible suite must also pass the separate generated boundary checks. Passing these checks is evidence about the checked inputs, not a proof for every possible input.

You may ask an AI coding tool to explain a failure or propose a repair. Keep its suggestion and explain how you checked it. A release decision should refer to the spreadsheet checks, the regression results and any unresolved issue.
