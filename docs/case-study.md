# Engineering case study

## Problem

A small digital-product workflow needed to coordinate spreadsheet design, presentation, quality checks and human approval. The owner wanted to track progress and send feedback through one management surface while specialists worked in separate sessions.

## Decisions and evidence

- **Store task state outside chat.** A Google Sheets queue held deadlines, status, handoffs and approvals. The first planning-template pilot recorded nine transitions from assignment to delivery. Its owner marked the pilot as approved.
- **Give quality control an explicit return path.** A pilot found a real date-boundary defect. A payment with a time component appeared in the list and was missed by a counter. On the same test data, the corrected calendar-day comparison raised the count from four to five.
- **Reserve before delivery.** A later pilot used a local journal to record a stage before dispatching it. A fresh process found the existing reservation on retry and avoided a second dispatch. The dispatcher read completion records for all three roles. Scheduled execution of that entire cross-chat path remained unverified.

## Contribution

The owner set the autonomy requirements, chose Google Sheets as the management surface, requested a test with a revision loop, initiated the trial with separate chats, and gave feedback on the outcomes. Codex contributed architecture proposals, implementation and test execution. Results refer to the specific pilots described here. Time savings, reliability rates and external adoption were outside their measurement scope.

The public demo reproduces the workflow mechanics with deterministic roles and a synthetic supply order. Its tests assert the output, the approval gate, and recovery across separate Node.js processes. [Run the demo](../README.md)
