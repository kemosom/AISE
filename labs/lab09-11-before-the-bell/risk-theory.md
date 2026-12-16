# Choose what to test

## The software and the problem

Apache POI is a collection of Java code used by other programs to read and write Microsoft Office files, including Excel workbooks. A reusable collection of code is called a library. POI 2.5 and POI 3.0 are two versions of that library.

The code is organised into classes. A class groups related data and functions, such as code that handles a workbook cell. A defect is a mistake that can make the software behave incorrectly. For example, a program might read a cell value wrongly or lose a formula when saving a file.

Imagine that your team is preparing a release. There are hundreds of classes, but the team has time to review only part of the code. You need to choose which classes to look at first. This lab uses historical measurements and defect records from Apache POI to study that decision.

## What training means

A model learns a relationship between examples and their recorded answers. Here, each example is one class. Its measurements describe the size of the code, its complexity and its connections to other classes. Size means lines of code. Complexity describes decisions and paths through the code. Connections to other classes are also called coupling.

The recorded answer says whether a class has a known defect. This is called a label. During training, the model adjusts numerical weights so that its predictions better match those labels. The model used here is logistic regression. It produces a score between 0 and 1, with a higher score indicating a higher estimated likelihood of a defect.

Clicking Train model runs this calculation in Python on the website. The model learns from POI 2.5, then predicts scores for classes in POI 3.0. Keeping the later version for evaluation lets you check how the model behaves on code outside its training examples. Its scores are estimates and can be wrong. This training procedure starts from the same weights each time. With the same data, settings and seed, it should produce the same scores. Repeating an identical experiment is useful for checking that its results can be reproduced. To study a change, adjust one setting, such as training rounds, and compare the new run with the previous one.

Some older-release examples are kept aside during training. They are called validation data. The learning graph compares error on training examples with error on those held-aside examples. The vertical axis shows loss, a measure of prediction error. The horizontal axis shows training rounds. A falling training line means the model is fitting its training examples better; the validation line helps check whether that improvement carries over to other examples.

The training share controls how much of the older release is used to learn. The rest is kept for validation. Selecting 60% instead of 80% gives the model fewer learning examples and more validation examples. Because the validation examples change, read the counts as well as the error values. The later-release evaluation set stays fixed. Selecting size only removes the complexity and connection measurements from the model.

The website uses training examples to calculate input scaling, which puts measurements on comparable numerical scales. It excludes classes with no recorded lines and later-release classes whose name and measurements exactly match an older example. These choices keep the later-release comparison focused on usable, changed examples.

## What your Python receives

Each class reaches your function as a dictionary, which stores values under named keys. The three keys are `name`, `loc` and `p`. For example, `{"name": "A", "loc": 100, "p": 0.6}` describes class A, containing 100 lines, with a model score of 0.6. Use `row["loc"]` to read the number of lines from one row. The full input is a list of these dictionaries.

Your selection functions receive the predicted score, rather than the recorded defect answer. After your code chooses classes, the website checks the historical defect records to see what that selection covers. Keeping those answers out of the selection prevents your code from choosing classes by looking at the answer it is meant to predict.

## Turning scores into a review list

A large class with a high score can use most of the team's review capacity. Your first function divides the defect score by the number of lines. Your second function sorts by that priority, goes through the classes and adds those that fit the line budget.

For example, A has score 0.9 and 900 lines. B has score 0.6 and 100 lines. Their priorities are 0.001 and 0.006, so B comes first. A 100-line budget can include B. If a class does not fit, your loop should continue because a later, smaller class may still fit.

The budget is a limit on total selected lines. A 20% budget for 1,000 lines allows 200 lines. It does not require selecting 20% of the classes. Lines are a simple estimate of review effort; actual review time also depends on how difficult the code is to understand.

This is a greedy rule: it makes one choice at a time using the current ordering. It is useful to implement and compare, but it does not guarantee the best possible combination of classes.

## Checking your code and judging the plan

A code test calls your function with a small example whose correct answer is known. An exact-fit test checks that a class can fill the budget completely. A skip-and-continue test checks that one oversized class does not stop later classes from being selected. Passing these checks means the code matched the examples; it does not establish that the model is accurate or the plan is best.

The comparison table asks a separate question: how useful was the plan on the historical data? Smallest-first reviews short classes before long ones. Random ordering shuffles the classes, and the website averages 200 such runs. All methods use the same line budget. The bar graph compares methods at one chosen budget. The budget graph repeats the selection at 10%, 20% and 30% using the same model and current Python code. Its points are calculated separately at each limit.

Classes selected is the number of components in a plan. Lines used is their total size. Defective classes covered counts selected classes with a recorded defect. A class with several defects still counts once. These records describe past defects; the browser exercise chooses review targets rather than executing Java tests on Apache POI.

Your report should explain the selection rule, the tests you wrote and whether the measured results justify choosing your plan over the simpler alternatives. Also consider the consequence of a failure. A class that could corrupt a customer's workbook may deserve attention even when its model score is low.

## Sources

[Apache POI](https://poi.apache.org/). Historical dataset: [Marian Jureckzo, DOI 10.5281/zenodo.322443](https://zenodo.org/records/322443), CC BY 4.0.
