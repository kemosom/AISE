# Delivery service

Use Python 3.10 or newer. No extra packages are required.

1. Extract the ZIP and open a terminal in the extracted folder.
2. Run `python server.py --db delivery.sqlite`.
3. Open http://127.0.0.1:8765/driver and http://127.0.0.1:8765/dashboard in separate browser tabs.
4. Click Run retry check. Inspect the HTTP response, package ledger and dashboard.
5. Stop with Ctrl+C. The same command starts the service with the saved database.

Edit `dispatcher.py` and `test_dispatcher.py` in the course website. Use AI to suggest changes, review the patch and run your tests. Download the updated project into a new folder. Use `python server.py --db repaired.sqlite` for a fresh repaired mission.

In a second terminal in the project folder, run:

```text
python -m unittest -v
python verify_service.py --output service-results.json
```

The verification script starts real local HTTP servers with temporary SQLite databases. It checks repeated requests, concurrent confirmations, failed attempts, restart recovery, message-ID conflicts and the complete source route. It also executes your inputs and search-generated inputs against eight faulty service variants. Import the JSON into the matching website build, then attach the evidence to your report.

`API.md` describes the endpoints. `mission.json` is the full generated delivery mission. `unit_mission.json` contains the small fixture used for test comparison. The server reads your edited dispatcher directly. Restart the server after changing its Python files. A database belongs to one mission; use a different database filename if you change routes.

Data: Amazon.com and MIT Center for Transportation & Logistics, 2021 Amazon Last Mile Routing Research Challenge. DOI 10.1287/trsc.2022.1173. CC BY-NC 4.0, https://creativecommons.org/licenses/by-nc/4.0/.

This is a course project using public route data. Driver messages are entered or generated during the lab. Source travel times are estimates, service times are planned values and the route includes a stated return to station. State persists locally in SQLite. Authentication for remote users, fleet integration and production operations require further work.
