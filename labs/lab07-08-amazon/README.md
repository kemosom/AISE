# Labs 7 and 8: Amazon delivery service

The website provides a six-step student lab sheet. Students build a mission from real Amazon route data, download and run a Python HTTP service with a driver page, dashboard and SQLite database, edit two Python files with optional AI assistance, then import measured local service results into the report.

The browser executes real planning, unittest methods, event-sequence search, mutation checks and a fitted route-quality tree. The downloaded verification script executes real HTTP requests, eight concurrent confirmations, process restart with the same database, the full source route, manual/generated input cases and eight faulty service variants. It uses temporary databases and preserves the student's practice database.

Run `python scripts/validate_lab78.py` for data/planning/model checks and `python scripts/validate_lab78_service.py` for the downloadable service. Run `npm run lint` and `npm run build` for website integration.

Data preparation: `python scripts/prepare_lab78_amazon_data.py --help`. Provenance and checksums are recorded in dataset.json. Data: Amazon.com and MIT Center for Transportation & Logistics; Merchán et al., DOI 10.1287/trsc.2022.1173; CC BY-NC 4.0. Driver events and software faults are lab inputs. Source travel estimates and planned service values are used for route timing.
