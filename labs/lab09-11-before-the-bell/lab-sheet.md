# Labs 10 + 11: Before the Bell

## The assignment

You are reviewing a release of an order-processing service. The operations team has an exposure spreadsheet and wants to restart processing. Your job is to decide whether the spreadsheet, guard functions and batch controller agree with the requirements. Work through the tasks below in order and keep the results from the original versions before changing them.

The case is based on Knight Capital's 2012 software incident. The workbook, Python and request trace are course examples. Read the Theory tab for the documented incident, the calculations and the limits of this experiment. Allow approximately 180–240 minutes for the complete investigation.

You will work in four files on the website: exposure_check.py, order_guard.py, test_order_guard.py and release_review.py. You do not need to install Python or download a project. Use Steps to find a task and its Open or Edit button to reach the matching section in Code. Your files and report are saved in this browser. Use Reset code to start again if needed; Undo reset returns the work during the current session.

Keep a working record with these columns: change made, input or setting, expected result, measured result, and your explanation. Do not replace earlier measurements when you make the next repair.

## 1. Write the independent spreadsheet checker

Open Code and find the exposure_check.py editor. A row is a dictionary containing server, requested, filled, price and reported_exposure. The list contains eight server rows. The function also receives reported_total and limit.

1. Read the function instructions before editing. Replace its unfinished calculation; keep the function name and return keys.
2. For each row, calculate remaining shares with max(0, requested - filled). Multiply by price. Add this amount to your independent total.
3. Compare your amount with reported_exposure. Add the server name to wrong_rows when the absolute difference is at least 1e-6. A wrong total by itself must not cause you to mark every row wrong.
4. Compare your independent total with reported_total to calculate total_matches. Compare it with limit to calculate within_limit. Return Boolean values for these two keys.
5. Keep the original rows unchanged. Click Run my spreadsheet checker. Read the failed example, edit the function and run again until all 11 checks pass.
6. Read What your checker found. Record the spreadsheet total, your independent total, wrong server rows and limit before editing any formula.

Check your reasoning with this small example: 100 shares requested, 40 filled and a price of $2 give $120 exposure. A reported value of $200 is wrong. An allowed limit of $120 means within_limit is True because an exact-limit amount is permitted.

The checker is your independent oracle for the workbook calculations. Copying the reported amounts would defeat its purpose. Passing its small examples and agreeing with the current workbook are separate checks.

## 2. Rank the suspicious cells and repair the formulas

Scroll to Exposure spreadsheet. Columns B and C hold requested and filled shares. D is the price. E calculates remaining shares. F calculates exposure. F11 is the total. You can edit formula cells in E and F; leave the input data unchanged.

1. Before making a repair, open Trace the selected formula. Read the ranked suggestions. Record the first three cells, their reasons and the original Top-3 fault-hit count.
2. Click one suggested cell. The formula appears in the formula bar. Read its dependencies. If the wrong value comes from an earlier cell, investigate that earlier cell before changing the final output.
3. Manually calculate the affected row from its requested shares, filled shares and price. Write down the correct amount before editing the formula.
4. Repair one root formula, click Save formula, then Check my formulas. Record the new total, checks passed and remaining suggestions. Do not repair all three at once.
5. Repeat for the remaining faults. Check the total's range as well as row formulas: F11 must include every server exposure from F2 through F9.
6. Finish with 17/17 spreadsheet checks and agreement between your Python and the workbook. Record whether the corrected total is within the $100,000 limit.

Use formulas that calculate from the input cells. Do not insert a hard-coded final amount or remove a difficult row. Explain why a wrong exposure output can be a symptom of an earlier formula fault. After a repair, a smaller suggestion list is expected because fewer seeded faults remain.

Your record should show the original workbook and each repair separately. A correct total can still be above the allowed limit. Decide whether that permits more orders before continuing.

## 3. Diagnose the original order-control program

Find order_guard.py. It contains deployment_ready, remaining_quantity and can_send. Click Run order tests before editing.

