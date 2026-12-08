# A greenhouse controller that we can generate and test

A small greenhouse has a moisture sensor, a water tank and a pump. The operator wants the soil to reach a target level, but the pump must stay off during rain and when the tank is empty. We will describe these requirements, use a search algorithm to build the controller, and then investigate how well different tests find mistakes in its behaviour.

The greenhouse is a discrete simulation. Moisture ranges from 0 to 10, and the tank holds 0 to 5 water units. These are model units. On a dry step, switching the pump ON raises moisture by two levels and uses one water unit. With the pump OFF, moisture falls by one level. During rain, the pump stays OFF and moisture rises by one level. Rain stays at the selected setting throughout a plan.

## What the controller must do

The default target is 6. A plan should finish between the target and the upper watering limit of 8, within six steps. The pump can run only when water is available, rain is absent and moisture is below the target. A pumping step must not raise moisture above 8. If the available water cannot complete a safe plan, the controller stays OFF. That is a useful result: the operator needs to refill the tank or wait for different conditions.

For example, start with moisture 2, tank 4 and no rain. Two pumping steps reach moisture 6 and leave two water units. During rain, the same target can be reached by waiting. You will see the states and commands for the actual plan calculated in your run.

## From requirements to executable Python

You will complete allow_action(), which tells the planner whether a command is permitted. Breadth-first search then explores possible sequences of ON and OFF commands. It checks the shortest sequences first and stops when it reaches the target band. This is a small example of AI planning: states describe the world, actions change it, and requirements define acceptable behaviour.

The planner repeats this calculation for all 132 possible sensor states. It writes the resulting decisions into an executable Python controller. The lab compiles that generated source and checks its outputs against an independently written arithmetic reference. You can inspect and download the generated program. The checks cover this finite model; physical sensors and pumps would need further testing.

## Finding faults in the generated software

A test needs both an input and a way to decide whether the output is right. That decision procedure is called a test oracle. The contract oracle calculates the expected command directly from the requirements and the water needed to reach the target. The learned oracle is a decision tree fitted to 80 trusted examples. Another 52 sensor states are held out to measure its accuracy, precision, recall and F1 for the ON command.

The learned oracle can make mistakes. It might accept a faulty command or raise an alarm when the command is correct. The lab shows those cases, so a high accuracy figure is something to examine rather than a reason to trust every prediction.

You will also write six conventional test inputs. The search-based generator has the same budget of six inputs. It explores sensor readings by changing moisture, tank level and rain, then favours uncovered conditions and readings where the learned tree is uncertain. It does not look at the seeded faults when choosing its tests.

Both suites run against eight executable faulty versions of the controller. These include pumping during rain, ignoring an empty tank and stopping too early. Compare the number of distinct faults found, the nine input conditions covered and false alarms. Coverage here means coverage of the named input conditions, not Python line coverage. A fault counts as found only when the flagged output is genuinely wrong according to the contract.

The supplied conventional suite mostly contains normal watering cases. Improve it by replacing cases with carefully chosen boundaries and combinations. Your improved tests may outperform the generated suite. Use the measured results to explain why.
