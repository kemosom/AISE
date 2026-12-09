# Amazon delivery software: from a plan to a tested release

Amazon's Last Mile Routing Research Challenge asked researchers to learn from delivery drivers and produce better stop sequences. The released dataset contains 9,184 historical routes from 2018, with stops, packages, vehicle capacities, delivery windows and travel-time estimates. Experienced drivers consider more than distance. A route may be short yet awkward to execute, or it may place a delivery too late in the day. The challenge therefore includes a quality rating for each historical training route: High, Medium or Low.

In this practical, you are the software team preparing a delivery dispatcher for release. The website includes 1,200 historical route summaries for model training and evaluation, plus six complete routes for planning. Each case retains its source route ID, all its stops and packages, and its full travel-time matrix. You can inspect the source record and download the data. The coordinates were anonymized by Amazon, so the route drawing shows stop order rather than exact roads.

Your dispatcher is our teaching implementation. Delivery events, retries and software faults are constructed tests. They are not Amazon production logs or accounts of an actual Amazon incident. The source travel times are historical estimates, and package service times are planned values. Reconstructed schedules therefore describe the exercise's estimated execution, not observed customer arrival times.

## What the software must do

The dispatcher receives an event and returns an updated mission state. State records the current stop, whether the vehicle has arrived, completed package IDs, failed attempts, processed event IDs and the current clock. The route planner supplies the stop order. Event handling decides whether progress is legitimate.

| Requirement | Expected behavior |
| --- | --- |
| Package accounting | A package can be completed once. A repeated confirmation must preserve progress, including when it has a new event ID. |
| Stop progression | Advance only after every package assigned to the current stop is delivered. |
| Failed attempts | Record an attempted delivery without marking it delivered. This teaching dispatcher waits for a retry before advancing. |
| Event validity | Reject an unknown package, the wrong stop, a delivery before arrival or a stale timestamp. |
| Time and capacity | Interpret delays in seconds. Reject a manifest that exceeds the chosen vehicle capacity. Report any missed delivery windows. |

The candidate release contains defects in completion and retry handling. Its ordinary tests can pass while a retry corrupts the package ledger. The Code tab walks you through seven steps, beginning with the mission and its failure. You then write executable tests, repair the handler, evaluate the tests and model, and prepare the report. Each step places its instructions beside the relevant activity. A small unit fixture uses two real source stops and three real package IDs. The routing experiment still uses the complete source route.

## Lab 7: use AI planning to generate software

A high-level specification states the package manifest, capacity, delivery windows and planning objective. The planner searches possible stop orders using bounded beam search. At each stage it considers nearby stops and urgent deliveries, evaluates their consequences and keeps a limited number of promising partial plans. Increasing the beam width explores more alternatives and takes more computation. A failed bounded search does not prove that no feasible route exists.

The planning cost combines estimated elapsed time, a penalty for lateness and an optional learned route-quality penalty. The planner also tries bounded stop relocations and segment reversals, recalculating the complete directed route before accepting an improvement. Package service time and waiting for a window to open are included. We use earliest-deadline-first service within a stop and add a return leg to the station. These are stated analysis conventions. Compare the result with a nearest-neighbor baseline and the historical driver order. The historical order is used for comparison; it is not supplied to the search as a solution.

The selected plan is written into an executable Python dispatcher together with your event handler. Its mission contains the actual source stop and package IDs. The downloaded program accepts JSON events on standard input and returns updated state as JSON. This is planning-based software generation: the synthesized plan determines the executable mission. It does not require a language model.

## Lab 8: test the same generated dispatcher

Write tests in test_dispatcher.py using Python's unittest library. Each test constructs one sequence of up to ten events and makes assertions about the returned state. Four to six tests are enough for the main task. The search-based generator uses the same number of scenarios. It mutates event sequences and looks for combinations of uncovered input and state conditions. It does not inspect faulty-program outputs while choosing cases.

First, run your tests and a separate regression corpus against the unmodified candidate. Repair the handler until those checks pass. Mutation testing then executes eight deliberately faulty versions of that candidate. A mutation score is withheld while the candidate already fails, because failures in an unmodified release would make that score misleading. To compare input selection fairly, both suites use the same independent event-contract checker. Your written unittest assertions are also executed and reported separately. Scenario and event counts are shown.

The learned oracle has a different responsibility: it estimates route quality. A decision tree is fitted to the historical quality labels using twelve manifest and sequence features. Source scan outcomes, route IDs and quality labels are excluded from its inputs. Training and test route IDs are disjoint, and the six displayed cases are held out. Report macro-F1, class recall and support as well as accuracy. Low-quality routes are rare in this teaching subset, so their test results need particular care.

The model can score a newly generated order, but Amazon has not rated that new order. Its prediction provides approximate quality evidence. Explicit contract checks determine whether package accounting, timing and capacity requirements are met. A confident quality prediction does not certify correct software.

## How the labs fit together

| Concept | Work in this practical | Evidence |
| --- | --- | --- |
| Lab 7: specification and planning | Define constraints and search a complete real route. | Plan, estimated schedule and feasibility results. |
| Lab 7: software generation | Build the dispatcher from that plan and your event handler. | Executable Python and mission data. |
| Lab 8: AI-assisted testing | Search event sequences and compare them with your tests. | Counterexamples, coverage and mutation results. |
| Lab 8: learned test oracle | Fit and evaluate the route-quality model. | Held-out metrics, mistakes and candidate scores. |
| Software release review | Repair a failure and rerun the checks. | Test file, source patch and a justified release decision. |

Source: Merchán et al., 2021 Amazon Last Mile Routing Research Challenge: Data Set, Transportation Science, DOI: 10.1287/trsc.2022.1173. Data: Amazon.com and MIT Center for Transportation and Logistics, CC BY-NC 4.0.
