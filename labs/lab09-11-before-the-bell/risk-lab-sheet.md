# Lab 9: Choose what to test

You are preparing a software release and have limited time to review its code. Use a model's defect scores to choose which classes to check first, then test your selection functions.

Use **Steps** to train and compare experiments. Open **Code** when a task asks you to edit Python. Your training result stays active when you move between these tabs. A class is a group of related code. A defect is a mistake that can cause the program to behave incorrectly. This lab uses historical records from Apache POI, a Java library for reading and writing Office files.

## 1. Train the model

Click **Train model**. For the first run, leave the settings as they are: all code measurements, 250 training rounds, an 80% training share and seed 17. Size describes how much code there is, complexity describes its decisions and paths, and coupling describes connections to other classes. A training round updates the model's numerical weights. The seed controls the split of the older examples so the run can be repeated.

The model learns from measurements and recorded defects in POI 2.5. It then predicts scores for classes in POI 3.0. Read the table that appears. Each row is a class: `name` identifies it, `loc` is its size in lines of code, and `p` is its predicted defect score. A higher score means the model considers a class more likely to contain a defect. The table shows five example rows; your Python receives all the evaluated classes.

After a page refresh, the website keeps any earlier model saved but hides its graphs and score table. Click **Train model** for a new run, or **Use saved training result** to open the earlier result. The result card shows when that training finished and which settings it used.

Running the same data and settings again should produce the same scores. The run number and finish time show that a new calculation happened. To compare training lengths, change **Training rounds** to 30, train, then change it to 250 and train again. The table compares the previous and current scores. Class names and line counts stay the same because the dataset has not changed. The learning graph draws the new training and validation errors, with the previous validation curve in purple. Compare the final error values as well as the scores.

Try one more change: select **Size only**, or change the **Training data share** from 80% to 60%, then train again. A 60% share leaves more older-release examples for validation and fewer for learning. The later-release evaluation classes stay the same. Change one setting at a time so you can explain its effect.

## 2. Complete the selection code

Open the `review_policy.py` editor below the instructions. Complete its two functions.

`review_priority(row)` receives one class as a dictionary. Read its values with `row["p"]` and `row["loc"]`. Replace the `NotImplementedError` line with a calculation that returns score divided by lines.

`choose_classes(rows, budget)` receives the list of class dictionaries and a maximum number of lines. The sorting line already uses your priority function to put the highest priorities first. Complete the loop after `used = 0`:

1. Check whether a class's lines plus `used` stay within `budget`.
2. If it fits, add its name to `chosen` and increase `used` by its lines.
3. If it does not fit, continue checking the next class. Keep the original input rows unchanged.
4. Return `chosen` after the loop finishes. Keep the input order for equal priorities.

For example, A has score 0.9 and 900 lines, while B has score 0.6 and 100 lines. Their priorities are 0.001 and 0.006. With a 100-line budget, return `["B"]`.

Click **Run my selection code**. A failed check shows the expected answer and your function's answer. Correct the code and run again. Once the checks pass, your functions run on the POI predictions and produce a review list.

The review budget is a percentage of total code lines. For 1,000 lines, a 20% budget allows 200 lines. The comparison table uses the same limit for your Python, smallest-first and random selection. Smallest-first chooses short classes first. The random result is the average of 200 shuffled orders.

## 3. Write tests and try a smaller budget

A test runs your code on an example whose correct answer you already know. In `test_review_policy.py`, keep `test_empty_input`, which checks that an empty input gives an empty list of names. Add two methods inside `ReviewTests`, with names starting with `test_`:

1. **Exact fit:** a 100-line class must be selected when the budget is exactly 100.
2. **Skip and continue:** a high-priority class that is too large must be skipped, while a later class that fits must still be selected.

Use `self.assertEqual(actual, expected)` to compare the names returned by your function with the names you expect. Click **Run my tests**. Your code is the version in the editor; original code is the starter version with unfinished functions. Check that your completed code passes all three methods and that the new tests reveal gaps in the original.

Use the bar graph to compare your plan with smallest-first and random selection. Record the selection results at a 20% budget. Change to 10% and click **Run my selection code** again. The trained model stays the same. Record classes selected, lines used and defective classes covered for each method. Defective classes covered counts selected classes with defects recorded in the historical data. Your selection code does not receive those recorded answers.

Click **Compare 10%, 20% and 30%**. This runs your current Python separately at each budget and draws the three methods on one graph. The horizontal axis is the available line budget. The vertical axis counts historically defective classes covered. Check whether extra review capacity helps every method equally.

## 4. Explain your work

Click **Attach results and code**, then **Open report**. The attachment includes the current Python files and measured run results. Answer the three report questions in 250–400 words in total: explain your algorithm, a test that catches a mistake and whether your plan improves on the simpler alternatives at the same budget. State how you checked any AI suggestion. Export the Word report.

Use **Reset code** if you want to restore the starter functions. This clears the coding results and keeps the report. **Undo reset** restores the work while you are still on the coding page.

## Help with the code

Each Python editor has an **Insert code** button beside its run button. Answer one question about the task correctly to insert the complete code for that file. The question changes when you ask for another one. Read the inserted code and run its checks. **Undo insert** restores the code you had before.
