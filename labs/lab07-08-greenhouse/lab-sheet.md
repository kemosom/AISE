# Combined practical: Labs 7 and 8

Allow about 90 minutes. Use the normal Theory, Steps, Code and Report tabs. Everything runs in the browser; the first run downloads Python and NumPy.

## 1. Run the supplied example

Open Code and select Run worked example. Keep moisture 2, tank 4, rain No and target 6. Step through the plan and inspect the generated Python. Explain why the pump runs twice. Try rain Yes, then a dry reading with an empty tank. Keep the sensor values unchanged while comparing testing methods.

## 2. Complete your safety function

In student_greenhouse.py, finish allow_action(). OFF is always permitted. ON requires a non-empty tank, no rain, moisture below the target, and current moisture + 2 no higher than the maximum. Return False for unknown commands. Use the dictionary keys shown in the starter. Select Run my code. If a safety check fails, read the sensor input and expected result, correct the function and run again.

## 3. Improve your six tests

Read the four-row testing comparison. First compare the two suites using the contract oracle. Then compare the contract and learned oracles on the same suite. Open a fault example to see the exact input, expected command and faulty output. Replace cases in conventional_tests() with six distinct readings that cover boundaries and combinations. Run your code again and check whether fault detection improves. Keep six tests in each suite.

## 4. Inspect the learned oracle

Read its held-out accuracy and F1, then open its mistakes and learned rules. Try tree depth 2 and 4 while keeping the seed and target fixed. Record what changed. A model can have high overall accuracy and still miss a useful boundary case. Do not claim that one seed establishes reliable performance.

## 5. Save and report

Finish with Run my code, then select Add this result to report. Download the controller and the current result JSON if you want to preserve the run. The JSON contains one labelled experiment; it does not mix earlier experiments into the current result. Changing the code or settings marks an earlier result out of date. Capture it before another run if you want a comparison.

Answer the four report questions in about 350–500 words altogether. Include the comparison table and one concrete fault example. Explain your choices and results; do not paste the full JSON into the report.
