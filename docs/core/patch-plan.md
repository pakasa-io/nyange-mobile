# Patch Plan — Nyange Mobile Gap Remediation

> Derived from `docs/core/findings-gaps.md` (16 gaps, 3 HIGH, 7 MEDIUM, 6 LOW).
> Target: close all HIGH and MEDIUM gaps in core documentation. SSDL screen spec creation deferred to implementation — screen designs are documented inline in Workstream C so spec authors have everything they need.

---

## Workstreams

| WS | Target | Gaps | Files touched | Effort |
|---|---|---|---|---|
| **A** | Core docs (`docs/core/`) | 04, 06, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16 | 2 existing `.md` files | ~5h |
| **B** | Source docs (`/Users/geof/repos/nyange/docs/`) | 02, 05 | 2 OpenAPI YAML files + authorization catalog | ~2h + backend review |
| **C** | Screen inventory, actor maps & state transitions | 01, 03, 07, 08, 15, 16 | `05-screens-states-transitions.md` | ~2h |

**Total effort: ~9h.** Backend review gate at Workstream B. Note: Workstream B YAML snippets are illustrative — match the existing file's indentation, `$ref`, and `x-` extension conventions during application.

---

## Workstream A — Core Docs Patches

Patch `docs/core/05-screens-states-transitions.md` (primary target) and `docs/core/04-mobile-constraints-and-operations.md` (offline/constraint updates).

### Phase A1: UI State Catalog additions (GAP-15, GAP-16) — 1h

**File:** `docs/core/05-screens-states-transitions.md` §11 (UI State Catalog)

Add Task Detail states for currently-unspecified statuses (these are additive — existing PICKED_UP state documentation remains unchanged):

| State | Screen #16 behavior |
|---|---|
| `@ready_for_pickup` | Self-Assign CTA visible. Order summary visible. Delivery address redacted. Back navigation enabled. |
| `@assigned` | Pick Up CTA visible. Full delivery address shown. Hardware back disabled (prevents accidental task abandonment). |
| `@picked_up` | _(existing — pickup confirmation flow)_ |
| `@completed` | Read-only summary: timestamp, cash amount, swaps. No actions available. |
| `@failed` | Read-only failure reason display. No re-assign action. |

Add Reconcile Empty Returns states for Screen #32:

| State | Screen #32 behavior |
|---|---|
| `@loading` | Skeleton placeholder. |
| `@empty` | "No empty cylinders to reconcile" empty state with illustration. |
| `@ready` | Checkbox list of RETURNED_EMPTY custody items, grouped by vendor × size. Select-all toggle in header. |
| `@reconciling` | Progress spinner overlay. Checkboxes disabled. |
| `@success` | "X cylinders reconciled to outlet stock" confirmation with checkmark. |
| `@error` | Inline error banner with error message and Retry button. |

Also fix actor assignment for Screen #32: change owner from "Cash Supervisor only" to "Outlet Operator (primary) + Cash Supervisor (if granted)" to match the backend workflow's Cedar action scope.

**Verify:** `grep '@ready_for_pickup\|@assigned\|@completed\|@failed' 05-screens-states-transitions.md` returns 5 matches. `grep '@reconciling\|@empty\|@ready'` returns matches in the Screen #32 section. Actor column for Screen #32 shows both roles.

### Phase A2: Cross-cutting flows (GAP-07, GAP-08, GAP-10) — 1.5h

**File:** `docs/core/05-screens-states-transitions.md` §9 (Actor Flow Maps), §10 (Navigation)

**GAP-07 — Multi-outlet switching:**
- Add to Navigation Map §10: new sub-section "Outlet Switcher" with the following:
  - Component: persistent in NavBar title area for users with grants on >1 outlet. Replaces screen title text with "Outlet Name ▼" when multiple outlets are granted.
  - Interaction: tapping opens a bottom sheet listing all granted outlets (name + outlet code). Selecting an outlet reloads all outlet-scoped data for the current tab.
  - State machine: `@outlet_selected` (default, first granted outlet) ↔ `@switching` (bottom sheet open) → `@outlet_selected` (new outlet). `@no_outlet` (user has no outlet grants — show empty state).
  - Scope annotation: add "Data is scoped to the currently selected outlet." to all outlet-scoped tab descriptions (§10 Navigation Map): Pending Pool tab, Claimed Orders tab, Inventory tab, Cash tab, Task Queue tab.
  - Excluded actors: Customer and Catalog Administrator do not see the switcher (system-scoped or no outlet grants).

