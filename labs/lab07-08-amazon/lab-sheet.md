# Build and test a delivery service

A delivery company needs to receive driver updates and keep an accurate package record. Repeated confirmations must count once. Failed attempts must leave packages pending. Records must remain after a restart.

Use Python 3.10 or newer. No extra packages are required. Read the Theory tab, then follow these six steps in Code. Allow about two hours.

## 1. Build and download

Keep Case 1 selected. Click **Build baseline project**. Compare the selected route with the nearest-neighbor plan. Download the ZIP and extract it into a folder named delivery_baseline.

## 2. Run the service

Open a terminal inside the extracted folder. On Windows, type cmd in the File Explorer address bar and press Enter. Run:

```text
python server.py --db delivery.sqlite
```

Open http://127.0.0.1:8765/driver and http://127.0.0.1:8765/dashboard in separate browser tabs. Click **Run retry check** on the driver page. Inspect the package ledger, stop index and HTTP response.

Open a second terminal in the same folder. Run:

```text
python verify_service.py --output baseline-service-results.json
```

Import baseline-service-results.json into Step 2 on the website. Some checks should fail. Keep the file and one screenshot.

## 3. Edit the delivery rules

Edit apply_event in dispatcher.py on the website. Count a package once, including confirmations with new message IDs. Record failed attempts without completing the package. Advance only after all packages at the stop are delivered.

Use the provided AI prompt if you need help. Review its patch before using it. Click **Check my changes** and resolve failures.

## 4. Write and run tests

Keep the two starter tests in test_dispatcher.py. Add the repeated-confirmation example and a failed-attempt test. You may ask AI to draft a test. Keep four to six methods, each with one replay call and at most ten events.

Click **Run my tests**. Fix failures, then download the updated ZIP.

## 5. Check the updated service

Extract the updated ZIP into a new folder named delivery_repaired. Stop the old server with Ctrl+C. Open a terminal in the new folder and run:

```text
python server.py --db repaired.sqlite
```

Reload the driver and dashboard pages. Repeat the retry check. Stop and start this server with the same command. Confirm that progress remains.

In a second terminal in the new folder, run:

```text
python -m unittest -v
python verify_service.py --output service-results.json
```

Import service-results.json into Step 5. Read the concurrent-request, restart and complete-route results. Compare your inputs with the search-generated inputs against eight faulty services. Explain one missed fault. Inspect the route-quality model and one prediction mistake in the expandable section.

The verification script uses separate temporary databases. Your practice database is kept. Use python3 instead of python if required by your computer.

## 6. Complete the report

Attach your results to the report. Answer the four questions in about 450–650 words altogether. Include one driver/dashboard screenshot and explain how you used AI. Submit the Word report and final project ZIP with your code, tests and service-results.json.
