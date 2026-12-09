# Build, test and repair a delivery dispatcher

Allow about two hours. Use the Theory, Steps, Code and Report tabs. The website provides the data, search framework and editor. You own the event-handling feature, executable tests and release review.

## 1. Understand the Amazon case

Read the case and watch the short video. In Code, run the supplied baseline release on one complete route. Compare the generated plan, nearest-neighbor plan and historical order. Inspect the capacity and delivery-window results. Change one search setting and explain what changed. Restore the default settings before comparing software releases.

## 2. Reproduce a software failure

Open Tests and repair. Read the unittest output and the independent regression result. Two ordinary tests can pass while other sequences fail. Open the first counterexample and follow its events, expected state and candidate state. Identify which requirement was broken. Replay a retry with a new event ID or a failed attempt to see its effect on the full mission.

## 3. Write executable tests and repair the feature

Edit test_dispatcher.py. Add two to four tests covering failed attempts, semantic duplicates, event ordering or delays. Construct event lists and write assertions. Each test calls replay once, with at most ten events. Then repair apply_event in dispatcher.py. Keep the function interface and state fields. Build your release again. Use the counterexamples to explain why your correction works.

## 4. Challenge the repaired release

Once the unmodified candidate passes, inspect the mutation comparison. Both input suites have the same number of scenarios and use a common contract checker. Find one fault that your tests missed, add or improve a test and run again. Keep at most six tests. Inspect the source patch and download the project. It contains a runnable dispatcher, mission, tests and test support.

## 5. Evaluate the learned oracle and review the release

Read the route-quality model's train/test counts, class supports, macro-F1 and confusion matrix. Compare depths 3 and 6 with the same seed. Explain one mistake and how the model compares with the majority-class baseline. Distinguish Amazon's rating of the historical order from the prediction for your generated order.

Finish with Build and test my release. Add the labelled result to the report and download the project ZIP. The report has four questions; aim for 450–650 words altogether, excluding captured results and code. Include one concrete failure, your repair and its regression evidence. A changed file or setting requires a new run before capture or export.
