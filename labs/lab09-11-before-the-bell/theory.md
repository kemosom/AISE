# Check the numbers and the code

## The Knight Capital case

On 1 August 2012, one of Knight Capital's eight order-router servers missed an update. A reused flag activated old code on that server. Orders continued after the intended quantity had been filled. The incident lasted about 45 minutes and caused a loss of more than $460 million. The [SEC findings](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf) describe failures in deployment, testing and controls.

The spreadsheet and Python in this lab are teaching examples. They are not the company's production files. They let you practise checking the kinds of rules that should stop an unsafe order.

## Checking a spreadsheet with Python

An order requests shares to be traded. Filled shares have completed their trades. A server is a computer running part of the order system. For this exercise, exposure is the value of requested shares that have not yet been filled. A spreadsheet total can be wrong because an earlier row formula is wrong. Your checker calculates exposure from the original inputs instead of copying the spreadsheet formula. This gives you an independent answer to compare with the reported amount.

The rows use this rule: remaining shares equal requested minus filled, with a minimum of zero. Exposure equals remaining shares multiplied by price. The total includes every row. If the correct total exceeds the limit, fixing the formulas should reveal that problem.

This is the spreadsheet-debugging part of the lab. You write an independent check, trace which cells depend on a wrong value, repair the formula and rerun the check. The website also compares repeated formula patterns to suggest cells worth inspecting.

## Repairing and testing Python

The order guard is the Python code that decides whether another order can be sent. It must check all server versions, reserve shares already in pending orders and include current exposure when approving a new order. Pending shares are already in orders that are waiting to complete. A halt is an emergency stop that blocks every order. A test calls a function with known inputs and compares the answer with the requirement. An assertion checks that comparison: assertEqual checks two answers are equal, assertTrue checks an answer is True, and assertFalse checks an answer is False. A test name starts with test_ so the runner can find it. Extra test inputs probe values near boundaries, such as an exact-limit order and an order just above it.

The runner records which lines passing and failing tests execute. It uses those counts to list lines worth investigating. This method is called spectrum-based fault localisation. The ranking uses the Ochiai score. A high position is a clue, not proof that a line caused the failure. Lines can tie when the same tests run both.

This is the software-debugging part. You can ask an AI coding tool to explain a failed test and suggest a repair. You remain responsible for checking its answer. Write tests that fail on the original mistakes and pass on the repaired code. Passing these examples does not prove that every possible input is safe.
