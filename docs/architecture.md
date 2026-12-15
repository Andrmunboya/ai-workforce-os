# Architecture

## Task lifecycle

```mermaid
flowchart TD
    Input["Synthetic supply order"] --> Dispatcher["Dispatcher"]
    Dispatcher --> Design["Design: calculate pending items"]
    Design --> Layout["Layout: build summary"]
    Layout --> QA{"QA: compare with source"}
    QA -->|"Return with findings"| Revision["Increment revision"]
    Revision --> Design
    QA -->|"Pass"| Candidate["Candidate awaits approval"]
    Candidate -->|"Human approves matching revision"| Approved["Approved"]
    Dispatcher -.-> Journal[("Local file journal")]
    Candidate -.-> Journal
    Approved -.-> Journal
```

The dispatcher keeps the source rows fixed during a run. Every revision gets separate stage records. QA evaluates the numbers and the displayed summary. An explicit approval records the revision that passed QA.

## Recovery between dispatch and completion

```mermaid
sequenceDiagram
    participant A as First process
    participant J as File journal
    participant W as Role adapter
    participant B as Restarted process
    A->>J: Publish dispatch reservation
    A->>W: Run role
    W-->>A: Return result
    A->>J: Save receipt with reservation token
    Note over A,J: Simulated interruption
    B->>J: Load reservation and receipt
    alt Receipt matches reservation
        B->>J: Record completion
        B->>W: Advance to next role
    else Reservation exists without receipt
        B->>J: Leave reservation for reconciliation
    end
```

The journal uses an atomic create-only publication of each whole file. State paths are scoped to a run directory. Role records use the revision and role as their key, with a unique reservation token to match the receipt. The demo uses one local filesystem and models interrupted processes. Storage loss, multi-host operation and exactly-once execution by an external provider are outside its scope.
