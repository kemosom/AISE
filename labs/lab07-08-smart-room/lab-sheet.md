# Combined practical: Labs 7 and 8

Allow about 100 minutes. Use the Theory, Steps, Code and Report tabs. Python, model fitting, planning and fault tests run in your browser.

## 1. Follow a real room recording

Run the supplied service. Read the dates and dataset information. Replay the busy period and watch what happens when people enter or leave. Compare the planned service with the conventional controller. Explain one difference in fan time, light time or switching. These device-energy figures are estimates under the stated power model.

## 2. Implement the timed controller

Open the Python editor. Complete is_allowed() and advance_state() using R1 to R5. The fresh() and observe() helpers are supplied. Run your service and read the first counterexample if a check fails. After the checks pass, inspect and download the generated Python. Identify its input, output, memory and fallback behavior.

## 3. Test an outage and its recovery

Select stale or missing CO2 input and run again. The fault is injected into three readings of the real recording. Inspect the command before the fault, during it and after valid data returns. Explain which requirement determines the response. Return to the unmodified recording before your main comparison.

## 4. Improve your test suite

Open the scenario catalog and inspect the measured and injected cases. Replace the eight IDs in conventional_tests() with your choices. Include timing transitions, exact boundaries and recovery. Keep eight distinct scenarios. Compare your suite with the generated suite using the contract oracle first, then the learned oracle. Inspect one confirmed fault and one missed fault or false alarm. Explain why covering individual conditions may still miss a sequence-dependent failure.

## 5. Review the model and release evidence

Read the learned oracle's held-out metrics and mistakes. Compare tree depths 3 and 6 with the same seed and controller settings. Identify a case in which the model's judgment differs from the contract. Remember that injected outages were not included in training or in normal-recording accuracy.

Finish with Run my service. Add the labelled result to the report and download the generated service and experiment JSON. Capture a result before changing settings if you need a comparison. The JSON contains only the current experiment. Answer the four report questions in about 450–600 words altogether, excluding captured results and code.
