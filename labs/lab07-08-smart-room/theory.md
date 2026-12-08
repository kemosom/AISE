# A smart-room controller, from requirements to release

A building team needs a small software service that reads room sensors and sends commands to a light and a ventilation fan. A person entering the room needs light. The fan must respond when CO2 or temperature reaches a configured trigger. The service must also remember what happened earlier. Switching the light off the moment a person leaves, or stopping a fan immediately after starting it, would make the service unreliable.

We will generate this service, run it against recorded sensor data, and decide whether its tests provide enough evidence to release it. The software engineering work is the connection between the written requirements, the program's state, its generated code and the failures found by testing.

## The real data

The UCI Occupancy Detection dataset contains 20,560 office-room readings. It records temperature, humidity, light and CO2. Occupancy labels were obtained from timestamped photographs taken every minute. The lab preserves the original readings and sorts them by time. The earlier 10,808 records are available for training; the final 9,752 form the later test period. Model fitting uses 2,048 sampled training frames, with four candidate device commands for each frame.

The occupancy label is treated as the output of an existing occupancy service. We are testing the controller that consumes it. The website replays the measurements and issues virtual device commands. Normal replay assumes each frame arrives fresh. Sensor age and controller memory are modelled because the source contains no arrival logs or device commands. Stale-data, missing-value and boundary scenarios are clearly labelled as injected tests.

## Requirements that need memory

| ID | Requirement |
| --- | --- |
| R1 | Keep the light ON while the room is occupied. |
| R2 | After departure, keep the light ON for at least 120 seconds. |
| R3 | Run the fan when CO2 reaches 1,000 ppm or temperature reaches 26 C. |
| R4 | Once started, the fan must run for at least 120 seconds. It can stop only when CO2 is at most 800 ppm and temperature is at most 25 C. |
| R5 | If a required sensor value is missing, invalid or older than 120 seconds, command both devices ON. |

These thresholds and the fail-safe response are the requirements chosen for this exercise. They are not building regulations. R4 uses different ON and OFF thresholds, called hysteresis, so small fluctuations do not repeatedly switch the fan. Timers use the elapsed seconds between recorded timestamps. The supplied observe() helper calculates the timer values at the next reading.

You will implement is_allowed(), which checks a candidate command, and advance_state(), which updates the service's memory. An implementation can pass ordinary occupied/empty examples and still fail after a departure, a short ventilation request or a sensor outage.

## Generate the service using search

The planner considers four commands at each reading: both OFF, light only, fan only or both ON. It rejects commands that break the requirements. It then searches the remaining sequences over a 120-reading window, merging paths that reach the same time and controller state. It chooses the least-cost complete path. This is uniform-cost planning on a layered state graph.

Cost combines estimated device energy and a penalty for switching. The exercise assumes a 40 W light and a 60 W fan. Staying ON briefly may cost less than switching OFF and ON again. These are stated model assumptions, not power measurements from the dataset. Compare the planned service with a conventional controller that picks the lowest-power permitted command at each step without looking ahead.

The generator writes the verified decisions and the state-update function into a standalone Python service. Its step(frame, state) interface returns the command and next state. A recording that differs from the planned path uses a permitted fallback command. Run the downloaded file with Python to see three recorded examples. With --stream, it accepts one JSON sensor frame per line and emits the command and next state. We compile and execute the generated source, then check that it reproduces the plan.

This is an offline planning experiment: the selected recording is known to the planner. It demonstrates software synthesis and verification. A live deployment would need a forecast or a policy that works without future readings.

## Test the software and test the oracle

A test oracle decides whether an observed output is acceptable. The contract oracle applies R1 to R5 directly. The learned oracle is a decision tree trained on candidate commands and trusted requirement labels from the earlier recordings. Controller memory for these examples is reconstructed by replaying the conventional service. The model predicts whether a command violates a requirement. Its labels describe the software contract; the dataset does not contain ground-truth fan commands.

We measure accuracy, precision, recall and F1 on the later recordings. The positive class is an unsafe command. Missing an unsafe command is a false negative. Flagging an acceptable command is a false positive. Normal-recording accuracy does not establish how well the oracle handles an injected sensor outage.

Your conventional suite and the generated suite each contain eight scenarios. Each scenario contains eight consecutive frames. The generator searches the scenario catalog and favours uncovered input/state conditions, then cases where the learned tree is uncertain. It does not inspect faulty-program outputs when selecting tests.

Both suites execute ten faulty versions of the generated service. The faults include a unit error, incorrect timing, a threshold boundary error and failure to handle missing data. Compare confirmed faults, false alarms and coverage of the ten named conditions. This is requirement-condition coverage, not line coverage. A confirmed fault requires a genuinely invalid output and an oracle alarm. Use a timestamped counterexample to explain a failure, then make a release decision from the evidence.

Data: Luis Candanedo, Occupancy Detection, UCI Machine Learning Repository, DOI 10.24432/C5X01N, CC BY 4.0. The dataset details and full CSV are available in the Code tab.
