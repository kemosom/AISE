# Choosing what to test

## The problem

Apache POI is a Java library for reading and writing Microsoft Office files. A release can contain hundreds of classes. A team with limited time needs a reasoned way to choose what to inspect first.

## What the model does

The supplied logistic-regression model learns from measurements of POI 2.5 classes, including size, complexity and connections to other classes. A recorded defect count supplies a yes/no label. The model then predicts a score between 0 and 1 for classes in POI 3.0. That score estimates defect likelihood. It does not prove that a class is faulty.

Some older-release rows are held aside to check learning. Input scaling uses training rows only. The later-release defect labels are used for evaluation, not prediction. Zero-line classes and unchanged class/measurement matches are excluded from the later-release evaluation.

## What your code does

A large class with a high score can use most of the review budget. Your Python calculates score per line, sorts the classes and selects those that fit. It must keep checking after a class is skipped. This is a greedy selection rule: it makes a choice at each point rather than searching every possible combination. It is not guaranteed to find the best possible selection.

Compare your plan with reviewing the smallest classes first and with random ordering at the same budget. Lines of code stand in for review effort. Historical defect labels show how many previously defective classes your plan covers. The exercise does not run Apache POI tests or measure actual review time.

The software engineering skill is to integrate an imperfect model into a decision rule, respect a resource limit and test the rule separately from the model. The impact of a failure still matters. A workbook-corruption fault can deserve urgent testing even if its predicted score is low.

## Sources

[Apache POI](https://poi.apache.org/). Dataset: [Marian Jureckzo, DOI 10.5281/zenodo.322443](https://zenodo.org/records/322443), CC BY 4.0.
