# Delivery software: planning, implementation and testing

A delivery service receives updates from a driver and shows progress to the dispatcher. The driver may send the same confirmation again when a response is lost. Different messages may also describe the same completed package. The software must keep an accurate record in both cases. It must also distinguish a completed delivery from a failed attempt.

In this lab, build and test a small delivery service using Amazon's published Last Mile Routing Research Challenge data. The website provides 1,200 historical route summaries and six complete routing cases. Each case retains its source stops, package IDs and travel-time matrix. Driver updates are entered or generated during the lab. Travel times are estimates and service times are planned values. The source coordinates are anonymized.

## The application

The driver page sends HTTP requests to a Python backend. The backend calls apply_event in dispatcher.py and stores the returned state in SQLite. The dispatch dashboard reads that saved state. Open both pages in separate browser tabs to follow the same mission.

The state includes the current stop index, arrival status, completed package IDs, failed attempts, processed message IDs and the clock. A stop can advance when all its packages are delivered. An attempted delivery keeps the package pending.

| Requirement | Check |
| --- | --- |
| Count each package once | Repeat its confirmation with the same ID and with a new message ID. |
| Keep remaining packages pending | Deliver one package at a stop that has two or more packages. |
| Record failed attempts | Send DELIVERY_ATTEMPTED and inspect attempts and completed. |
| Preserve progress | Stop and restart the server using the same database. |
| Handle concurrent updates | Send eight confirmations for one package at the same time. |
| Keep message IDs consistent | Reuse an accepted ID with different content and expect HTTP 409. |

## API retries and database transactions

An operation is idempotent when repeating it has the same effect as performing it once. The server saves accepted event IDs and their responses. An exact retry returns the saved response. Reusing an accepted ID with different content returns a conflict. The handler must also recognize a repeated package confirmation with a new message ID.

The database update and saved event response occur in one transaction. BEGIN IMMEDIATE serializes concurrent updates in this local service. This prevents two requests from independently reading the same old state and overwriting each other's changes. SQLite retains the committed records after the server process stops.

AWS describes safe retries using client request identifiers and atomic updates in the Amazon Builders' Library article Making retries safe with idempotent APIs. Use that engineering pattern to understand the service's request handling. The application in this lab is a course project built with public Amazon data.

## Lab 7: generate the mission and build the service

The AI planner searches stop orders using bounded beam search and local improvements. Its cost includes estimated duration and a penalty for late packages. Package service time, waiting and a return leg to the station are included. Compare its output with nearest-neighbor routing and the historical driver order. The historical order is used for comparison, rather than as a search answer.

The selected plan becomes mission.json in the downloaded service. The server uses that mission and your Python handler. You may ask an AI tool to propose a patch, but you must review the code and run the checks. The final project includes the implementation, API description and instructions to run it.

## Lab 8: test the service

Write executable unittest methods in test_dispatcher.py. A small fixture uses two real source stops and three package IDs. Each test creates one event sequence and asserts the expected state. The tests import dispatcher.py directly, so they check your edited handler.

The search-based generator creates additional event sequences. It combines retries, failed attempts, delays and ordering changes to cover input and state conditions. The verification script sends your inputs and the generated inputs through actual HTTP endpoints. A common contract checker compares the saved state with the required behavior.

Mutation testing then executes eight deliberately faulty service variants. Compare the number of faults exposed by each input suite. Both suites have the same number of scenarios, and their event counts are reported. A missed fault identifies a testing gap. Mutation scores are withheld while the unmodified service fails its checks.

The script also checks concurrent requests, process restart and the complete real route. It writes service-results.json with code and mission fingerprints. Import the file into the matching website build and attach it to your report.

## The learned route-quality model

A decision tree learns Amazon's historical Low, Medium and High route-quality labels from twelve manifest and sequence features. Training and test route IDs are disjoint, and the six displayed cases are held out. Read macro-F1, class support and recall alongside accuracy. Low-quality records are rare in the subset.

The model supports route review. Its prediction cannot establish correct package accounting or database behavior. Use explicit functional checks for those requirements. The website shows the model's measured results and mistakes in an expandable section.

Source: Amazon.com and MIT Center for Transportation & Logistics, 2021 Amazon Last Mile Routing Research Challenge Dataset. Merchán et al., Transportation Science, DOI 10.1287/trsc.2022.1173. CC BY-NC 4.0.

Engineering case: Amazon Builders' Library, Making retries safe with idempotent APIs. https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/