1. Record how many of the 19 regression checks and 65 extra inputs pass. Choose one failed example from each of the three functions.
2. For each example, write the inputs, expected answer and actual answer. Explain the requirement in plain English.
3. Open Which lines should I investigate? Compare the failed-test and passed-test counts for the highest-ranked lines. Record a suspicious line and explain why its score is a clue rather than proof.
4. Open Compare repair candidates before making changes. Choose one one-edit candidate and one candidate that changes all three rules. Record their edit counts and regression checks passed.
5. Read both patches. Explain why fixing one rule can improve the score while leaving other failures. The search only tries combinations of three known edit patterns; it does not establish that an arbitrary new program is correct.

If you use an AI tool, copy one failed example and the relevant function into it. Ask: “Explain why this output violates the rule. Suggest the smallest repair and a test that would catch the same mistake.” Keep its explanation and verify the suggestion yourself.

## 4. Repair the guards and write regression tests

Make one change at a time in order_guard.py. Keep the existing input-validation checks.

1. Repair deployment_ready so every one of the eight versions must match the expected version. Seven matching versions and one old version must be rejected. Seven versions alone are also insufficient.
2. Run the tests and record the change in results.
3. Repair remaining_quantity so it subtracts both filled and pending shares. Clamp a negative result to zero. For 100 requested, 40 filled and 20 pending, the answer is 40.
4. Run again and record the change.
5. Repair can_send so it checks current exposure plus the new order value. An exact-limit order is allowed. A halt blocks every order. For $1,800 already exposed and a $300 request under a $2,000 limit, the answer is False.
6. Run again. Finish with 19/19 regression checks and 65/65 extra inputs passing.
7. Open test_order_guard.py. Keep the starter test. Add three methods whose names start with test_: one for mixed server versions, one for pending shares and one for an aggregate-limit violation.
8. Each method must call the function and assert the correct answer. Use assertFalse for a blocked deployment or order and assertEqual for a remaining-share value.
9. Click Run my tests. Record the result on Original code and Your code. The completed program should pass all four methods. Explain which original mistake each new test catches.

Choose your expected answers from the requirements, not from whatever the current program returns. If a test fails, first decide whether the test's expectation or the implementation is wrong.

## 5. Implement the fault-ranking calculation

Find release_review.py below the tests. You will complete two functions in this file. Start with rank_lines. The runner gives it line, failed and passed counts for each covered line, together with failed_total.

1. Create a list for scored lines. Loop through the input rows.
2. Calculate the denominator as sqrt(failed_total * (failed + passed)). If it is zero, assign score zero. Otherwise, divide failed by the denominator.
3. Store each score with its line number. Sort by descending score, then ascending line number for ties.
4. Return only the line numbers, once each. Keep the input rows unchanged. Do not use known fault locations or source-code strings to decide the order.
5. Use this hand example: two tests fail. Line 10 appears in both and in no passing tests. Line 20 appears in one failing and three passing tests. Their scores are 1 and approximately 0.354, so line 10 comes first.
6. Click Run ranking and batch checks below. Your ranking can be shown while review_orders is still unfinished. Compare the first few original-program lines with your hand calculation.

The displayed investigation ranks the original faulty order_guard.py. This preserves failing-test evidence after you repair the current code. A tie means the tests do not distinguish those lines. If no tests fail, the score is zero and the ranking cannot identify a cause from failing-test evidence.

## 6. Implement the batch-order controller

Complete review_orders in the same release_review.py editor. It imports the guard functions from your current order_guard.py. Use them rather than copying three different versions of their rules.

The orders argument is a list of received requests. Each row has id, at, parent, total, filled, pending, quantity and price. The context dictionary has versions, expected, initial_exposure, limit and halted. Each parent's total, filled and starting pending snapshot stays fixed through the batch. Your function must add new reservations made during this run.

