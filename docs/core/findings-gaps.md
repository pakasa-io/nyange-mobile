# Gap Analysis — Nyange Mobile

> Generated 2026-06-09 from cross-referencing `docs/core/` against `/Users/geof/repos/nyange/docs/`.
> Coverage: all 8 modules, all 48 screens, all ~45 API endpoints, 6-step staff onboarding, 9 operational recipes.

## Summary

| GAP | Title | Domain | Priority |
|---|---|---|---|
| GAP-01 | Staff onboarding is disconnected screens, not a documented end-to-end flow | Identity / Staff | HIGH |
| GAP-02 | Delivery agent eligibility setup has no API and no screen | Identity / Fulfillment | HIGH |
| GAP-03 | Staff offboarding / removal flow has no screens | Identity / Staff | HIGH |
| GAP-04 | Outlet status lifecycle user journey undocumented | Outlets / Admin | MEDIUM |
| GAP-05 | Cash report rejection / dispute flow missing | Cash | MEDIUM |
| GAP-06 | Catalog size reference data has no admin screen | Catalog | MEDIUM |
| GAP-07 | Multi-outlet user switching flow undocumented | Cross-cutting | MEDIUM |
| GAP-08 | First-login actor-type discovery and empty states | Onboarding | MEDIUM |
| GAP-09 | Delivery agent mid-route state (running task list, cash tally, empties count) | Fulfillment | MEDIUM |
| GAP-10 | Cross-actor notification → screen bridging undocumented | Cross-cutting | MEDIUM |
| GAP-11 | Concurrent claim conflict UX unspecified | Orders | LOW |
| GAP-12 | Offline mode strategy for delivery operations | Fulfillment / Platform | LOW |
| GAP-13 | Walk-in sale stock competition warning unspecified | Inventory / Cash | LOW |
| GAP-14 | Profile completion after auto-provisioning not mandatory | Onboarding | LOW |
| GAP-15 | Task Detail screen missing state definitions for READY_FOR_PICKUP / ASSIGNED | Fulfillment | LOW |
| GAP-16 | Reconcile Empty Returns screen missing UI state catalog; actor disagreement | Fulfillment | LOW |

---

### GAP-01: Staff onboarding is disconnected screens, not a documented end-to-end flow

**Source:** `/Users/geof/repos/nyange/docs/04-modules/identity-access/staff-onboarding-runbook.yml` (lines 33–81)

**What the source describes:** A 6-step operational onboarding process: (1) ensure Cognito account exists, (2) user performs first sign-in, (3) resolve users.id via `GET /users/lookup`, (4) grant exact policies via `POST /authorization/grants`, (5) complete delivery-agent eligibility when needed, (6) verify effective access via `GET /authorization/effective-permissions`. Steps 3–6 form a connected workflow for a permission manager.

