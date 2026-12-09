# Delivery API

Run `python server.py --db delivery.sqlite`. The service listens on `http://127.0.0.1:8765`.

| Method | Path | Result |
| --- | --- | --- |
| GET | /driver | Driver page. |
| GET | /dashboard | Dispatch dashboard. |
| GET | /api/session | Local request key. |
| GET | /api/mission | Generated mission and source package IDs. |
| GET | /api/state | Current saved state, counts and source fingerprints. |
| GET | /api/events | Last 30 audit records. |
| POST | /api/events | Process one driver update. |

Send JSON with `event_id`, `kind`, `stop_id` and `at` in seconds. Delivery events also need `package_id`. DELAY needs `delay_seconds`. Include `X-Lab-Key` from `/api/session`. The driver page does this for you.

A successful update returns 200. A rejected state transition returns 422. Invalid event fields return 400. Reusing an accepted event ID with different content returns 409. An exact retry returns the original response and `X-Idempotent-Replay: true`. Read `/api/state` for the latest state after a cached response.

`dispatcher.py` owns the delivery rules. The server stores the resulting state and accepted event response in one SQLite transaction. `BEGIN IMMEDIATE` serializes updates. Changing the handler requires restarting the server. Using the same database retains the state. Use a new database filename for a fresh practice mission.

Run `python verify_service.py` for HTTP, concurrency, process restart, complete-route and test-generation checks. It creates isolated temporary databases and writes `service-results.json`. It does not reset your practice database.
