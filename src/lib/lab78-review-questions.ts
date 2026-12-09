import type {ReviewQuestion} from './lab78-review';

export const reviewQuestions:ReviewQuestion[]=[
  {
    "id": "bp-events",
    "topic": "Lab 1 · Behavioral programming",
    "scenario": "The AI requests DEPLOY. A quality thread blocks DEPLOY and requests HUMAN_REVIEW. A logger only waits for BLOCK_RELEASE. No other events are requested or blocked.",
    "parts": [
      {
        "prompt": "Which event is eligible for selection?",
        "options": [
          {
            "id": "0",
            "text": "HUMAN_REVIEW only."
          },
          {
            "id": "1",
            "text": "DEPLOY and HUMAN_REVIEW."
          },
          {
            "id": "2",
            "text": "BLOCK_RELEASE only."
          },
          {
            "id": "3",
            "text": "No event is eligible."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "The AI confidence increases from 0.80 to 0.99. What changes?",
        "options": [
          {
            "id": "0",
            "text": "DEPLOY remains blocked until the quality policy allows it."
          },
          {
            "id": "1",
            "text": "DEPLOY now overrides the quality thread."
          },
          {
            "id": "2",
            "text": "The logger automatically requests BLOCK_RELEASE."
          },
          {
            "id": "3",
            "text": "Confidence alone proves the release is safe."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Take the union of requested events, then remove blocked events. Waiting for an event does not request it."
  },
  {
    "id": "prediction-metrics",
    "topic": "Lab 1 · Predictions and release policy",
    "scenario": "A defect classifier produces TP=24, FP=6, FN=16 and TN=54. A new release is predicted LOW risk with confidence 0.99, but its pipeline has one critical security finding. The release policy blocks any critical finding.",
    "parts": [
      {
        "prompt": "What are precision, recall and F1 for the positive defect class?",
        "options": [
          {
            "id": "0",
            "text": "0.80, 0.60 and approximately 0.686."
          },
          {
            "id": "1",
            "text": "0.60, 0.80 and approximately 0.686."
          },
          {
            "id": "2",
            "text": "0.80, 0.78 and approximately 0.790."
          },
          {
            "id": "3",
            "text": "0.24, 0.16 and approximately 0.192."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What should the release workflow do?",
        "options": [
          {
            "id": "0",
            "text": "Block automatic deployment because the explicit security rule fails."
          },
          {
            "id": "1",
            "text": "Deploy because confidence is greater than F1."
          },
          {
            "id": "2",
            "text": "Deploy because the classifier accuracy is above 75%."
          },
          {
            "id": "3",
            "text": "Treat the security finding as a false positive without checking it."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Precision uses predicted positives; recall uses actual positives. An aggregate model score does not remove an explicit release rule."
  },
  {
    "id": "requirements-dependency",
    "topic": "Lab 2 · Requirements and dependencies",
    "scenario": "The release budget is eight days. Add song needs five days and has ratings L=4, P=3, E=5. Remove song needs three days, has utility 3.60 and requires Add song. Public collaborative playlist needs four days and has utility 4.80, but violates the playlist rule. Utility weights are 0.50, 0.30 and 0.20.",
    "parts": [
      {
        "prompt": "Which valid plan has the greatest total utility?",
        "options": [
          {
            "id": "0",
            "text": "Add song + Remove song: eight days, utility 7.50."
          },
          {
            "id": "1",
            "text": "Public collaborative playlist + Remove song: seven days, utility 8.40."
          },
          {
            "id": "2",
            "text": "Public collaborative playlist alone: four days, utility 4.80."
          },
          {
            "id": "3",
            "text": "Remove song alone: three days, utility 3.60."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "How should the selector handle a high-scoring invalid feature?",
        "options": [
          {
            "id": "0",
            "text": "Exclude plans that violate policy or dependencies before comparing their utility."
          },
          {
            "id": "1",
            "text": "Keep it whenever its score is greater than the valid alternatives."
          },
          {
            "id": "2",
            "text": "Ignore dependencies when the total effort is below budget."
          },
          {
            "id": "3",
            "text": "Replace the technical rule with the AI recommendation."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Calculate the weighted utility for Add song, then check the budget, prerequisite and playlist rule separately."
  },
  {
    "id": "requirements-optimization",
    "topic": "Lab 2 · Choosing a release plan",
    "scenario": "Three independent, valid features are available. A needs six days and has utility 4.90. B needs four days and has utility 3.20. C needs four days and has utility 3.10. The budget is eight days. Each feature can be selected once.",
    "parts": [
      {
        "prompt": "Which plan maximizes total utility?",
        "options": [
          {
            "id": "0",
            "text": "B + C, with utility 6.30."
          },
          {
            "id": "1",
            "text": "A alone, with utility 4.90."
          },
          {
            "id": "2",
            "text": "A + B, with utility 8.10."
          },
          {
            "id": "3",
            "text": "A + C, with utility 8.00."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What does this case show about selecting features one at a time by highest utility?",
        "options": [
          {
            "id": "0",
            "text": "It can miss the best feasible combination."
          },
          {
            "id": "1",
            "text": "It always finds the optimum when features are independent."
          },
          {
            "id": "2",
            "text": "It proves that stakeholder weights should be removed."
          },
          {
            "id": "3",
            "text": "It proves that the development budget is unnecessary."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "List the feasible combinations. A high individual score is not the same as the highest total release utility."
  },
  {
    "id": "commitment-deadline",
    "topic": "Lab 3 · Commitment lifecycle",
    "scenario": "A submission commitment needs both offer acceptance and escrow funding. Acceptance occurs on Day 2 and funding on Day 5. The creator then has three days to submit. Submission occurs on Day 9. The contract includes the deadline day.",
    "parts": [
      {
        "prompt": "What are the activation day, deadline and final state?",
        "options": [
          {
            "id": "0",
            "text": "Day 5, Day 8, VIOLATED."
          },
          {
            "id": "1",
            "text": "Day 2, Day 5, FULFILLED."
          },
          {
            "id": "2",
            "text": "Day 5, Day 9, FULFILLED."
          },
          {
            "id": "3",
            "text": "Day 2, Day 8, ACTIVE."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "How should the monitor handle the late submission?",
        "options": [
          {
            "id": "0",
            "text": "Record the submission while keeping the deadline violation visible."
          },
          {
            "id": "1",
            "text": "Erase the violation because the file eventually arrived."
          },
          {
            "id": "2",
            "text": "Move the activation day to Day 9."
          },
          {
            "id": "3",
            "text": "Mark it fulfilled because all events are present in the log."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "All triggers must occur before activation. Add the permitted duration to the latest trigger day."
  },
  {
    "id": "commitment-evidence",
    "topic": "Lab 3 · Offers and event evidence",
    "scenario": "An offer has already been accepted. The brand later sends WithdrawOffer. Separately, the payout deadline is Day 8. PayoutRequested occurs on Day 6 and PayoutSettled on Day 9. The required outcome is settled payment.",
    "parts": [
      {
        "prompt": "What is the payout commitment state after Day 9?",
        "options": [
          {
            "id": "0",
            "text": "VIOLATED: the required settlement occurred after Day 8."
          },
          {
            "id": "1",
            "text": "FULFILLED: requesting payment on Day 6 was enough."
          },
          {
            "id": "2",
            "text": "CONDITIONAL: settlement never activates a commitment."
          },
          {
            "id": "3",
            "text": "CANCELLED: withdrawing the accepted offer erased all obligations."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What should WithdrawOffer do to the accepted agreement?",
        "options": [
          {
            "id": "0",
            "text": "It cannot silently cancel the accepted agreement or its obligations."
          },
          {
            "id": "1",
            "text": "It cancels every commitment immediately."
          },
          {
            "id": "2",
            "text": "It changes the payout deadline to Day 9."
          },
          {
            "id": "3",
            "text": "It makes PayoutRequested equivalent to PayoutSettled."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Check the exact required outcome. The lifecycle of an unaccepted offer is different from an accepted agreement."
  },
  {
    "id": "repair-regression",
    "topic": "Lab 4 · Feedback-driven repair",
    "scenario": "An intelligent repair agent has a maximum of three patches. Its first patch compiles. It fixes the newly reported defect, but one previously passing regression test now fails.",
    "parts": [
      {
        "prompt": "What should the agent do next?",
        "options": [
          {
            "id": "0",
            "text": "Use the failing regression result to request another patch, within the remaining budget."
          },
          {
            "id": "1",
            "text": "Accept the patch because compilation succeeded."
          },
          {
            "id": "2",
            "text": "Accept the patch because the newly reported defect was fixed."
          },
          {
            "id": "3",
            "text": "Retry indefinitely until the model agrees with itself."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What should the next repair request contain?",
        "options": [
          {
            "id": "0",
            "text": "The relevant source, required behavior and actual compiler/test failure details."
          },
          {
            "id": "1",
            "text": "Only the instruction: make the code better."
          },
          {
            "id": "2",
            "text": "Only the count of model tokens used."
          },
          {
            "id": "3",
            "text": "The model confidence, without the failing input or expected result."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "The repair must satisfy existing behavior as well as the reported defect. Feedback must explain the actual failure."
  },
  {
    "id": "repair-comparison",
    "topic": "Lab 4 · Measuring repair agents",
    "scenario": "Four identical cases are evaluated with each agent using the same coding model. The feedback-driven agent uses 1, 3, 2 and 3 patches and succeeds on two cases. The reactive agent uses one patch per case and also succeeds on two.",
    "parts": [
      {
        "prompt": "What are the feedback-driven success rate and mean patches per case?",
        "options": [
          {
            "id": "0",
            "text": "50% and 2.25 patches."
          },
          {
            "id": "1",
            "text": "75% and 2.25 patches."
          },
          {
            "id": "2",
            "text": "50% and 4.50 patches."
          },
          {
            "id": "3",
            "text": "25% and 3.00 patches."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Which conclusion is supported by these measurements?",
        "options": [
          {
            "id": "0",
            "text": "Both solved two of four cases; the feedback-driven agent used more patches on average."
          },
          {
            "id": "1",
            "text": "The feedback-driven agent is more accurate because it used more attempts."
          },
          {
            "id": "2",
            "text": "The two agents have equal execution time because success rates match."
          },
          {
            "id": "3",
            "text": "Three attempts guarantee a correct repair."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Include all four cases in the denominator. More attempts are a cost measurement, not evidence of additional successful repairs."
  },
  {
    "id": "sensor-age",
    "topic": "Lab 5 · Delayed sensor data",
    "scenario": "At now=130, node-01 has packet A: measured_at=95, received_at=100, temperature=33. Packet B was measured at 80 and received at 129, temperature=25. Both packets are valid. stale_after=30 and high_threshold=32. node-02 has no valid packet.",
    "parts": [
      {
        "prompt": "What should node-01 display?",
        "options": [
          {
            "id": "0",
            "text": "STALE, temperature 33, measured_at 95, age 35."
          },
          {
            "id": "1",
            "text": "NORMAL, temperature 25, measured_at 80, age 1."
          },
          {
            "id": "2",
            "text": "HIGH, temperature 33, measured_at 95, age 30."
          },
          {
            "id": "3",
            "text": "MISSING, with every other field None."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What should node-02 return?",
        "options": [
          {
            "id": "0",
            "text": "MISSING, with temperature, measured_at and age all None."
          },
          {
            "id": "1",
            "text": "Omit node-02 from the output."
          },
          {
            "id": "2",
            "text": "Copy node-01 until a packet arrives."
          },
          {
            "id": "3",
            "text": "NORMAL with temperature zero."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Choose by measurement time and calculate age from that time. STALE takes priority over HIGH; registered sensors must remain in the output."
  },
  {
    "id": "sensor-ties",
    "topic": "Lab 5 · Deterministic packet selection",
    "scenario": "At now=100, valid packets for one sensor appear in this order: (measured=90, received=95, temperature=31), (90,96,34), (90,96,35). A fourth packet is (99,101,26). stale_after=30 and high_threshold=32.",
    "parts": [
      {
        "prompt": "Which output follows the lab contract?",
        "options": [
          {
            "id": "0",
            "text": "HIGH, temperature 35, measured_at 90, age 10."
          },
          {
            "id": "1",
            "text": "NORMAL, temperature 26, measured_at 99, age 1."
          },
          {
            "id": "2",
            "text": "HIGH, temperature 34, measured_at 90, age 10."
          },
          {
            "id": "3",
            "text": "NORMAL, temperature 31, measured_at 90, age 5."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "A fifth packet contains temperature=True and otherwise valid fields. What happens?",
        "options": [
          {
            "id": "0",
            "text": "Ignore it: Boolean values are invalid even though bool is a Python int subclass."
          },
          {
            "id": "1",
            "text": "Accept it as a temperature of 1 degree."
          },
          {
            "id": "2",
            "text": "Accept it only if it arrived last."
          },
          {
            "id": "3",
            "text": "Convert it to the string True and keep it."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Future arrivals are unavailable. Resolve equal measurement times by receipt time, then later input position. Check the accepted numeric types explicitly."
  },
  {
    "id": "generation-consistency",
    "topic": "Lab 5 · Correctness and consistency",
    "scenario": "Two fresh model calls independently generate identical source files A1 and A2. Both fail the same stale-boundary case. Each unchanged file is then executed ten times and produces identical outputs each time.",
    "parts": [
      {
        "prompt": "How many independent code generations were observed?",
        "options": [
          {
            "id": "0",
            "text": "Two."
          },
          {
            "id": "1",
            "text": "Twenty."
          },
          {
            "id": "2",
            "text": "Twenty-two."
          },
          {
            "id": "3",
            "text": "One, because the source files are identical."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What does the repeatable agreement establish?",
        "options": [
          {
            "id": "0",
            "text": "Stable behavior on these inputs, while the shared boundary failure still shows incorrectness."
          },
          {
            "id": "1",
            "text": "Correctness, because independent responses agree."
          },
          {
            "id": "2",
            "text": "That the stale-boundary test must be wrong."
          },
          {
            "id": "3",
            "text": "That the model was trained twenty times."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Generating source and executing existing source are different operations. Expected behavior comes from the specification."
  },
  {
    "id": "laplacian-isolation",
    "topic": "Lab 6 · Laplacian and isolated nodes",
    "scenario": "Use all four nodes in this undirected design: classes C1 and C2, responsibilities R1 and R2. Edges are C1–R1 and C2–R1. R2 is isolated. The Laplacian is L=D−A.",
    "parts": [
      {
        "prompt": "What are trace(L) and the number of zero eigenvalues?",
        "options": [
          {
            "id": "0",
            "text": "4 and 2."
          },
          {
            "id": "1",
            "text": "2 and 1."
          },
          {
            "id": "2",
            "text": "4 and 1."
          },
          {
            "id": "3",
            "text": "0 and 4."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Why must R2 remain in the matrix?",
        "options": [
          {
            "id": "0",
            "text": "Dropping it hides an uncovered responsibility and changes the component count."
          },
          {
            "id": "1",
            "text": "An isolated node creates a negative Laplacian eigenvalue."
          },
          {
            "id": "2",
            "text": "Dropping it preserves every verification result."
          },
          {
            "id": "3",
            "text": "Every responsibility must be connected to every class."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "The trace is the sum of degrees. Count the connected three-node group and the isolated responsibility separately."
  },
  {
    "id": "ownership-trap",
    "topic": "Lab 6 · Compatibility and required owners",
    "scenario": "A design covers all six responsibilities, has three connected components and no cross-module edges. TechnicianScheduler must own Assign technician, but that edge is missing. Another class in the same module covers the responsibility. The learned compatibility model ranks that other class highest.",
    "parts": [
      {
        "prompt": "Does this design satisfy the stated contract?",
        "options": [
          {
            "id": "0",
            "text": "No. A required owner is missing despite full coverage and the expected component count."
          },
          {
            "id": "1",
            "text": "Yes. Three components prove all ownership requirements."
          },
          {
            "id": "2",
            "text": "Yes. Any class in the module may replace a required owner."
          },
          {
            "id": "3",
            "text": "Yes. The learned ranking overrides the written owner requirement."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Which additional check identifies this defect?",
        "options": [
          {
            "id": "0",
            "text": "Check every required (owner, responsibility) pair against the assigned edges."
          },
          {
            "id": "1",
            "text": "Count the zero eigenvalues again using a larger tolerance."
          },
          {
            "id": "2",
            "text": "Train for more epochs until the graph has one component."
          },
          {
            "id": "3",
            "text": "Keep only the highest compatibility score for each responsibility."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Coverage, connectivity, compatibility and required ownership answer different questions."
  },
  {
    "id": "module-boundary",
    "topic": "Lab 6 · Module boundaries",
    "scenario": "An undirected design has three connected components, one for each module. You add one class–responsibility edge between two different modules. All original edges remain.",
    "parts": [
      {
        "prompt": "What changes immediately?",
        "options": [
          {
            "id": "0",
            "text": "Components decrease to two and boundary violations increase by one."
          },
          {
            "id": "1",
            "text": "Components increase to four and boundary violations stay zero."
          },
          {
            "id": "2",
            "text": "Components stay three and coverage must decrease."
          },
          {
            "id": "3",
            "text": "The Laplacian gains a negative eigenvalue."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Does the extra connectivity prove that the design improved?",
        "options": [
          {
            "id": "0",
            "text": "No. It joins modules that the contract requires to remain separate."
          },
          {
            "id": "1",
            "text": "Yes. Fewer zero eigenvalues always mean better software."
          },
          {
            "id": "2",
            "text": "Yes. Any additional edge improves responsibility ownership."
          },
          {
            "id": "3",
            "text": "Yes. A connected graph proves runtime correctness."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "One edge between two components joins them. The design contract may require separation rather than a single connected component."
  },
  {
    "id": "delivery-trace",
    "topic": "Labs 7 + 8 · Delivery-event reasoning",
    "scenario": "Stop A requires packages P and Q. Start with clock=0, no arrival and no completed packages. Process the events below. New events with timestamps older than the current clock are rejected. A repeated completed package is a duplicate and leaves the clock unchanged.",
    "parts": [
      {
        "prompt": "What is the final state?",
        "options": [
          {
            "id": "0",
            "text": "cursor=0, completed=[P], attempts[Q]=1, clock=125, outcome=rejected."
          },
          {
            "id": "1",
            "text": "cursor=1, completed=[P,Q], attempts[Q]=1, clock=124, outcome=accepted."
          },
          {
            "id": "2",
            "text": "cursor=0, completed=[P], attempts[Q]=0, clock=120, outcome=duplicate."
          },
          {
            "id": "3",
            "text": "cursor=1, completed=[P,P,Q], attempts[Q]=1, clock=125, outcome=accepted."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What happens immediately after event 3?",
        "options": [
          {
            "id": "0",
            "text": "It returns duplicate and the clock remains 2."
          },
          {
            "id": "1",
            "text": "It returns accepted and the clock becomes 3."
          },
          {
            "id": "2",
            "text": "It completes Q because P was already delivered."
          },
          {
            "id": "3",
            "text": "It moves to the next stop because two confirmations arrived."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Track package identity separately from message identity. DELAY adds seconds; the final new delivery is stale.",
    "code": "1 ARRIVE A at=1\n2 DELIVERED A/P at=2, id=first\n3 DELIVERED A/P at=3, id=retry\n4 DELIVERY_ATTEMPTED A/Q at=4\n5 DELAY A at=5, delay_seconds=120\n6 DELIVERED A/Q at=124"
  },
  {
    "id": "delivery-late-retry",
    "topic": "Labs 7 + 8 · Retrying a completed stop",
    "scenario": "Package P at Stop A is already completed. The vehicle has advanced to Stop B and its clock is 100. A DELIVERED confirmation for the same valid A/P pair arrives with a new event ID and timestamp 20. Use this lab’s handler contract.",
    "parts": [
      {
        "prompt": "How should the handler classify the confirmation?",
        "options": [
          {
            "id": "0",
            "text": "duplicate; record the new message ID and preserve clock, ledger and stop progress."
          },
          {
            "id": "1",
            "text": "rejected solely because timestamp 20 is older than 100."
          },
          {
            "id": "2",
            "text": "accepted; move the clock back to 20."
          },
          {
            "id": "3",
            "text": "accepted; append P again because the message ID is new."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Which check order implements that contract?",
        "options": [
          {
            "id": "0",
            "text": "Recognize a valid already-completed package before checking time and current stop for new work."
          },
          {
            "id": "1",
            "text": "Reject every event for a previous stop before looking at package identity."
          },
          {
            "id": "2",
            "text": "Check only the event ID; package identity is unnecessary."
          },
          {
            "id": "3",
            "text": "Remove completed packages from the mission so retries become unknown."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "This event describes work already completed. It must not be processed as a new delivery."
  },
  {
    "id": "concurrent-updates",
    "topic": "Labs 7 + 8 · Transactions and concurrency",
    "scenario": "Two requests with different message IDs confirm the same package at the same time. Without a transaction, both can read a state where that package is pending. The lab backend uses BEGIN IMMEDIATE and updates the mission state and saved response in one transaction.",
    "parts": [
      {
        "prompt": "What should the package ledger contain after both requests?",
        "options": [
          {
            "id": "0",
            "text": "One completion for the package; the second semantic confirmation is a duplicate."
          },
          {
            "id": "1",
            "text": "Two completions because there are two message IDs."
          },
          {
            "id": "2",
            "text": "No completion because concurrent requests must both fail."
          },
          {
            "id": "3",
            "text": "One completion only if the driver disables retries."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What role does the transaction play?",
        "options": [
          {
            "id": "0",
            "text": "It serializes the read–modify–write operations so the second request sees committed progress."
          },
          {
            "id": "1",
            "text": "It makes package identity checks unnecessary."
          },
          {
            "id": "2",
            "text": "It prevents the Python process from ever stopping."
          },
          {
            "id": "3",
            "text": "It proves that every possible application requirement is satisfied."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "A unique message ID alone does not make two messages different deliveries. The transaction and handler checks solve different parts of the problem."
  },
  {
    "id": "http-idempotency",
    "topic": "Labs 7 + 8 · HTTP idempotency",
    "scenario": "The server accepts event ID X for package P and saves its response. Request 2 repeats exactly the same payload and ID X. Request 3 uses ID X but changes the package to Q. Q is otherwise valid for the stop.",
    "parts": [
      {
        "prompt": "What should Requests 2 and 3 receive?",
        "options": [
          {
            "id": "0",
            "text": "The saved response for Request 2; HTTP 409 for Request 3."
          },
          {
            "id": "1",
            "text": "A second completion of P; HTTP 200 for Request 3."
          },
          {
            "id": "2",
            "text": "HTTP 409 for both because IDs cannot be retried."
          },
          {
            "id": "3",
            "text": "A new response for Request 2; the old response for Q."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Why reject the changed payload?",
        "options": [
          {
            "id": "0",
            "text": "A request identifier must refer to one consistent operation."
          },
          {
            "id": "1",
            "text": "Package Q is always invalid after package P is delivered."
          },
          {
            "id": "2",
            "text": "SQLite does not allow two different package IDs."
          },
          {
            "id": "3",
            "text": "Every HTTP retry should move the mission to the next stop."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "An exact transport retry reuses its saved response. Reusing its ID for different content is a conflict."
  },
  {
    "id": "quality-oracle",
    "topic": "Labs 7 + 8 · Model evaluation",
    "scenario": "A held-out test set contains 90 High, 9 Medium and 1 Low route labels. A classifier predicts High for every route. Use zero F1 for a class with no correct positive predictions. The model predicts route quality, rather than package-accounting correctness.",
    "parts": [
      {
        "prompt": "What are accuracy, macro-F1 and Low-class recall?",
        "options": [
          {
            "id": "0",
            "text": "90%, approximately 0.316, and 0%."
          },
          {
            "id": "1",
            "text": "90%, 0.900, and 90%."
          },
          {
            "id": "2",
            "text": "10%, approximately 0.316, and 100%."
          },
          {
            "id": "3",
            "text": "100%, 1.000, and 0%."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "What can this model establish about duplicate-delivery handling?",
        "options": [
          {
            "id": "0",
            "text": "Nothing conclusive; that requirement needs explicit event and service checks."
          },
          {
            "id": "1",
            "text": "A High prediction proves duplicates are counted once."
          },
          {
            "id": "2",
            "text": "90% accuracy means 90% of API transactions are correct."
          },
          {
            "id": "3",
            "text": "A disjoint train/test split proves the service survives restarts."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Compute F1 separately for all three classes before averaging. Route labels and software behavior are different evaluation targets."
  },
  {
    "id": "mutation-comparison",
    "topic": "Labs 7 + 8 · Comparing test suites",
    "scenario": "Your four input scenarios expose faults {retry, attempt, arrival, unknown}. Four generated scenarios expose those four plus {early, stale, delay}. Neither suite exposes wrong_stop. Your suite sends 12 events; the generated suite sends 32.",
    "parts": [
      {
        "prompt": "How many distinct faulty variants are exposed by combining both suites?",
        "options": [
          {
            "id": "0",
            "text": "Seven of eight."
          },
          {
            "id": "1",
            "text": "Eight of eight."
          },
          {
            "id": "2",
            "text": "Eleven of eight."
          },
          {
            "id": "3",
            "text": "Four of eight."
          }
        ],
        "answer": "0"
      },
      {
        "prompt": "Which comparison is justified?",
        "options": [
          {
            "id": "0",
            "text": "The generated inputs expose more faults here, but equal scenario counts do not mean equal event or execution cost."
          },
          {
            "id": "1",
            "text": "The generated suite is more efficient because both have four scenarios."
          },
          {
            "id": "2",
            "text": "The manual suite adds four faults that the generated suite missed."
          },
          {
            "id": "3",
            "text": "Seven detected faults prove the unmodified service has no remaining defects."
          }
        ],
        "answer": "0"
      }
    ],
    "hint": "Take the union of detected fault sets, rather than adding overlapping counts. Report both scenario and event budgets."
  }
];
