# Before the Bell: student lab sheet

Open **Code**. Complete the three workstations in order. Your work is saved in this browser. Use **Download project** if you will change computers. No account, API key or Python installation is needed for the browser exercises. The first run downloads Python and needs an internet connection.

## Lab 9. Review the release risk

1. Read the case in **Theory**. In Code, open **Release risk**.
2. Keep 250 epochs, seed 17, all eight features and a 20% inspection budget. Click **Train and compare**.
3. Read the measured learning curve, AUC and confusion matrix. Compare the model with the majority-class baseline.
4. Compare the five inspection strategies. Record the number of defective classes covered and the lines used. The random row summarises 200 seeded runs; it is not one favourable run.
5. Change to **Size only** and run again. Then change the budget to 10% or 30% and compare. Keep at least two runs as evidence.
6. Write a short boundary-test scenario in the box provided. Specify the inputs and expected result for a control you consider important. For example, choose whether an order exactly at the exposure limit is allowed. You will turn this into a test in Lab 11.
7. Attach the results to your report. Explain the likelihood/impact distinction. Do not interpret POI probabilities as measured Knight Capital failure probabilities.

## Lab 10. Check the exposure workbook

1. Open **Exposure workbook**. Click **Inspect formulas**.
2. Compare the reported exposure with the independent total. Decide whether the workbook's result would allow an unsafe decision under the stated limit.
3. Open the formula ranking. Select the first suggested cell. Inspect its inputs and downstream dependants. Explain why a wrong downstream value may not be the root fault.
4. Edit the selected formula in the formula bar and click **Save formula**. Start every formula with `=`. Keep the input cells unchanged.
5. Repeat for the other suspected root faults. Click **Check workbook** after each change. Read the actual and expected values in any failed check.
6. Finish when all 17 checks pass. The total can still exceed the limit after a correct repair. Correct calculations must reveal that situation, not hide it.
7. Download the workbook if you want to open it in Excel. You can import that workbook after editing its formulas. Attach the before/after results to the report.

## Lab 11. Repair the order guard

1. Open **Order guard**. Click **Run tests and trace** before editing. Read the failed tests.
2. Inspect the suspicious-line ranking and execution heatmap. Compare Ochiai with Tarantula. Record the original first-fault rank and one tied pair before editing. Check whether the highest-ranked line is a fault or a nearby line executed by the same tests.
3. Read the three TODO comments in `order_guard.py`. Repair one rule at a time. Keep the names and supplied input checks.
4. You may use the AI prompt or inspect the patch search. For each proposed edit, check which failures it fixes and which remain. Applying a candidate changes the editor; run the checks again.
5. Write one additional assertion in `test_order_guard.py`, using the boundary scenario from Lab 9. Click **Run my additional test**. It must execute a test and pass. Deleting the tests is not a valid submission.
6. Finish when the 19 regression scenarios and 65 generated boundary scenarios pass. Re-run after your final edit.
7. Replay the lab orders with your current guard. Check that a mixed deployment and excess aggregate exposure are blocked. Attach the results and write your release recommendation.

## Report

Answer the questions in **Report**, about 600–900 words in total. Include the measured results and explain one limitation. State where you used an AI tool and how you checked its output. Attach experiment evidence, then export the Word report. Download the final project ZIP with your Python, workbook formulas, source data and run history.

## Optional: run the same project locally

1. Click **Download project**, extract the ZIP and open a terminal inside the extracted folder.
2. Run `python -m unittest -v`.
3. Run `python run_lab.py` to reproduce the model, workbook and guard checks. Read `results.json` in that folder. The browser results and this local run are separate records.
