# AI Workforce OS

A runnable portfolio demo of a workflow for assigning tasks to AI roles, checking their results, and handing a specific revision to a human reviewer. The example uses a synthetic supply order. The workflow engine runs locally in Node.js with deterministic role adapters.

## Run the demo

Requires Node.js 22+ and a local filesystem that supports hard links, such as NTFS or ext4. Run from the repository root.

```sh
node demo.mjs run
node demo.mjs approve --revision 2
node --test
```

Revision 1 omits an item with an unknown price. QA compares the output with the original input and returns the revision. Revision 2 reaches `awaiting-approval` with **3 items to order, a known subtotal of $12.75, and 1 item without a price**. The second command records approval of that exact revision. Subsequent runs report the same approval.

### Recover from an interruption

Use a fresh state directory for each experiment.

```sh
node demo.mjs run --state .demo-state-recovery --interrupt after-receipt
node demo.mjs run --state .demo-state-recovery
```

The first command saves the design result and stops before recording completion. The second process reads the saved result, records completion, and continues. It reports `Recovered r1-design from its saved receipt`.

Use `--interrupt after-reservation` with a different fresh directory to see the unresolved case. The next run reports `needs-reconciliation` and avoids a second dispatch. A reservation alone cannot establish whether a real external service received the request.

## Architecture

| Layer | Responsibility |
|---|---|
| Dispatcher | Advances one task revision through design, layout and QA |
| Role adapters | Calculate figures, format a summary and check the result against the input |
| File journal | Stores the input, dispatch reservations, receipts and completion records |
| Human decision | Records approval of the QA-passed revision |

[Workflow and recovery diagrams](docs/architecture.md) · [Engineering case study](docs/case-study.md)

The local demo runs one task per state directory and uses simulated agents. The original pilot used Codex sessions, Google Sheets and Google Drive. Its scheduled cross-chat production loop remained unverified. The demo illustrates handoff, revision and restart behavior on one machine.
