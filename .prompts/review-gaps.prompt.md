## Task

Review the Nyange mobile knowledge base (`docs/core/`) against the backend source documentation (`/Users/geof/repos/nyange/docs`) to discover user access flows, operations, and lifecycle events that are **missing from the core docs** but are either **explicit in the source** or **necessarily implicit** for a functional end-to-end mobile app. Write findings to `docs/core/findings-gaps.md`.

## Context

The core docs are a mobile-app-ready extraction from the backend docs. They cover domain entities, business rules, auth lifecycle, 17 workflows, full API surface, 22 operations, a 48-screen inventory, actor flow maps, and a completeness sweep. The sweep already found gaps — those are in `06-completeness-sweep.md` under "Identified Gaps." Your job is to find what the sweep **did not catch**.

## What to look for (in order of priority)

### 1. Full end-to-end user journeys that are missing screens

The source docs describe multi-step operational procedures. Map every step to a screen. If a step has no corresponding screen in the 48-screen inventory (`05-screens-states-transitions.md`), flag it. Example:

> **Source:** `staff-onboarding-runbook.yml` defines a 6-step onboarding process: (1) ensure Cognito account exists, (2) user performs first sign-in, (3) resolve users.id via `GET /users/lookup`, (4) grant exact policies, (5) complete delivery-agent eligibility, (6) verify effective access.
>
> **Core docs coverage:** Step 2 is covered (first-login provisioning). Step 4 is partially covered (Grant Permission screen #47). Steps 1, 3, 5, and 6 have no screens. Step 1 is out-of-app, but steps 3, 5, and 6 are in-app operations with API endpoints (`GET /users/lookup`, delivery_agent_profiles creation, `GET /authorization/effective-permissions`) that have no mobile screen.
>
> **Gap:** No "Staff Onboarding" flow screen, no "User Lookup" screen, no "Delivery Agent Eligibility Setup" screen, no "Verify Effective Access" screen. The Permission Manager actor has a Grant Permission screen but no onboarding workflow that strings lookup → grant → eligibility → verify together.

### 2. Actor types with incomplete screen coverage

For each actor type listed in `02-access-and-workflows.md` §3.2 (Customer, Outlet Operator, Delivery Agent, Cash Supervisor, Catalog Administrator, Outlet Administrator, Permission Administrator), trace every "can" and "typical grant" to a screen. If a capability has an API endpoint but no screen, flag it.

### 3. Cross-cutting flows that span multiple actors

Some operations require sequential actions by different actors (e.g., customer places order → operator claims → operator marks ready → agent picks up → agent delivers → agent submits cash → supervisor accepts cash). Check that every handoff point has:
- A screen for the triggering actor to initiate the handoff
- A screen for the receiving actor to see the handoff result
- Notification/Push behavior specified for the receiving actor

### 4. Administrative and operational setup flows

The system has no roles — all access is Cedar grants. This means:
- Outlet creation flow: who creates outlets? What grants does the creator need? What screens?
- Staff lifecycle: onboarding → permission changes → offboarding/removal
- Outlet status lifecycle: activation, suspension, closure with blockers checklist
- Catalog management: vendor/product/price lifecycle

### 5. Error recovery and edge-case flows

For each workflow, check whether the core docs specify what happens when:
- A user's token expires mid-operation
- An idempotency key replay is detected
- A concurrent modification conflict occurs (409/version mismatch)
- Network is unavailable (offline behavior)
- An operation that requires multi-step confirmation is abandoned halfway

### 6. Implicit flows the source docs don't describe but mobile needs

This section is **self-contained** — each pattern below can be investigated independently without having completed sections 1–5. Some flows won't be in the source docs at all; they're mobile-implementation necessities or gaps implied by how the business actually operates. For each pattern, consult the listed source files directly and check the 48-screen inventory (`05-screens-states-transitions.md`) for coverage. It is OK to re-find gaps already noted in `06-completeness-sweep.md` — surface them here with full detail rather than a cross-reference.

**A. App infrastructure flows**
- App launch → splash → auth gate → actor detection → first-screen routing per actor type
- Deep link resolution from push notifications to target screens
- Session expiry mid-session: detection, token refresh or re-auth, preserving in-progress work
- Background/foreground transitions: data staleness detection, auto-refresh policy, unsaved form state
- Multi-outlet user switching when a user holds grants on more than one outlet

**B. First-run and onboarding flows**
- Profile completion after auto-provisioning: the user has a bare account (no display_name, phone unverified if not from Cognito). Is there a mandatory profile screen before the home screen?
- Notification permission priming: rationale screen before the OS push-notification dialog
- First-run empty states per actor: what does a new customer see with zero orders? A new operator with an empty pending pool? A new agent with no tasks?
- Actor-type discovery: after first login a user has only self-service grants. How do they learn they need additional grants? Is there an "insufficient permissions" landing screen?

**C. Operational flows implied by the physical business**

These arise from the gas cylinder distribution domain — the source docs describe backend state transitions but the mobile app must bridge the physical world:

- **Stock visibility during ordering:** a customer browsing products sees catalog-level data (vendor, size, price). They cannot see per-outlet stock levels. Before placing an order, do they select an outlet first? Is outlet selection a screen? Does the app show "available at X outlets near you"?
- **Delivery agent in-progress state:** an agent may self-assign multiple tasks across a shift. Between pickup and delivery, what do they see? A running task list? A map view? Collected cash total? Collected empties count? The source has individual task endpoints but no "agent shift summary" or "my active route" concept.
- **Empty cylinder collection tracking:** agents collect empties on delivery. The Reconciliation screen exists for end-of-route, but what does the agent see mid-route? A per-task empty count? A running tally? Is there a "record empty collected" step at the customer's door?
- **Proof of delivery / customer confirmation:** the source describes COD cash collection but is silent on customer acknowledgement. Is there a signature capture, a confirmation code, or a simple "customer confirmed" toggle? This is a mobile-only concern the backend may not model.
- **Cylinder swap verification:** when a customer returns an empty for a full, does the agent verify the empty's size and condition in the app? The source models swaps as transaction details but the app needs a verification step.
- **Cash handling mid-route:** agents collect cash from multiple COD deliveries. Between deliveries, do they see a running cash balance? Is there a "cash collected so far" widget? The Cash Report screen is end-of-shift — what about mid-shift awareness?

**D. Cross-actor cascade and conflict flows**

- **Order cancellation after claim:** customer cancels → claim released → stock unreserved. What does the operator see? A notification? A "cancelled" badge on the claimed order? An auto-refresh of the pool?
- **Concurrent claim conflict:** two operators at the same outlet claim the same order. The second sees a conflict (409). What's the mobile UX — auto-refresh the pool, show a toast, or surface the conflict inline?
- **Walk-in sale vs online order stock competition:** an operator records a walk-in sale that consumes stock an online order reservation needs. The system reserves atomically, but does the operator see a warning that stock is reserved? Does the walk-in sale screen show "available (unreserved)" vs "total" stock?
- **Delivery failure cascading:** agent fails delivery → order status changes → claim may release → customer notified. Trace every actor's screen update.
- **Cash report lifecycle beyond accept:** the source has "accept" but what about rejection or dispute? If a supervisor rejects a cash report, what does the agent see? A "report rejected — resubmit" screen?
- **Notification → action bridging:** when a push notification arrives (e.g., "Order #123 ready for pickup"), does tapping it deep-link to the task detail screen? Is the notification payload rich enough to route without an extra API call?

**E. Offline and degraded-mode flows**

- **Offline catalog browsing:** can a customer browse products and build a cart without connectivity? If so, what happens on submit — queued request, conflict detection, or "go online to place order"?
- **Offline delivery completion:** an agent delivers in a poor-coverage area. Can they mark delivery complete offline? Queue the request? What if the idempotency key replay fails?
- **Stale data indicators:** how does the app communicate that displayed data may be stale? A "last updated" timestamp? A pull-to-refresh affordance? Auto-polling?

**F. Implicit constraints the app must enforce**

- **"Claim entire orders only":** the source says operators claim entire orders. Can the app allow partial claiming? If not, the claim UI must enforce all-or-nothing and explain why.
- **Single assignment assumption:** can two agents be assigned to the same delivery task? The source implies one agent per task. The app should prevent or warn about double-assignment.
- **COD-only in MVP:** no digital payment. The app must not show payment method selection screens. But should it communicate "cash on delivery" to the customer? Where?
- **Stock tracked by count, not serial:** the app shows "12KG — 5 full, 3 empty" not individual cylinder IDs. Every stock display must use aggregate counts — this constrains inventory screen design.

## Source files to consult

The entire tree at `/Users/geof/repos/nyange/docs/` is in scope. These are starting points — do not limit investigation to this list:

- `00-start-here/` — system context, glossary, architecture decisions
- `01-business/` — domain model, business rules, global invariants, tenant/user model
- `02-engineering/` — engineering standards, idempotency, error handling conventions
- `03-platform/` — Cognito auth, authorization action catalog, push notifications, platform constraints
- `04-modules/` — every module: orders, fulfillment, inventory, payments-cash, catalog, identity-access, notifications, outlets. Each module has `openapi.yml`, `domain/`, `workflows/`, `authorization-matrix.yml`, and `module-spec.md`
- `manifest.yml` — module inventory and dependencies

**Coverage requirement:** findings must span all business operations — ordering, claiming, fulfillment, delivery, cash handling, inventory, catalog management, outlet management, user/staff lifecycle, permissions administration, and notifications. Do not focus narrowly on authentication or identity. Every module in `04-modules/` is a candidate for gaps.

## Output format

Write to `docs/core/findings-gaps.md`. For each finding use this template:

```
### GAP-XX: [short title]

**Source:** [file path and line/section in /Users/geof/repos/nyange/docs]

**What the source describes:** [the flow/operation/capability]

**What core docs cover:** [what exists and what's missing]

**Mobile impact:** [what screens, states, or flows are missing; what a mobile user can't do today]

**Recommended fix:** [concrete actions to close the gap — specific screens to add, flows to document, states to define, API endpoints to surface. Reference existing SSDL patterns or screen templates where applicable. If the fix requires backend changes, specify what endpoint or contract is needed.]

**Priority:** HIGH | MEDIUM | LOW
```

Group findings by actor or theme. At the top, add a summary table of all gaps with priorities and a one-line fix summary per gap.

Where a fix spans multiple screens, describe the full flow: entry screen → intermediate screens → exit screen, with the key state transitions and API calls at each step.

## Guardrails

- Each gap can be investigated independently — you don't need to complete sections 1–5 first. Consult the listed source files directly.
- Re-finding gaps already in `06-completeness-sweep.md` is fine. Document them fully here rather than cross-referencing.
- Distinguish between "this is missing but the API supports it" (implementation gap) and "this is missing and the API doesn't support it either" (specification gap).
- For flows the source docs don't describe, mark as `[INFERRED — no source]`.
- Be specific about which screens are missing, not vague ("needs more work").
- The backend docs are the **source of truth**. If core docs contradict them, flag the contradiction.
