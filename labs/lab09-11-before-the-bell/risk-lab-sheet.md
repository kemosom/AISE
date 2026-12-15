# Lab 9: Choose what to test

Apache POI reads and writes Microsoft Office files. Your team can review only part of its code before a release. Write Python that chooses classes using the model's defect scores and a fixed budget.

Complete the work in the **Code** tab. Edit the Python directly in the website. Your final submission is the Word report with your code and results attached.

## 1. Train the model

Click **Train model** using the supplied settings. It learns from POI 2.5 and predicts scores for classes in POI 3.0. Read the output table: `name` identifies a class, `loc` is its size in lines, and `p` is its predicted defect score.

## 2. Complete the selection code

In `review_policy.py`, complete `review_priority` and the loop in `choose_classes`.

1. Calculate priority as `p / loc`.
2. Use the supplied sorting line to review highest priority first. Keep the input order for ties.
3. Loop through the sorted rows. Add a class name only if its lines fit the remaining budget. Update the used lines.
4. Skip a class that is too large and keep checking later classes. Return the selected names without changing the input rows.

For example, A has score 0.9 and 900 lines. B has score 0.6 and 100 lines. With a 100-line budget, return `['B']`.

Click **Run my selection code**. Read a failed example, edit your code and run again. When the checks pass, your Python runs on the real POI scores. Compare its plan with smallest-first and random selection.

## 3. Write tests and try a smaller budget

In `test_review_policy.py`, keep the starter method and add two methods. Test an exact fit and a large class that must be skipped. Use `self.assertEqual` to check the returned names. Click **Run my tests**.

Record your plan at a 20% review budget. Change the budget to 10% and run your selection code again. The trained scores stay the same. Compare classes selected, lines used and historically defective classes covered.

## 4. Explain your work

Click **Attach results and code**, then **Open report**. Answer the three questions in 250–400 words in total. Explain your algorithm, a test that catches a mistake and whether your plan improves on the simple alternatives. If you used AI, explain how you checked its suggestion. Export the Word report.
