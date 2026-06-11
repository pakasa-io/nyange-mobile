# Comprehensive Review — Nyange Mobile Core Docs

> Reviewed: `docs/core/` (8 files, ~3,500 lines). Focus: ambiguity, gaps, contradictions in user journeys and screens.
> Date: 2026-06-09

---

## Summary

| # | Severity | Finding | Files |
|---|---|---|---|
| R1 | ~~**HIGH**~~ ✅ RESOLVED | Delivery address visibility contradiction (ASSIGNED vs PICKED_UP) — resolved with Option A: address visible from ASSIGNED. Moved `orders.read` grant from pickup-order.yml to assign-delivery-task.yml. Updated §9 and address access note in 05. | 02, 05, fulfill/workflows |
| R2 | ~~**HIGH**~~ ✅ RESOLVED | Screen ownership table expanded to all 52 screens | 05 |
| R3 | ~~**HIGH**~~ ✅ RESOLVED | Screen #51 now has ownership row (R2), §11 UI state entry, and §12 state transitions | 05 |
| R4 | ~~**HIGH**~~ ✅ RESOLVED | Staff screens now in ownership (R2), navigation map, and §11 cross-references | 05 |
| R5 | ~~**HIGH**~~ ✅ RESOLVED | Added `GET /delivery/tasks/my/summary` endpoint to fulfillment/openapi.yml. Screen #51 updated to reference it. | 05, fulfill/openapi.yml |
| R6 | ~~**MEDIUM**~~ ✅ RESOLVED | Added `fulfillment.custody.reconcile` to both outlet-operator-seller and cash-supervisor recipes. Updated all references across 6 files. | 02, 03, 04, 05, recipes.yml |
| R7 | ~~**MEDIUM**~~ ✅ RESOLVED | All 3 `[INFERRED]` markers validated and replaced: navigation now cites §9/ownership validation; screen #25 backed by cash ledger; color conventions documented as standard traffic-light mapping | 05 |
| R8 | ~~**MEDIUM**~~ ✅ RESOLVED | Added WF-18 through WF-42 — 25 new workflow entries covering all screens. 42 total workflows. | 02 |
| R9 | ~~**MEDIUM**~~ ✅ RESOLVED | Renumbered #15b→#51, #24b→#52 across all 7 files | 02, 03, 04, 05, sweep, findings, plan |
| R10 | ~~**MEDIUM**~~ ✅ RESOLVED | Documented as UI pattern (not a screen), states attributed to Home/Dashboard §11 | 05 |
| R11 | ~~**LOW**~~ ✅ RESOLVED | Inline design step rows prefixed with 'Step N —' — no collision with inventory table | 05 |
| R12 | ~~**LOW**~~ ✅ RESOLVED | Resolved by R7 — [INFERRED] replaced with cash ledger backing; verified zero [INFERRED] remain | 05 |
| R13 | ~~**LOW**~~ ✅ RESOLVED | Resolved by R4 — both screens appear in Admin tabs, stack nav, and §11 cross-references | 05 |
| R14 | ~~**LOW**~~ ✅ RESOLVED | Expanded Home/Dashboard §11 entry from 3 to 7 states covering first-login, permissions, outlet selection, and error | 05 |

---

## HIGH Severity

### R1: Delivery address visibility contradiction

Three sections describe when the delivery agent can see the full delivery address. They disagree.

| Source | Statement |
|---|---|
| `02-access-and-workflows.md` §3.3 permission-summary table | "Full delivery address" = "After assignment" |
| `05-screens-states-transitions.md` §9 Delivery Agent flow map | "Read order detail incl. full address (PICKED_UP only)" |
| `05-screens-states-transitions.md` §11 Task Detail `@assigned` | "Full delivery address shown" |

**Conflict:** §9 says PICKED_UP (after physical pickup at the outlet). §3.3 and §11 say ASSIGNED (after the agent self-assigns a task, before pickup). The agent cannot deliver without the address — if it's hidden until PICKED_UP, they must memorize it from the outlet or call the operator. If it's shown at ASSIGNED, they can plan their route.

**Resolution needed:** The backend workflow at `pickup-order.yml` auto-grants `orders.read` at PICKED_UP. If the address must be visible earlier (ASSIGNED), the backend must grant `orders.read` at ASSIGN instead of PICKED_UP. Update all three sections to agree on one timing.

---

### R2: Screen ownership table missing 30+ screens

The "Screen Ownership (actor access)" table (`05-screens-states-transitions.md` lines 297–320) lists only 20 rows but the screen inventory has 50+ numbered screens.

**Screens present in inventory but absent from ownership table:**