1. Set a running exposure variable from context["initial_exposure"]. Create an empty set of seen IDs, an empty dictionary of additional reservations per parent and an empty decision list.
2. Process orders in their received order. If an ID is already seen, append a rejected DUPLICATE decision and keep the current exposure unchanged.
3. For a new ID, mark it as seen even if it will be rejected. Check deployment_ready first, then the halt. Use DEPLOYMENT or HALTED as the reason when the relevant condition blocks the request.
4. Find the additional quantity already reserved for this parent. Add it to the starting pending quantity and pass that amount to remaining_quantity. Reject a quantity that is non-positive or larger than the remaining amount. Use QUANTITY as the reason.
5. Call can_send with the running exposure, new quantity, price, limit and halt. If it rejects the order, use LIMIT. A rejected request must not reserve shares.
6. For an accepted request, increase this parent's additional reservation and increase running exposure by quantity times price before processing the next row. Use ACCEPTED as the reason.
7. Append a dictionary for every input row with id, accepted, reason and exposure. accepted must be True or False. exposure is the value after processing that row.
8. Return {"decisions": decisions, "exposure": running_exposure}. Keep the input orders and context unchanged.
9. Click Run ranking and batch checks. Read failures such as repeated IDs, exact limits, mixed rollout, rejected reservations and repeated child orders. Finish with all 16 checks passing.

Check this example on paper: a parent has 70 shares available. Accepting a child order for 40 leaves 30. A second child request for 40 must be rejected even when its dollar value fits. A duplicate of the first request must also be rejected without reserving another 40 shares.

## 7. Run the operational comparisons and report the decision

Keep your completed Python fixed during these comparisons. Change only the named setting and rerun after each change. Expand Inspect incoming requests to read the received trace. The repeated request retains its original event time and ID; the graph's horizontal axis uses received-request number.

1. Set Exposure limit to $100,000, all eight servers updated, Original workbook and Spreadsheet total. Run. Record starting exposure, accepted and blocked counts, and accepted requests above the independent limit.
2. Keep everything else unchanged and choose Independent calculation from input rows. Run again. Explain why the decisions change even though the guard code is identical.
3. Choose My current formulas and Spreadsheet total. Confirm that you completed the spreadsheet repairs. At $100,000, should processing resume? Record the answer and run result.
4. Change only the limit to $120,000 as a separate policy experiment. Run again. Inspect QUANTITY and DUPLICATE decisions as well as financial-limit decisions. Explain which earlier accepted request caused a later quantity rejection.
5. Keep this final configuration and select One server still on R1. Run. Then select All updated, halt active and run again. Explain why both conditions block otherwise affordable requests.
6. Read the graph. The controller line starts from the selected total. The independent line always starts from the input-row calculation. Accepted values are added to both. If the lines overlap after a repair, the two calculations agree.
7. Build a comparison table with workbook, starting-total basis, limit, rollout/halt state, accepted, blocked and unsafe-accepted counts. Keep all six runs. Do not change the limit and describe it as a software repair.

Finish in Code with Attach results and code, then Open report. Use 800–1,200 words in total, plus code and tables, to answer the five report questions. Explain your independent checker, three formula repairs, guard changes, added tests, fault-ranking calculation, two patch candidates and replay decision. State how you checked any AI suggestion. Describe one untested production concern, such as concurrent requests or database recovery. Enter your name and student ID, inspect Results and code, and export the Word report.

## Help and completion check

Insert code asks one question before filling the selected file with its complete code. Use it when you need help, then read the inserted functions and explain their decisions. Undo insert restores the previous code. Code checks and measured operational results serve different purposes; a complete report needs both.

Before finishing, check that your independent checker passes 11/11, spreadsheet checks pass 17/17, guard checks pass 19/19 and 65/65, your four tests pass, and release-review checks pass 16/16. Your evidence should include the original faulty results, ranking and patch comparison, individual repairs and operational comparison table. A release decision must identify which input data, code and policy settings it applies to.
