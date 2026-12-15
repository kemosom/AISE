# Before the Bell

## The case

On 1 August 2012, Knight Capital's order router generated millions of unintended orders. One of eight servers had missed a deployment. Old code remained callable, and a quantity-tracking failure allowed orders to continue after the intended quantity had been filled. The incident lasted about 45 minutes and caused a loss of more than $460 million.

You are reviewing an order-control release before it can be used. Your job is to check the exposure calculation and repair the controls that decide whether another order may be sent.

The historical case comes from the [SEC's findings, paragraphs 12–18](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf). The trading records, workbook and Python service in this lab were written for this exercise.

## 1. Follow the spreadsheet calculation

Each row describes one server's outstanding shares. Remaining shares equal requested minus filled, with a lower bound of zero. Exposure equals remaining shares multiplied by price. The total must include all eight servers.

An incorrect total can be a symptom of an earlier formula error. Follow the cell dependencies before changing the total. The formula inspector compares relative-reference patterns in repeated rows and checks whether the total includes the required range. This is explicit automated reasoning, not a trained language model.

The inspector proposes suspicious cells and candidate formulas. It does not prove that its suggestions are correct. Compare the ranking with the seeded root faults, then check repaired calculations against independent requirements. Precision@3 is the number of actual root-fault cells among the first three suggestions, divided by three.

## 2. Locate and repair the Python faults

The order guard makes three decisions: is the release deployed everywhere, how many shares remain after allowing for orders already in flight, and is the next order within the aggregate exposure limit?

Run the original file. The engine records which source lines execute in every passing and failing test. This is an execution spectrum. Ochiai assigns higher suspiciousness to lines associated with failures. A high score is a place to investigate, not proof that the line is wrong. Several lines can tie because they always execute together.

The patch search tries bounded replacement templates for the three documented rules and actually executes each candidate. A candidate that passes the visible suite must also pass the separate generated boundary checks. Passing these checks is evidence about the checked inputs, not a proof for every possible input.

You may ask an AI coding tool to explain a failure or propose a repair. Keep its suggestion and explain how you checked it. A release decision should refer to the spreadsheet checks, the regression results and any unresolved issue.
