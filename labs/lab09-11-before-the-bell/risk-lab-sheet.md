# Lab 9: Choosing what to test

You are reviewing an Apache POI release with limited inspection time. Use the historical dataset to recommend an inspection order. Complete these steps in order. In **Code**, the same numbered steps appear above the controls you need.

The first run downloads Python. Keep your internet connection on. Work is saved in this browser. No local Python installation is required.

## Step 1. Read the data

Open **Theory** and read the Apache POI case. Then open **Code**. Read the data card in Step 1. Identify the older release, the later release and the defect label. One row describes one Java class. Do not put the defect label among the model inputs.

## Step 2. Train the first model

In Code, scroll to **Step 2**. Keep **Size, coupling and complexity**, **250 epochs**, **seed 17** and **20% inspection budget**. Click **Train and compare**. Wait for the results.

Read the training and validation curves. Record AUC, recall, the majority baseline and the number of defective classes predicted as having no defect. Read the five inspection rows. Click **Attach risk results** before changing any settings.

## Step 3. Compare the alternatives

Return to the controls in Step 2. Select **Size only** and run again. Keep seed, epochs and budget unchanged. Compare AUC, recall and defective classes covered with the first run. Attach this run.

Compare **Risk per line**, **Smallest first** and **Random** at the same budget. Then change only the budget to **10% or 30%**, run again and attach the result. Explain whether your preferred strategy changes. Random results summarise 200 orders, not one favourable example.

## Step 4. Write one test scenario

In the scenario box, describe a document task, its inputs and expected result. For example: open a workbook containing a formula, save it, reopen it and check that the formula and result are preserved. State actual cell values and an expected result. Explain the consequence if the task fails. You are designing this test, not executing Apache POI in the browser.

You may use the AI prompt at the bottom of the page to question your choice. Check its answer against your measured results.

## Step 5. Complete the report

Click **Open report**. Answer the three questions in about **350–500 words** in total. Check that the all-feature, size-only and changed-budget runs are attached. Explain one limitation. Export the Word report and download your final project.

## Optional: reproduce the experiment locally

Extract the ZIP. Open a terminal inside that folder and run `python run_lab.py` using Python 3.10 or newer. Read `results.json`. Settings in `workspace.json` control this local run. Earlier browser runs remain in the exported history.
