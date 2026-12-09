# A delivery update went wrong

Your team is preparing a delivery dispatcher using a real Amazon route. A customer says their package is still waiting, although the system has moved to the next stop. You must reproduce the fault, write tests, repair the program and explain whether you would release it.

Read the Theory tab and watch the video first. Then open Code. The Code tab contains the complete lab sheet beside each activity. Work through its seven numbered steps using Previous and Next. Allow about two hours, including the theory and video.

## 1. Your delivery mission

Keep Case 1 selected and click **Build the baseline mission**. Inspect the stop count, package count, estimated duration and late packages. Compare the selected plan with the nearest-neighbor and historical orders. This step uses AI planning to produce the executable mission for Lab 7. The baseline contains intentional software defects; you will repair them later.

## 2. Follow the failure

Choose the confirmation retry and click **Run this failure**. Follow the messages and compare the expected state with the actual state. A repeated confirmation for Package A must leave Package B pending. Also inspect the failed-attempt replay. Explain which message caused incorrect progress.

## 3. Write the tests

Edit **test_dispatcher.py**. Add the retry test shown in Code, then write a failed-attempt test. Keep the two starter tests, giving at least four methods. You may add two more. Each method calls replay once with one to ten events. Click **Run my test file**. The new assertions should expose the faulty handler; inspect the failure before continuing.

## 4. Repair the dispatcher

Edit **dispatcher.py**. Handle repeated package confirmations without counting them again. Record failed attempts without completing packages. Advance only when every package at the current stop has been delivered. Preserve the function interface and state fields. Click **Run my repaired dispatcher** until your tests, separate regressions and route replay pass.

## 5. Challenge your tests

Inspect the mutation comparison. The website executes eight deliberately faulty copies of your passing handler. Compare your test inputs with the search-generated inputs using the common contract checker. Inspect one detected fault and one gap. Improve a test if necessary, then rerun the repair step. Keep four to six methods.

## 6. Evaluate the learned model

Click **Train at depth 3**, then **Train at depth 6**, keeping the same seed. Both measured rows remain visible. Compare macro-F1, accuracy and Low-class recall. Inspect a model mistake. Explain why predicting a High-quality route cannot establish correct package accounting. These testing and model experiments complete Lab 8.

## 7. Prepare your report

Click **Run final release checks**, then **Attach release evidence to report** and **Download project ZIP**. The capture goes into report question 2. The export labels the current release, earlier baseline and depth-comparison measurements separately.

Answer the four report questions in about 450–650 words altogether, excluding captured output and code. Download the Word report. Submit that report and the project ZIP through your class submission channel. The ZIP includes your handler, tests, generated program, mission, replay inputs and source patch.
