# Labs 10 + 11: Find the fault and fix the code

Knight Capital lost more than $460 million after a faulty release in 2012. One of eight servers missed an update, and old code sent unintended orders. You will check two controls: a spreadsheet that calculates exposure and Python that decides whether another order can be sent. The files are teaching examples based on those control problems.

Work in the **Code** tab. Write and run the Python on the website. Your submission is the Word report with your code and results attached.

## 1. Write a spreadsheet checker

Complete `check_exposure` in `exposure_check.py`. A server is a computer running part of the order system. An order requests shares to be traded. Filled shares have completed their trades. Each input row is a Python dictionary containing a server name, requested shares, filled shares, price and reported exposure. For this exercise, exposure is the value of requested shares not yet filled.

1. Calculate remaining shares with `max(0, requested - filled)`.
2. Multiply by price and add the result to your total.
3. Compare your amount with `reported_exposure`. Add the server name to `wrong_rows` when the difference is at least `1e-6`, which means 0.000001. This tolerance allows tiny rounding differences in calculated amounts.
4. Return the total, wrong rows, whether the reported total matches, and whether your total is at most the limit. Keep the input rows unchanged.

Example: 100 shares requested, 40 filled, price $2. Exposure is $120. If that row reports $200, mark the server as wrong.

Click **Run my spreadsheet checker**. Read the failed examples and correct your Python. Once its checks pass, read what it found in the current spreadsheet.

## 2. Fix the spreadsheet formulas

Use your checker to find the wrong rows. Click a formula cell in the table, edit it in the formula bar and click **Save formula**. Remaining shares belong in column E. Exposure belongs in column F. Cell F11 must add all eight exposure rows.

Repair the three formula faults. Click **Check my formulas** after each change. Finish with 17/17 spreadsheet checks and agreement between your Python and the spreadsheet. Record both totals and the limit. A correct total can still be unsafe.

## 3. Repair the order-control code

Click **Run order tests** before editing `order_guard.py`. Read a failed example. Repair the three TODO lines:

1. Require all eight servers to have the expected version.
2. Subtract both filled and pending shares.
3. Check current exposure plus the new order against the limit. Allow an exact-limit order. Block orders during a halt.

Keep the checks at the start of each function. These reject invalid inputs such as negative share counts. Run again after each repair. Finish with 19/19 order tests and 65/65 extra inputs passing. You may ask an AI tool to explain a failure and suggest a repair. Check its suggestion with the tests.

## 4. Write tests for your repairs

Keep the starter test in `test_order_guard.py`. Add one test for each rule: mixed versions, pending shares and excessive total exposure. Start each method name with `test_` so the runner can find it. Each method must call a function and check the expected answer. Use `self.assertFalse` for a blocked deployment or order, and `self.assertEqual` for a remaining-share quantity.

Click **Run my tests**. Your current code should pass all four methods. Compare it with the original code and explain which original mistake each added test catches.

## 5. Explain your work

Click **Attach results and code**, then **Open report**. Answer the four questions in 250–400 words in total. Explain the formula errors, your repairs and your tests. Decide whether more orders should be allowed at the corrected exposure. Export the Word report.

## Help with the code

Each Python editor has an **Insert code** button beside its run button. Answer one question about the task correctly to insert the complete code for that file. The question changes when you ask for another one. Read the inserted code and run its checks. **Undo insert** restores the code you had before.