**What core docs cover:** Individual screens exist for step 3 (User Lookup #44), step 4 (Grant Permission #47), and step 6 (Effective Permissions #48). But there is no documented user journey connecting them. The screens inventory lists them as standalone admin screens under a generic "Admin" tab, not as a "Staff Onboarding" flow. The permission manager has no documented first-screen-after-auth, no onboarding checklist, and no guidance on the order of operations.

**Mobile impact:** A permission manager opening the app for the first time sees an admin tab with Users and Permissions options but no guided flow. They must discover independently that the sequence is: lookup → grant → verify. If they grant permissions to the wrong user (wrong cognito_sub), there is no undo screen — revocation is a separate list screen (#46). The delivery agent eligibility step has no screen at all (see GAP-02).

**Recommended fix:**
1. Add a **"Staff Onboarding" wizard screen** (new screen #44b) that strings together lookup → recipe selection → grant preview → confirm → verify. This can reuse existing screens #44, #47, #48 as sub-steps.
2. Document the full flow: Permission Manager tab → Staff Onboarding → User Lookup → Select Recipe → Review Grants → Confirm → Delivery Eligibility (if needed) → Verify Access.
3. Add a **"New Staff Member" FAB** on the Permission Grants List (#46) that launches the onboarding wizard.
4. State transitions: `@idle` → `@lookup` → `@recipe_selected` → `@review` → `@submitting` → `@success` | `@error`.

**Priority:** HIGH

---

### GAP-02: Delivery agent eligibility setup has no API and no screen

**Source:** `/Users/geof/repos/nyange/docs/04-modules/identity-access/staff-onboarding-runbook.yml` (lines 65–73)

**What the source describes:** Step 5 of staff onboarding: "Complete delivery-agent eligibility when needed." This is described as "controlled operational data setup or admin repair outside the public API." The runbook states: "Create or update one delivery_agent_profiles row for the existing ACTIVE users.id with status ACTIVE." There is no API endpoint for creating or updating delivery_agent_profiles.

**What core docs cover:** The 48-screen inventory has no "Delivery Agent Eligibility" screen. The fulfillment module's authorization matrix references `delivery_agent_profiles` as a prerequisite check before assignment/pickup, but the setup path is entirely undocumented for mobile.

**Mobile impact:** A permission manager cannot complete delivery agent onboarding from the mobile app. They must use an out-of-band mechanism (database direct, admin CLI, or future API). This means a delivery agent user can receive all the right Cedar grants but still be blocked from self-assigning tasks because their `delivery_agent_profiles` row doesn't exist — and the error (`DELIVERY_AGENT_NOT_ACTIVE/409`) won't tell them why or how to fix it.

**Recommended fix:**
1. **Backend change needed:** Add `POST /delivery/agent-profiles` and `PATCH /delivery/agent-profiles/{user_id}` endpoints with `identity.delivery_agent.manage` Cedar action, or add the profile creation to the existing `POST /authorization/grants` flow as an optional side-effect.
2. Add a **"Delivery Agent Setup" screen** (new screen #47b) accessible from the Grant Permission flow when the delivery-agent recipe is selected. Shows: user identity confirmation, display_name field, phone field, ACTIVE toggle, Create/Update button.
3. If the backend change is deferred: add an error helper screen that explains `DELIVERY_AGENT_NOT_ACTIVE` to the affected agent and tells them to contact their permission manager.

**Priority:** HIGH

---

### GAP-03: Staff offboarding / removal flow has no screens

**Source:** `/Users/geof/repos/nyange/docs/04-modules/identity-access/staff-onboarding-runbook.yml` (lines 82–105)

**What the source describes:** A 2-step removal process: (1) revoke all authorization grants for the user via `DELETE /authorization/grants/{id}`, (2) for delivery agents, set `delivery_agent_profiles.status = INACTIVE` so they cannot start new assignments (in-flight tasks drain naturally).

**What core docs cover:** The Permission Grants List (#46) shows active grants with a revoke action. But there is no "Offboard Staff" flow, no batch-revoke screen, no confirmation dialog that explains the implications (in-flight tasks continue, new assignments blocked), and no post-revocation verification screen.

**Mobile impact:** A permission manager must individually revoke each grant (9+ for a typical outlet operator). There is no way to select a user and say "remove all outlet access." The delivery agent INACTIVE step has no UI at all (see GAP-02).

**Recommended fix:**
1. Add an **"Offboard Staff" action** on the User Detail Admin screen (#45) that: shows all current grants in a checklist, lets the manager select all or individual grants, confirms with a summary dialog, and calls batch revoke.
2. Add a **"Revoke All" confirmation dialog** with a summary of affected grants and a note about in-flight task drainage.
3. If delivery agent offboarding requires INACTIVE profile status, surface this as a follow-up step in the offboarding flow.

**Priority:** HIGH

---

### GAP-04: Outlet status lifecycle user journey undocumented

**Source:** `/Users/geof/repos/nyange/docs/04-modules/outlets/openapi.yml` (lines 169–246 — activate, suspend, close endpoints)

**What the source describes:** Outlets have a status lifecycle: ACTIVE ↔ SUSPENDED, ACTIVE → CLOSED. Activation, suspension, and closure each have dedicated API endpoints with business rule validations (e.g., closure blocked if outlet has pending orders or unreconciled cash).

**What core docs cover:** Screens exist: Outlets List (#36), Outlet Detail Admin (#37), Outlet Create (#38), Outlet Edit (#39). The Outlet Detail screen (#37) has "status controls" mentioned, but there is no documented user journey for: who initiates a status change, what confirmation is required, what happens to in-progress orders/claims when an outlet is suspended, or what the closure readiness checklist looks like.

**Mobile impact:** An outlet administrator attempting to close an outlet may encounter `OUTLET_CLOSURE_BLOCKED` with no guidance on which blockers remain. Suspending an outlet mid-operation could orphan claimed orders without clear UX for the operator who loses access.

**Recommended fix:**
1. Add a **"Close Outlet" confirmation flow** on screen #37: blocker checklist (pending orders count, active claims count, unreconciled cash count) with inline resolution links, then a destructive confirmation dialog.
2. Add **suspend/activate confirmation dialogs** explaining the impact: "Suspending will prevent new orders from being placed at this outlet. Existing claimed orders remain active."
3. Document the status lifecycle as a state machine in Section 11 (UI States).

**Priority:** MEDIUM

---

### GAP-05: Cash report rejection / dispute flow missing

**Source:** `/Users/geof/repos/nyange/docs/04-modules/payments-cash/openapi.yml` — only `POST /delivery/cash-reports/{id}/accept` exists; no reject endpoint

**What the source describes:** The API has an "accept" operation for cash reports but no "reject" or "dispute" operation. The cash supervisor can only accept or do nothing.

**What core docs cover:** Cash Report Accept (#30) exists. Cash Report Submitted (#28) shows the agent's submitted report. There is no "report rejected" state, no resubmission flow, and no dispute resolution screen.

**Mobile impact:** If a supervisor finds a discrepancy (e.g., agent reports 50,000 TZS but only 45,000 TZS was counted), they have no mechanism to flag it. The agent's report stays in SUBMITTED state indefinitely. The agent has no way to know there's a problem unless the supervisor contacts them outside the app.

**Recommended fix:**
1. **Backend change needed:** Add `POST /delivery/cash-reports/{id}/reject` with a required `reason` field.
2. Add a **"Reject Cash Report" screen** for supervisors: reason selector (e.g., "amount mismatch", "missing receipts", "duplicate"), free-text note, confirm button.
3. Add a **"Report Rejected" state** on the agent's Cash Report Submitted screen (#28): shows rejection reason, "Edit and Resubmit" action.
4. Add push notification: "Your cash report #CSR-xxx was rejected. Reason: amount mismatch."

**Priority:** MEDIUM

---

### GAP-06: Catalog size reference data has no admin screen

**Source:** `/Users/geof/repos/nyange/docs/04-modules/catalog/openapi.yml` (lines 12–13 — `GET /sizes`)

**What the source describes:** `GET /sizes` returns the list of cylinder size categories (6KG, 12KG, 13KG, 20KG). This is reference data used when creating products.

**What core docs cover:** Catalog admin screens exist for vendors (#40, #41) and products (#42, #43). There is no screen for managing size categories. The source implies sizes are a fixed reference list (immutable), but the API endpoint exists and could return a modifiable list if the backend evolves.

**Mobile impact:** Currently low — sizes are immutable reference data in MVP. But if sizes become manageable (add 25KG, deprecate 6KG), there is no admin screen. The product creation/edit screens (#42, #43) presumably load sizes from this endpoint but don't surface it as a manageable entity.

**Recommended fix:**
1. Confirm with backend whether sizes are intended to be mutable. If yes, add a **"Size Categories" admin screen** (new screen #43b) with list, activate/deactivate toggle.
2. If sizes are permanently immutable, ensure the product creation/edit screens load sizes from `GET /sizes` and display them as a picker, not free-text. Document that no admin screen is needed for MVP.

**Priority:** MEDIUM

---

### GAP-07: Multi-outlet user switching flow undocumented

**Source:** `[INFERRED — no source]` — implied by Cedar grant model where a user may hold grants on multiple outlets

**What the source describes:** A user can receive Cedar grants for multiple outlets (e.g., a cash supervisor overseeing 3 outlets). The authorization system allows this. The API uses per-request `outlet_id` parameters or derives the outlet from the resource path.

**What core docs cover:** No screen, no navigation entry, no UX pattern for switching between outlets. The navigation map shows single-outlet tab structures. The home/dashboard screen (#03) is described as "role-contextual tiles" but doesn't mention outlet selection.

**Mobile impact:** A user with grants on 3 outlets opens the app and sees... which outlet's data? The pending pool, inventory, and cash data are all outlet-scoped. Without an outlet switcher, the user can only access one outlet (presumably the first or most recent) and cannot switch to others.

**Recommended fix:**
1. Add an **outlet switcher** to the navigation bar or home screen: a dropdown or bottom sheet listing all outlets the user has grants on, with the current outlet highlighted.
2. Store the selected `outlet_id` in app state (not in the API — the API determines authorization per-request). Use it to scope list queries.
3. Add a **"No Outlet Selected" empty state** on the Home screen for users whose grants don't include outlet-scoped data.
4. Screen states: `@outlet_selected`, `@no_outlet`, `@switching`.

**Priority:** MEDIUM

---

### GAP-08: First-login actor-type discovery and empty states

**Source:** `/Users/geof/repos/nyange/docs/04-modules/identity-access/workflows/first-login-user-provisioning.yml`

**What the source describes:** On first login, every user gets only self-service (customer) grants: catalog browse, order create, profile read/update, notifications. Staff access must be explicitly granted by a permission manager afterward.

**What core docs cover:** The Login flow (screens #01, #02) leads to Home/Dashboard (#03). But there is no documentation of what a first-time user sees: (a) a customer sees an empty orders list and a browsable catalog — this is acceptable, (b) a staff member who hasn't been granted permissions yet sees... what? They have only customer grants. The Home screen defaults to customer tabs (Catalog, My Orders, Notifications, Profile). They may not realize they need additional grants.

**Mobile impact:** A newly hired outlet operator opens the app, sees a customer-facing catalog, and doesn't understand why they can't see the pending order pool. There is no "insufficient permissions" screen, no "request access" flow, and no guidance. They must be told out-of-band to contact a permission manager.

**Recommended fix:**
1. After first login, check the user's effective permissions. If only self-service grants exist, show a **"Welcome to Nyange" onboarding screen** with: "You're set up as a customer. If you need staff access, ask your administrator to grant you permissions."
2. If the user has NO outlet-scoped grants but has system-scoped grants (e.g., catalog admin), route to the appropriate admin tab.
3. Add an **"Insufficient Permissions" empty state** on tabs that require grants the user doesn't have: "You don't have access to this section. Contact your administrator."
4. Empty states per actor:
   - Customer with zero orders: "Browse the catalog to place your first order"
   - Operator with empty pool: "No pending orders. New orders will appear here."
   - Agent with no tasks: "No tasks assigned. Check back or contact your outlet."

**Priority:** MEDIUM

---

### GAP-09: Delivery agent mid-route state (running task list, cash tally, empties count)

**Source:** `[INFERRED — no source]` — implied by the physical delivery workflow

**What the source describes:** Agents self-assign tasks, pick up cylinders, deliver, collect cash, and return empties. Each step is an individual API call on a specific task. There is no "agent shift summary" or aggregate view.

**What core docs cover:** Task Queue (#15), My Tasks (#15b), Task Detail (#16), Pickup Confirmation (#17), Complete Delivery (#18), Delivery Failure (#19). All are single-task views. There is no aggregate screen showing: "You have 3 active tasks. 2 picked up, 1 assigned. Cash collected so far: 85,000 TZS. Empties collected: 4."

**Mobile impact:** An agent with 5 active deliveries has no way to see their overall shift status. They must tap into each task individually to check progress. Between deliveries, they have no running cash total — they discover the total only when submitting the cash report at end of shift. They cannot prioritise tasks by proximity or status without opening each one.

**Recommended fix:**
1. Enhance the **My Tasks screen (#15b)** to show aggregate stats at the top: task count by status, total cash collected, total empties collected. Derive these from the task list response (each task includes its cash and swap data).
2. Add a **"My Route" map view** (optional enhancement) showing task delivery addresses on a map with status badges.
3. Add per-task inline stats on the task list: cash amount, empty count, delivery address preview — so agents can scan without opening each detail.

**Priority:** MEDIUM

---

### GAP-10: Cross-actor notification → screen bridging undocumented

**Source:** `/Users/geof/repos/nyange/docs/04-modules/notifications/openapi.yml` — notification events reference order/task state changes

**What the source describes:** Notifications are created by backend workflows (e.g., OrderReadyForPickup when an operator marks ready, DeliveryTaskAssigned when self-assigned). Each notification has a `reference_type` and `reference_id`. Push notifications are delivered via FCM.

**What core docs cover:** Notifications Inbox (#33) and Notification Detail (#34) exist. But there is no documentation of: (a) which notification types map to which deep-link screens, (b) what happens when a user taps a push notification — does it deep-link to the Task Detail or open the app home? (c) the FCM data payload structure needed for routing.

**Mobile impact:** A delivery agent receives a push notification "Order #ORD-123 is ready for pickup." Tapping it opens the app but may land on the home screen instead of the task detail. The agent must manually navigate to Task Queue → find the task → tap to open. This adds friction to a time-sensitive operation.

**Recommended fix:**
1. Document the **notification type → screen mapping**:
   | Notification Type | Deep Link Target |
   |---|---|
   | OrderReadyForPickup | Task Detail (#16) for the task |
   | DeliveryTaskAssigned | Task Detail (#16) for the assigned task |
   | OrderClaimed | Claimed Order Detail (#14) for the operator |
   | OrderCancelled | Order Detail (#10) for the customer, Claimed Orders (#13) for operator |
   | CashReportAccepted | Cash Report Submitted (#28) for the agent |
2. Define the **FCM data payload schema** the mobile app expects: `{ "type": "OrderReadyForPickup", "reference_type": "delivery_task", "reference_id": "<ulid>", "deep_link": "nyange://tasks/<ulid>" }`.
3. Implement deep-link routing: on notification tap, resolve `deep_link` → navigate to target screen with the reference ID as a route param.

**Priority:** MEDIUM

---

### GAP-11: Concurrent claim conflict UX unspecified

**Source:** `[INFERRED — no source]` — implied by the shared pending pool model

**What the source describes:** Multiple outlet operators at the same outlet view the same pending order pool and can each attempt to claim any order. Claiming is atomic and uses optimistic concurrency — the second claimant receives a 409 Conflict.

**What core docs cover:** Pending Order Pool (#11) and Pending Order Preview (#12) with claim action exist. But there is no documentation of what happens when two operators claim the same order simultaneously. No error state, no auto-refresh behavior, no toast/notification.

**Mobile impact:** Operator A and Operator B both see order #ORD-123 in the pool. Operator A claims it first. Operator B taps "Claim" a second later and receives a 409 Conflict. Without proper UX, Operator B sees a generic error or the claim silently fails. They may not realise the order was already claimed and may try again.

**Recommended fix:**
1. On 409 Conflict from `POST /orders/{id}/claim`, auto-refresh the pending pool and show a toast: "Order #ORD-123 was already claimed by another operator."
2. Remove the claimed order from Operator B's pool view immediately.
3. Add a **"Claimed by someone else" badge** if the UI can show recently-claimed orders in the pool for a brief transition period before they disappear.

**Priority:** LOW

---

### GAP-12: Offline mode strategy for delivery operations

**Source:** `[INFERRED — no source]` — mobile delivery operations in poor-connectivity areas

**What the source describes:** The API uses idempotency keys on all mutating requests. This enables safe retry. But there is no offline queue mechanism described.

**What core docs cover:** Section 6 (mobile constraints) mentions idempotency keys and rate limits. There is no offline mode specification: no queued request mechanism, no conflict resolution strategy for offline operations, no "last synced" indicators.

**Mobile impact:** A delivery agent in a rural area with intermittent connectivity attempts to mark a delivery complete. The request fails due to no network. The agent has already collected cash and handed over the cylinder. They cannot proceed to the next delivery because the app shows the task as still "PICKED_UP." They must remember to retry later or call the outlet to record manually.

**Recommended fix:**
1. **Short-term (MVP):** Show a clear offline indicator on all delivery screens. Add a "Retry" button on failed requests. Cache the last successful state locally.
2. **Post-MVP:** Implement an offline request queue: serialize the CompleteDelivery/FailDelivery command with its idempotency key, store locally, and flush when connectivity returns. Show queue status ("3 pending syncs").
3. Add **stale data indicators**: "Last updated 2 min ago" with a pull-to-refresh affordance on all list screens.

**Priority:** LOW

---

### GAP-13: Walk-in sale stock competition warning unspecified

**Source:** `[INFERRED — no source]` — implied by shared inventory between walk-in and online channels

**What the source describes:** Inventory is tracked by outlet × vendor × size × condition. Both online orders (via reservations) and walk-in sales consume stock. Reservations atomically reduce available stock. Walk-in sales also consume stock.

**What core docs cover:** Walk-In Sale (#20) and Inventory Stock Levels (#22) exist. But the Walk-In Sale screen does not document whether it shows "available (unreserved)" vs "total" stock. An operator recording a walk-in sale may unknowingly consume stock that is reserved for an online order — or the system may prevent it (returning 409/422).

**Mobile impact:** An operator opens the Walk-In Sale screen, sees "12KG — 5 full" and sells one. But 3 of those 5 were reserved for online orders. The system rejects the sale, or worse, allows it and breaks a reservation. The operator doesn't understand why.

**Recommended fix:**
1. On the Walk-In Sale screen, show two stock columns: **Available** (unreserved, sellable now) and **Total** (including reserved). Use the `GET /outlets/{id}/stock` response which includes `reserved_quantity` per lot.
2. If the system prevents selling reserved stock (422), show an inline error: "2 of these cylinders are reserved for online orders."
3. If the system allows overselling reservations (and unreserves automatically), show a confirmation: "Selling this will release reservations for 2 online orders. Continue?"

**Priority:** LOW

---

### GAP-14: Profile completion after auto-provisioning not mandatory

**Source:** `/Users/geof/repos/nyange/docs/04-modules/identity-access/workflows/first-login-user-provisioning.yml`

**What the source describes:** First-login provisioning creates a users row with `display_name: null` and optionally a verified phone. The user receives `identity.user.update` grant to update their own profile.

**What core docs cover:** My Profile (#35) exists and allows view/edit. But there is no mandatory profile completion flow. A user can skip profile setup entirely and start browsing the catalog with a null display_name.

**Mobile impact:** Orders and notifications may show "null" or an empty name. Delivery agents see customer orders with no display name — they cannot identify the customer at the door. The app has no mechanism to enforce profile completion before critical operations.

**Recommended fix:**
1. After first login, check if `display_name` is null. If yes, show a **profile completion screen** before the Home screen: "Welcome! Let's set up your profile." Required: display_name. Optional: profile photo.
2. Do not block app usage if the user skips — but show a persistent banner on the Home screen: "Complete your profile to help delivery agents find you."
3. For staff users, make display_name mandatory before granting staff permissions (enforced by the permission manager during onboarding — see GAP-01).

**Priority:** LOW

---

### GAP-15: Task Detail screen missing state definitions for non-PICKED_UP statuses

**Source:** `/Users/geof/repos/nyange-mobile/docs/core/05-screens-states-transitions.md` §11 (UI State Catalog) and `/Users/geof/repos/nyange/docs/04-modules/fulfillment/openapi.yml`

**What the source describes:** Delivery tasks have statuses READY_FOR_PICKUP, ASSIGNED, PICKED_UP, COMPLETED, FAILED. The Task Detail screen (#16) is the central hub for all task interactions.

**What core docs cover:** The UI State Catalog (§11) describes Task Detail states only for PICKED_UP tasks (the pickup confirmation flow). States for READY_FOR_PICKUP (agent viewing before self-assign) and ASSIGNED (agent viewing after self-assign but before pickup) are not documented.

**Mobile impact:** A screen implementer building Task Detail has no specification for what the screen looks like when a task is READY_FOR_PICKUP (should show "Self-Assign" button, order summary, no address yet) vs ASSIGNED (should show address, "Pick Up" button, no cancel option). The states are implied by context but not formalized.

**Recommended fix:**
1. Add UI state entries in §11 for Task Detail: `@ready_for_pickup` (Self-Assign CTA, redacted address), `@assigned` (Pick Up CTA, full address, disable back), `@picked_up` (existing), `@completed` (read-only summary), `@failed` (read-only failure reason).
2. Update the state transition catalog to include: `@ready_for_pickup + tap Self-Assign → @assigned`, `@assigned + tap Pick Up → @picked_up`.

**Priority:** LOW

---

### GAP-16: Reconcile Empty Returns screen missing UI state catalog entry

**Source:** `/Users/geof/repos/nyange-mobile/docs/core/05-screens-states-transitions.md` §11 and `/Users/geof/repos/nyange/docs/04-modules/fulfillment/workflows/reconcile-empty-returns.yml`

**What the source describes:** The reconcile-empty-returns workflow reconciles RETURNED_EMPTY custody items back to outlet stock. The workflow spec lists "outlet operator" as the actor; the mobile screen inventory lists "supervisor" as the owner.

**What core docs cover:** Screen #32 (Reconcile Empty Returns) exists in the inventory but has no UI state catalog entry in §11. The actor ownership disagrees between the workflow source (outlet operator) and the mobile screen inventory (cash supervisor only).

**Mobile impact:** The screen exists conceptually but an implementer has no state specification (loading, empty, error, success states). The actor ambiguity means it's unclear which tab the screen belongs in: the operator's Inventory tab or the supervisor's Cash Reports tab.

**Recommended fix:**
1. Add UI state entries for Reconcile Empty Returns: `@loading`, `@empty` (no empties to reconcile), `@ready` (list of RETURNED_EMPTY items with checkboxes), `@reconciling`, `@success`, `@error`.
2. Resolve actor ownership: if the workflow grants the required Cedar action to outlet operators, place the screen in the operator's Inventory tab. If supervisor-only, place in supervisor's tab. Update `05-screens-states-transitions.md` to match the backend workflow.

**Priority:** LOW

---

## Notes

- **Screen inventory coverage is strong:** Of ~45 API endpoints across 8 modules, over 40 have at least one corresponding screen. The gaps are in connected workflows, cross-actor coordination, and implicit mobile needs rather than missing endpoint screens.
- **Findings re-confirm known gaps from the completeness sweep:** GAPs related to outlet admin screens, catalog admin screens, and permission admin screens are partially covered by the sweep's "UI states not detailed" gaps. This document extends those with concrete fix recommendations.
- **Backend changes needed for GAP-02 (delivery agent eligibility API) and GAP-05 (cash report rejection endpoint).** All other gaps can be addressed with mobile-side changes only.