| Missing Screen(s) | # |
|---|---|
| Walk-In Sale Confirmation | 21 |
| Walk-In Sale History | 24b |
| Cash Receipts List | 25 |
| Cash Receipt Detail | 26 |
| Cash Reports List | 29 |
| Notification Detail | 34 |
| Outlet Detail, Outlet Create, Outlet Edit | 37, 38, 39 |
| Catalog Admin Vendors, Vendor Edit | 40, 41 |
| Catalog Admin Products, Product Edit | 42, 43 |
| User Lookup, User Detail Admin | 44, 45 |
| Permission Grants List, Grant Permission, Effective Permissions | 46, 47, 48 |
| Staff Onboarding, Staff Offboard | 49, 50 |

Additionally, the ownership table groups distinct screens together ("Task Queue / Detail" covers #15, #51, #16, #17 — four screens with different actors and permissions). This makes it impossible to verify individual screen access.

**Fix:** Expand the ownership table to list every screen individually, or at minimum, add rows for the 15+ missing screen groups.

---

### R3: Screen #51 (My Tasks) orphaned

Screen #51 appears in the inventory table with a purpose description but is absent from:
- Screen ownership table (no row for "My Tasks" — only "Task Queue / Detail" which doesn't distinguish #15 from #51)
- UI state catalog (§11 — no "My Tasks" section)
- State transition catalog (§12 — no transitions for the My Tasks screen itself)
- Navigation map (only "Task Queue" is shown)

The only references to #51 are: (1) the inventory table row, (2) the purpose description mentioning aggregate stats. An implementer building this screen has no specification for its states, transitions, or which actors can access it.

---

### R4: Staff Onboarding/Offboard (#49, #50) missing from ownership and navigation

Screens #49 and #50 were added with detailed inline flow designs but:
- Neither appears in the Screen Ownership table — no actor has ✓ for Staff Onboarding or Staff Offboard
- Neither appears in the Navigation Map — the Admin tabs show `[Users/Permissions]` but not Staff Onboarding
- Neither has a UI state catalog entry in §11 (the inline designs describe states but aren't in the formal catalog)

---

### R5: Screen #51 aggregate stats depend on undocumented API

Screen #51's description states: "Header shows aggregate stats: task count by status, total cash collected, total empties collected." This requires either:
- A new API response shape from `GET /delivery/tasks/my` that includes `cash_amount` and `swaps.count` per COMPLETED task, OR
- A separate aggregate endpoint

Neither is documented in `03-api-surface.md`. The existing `GET /delivery/tasks/my` endpoint description doesn't mention these fields. The screen design assumes data that may not be available.

---

## MEDIUM Severity

### R6: Reconcile Empty Returns — grants vs ownership mismatch

| Source | Statement |
|---|---|
| `02-access-and-workflows.md` §3.2 Outlet Operator | Typical grants do NOT include `fulfillment.custody.reconcile` |
| `02-access-and-workflows.md` §3.2 Cash Supervisor | "Reconcile empty returns (if also granted `fulfillment.custody.reconcile`)" |
| `05-screens-states-transitions.md` Screen Ownership | "Reconcile Empties" now shows ✓ for Outlet Operator AND Cash Supervisor |
| `05-screens-states-transitions.md` Screen #32 description | "Outlet Operator + Cash Supervisor" |

The ownership table says Outlet Operator can access Reconcile Empties, but the actor grants section says they need `fulfillment.custody.reconcile` which is not in their typical grants. Either:
- Add `fulfillment.custody.reconcile` to the Outlet Operator's typical grants list in §3.2, OR
- Remove the Outlet Operator ✓ from the ownership table and revert to Cash Supervisor only

---

### R7: 3 `[INFERRED]` markers remain

| Location | Text | Risk |
|---|---|---|
| `05-screens-states-transitions.md` line 137 (Navigation Architecture header) | "> [INFERRED] from domain entities, operations, and actor flows." | The entire navigation design is marked as inferred — no design validation has occurred |
| `05-screens-states-transitions.md` line 171 (Screen #25) | "[INFERRED] Outlet/agent's receipts" | Screen #25 has no confirmed API backing — `GET /cash-receipts/{id}` exists for detail but no list endpoint is documented |
| `05-screens-states-transitions.md` line 486 (UI color convention) | "[INFERRED] PENDING: amber; CLAIMED: blue..." | Color conventions are assumed, not validated against a design system |

Each `[INFERRED]` marker should have a resolution plan: validate against source docs, confirm with design, or replace with a confirmed specification.

---

### R8: ~25 screens have no workflow entry in §3

`02-access-and-workflows.md` §3.3 lists 17 workflows. The screen inventory has 50+ screens. ~25 screens have no workflow entry mapping them to a user journey. This includes all admin CRUD operations (outlets, catalog, users, permissions), cash management screens, and the new Staff Onboarding/Offboard screens.

**Impact:** A new team member reading §3 would not discover that Staff Onboarding, Outlet Create, or Catalog Product Edit exist as screens. The workflow-to-screen mapping is the primary user journey documentation — screens without workflow entries are invisible to journey-level analysis.

---

### R9: Non-integer screen numbering (#51, #52)

Screens #51 (My Tasks) and #52 (Walk-In Sale History) use fractional numbering. This creates maintenance risk:
- Adding a new screen between #15 and #16 requires #15c or renumbering
- Tooling that parses screen numbers (linters, validators, code generators) must handle non-integer suffixes
- The convention is undocumented — are new screens always appended as integers? Or is `b` reserved for "variant of previous screen"?

**Recommendation:** Renumber to integers. #51 → #51 (My Tasks), #52 → #52 (Walk-In Sale History). Or document the `b` convention explicitly: "`b` suffix indicates a screen that is a companion/variant of the preceding integer screen."

---

### R10: Outlet Switcher referenced as a component but has no screen number

The Outlet Switcher is described as a "persistent NavBar component" with states `@outlet_selected`, `@switching`, `@no_outlet`. It behaves like a screen-level component but has no screen number and no entry in the inventory. Should it be:
- A numbered screen (e.g., #03b — a companion to Home/Dashboard)?
- A UI pattern documented in the navigation section only?
- Part of every outlet-scoped screen's definition?

Current documentation treats it as a pattern but references it as if it were a screen.

---

## LOW Severity

### R11: Inline design tables leak into screen-inventory grep patterns

The Staff Onboarding (#49) and Staff Offboard (#50) inline design tables use rows like `| 1 — User Lookup | ...` and `| 2 — Recipe Selection | ...`. These match the pattern `^| [0-9]` used to parse the screen inventory table. Automated tooling that greps for screen rows will incorrectly count these step rows as screen entries.

**Fix:** Use a different row prefix for inline design steps (e.g., `| Step 1 —` or `| **1.**`) or wrap the inline designs in a fenced block that excludes them from table parsing.

### R12: Cash Receipts List (#25) marked `[INFERRED]` — no API endpoint

Screen #25 is described as `[INFERRED] Outlet/agent's receipts`. The API surface (`03-api-surface.md`) documents `GET /cash-receipts/{id}` for individual receipts but no list endpoint. Either:
- Confirm that `GET /outlets/{id}/cash-ledger` serves as the receipt list (ledger entries include receipt references), OR
- Flag that a `GET /cash-receipts` list endpoint is needed

### R13: Navigation map doesn't include Staff Onboarding or Staff Offboard

The Admin tab navigation shows `[Users/Permissions]` but not Staff Onboarding (#49) or Staff Offboard (#50). The inline designs say Staff Onboarding is accessible via FAB on Permission Grants List (#46) and as a "tab bar shortcut" — but neither the tabs nor the stack navigation flow include it.

### R14: Home/Dashboard (#03) has no UI state catalog entry

Screen #03 (Home/Dashboard) is described as "Entry point, role-contextual tiles" but has no §11 UI state entry. It's the first screen after login for every actor — states like `@first_login`, `@no_outlet`, `@insufficient_permissions`, `@outlet_selected` are described elsewhere (in the Outlet Switcher and first-run behaviors) but not consolidated under the Home/Dashboard state catalog.

---

## Cross-Cutting Observations

**1. The docs are structurally sound but have grown through accretion.** The original 6 sections were extracted from backend docs. The completeness sweep, findings-gaps, patch-plan, and the recent inline screen designs were added incrementally. This has created inconsistencies — some sections reference screens (#49, #50) that other sections don't know about (ownership table, navigation map, workflow catalog).

**2. The boundary between "documentation" and "specification" is blurry.** Some sections are descriptive (this is what the backend does), others are prescriptive (this is what the mobile app must do). The `[INFERRED]` markers explicitly signal the boundary but there's no process for graduating `[INFERRED]` items to confirmed.

**3. Single source of truth for screen existence is the inventory table.** Everything else (ownership, states, transitions, navigation, workflows) is a derived view. When a screen is added to the inventory, all derived views must be updated. Currently there's no checklist or automated enforcement of this invariant.

**4. The operations catalog (§7 in 04-mobile-constraints-and-operations.md) uses OP-xx identifiers that don't cross-reference screen numbers.** Tracing OP-01 (Create Online Order) to screens #06, #07, #08 requires human inference. A mapping table would close this gap.
