# Labs 10 + 11: Before the Bell

Read the Knight Capital case in **Theory**. Check an exposure workbook, then repair the Python order guard. These are teaching examples based on the control problems in the incident. They are not Knight Capital's production files.

Open **Code** and work down the page. These numbered steps match the numbered sections there. The first check downloads Python. Work is saved in this browser. No API key or local Python installation is needed.

## Step 1. Inspect the exposure workbook

Click **Inspect formulas**. Compare **Workbook total**, **Independent total** and **Exposure limit**. Record the original figures and check count. Click **Attach workbook results** before changing anything.

Each row describes a server. Remaining shares should equal requested minus filled, with a minimum of zero. Exposure should equal remaining shares multiplied by price. The total must include all eight servers.

## Step 2. Trace and repair the formulas

Read **Formula reasoning** below the workbook. Select a suspected cell. Read its formula, direct inputs and direct dependants. A wrong output can come from an earlier cell. Trace the calculation before changing it.

Click a formula cell in the table. Edit its formula in the bar above the table and click **Save formula**. Start with `=`. Click **Check workbook** after each edit. Keep input records unchanged.

Repair the three root faults. Finish when **17/17 calculation checks** pass. Record the repaired total and compare it with the limit. Correct arithmetic can reveal an unsafe exposure. Attach the repaired workbook results. You may download the Excel file to inspect it separately; import and check it again if you edit it in Excel.

## Step 3. Run the original Python

Continue down to `order_guard.py`. Click **Run tests and trace** before editing. Record regression and generated-check counts. Read a failed example and compare its expected and actual result. Click **Attach guard results** to keep this baseline.

The guard must require all eight servers to run the expected release, subtract both filled and pending shares, and include current exposure when checking the next order. An exact-limit order is allowed. A halt always blocks an order.

## Step 4. Locate and repair the faults

Read the suspicious-line ranking and execution heatmap. Switch between **Ochiai** and **Tarantula**. Record one tie and explain why two lines can run in the same failed tests. A high rank suggests where to investigate; it does not prove which line is wrong.

Return to the editor in Step 3. Read the three TODO comments. Repair one rule and rerun the checks. Repeat for the other rules. Keep the function names and input checks.

You may use an AI coding tool or inspect **Patch search** below. Explain a suggestion before applying it. Applying a candidate changes the editor; it does not run the checks. Run again. Finish with **19/19 regression** and **65/65 generated boundary checks**.

## Step 5. Add your own test

In `test_order_guard.py`, keep the starter method and add at least one test method containing an assertion. Choose a boundary such as an order exactly at the exposure limit, an order just above it, or shares already pending. Write down the inputs and expected result first.

Click **Run my additional test**. Compare the result on the original and current code. Your current code must pass. A test that exposes an original fault is particularly useful. Re-run after the final code edit.

## Step 6. Replay and complete the report

Click **Replay control decisions**. Confirm that the current guard blocks the mixed deployment and excessive aggregate exposure. The replay uses lab examples, not historical trading records.

Attach final guard results. Click **Open report** and answer the four questions in about **450–650 words** in total. Use evidence from both the workbook and Python checks. Explain one limitation and how you checked any AI suggestion. Export the Word report and download the final project ZIP.

## Optional: run locally

Extract the ZIP and open a terminal inside that folder. With Python 3.10 or newer, run `python -m unittest -v`, then `python run_lab.py`. Read `results.json`. Workbook formulas come from `workspace.json`. If you edit in Excel, import and check the workbook on the website before downloading a new project.
