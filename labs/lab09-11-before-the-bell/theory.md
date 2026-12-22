# Before the Bell: investigate a failed software release

## The case

On 1 August 2012, Knight Capital's order-routing system sent millions of unintended orders over about 45 minutes. The firm lost more than $460 million. The SEC's investigation described problems with software deployment, old code, quantity accounting and controls that should have stopped erroneous orders. Read paragraphs 12–18 and 31–36 of the [SEC findings](https://www.sec.gov/files/litigation/admin/2013/34-70694.pdf).

In this lab, you are the engineer reviewing a release before order processing can resume. You have an exposure spreadsheet, three Python guard functions and a short batch of received order requests. The company incident is real. The workbook, Python and order trace were written for this exercise. They are not Knight Capital's private records or source code.

Your investigation has one goal: decide whether the release can process the batch without sending more shares or committing more money than the rules allow. You will calculate an independent total, locate faults, compare repair candidates, write repairs and tests, and build a batch controller. You will use evidence from each run when making the final decision.

## How Labs 10 and 11 fit together

Lab 10 follows the spreadsheet from inputs to formulas and totals. You write an independent checker and use formula-pattern reasoning to identify suspicious cells. You measure how many known formula faults appear near the top of the ranking.

Lab 11 follows failures from test cases to Python lines and repairs. You use execution counts to calculate a fault ranking, compare candidate patches, and test the repaired code. The batch controller then connects the two parts: it uses the exposure total as the starting value for software decisions. This is where an apparently small spreadsheet error can become a software-control failure.

## The quantities in this case

A parent order is a request to trade a total number of shares. A child order sends part of that request for execution. Filled shares have completed their trades. Pending shares are already committed to child orders that have not finished. You must reserve them so that another child order does not send those same shares again.

For example, a parent requests 100 shares. Twenty have filled and ten are already pending. Seventy shares remain available. If you accept a new 30-share child order, only 40 remain for the next child request. The starting snapshot still says ten pending; your batch controller must remember the additional 30 it just reserved.

The exposure spreadsheet uses a simpler snapshot calculation: remaining shares = max(0, requested - filled), and exposure = remaining shares times price. This is the starting exposure across eight server rows. In the batch replay, each accepted child order adds a new commitment to that starting amount. No fills or cancellations occur during the replay, so exposure never decreases. It is an outstanding-commitment experiment, not a profit or loss calculation.

A halt is an emergency stop. It blocks new orders even when the financial amount would fit. Deployment readiness is another independent rule: all eight servers must report the expected release. A majority vote is not enough because requests can reach the remaining old server.

## Why calculate the spreadsheet twice?

Your Python checker calculates exposure from requested shares, filled shares and price. It must not copy the spreadsheet's calculated exposure or total. Otherwise, both answers could repeat the same formula mistake and appear to agree.

The checker reports two different kinds of results. total_matches says whether the arithmetic agrees. within_limit says whether the independently calculated amount is at most the permitted limit. A correct checker can return True for total_matches and False for within_limit. Correct arithmetic does not automatically permit another order.

Use a small tolerance of 1e-6 when comparing calculated money values in this exercise. This means 0.000001. It allows a tiny floating-point difference while still catching the seeded formula errors. A production financial system would normally use an explicit decimal or integer-money representation and documented rounding rules.

## Finding suspicious formula cells

A dependency tells you where a formula gets its inputs. If F5 uses E5 and D5, a wrong F5 value may be caused by E5 rather than the multiplication in F5. Follow that path before replacing the output with a hard-coded amount.

The reasoning tool compares repeated formulas using relative row references. E2 = MAX(0,B2-C2) and E3 = MAX(0,B3-C3) have the same pattern: use requested and filled shares from the current row. A formula that adds instead of subtracting breaks that pattern. A formula that reads a price from the previous row also stands out.

The total cell is checked against a separate requirement: it must include all eight exposure rows, F2 through F9. This requirement is needed because the total has no repeated neighbouring total formulas from which to infer its full range.

A repeated mistake can become the majority pattern. In that case, a pattern comparison may miss it, which is why your independent calculation is still needed.

The tool ranks suspicious cells and proposes formulas. Its 0.95 and 0.90 scores are heuristic ordering values, not calibrated probabilities. You must inspect each suggestion and recalculate the workbook. The seeded fault locations are used afterwards to evaluate the ranking, not to create the suggestions.

Top-3 fault hits counts how many of the three original formula faults appear in the first three suggestions. Record this before making repairs. Once a fault is repaired it should disappear from the suggestions; a lower hit count on a repaired workbook is not evidence that the tool became worse. The original workbook has three root formula faults but can have more than three wrong calculated outputs because errors propagate.

## Finding suspicious Python lines

A test case has an input and a known expected answer. During a test run, the runner records which Python lines execute. For each line, it counts how many failing tests used it and how many passing tests used it. These counts form the execution spectrum.

You will implement the Ochiai score: failing tests using the line divided by the square root of total failing tests times all tests using the line. In the code, this is failed / sqrt(failed_total * (failed + passed)). Use zero when the denominator is zero. Rank higher scores first and use the smaller line number to break a tie.

Suppose two tests fail. A line used by both failing tests and no passing tests scores 2 / sqrt(2 * 2) = 1. A line used by one failing and three passing tests scores 1 / sqrt(2 * 4), approximately 0.354. The first line deserves attention sooner, but the score does not establish causation. Several lines can execute together and receive the same score. A correct helper line can therefore rank above a faulty statement.

Your ranking function receives only line numbers and counts. It does not receive the known faulty line labels. The displayed code is joined to your ranking afterwards so you can read it. The final investigation always ranks the original faulty program; after the repairs pass, the current program has no failing-test evidence to rank.

## Comparing repairs

The search tool recognises three fault patterns in the original guard: accepting any matching server, ignoring pending shares and checking an order without adding existing exposure. It tries every non-empty combination of the three changes, giving seven candidate patches. It runs the 19 regression checks and sorts candidates by checks passed, then by number of edits.

This is bounded repair search. It is not a language model and it does not train on the company incident. It cannot invent an arbitrary repair outside the listed changes. A patch that passes the known examples is a candidate to validate, not a guarantee. The 65 extra inputs and your own tests provide additional evidence. If you use an AI coding tool, ask it to explain a failed example and propose a test as well as a repair. Check the reasoning and execute the tests before accepting its suggestion.

## From single functions to a batch controller

A function can pass its individual tests while the application uses it incorrectly. For example, can_send may correctly reject a projected total over the limit. If the caller passes the original exposure for every request instead of the running exposure, several accepted orders can collectively exceed the limit.

Your batch controller must remember three things: received request IDs, additional pending shares per parent, and current exposure. The ID set makes repeated delivery of the same request harmless. The reservation dictionary prevents two accepted child orders from using the same remaining parent shares. The exposure variable makes the next decision include every earlier accepted commitment.

Mark an ID as seen even if the request is rejected. A repeated ID is not a new request with another opportunity to reserve shares. Rejecting a new request must not reserve shares or increase exposure. Keep a decision row for every received request so another engineer can explain what happened.

The experiment provides two starting totals. The controller can use the spreadsheet total or the independently calculated total. A second line on the graph always starts from the independent amount and adds the accepted orders. If the spreadsheet understates the starting amount, the controller's line may stay below the limit while the independent line is already above it. The unsafe-accepted count records accepted requests whose independently calculated exposure exceeds the limit.

## What this evidence can and cannot establish

A useful release decision needs agreement between the spreadsheet and independent checker, correct order rules, tests that catch earlier faults, and a replay with no unsafe acceptances under the selected conditions. Increasing the limit until a test passes is not a repair. Treat the limit as a policy setting and explain each experiment separately.

The replay is sequential and uses fixed starting snapshots. It does not test simultaneous requests, database recovery, fills, cancellations or stock-price changes. In a deployed service, checking the limit and reserving exposure would need to be one atomic operation. Passing this lab therefore supports a decision about the tested batch and rules, not a claim that the program is ready for live trading.