**GAP-08 — First-login actor discovery:**
- Add to each actor's flow map in §9 a "First-run behavior" row:

| Actor | First-run behavior |
|---|---|
| Customer | Home screen with catalog browsing. My Orders tab shows empty state: "Browse the catalog to place your first order." |
| Outlet Operator | If no outlet grants: "Insufficient Permissions" banner — "You have customer access. Staff permissions are granted by your administrator." If granted: Pending Pool tab with empty state: "No pending orders. New orders will appear here." |
| Delivery Agent | If no DeliveryScope grants: same insufficient-permissions banner. If granted: Task Queue tab with empty state: "No tasks assigned. Check back or contact your outlet." |
| Cash Supervisor | If no CashScope grants: insufficient-permissions banner. If granted: Cash Reports tab with empty state: "No reports submitted yet." |
| Catalog Administrator | Catalog admin tabs visible. |
| Outlet Administrator | Outlets tab visible. |
| Permission Manager | Users/Permissions tab visible with "Staff Onboarding" FAB. Empty state: "Use Staff Onboarding to grant your first set of permissions." |

- Add a global "Insufficient Permissions" pattern to §9 intro: after login, call `GET /authorization/effective-permissions`. If only self-service grants exist (`identity.me.read`, `orders.create`, catalog reads, `notifications.read`), show a Home screen banner: "You have customer access. Staff permissions are granted by your administrator." This banner is dismissible but reappears on next login if permissions haven't changed.

**GAP-10 — Notification → screen mapping:**
- Add a new sub-section to §10: "Notification Deep-Link Routing."

| Notification Type | Deep Link Target | Route Param | Actor |
|---|---|---|---|
| `OrderReadyForPickup` | Task Detail (#16) | `task_id` | Delivery Agent |
| `DeliveryTaskAssigned` | Task Detail (#16) | `task_id` | Delivery Agent |
| `OrderClaimed` | Claimed Order Detail (#14) | `order_id` | Outlet Operator |
| `OrderCancelled` | Order Detail Customer (#10) | `order_id` | Customer |
| `OrderCancelled` (operator) | Claimed Orders (#13) | `order_id` | Outlet Operator |
| `CashReportAccepted` | Cash Report Submitted (#28) | `report_id` | Delivery Agent |
| `OrderDelivered` | Order Detail Customer (#10) | `order_id` | Customer |
| `DeliveryFailed` | Task Detail (#16) | `task_id` | Delivery Agent |

- Define FCM data payload schema: `{ "type": "<EventType>", "reference_id": "<ulid>", "deep_link": "nyange://<screen>/<id>" }`.
- Document deep-link resolution flow: notification tap → parse payload → if app is cold, store payload in local state, complete auth flow, then route to target screen with route param → if app is warm, navigate directly.

**Verify:** `grep 'Outlet Switcher' 05-screens-states-transitions.md` returns a match in §10. `grep 'First-run behavior'` returns a match per actor in §9. `grep 'Notification Deep-Link'` returns a match with all 8 rows.

### Phase A3: Delivery agent mid-route state (GAP-09) — 0.5h

**File:** `docs/core/05-screens-states-transitions.md` §10 (Screen Inventory — Screen #51 My Tasks)

Enhance the My Tasks (#51) screen description to include aggregate header stats:

```
Screen #51 — My Tasks (In-Progress):
  Header section shows three Stat components above the task list:
    - Task summary: "X tasks — Y assigned, Z in progress"
    - Cash collected: total COD cash from COMPLETED deliveries in current session
    - Empties collected: total empty cylinders from COMPLETED deliveries
  Data source: GET /delivery/tasks/my response. Derive aggregates client-side:
    tasks.summary.total  = count(tasks)
    tasks.summary.assigned = count(tasks where status == ASSIGNED)
    tasks.summary.picked_up = count(tasks where status == PICKED_UP)
    tasks.summary.cash = sum(tasks where status == COMPLETED, task.cash_amount)
    tasks.summary.empties = sum(tasks where status == COMPLETED, task.swaps.count)
  Empty state: "No active tasks. Visit the Task Queue to pick up deliveries."
  The header is visible whenever tasks.length > 0 and hides when empty.
```

**Verify:** `grep 'cash collected\|empties collected\|tasks.summary' 05-screens-states-transitions.md` returns matches in the Screen #51 entry.

### Phase A4: Operational flows & error UX (GAP-04, GAP-11, GAP-12, GAP-13) — 1h

**File:** `docs/core/05-screens-states-transitions.md` §11, `docs/core/04-mobile-constraints-and-operations.md` §6

**GAP-04 — Outlet status lifecycle:**
- Add to §11 for Outlet Detail Admin (#37):
  - Close Outlet flow: `@confirm_close` state — destructive confirmation explaining that closure succeeds only when no active claims or reservations, ready/assigned/picked-up delivery tasks, unreconciled custody, unreported COD receipts, submitted cash reports, or reserved stock remain.
  - `OUTLET_CLOSURE_BLOCKED` handling: show the returned blocker details and keep the outlet open; there is no force-close override.
  - Suspend flow: `@confirm_suspend` state — dialog: "Suspending will prevent new orders from being placed at this outlet. Existing claimed orders and in-progress deliveries remain active. Continue?"
  - Activate flow: `@confirm_activate` state — dialog: "Activating will restore normal operations for this outlet."
  - State machine: `@active` → (tap Suspend) → `@confirm_suspend` → (confirm) → `@suspended`. `@suspended` → (tap Activate) → `@confirm_activate` → (confirm) → `@active`. `@active` → (tap Close) → `@confirm_close` → (confirm) → `@closed` only when server close-readiness checks pass.

**GAP-11 — Concurrent claim conflict:**
- Add to §11 for Pending Order Pool (#11): `@claim_conflict` state — on 409 from `POST /orders/{id}/claim`, auto-refresh the pending pool list, show a Toast: "Order #ORD-XXX was already claimed by another operator.", remove the claimed order from the visible pool.
- Add to §11 for Pending Order Preview (#12): on 409 from claim action, dismiss the preview screen, return to refreshed pool with the same Toast.

**GAP-12 — Offline strategy:**
- Add to `04-mobile-constraints-and-operations.md` §6:
  - **Offline indicator:** persistent `NetworkBanner` component. Shown when `navigator.onLine === false` or last API call failed with a network error. Text: "No connectivity. Last updated X min ago." Hidden when connectivity restores and a successful API call completes.
  - **Stale-data pattern:** all list screens show a "Last updated X min ago" timestamp below the navigation bar. Pull-to-refresh triggers a fresh fetch. On pull-to-refresh failure (network error), show the offline indicator and keep stale data visible.
  - **Delivery mutation retry:** on Complete Delivery (#18) and Delivery Failure (#19) screens, if the API call fails with a network error, show a Retry button instead of navigating away. The idempotency key is preserved for the retry. On 409 (idempotency replay), treat as success — the server already processed the original request.
  - **Post-MVP offline queue:** noted as future enhancement. Agents queue mutations locally, flush when online, display pending count badge: "3 pending syncs."

**GAP-13 — Walk-in sale stock columns:**
- Add to Walk-In Sale screen (#20) description in §10: show two stock columns per vendor × size row:
  - **Available:** unreserved quantity (sellable now)
  - **Total:** including reserved quantity
  - Derive from `GET /outlets/{id}/stock` response which includes `reserved_quantity` per lot.
- Add to §11 for Walk-In Sale (#20):
  - `@stock_conflict` state: on 422 from stock conflict (selling reserved stock), inline error: "X cylinders of this size are reserved for online orders. Reduce quantity or choose a different size."
  - If the backend allows overselling reservations with auto-unreserve: `@confirm_oversell` state — dialog: "Selling this will release reservations for X online orders. Continue?"

**Verify:** `grep 'confirm_close\|claim_conflict\|offline indicator\|Available.*Total'` returns matches in the target sections.

### Phase A5: Reference data & onboarding (GAP-06, GAP-14) — 0.5h

**GAP-06 — Catalog sizes:**
- Add to Catalog Admin Products (#42) description in §10: sizes are loaded from `GET /sizes` and rendered as a `SegmentedControl` or picker. If sizes are confirmed immutable (current MVP assumption), document as reference data with no admin CRUD screen needed. If the backend makes sizes mutable in the future, add a Size Categories admin screen (#51) with list + activate/deactivate to the inventory.

**GAP-14 — Profile completion:**
- Add to My Profile (#35) description in §10: after first login, if `display_name` is null, the app shows a profile completion interstitial before the Home screen. Fields: display_name (required), optional profile photo. A "Skip" button is available. If skipped, a persistent dismissible banner appears on the Home screen: "Complete your profile to help delivery agents find you."
- Add to the Staff Onboarding wizard design (Workstream C, Screen #49, Step 4): before confirming grants, verify the target user's `display_name` is not null. If null, prompt the permission manager: "This user hasn't set a display name. Ask them to complete their profile before granting permissions." Allow override.

**Verify:** `grep 'sizes are loaded from\|profile completion interstitial' 05-screens-states-transitions.md` returns matches.

---

## Workstream B — Source Docs Patches (Backend Change Required)

These changes to `/Users/geof/repos/nyange/docs/` require backend team review and approval before mobile implementation can proceed. The YAML snippets below are semantically correct but must be reformatted to match each file's existing indentation, `$ref`, and `x-` extension conventions.

### B1: Delivery agent eligibility API (GAP-02) — 1.5h

**Files to create/modify:**
1. `04-modules/fulfillment/openapi.yml` — add endpoints:

```yaml
"/delivery/agent-profiles":
  post:
    summary: Create or update delivery agent profile
    operationId: fulfillment_agent_profile_upsert
    x-cedar-action: identity.delivery_agent.manage
    x-resource-type: System
    x-resource-id: delivery-agent-admin
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required: [user_id]
            properties:
              user_id: { type: string, format: ulid }
              display_name: { type: string }
              phone_e164: { type: string, nullable: true }
              status: { type: string, enum: [ACTIVE, INACTIVE], default: ACTIVE }
    responses:
      '200': { description: Profile created/updated }
      '404': { description: User not found }
      '409': { description: User not ACTIVE }

"/delivery/agent-profiles/{user_id}":
  get:
    summary: Read delivery agent profile
    operationId: fulfillment_agent_profile_read
    x-cedar-action: identity.delivery_agent.read
    x-resource-type: System
    x-resource-id: delivery-agent-admin
    responses:
      '200': { description: Profile }
      '404': { description: Not found }
```

2. `03-platform/authorization-action-catalog.yml` — add `identity.delivery_agent.manage` and `identity.delivery_agent.read` actions with resource type `System::"delivery-agent-admin"`.

3. `04-modules/identity-access/operational-access-recipes.yml` — add these actions to the `permission-manager` recipe.

### B2: Cash report rejection endpoint (GAP-05) — 0.5h

**File to modify:** `04-modules/payments-cash/openapi.yml`

```yaml
"/delivery/cash-reports/{cash_report_id}/reject":
  post:
    summary: Reject a submitted cash report
    operationId: cash_report_reject
    x-cedar-action: cash.report.accept
    requestBody:
      required: true
      content:
        application/json:
          schema:
            type: object
            required: [reason]
            properties:
              reason:
                type: string
                enum: [amount_mismatch, missing_receipts, duplicate, other]
              note: { type: string }
    responses:
      '200': { description: Report rejected, agent notified }
      '409': { description: Report not in SUBMITTED state }
```

**Design decision for backend review:** This endpoint reuses `cash.report.accept` (the same Cedar action that authorizes acceptance). This means any user who can accept a cash report can also reject it. Confirm with the backend team whether a separate `cash.report.reject` action is preferred for audit-trail separation. If yes, add it to `authorization-action-catalog.yml` and update `operational-access-recipes.yml`.

Also add `REJECTED` to the cash report status enum in the OpenAPI spec (currently only `SUBMITTED` and `ACCEPTED` are visible).

---

## Workstream C — Screen Inventory, Actor Maps & State Transitions

### C1: Update screen inventory table (GAP-01, GAP-03) — 1h

**File:** `docs/core/05-screens-states-transitions.md` §10 (Screen Inventory table)

Add rows at the end of the table (use next available integers to avoid renumbering risk):

| # | Screen Name | Purpose | Primary Entity |
|---|---|---|---|
| 49 | **Staff Onboarding** | Wizard flow: lookup user → select permission recipe → review grants → confirm → verify effective access | User, PermissionGrant |
| 50 | **Staff Offboard** | Bulk revoke flow: select user → checklist of active grants → confirm → execute batch revoke + deactivate delivery profile | User, PermissionGrant |

Document the screen designs inline (SSDL creation deferred to implementation):

**Screen #49 — Staff Onboarding wizard design:**

```
Entry: Permission Manager tab → "New Staff" FAB (also on Permission Grants List #46)

Step 1 — User Lookup:
  Search by cognito_sub or user_id via GET /users/lookup.
  On not-found (404): "User not found. Ensure they have signed in at least once."
  On found: display display_name, phone, status. "Continue" button.

Step 2 — Recipe Selection:
  Load permission recipes (render operational-access-recipes.yml as labeled checkbox cards).
  Each card shows: recipe name, description, grant count.
  Multi-select allowed. "Continue" button.

Step 3 — Grant Preview:
  Expand selected recipes into a flat list of action → resource tuples.
  Show existing grants with a "duplicate" badge (duplicates will be skipped by the API).
  "Confirm Grants" CTA.

Step 4 — Confirm:
  Summary: "Granting X permissions to [display_name] for outlet [outlet_name]."
  If target user has null display_name: warning banner — "This user hasn't set a display name."
  "Grant Permissions" CTA.

Step 5 — Delivery Eligibility (conditional):
  Visible only if delivery-agent recipe was selected in Step 2.
  If GAP-02 API is available: form with display_name, phone_e164, ACTIVE toggle.
  If GAP-02 API is NOT available: info banner — "Delivery agent setup must be completed outside the app." Skip button.

Step 6 — Verify:
  Load effective permissions via GET /authorization/effective-permissions.
  Show granted permissions grouped by action category.
  "Done" CTA → return to Permission Grants List (#46).

States: @lookup → @recipe_selection → @review → @confirming → @submitting → @success | @error | @duplicate_grant
API calls: GET /users/lookup, GET /authorization/grants, POST /authorization/grants (batch), GET /authorization/effective-permissions
```

**Screen #50 — Staff Offboard design:**

```
Entry: User Detail Admin (#45) → "Offboard Staff" action (destructive, bottom of screen)

Step 1 — Grant Checklist:
  Load all active grants via GET /authorization/grants?user_id=... .
  Render as checkboxes grouped by action category.
  "Select All" toggle. Count display: "X of Y grants selected."
  "Continue" button.

Step 2 — Delivery Agent Check (conditional):
  Visible only if GET /delivery/agent-profiles/{user_id} returns a profile.
  Toggle: "Also deactivate delivery agent profile?" (default: on).
  Explanation: "Deactivating prevents new task assignments. X in-progress deliveries will complete normally."

Step 3 — Confirm:
  Summary: "Revoking X grants from [display_name]."
  If delivery agent: "Delivery agent profile will be deactivated."
  Warning for SUSPENDED users: "This user is suspended. Revoking grants is still allowed."
  Block for service principals: "Service principals cannot be offboarded through the app."
  "Revoke Access" CTA (destructive).

Step 4 — Execute:
  Batch DELETE /authorization/grants/{id} for selected grants.
  If delivery agent deactivation selected: PATCH /delivery/agent-profiles/{user_id} with status: INACTIVE.
  Progress indicator per grant.

Step 5 — Verify:
  Load effective permissions — should show only self-service grants.
  "Done" CTA → return to User Detail Admin (#45).

States: @review → @confirming → @executing → @success | @partial_failure
Edge cases: 409 on grant already revoked — skip and continue. 403 on forbidden grant — stop and show error.
```

Update the Admin navigation map in §10:
```
Admin tabs: [Outlets] [Catalog] [Users/Permissions] [Profile]
  Users/Permissions tab:
    - User Lookup (#44) → User Detail (#45)
    - User Detail (#45) → Grant Permission (#47) | Staff Offboard (#50)
    - Permission Grants List (#46) → Grant Permission (#47)
    - Staff Onboarding (#49) — accessible via FAB on #46 and as a tab bar shortcut
```

**Verify:** `grep 'Staff Onboarding\|Staff Offboard' 05-screens-states-transitions.md` returns matches for screens #49 and #50. Admin navigation map shows the new entries.

### C2: Add outlet switcher to navigation design (GAP-07) — 0.5h

Update the Navigation Map in §10. For each of the following outlet-scoped screens, add the annotation "Data is scoped to the currently selected outlet. If the user has grants on >1 outlet, the outlet switcher is visible in the NavBar.":

| Tab | Screens to annotate |
|---|---|
| Pending Pool | Pending Order Pool (#11), Pending Order Preview (#12) |
| Claimed Orders | Claimed Orders (#13), Claimed Order Detail (#14) |
| Inventory | Inventory Stock Levels (#22), Inventory Movement History (#23), Stock Adjustment (#24), Walk-In Sale (#20), Walk-In Sale History (#52) |
| Cash | Cash Receipts List (#25), Cash Receipt Detail (#26), Cash Ledger (#31) |
| Task Queue | Ready Task Queue (#15), My Tasks (#51), Task Detail (#16), Pickup Confirmation (#17), Complete Delivery (#18), Delivery Failure (#19) |
| Cash Reports | Cash Reports List (#29), Cash Report New (#27), Cash Report Submitted (#28), Cash Report Accept (#30), Reconcile Empty Returns (#32) |

Add the outlet switcher component description to §10 (see Workstream A2 for the full specification — this is the cross-reference placement):
- Component: NavBar title area, replaces screen title with "Outlet Name ▼" when >1 outlet granted.
- Interaction: tap → bottom sheet with all granted outlets. Select → reload outlet-scoped data.

**Verify:** `grep 'Data is scoped to the currently selected outlet' 05-screens-states-transitions.md` returns at least 6 matches (one per tab group).

### C3: Update state transition catalog (GAP-15, GAP-16) — 0.5h

**File:** `docs/core/05-screens-states-transitions.md` §12 (State Transition Catalog)

Add transitions for the new states defined in Workstream A1:

```
Task Detail (#16):
  @ready_for_pickup + tap Self-Assign → @assigned
  @assigned + tap Pick Up → @picked_up
  @picked_up + tap Complete Delivery → @completed
  @picked_up + tap Fail Delivery → @failed
  @completed → (terminal, read-only)
  @failed → (terminal, read-only)

Reconcile Empty Returns (#32):
  @loading + api.success + items.length > 0 → @ready
  @loading + api.success + items.length == 0 → @empty
  @ready + tap Reconcile Selected → @reconciling
  @reconciling + api.success → @success
  @reconciling + api.failure → @error
  @error + tap Retry → @reconciling
  @empty → (terminal, read-only)
  @success → (terminal, auto-dismiss after 3s)
```

**Verify:** `grep '@ready_for_pickup.*Self-Assign\|@reconciling.*api.success' 05-screens-states-transitions.md` returns matches in §12.

---

## Execution Order

| Step | Workstream | Gaps | Depends on | Effort | Verify |
|---|---|---|---|---|---|
| 1 | **A1** | 15, 16 | — | 1h | grep for new state names in §11 |
| 2 | **A2** | 07, 08, 10 | — | 1.5h | grep for "Outlet Switcher", "First-run behavior", "Notification Deep-Link" |
| 3 | **A3** | 09 | — | 0.5h | grep for "cash collected" + "empties collected" in screen #51 entry |
| 4 | **A4** | 04, 11, 12, 13 | — | 1h | grep for "confirm_close", "claim_conflict", "offline indicator", "Available.*Total" |
| 5 | **A5** | 06, 14 | — | 0.5h | grep for "sizes are loaded from", "profile completion interstitial" |
| 6 | **C1** | 01, 03 | A2 (actor flow context) | 1h | grep for "Staff Onboarding" + "Staff Offboard" in §10 |
| 7 | **C2** | 07 | A2 | 0.5h | grep count ≥6 for "Data is scoped to the currently selected outlet" |
| 8 | **C3** | 15, 16 | A1 | 0.5h | grep for state transition entries in §12 |
| 9 | **B1** | 02 | Backend team review | 1.5h | OpenAPI spec validates; authorization catalog updated |
| 10 | **B2** | 05 | Backend team review | 0.5h | OpenAPI spec validates; REJECTED status in enum |

**Parallelism:** Steps 1–5 (Workstream A) can run concurrently. Steps 6–8 depend on A1/A2/A3 outputs. Steps 9–10 are gated on backend team review and can proceed independently of A/C.

**Total effort: ~9h.**

---

## Deferred to Implementation

These gap resolutions are fully documented in the core docs (Workstreams A and C) but SSDL screen spec files are not created as part of this plan. They will be created during the implementation phase:

| Gap | Screen | Design documented in |
|---|---|---|
| GAP-01 | Staff Onboarding wizard (#49) | C1 — inline design + flow + states + API refs |
| GAP-03 | Staff Offboard (#50) | C1 — inline design + flow + states + API refs |

**Backlog (LOW priority, post-MVP):** GAP-11, GAP-12, GAP-13, GAP-14 are addressed in core docs (A4, A5) with state/flow documentation. Full implementation can be deferred. GAP-09 is fully addressed in A3 and ready for implementation as part of the My Tasks (#51) screen build.
