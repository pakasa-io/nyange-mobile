# Section 9 — Actor Flow Map

---

## Customer

**Navigation entry point after auth:** Home screen with catalog and order history.

**Can initiate:**
| Operation | Entry Point Screen |
|---|---|
| Browse catalog (products, vendors, sizes) | Catalog / Product List screen |
| Create online order | Order Cart / Checkout screen |
| View own orders | My Orders screen |
| Read order detail | Order Detail screen |
| Cancel own order (pre-pickup) | Order Detail → Cancel |
| Read notifications inbox | Notifications screen |
| Mark notification read | Notification item tap |
| Read/update own profile | Profile screen |

**Can participate in but not initiate:** Receiving SMS/in-app notifications triggered by outlet/delivery actions on their orders.

**First-run behavior:** Home screen with catalog browsing. My Orders tab shows empty state: "Browse the catalog to place your first order."

**Explicitly unavailable:**
- Pending order pool (no `orders.pool.read` grant)
- Other users' orders, inventory, cash, delivery tasks
- Catalog admin operations

---

## Outlet Operator

**Navigation entry point after auth:** Pending Order Pool for their outlet.

**Can initiate:**
| Operation | Entry Point Screen |
|---|---|
| View pending order pool | Pending Orders tab |
| Claim order | Pending order item → Claim |
| View claimed orders | My Orders / Outlet Orders tab |
| Read order detail (with full address after claim) | Claimed Order detail |
| Mark order ready | Claimed Order detail → Mark Ready |
| Cancel outlet claim | Claimed Order detail → Cancel Claim |
| Record walk-in sale | Walk-In Sales → New Sale |
| View inventory lots | Inventory screen |
| View inventory movements | Inventory → Movement History |
| Adjust stock | Inventory → Adjust Stock |
| Read cash ledger | Cash screen → Ledger |
| Read cash receipt | Cash screen → Receipt detail |
| Reconcile empty returns | Delivered task detail → Reconcile (#32) |
| Read outlet details | Outlet detail |

**Can participate in but not initiate:** Receiving notifications about delivery task updates.

**First-run behavior:** If no outlet grants: "Insufficient Permissions" banner — "You have customer access. Staff permissions are granted by your administrator." If granted: Pending Pool tab with empty state: "No pending orders. New orders will appear here."

**Explicitly unavailable:** Assigning/picking up deliveries, completing deliveries, submitting/accepting cash reports (unless additional grants given).

---

## Delivery Agent

**Navigation entry point after auth:** My Tasks (in-progress) screen, falling back to Ready Task Queue if no active tasks.

**Can initiate:**
| Operation | Entry Point Screen |
|---|---|
| View in-progress tasks (ASSIGNED/PICKED_UP) | My Tasks tab (`GET /delivery/tasks/my`) |
| View ready task queue | Task Queue tab (`GET /delivery/ready-orders`) |
| Read task detail | Task item tap |
| Read order detail incl. full address (from ASSIGNED onward) | Task detail → View Order (`GET /orders/{id}` — auto-granted at assignment) |
| Self-assign task | Task detail → Assign |
| Pick up order | Task detail → Confirm Pickup |
| Complete delivery | Delivery task (PICKED_UP) → Complete |
| Fail delivery | Delivery task (PICKED_UP) → Report Failure |
| Submit cash report | Cash Reports → New Report |
| View own cash reports | Cash Reports list (`GET /delivery/cash-reports`) |
| Register FCM token | Automatic on login |
| View own notifications | Notifications tab |

**Address access:** The full delivery address on `GET /orders/{id}` is accessible from assignment onward. The assign workflow auto-grants `orders.read` on `Order::<order_id>` to the assigned agent — no separate operational grant required.

**First-run behavior:** If no DeliveryScope grants: insufficient-permissions banner. If granted: Task Queue tab with empty state: "No tasks assigned. Check back or contact your outlet."

**Explicitly unavailable:** Claiming orders, walk-in sales, inventory adjustments, accepting cash reports, reconciling empties (unless additional `fulfillment.custody.reconcile` grant given).

---

## Cash Supervisor

**Navigation entry point after auth:** Submitted Cash Reports list.

**Can initiate:**
| Operation | Entry Point Screen |
|---|---|
| View submitted cash reports | Cash Reports tab |
| Accept cash report | Report detail → Accept |
| View cash ledger | Cash → Ledger |
| View cash receipts | Cash → Receipt detail |
| Reconcile empty returns | Delivered task detail → Reconcile (#32) |

**First-run behavior:** If no CashScope grants: insufficient-permissions banner. If granted: Cash Reports tab with empty state: "No reports submitted yet."

---

## Catalog Administrator

**Navigation entry point after auth:** Catalog management screen.

**Can initiate:** Create/update vendor, create/update product, update product price.
**First-run behavior:** Catalog admin tabs visible immediately. No empty state — catalog data is pre-seeded.
**Explicitly unavailable:** Inventory operations, order operations, cash operations.

---

## Outlet Administrator

**Navigation entry point after auth:** Outlets admin list.

**Can initiate:** Create outlet, update outlet master data, activate/suspend/close outlet.
**First-run behavior:** Outlets tab visible immediately. Empty state: "No outlets configured. Create your first outlet."

---

## Permission Administrator

**Navigation entry point after auth:** User lookup / Permission grants screen.

**Can initiate:** Look up users, grant permissions, revoke permissions, view effective permissions, view grants list.
**First-run behavior:** Users/Permissions tab visible. Empty state: "Use Staff Onboarding to grant your first set of permissions." Staff Onboarding FAB visible on Permission Grants List (#46).
**Explicitly unavailable:** Cannot create roles, bundles, or groups. Cannot change user status.

---

# Section 10 — Screen & Navigation Architecture

> Validated against actor flow maps (§9), screen ownership table, and first-run behaviours.

---

## Screen Inventory

| # | Screen Name | Purpose | Primary Entity/Operation |
|---|---|---|---|
| 01 | **Login — Phone Entry** | Enter phone number for Cognito OTP | Auth |
| 02 | **Login — OTP Verification** | Enter 6-digit SMS code | Auth |
| 03 | **Home / Dashboard** | Entry point, role-contextual tiles | User profile, permissions |
| 04 | **Catalog — Product List** | Browse ACTIVE products by size/vendor | Product |
| 05 | **Catalog — Product Detail** | View single product price and details | Product |
| 06 | **Cart / Order Builder** | Build order, add/remove items | OnlineOrder (pre-creation) |
| 07 | **Checkout / Delivery Address** | Enter/confirm delivery address and note | OnlineOrder.delivery_address |
| 08 | **Order Confirmation** | Post-creation confirmation with order_no | OnlineOrder |
| 09 | **My Orders (Customer)** | Customer's paginated order history via `GET /orders/my` | OnlineOrder |
| 10 | **Order Detail (Customer)** | Full order with status, items, address, cancel button | OnlineOrder |
| 11 | **Pending Order Pool** | Outlet: list of PENDING orders (redacted) | PendingOrderSummary |
| 12 | **Pending Order Preview** | Outlet: non-PII order details before claiming | PendingOrderSummary |
| 13 | **Claimed Orders** | Outlet: outlet's CLAIMED/READY orders | OnlineOrder |
| 14 | **Claimed Order Detail** | Full order + delivery address + Mark Ready + Cancel Claim | OnlineOrder, OrderClaim |
| 15 | **Ready Task Queue** | Delivery agent: READY_FOR_PICKUP unassigned tasks | DeliveryTask |
| 51 | **My Tasks (In-Progress)** | Delivery agent: ASSIGNED + PICKED_UP tasks via `GET /delivery/tasks/my`. Header loads aggregate summary via `GET /delivery/tasks/my/summary`. | DeliveryTask |
| 16 | **Task Detail** | Delivery agent: single task with order info and actions | DeliveryTask |
| 17 | **Pickup Confirmation** | Delivery agent confirms physical pickup | DeliveryTask → pickup |
| 18 | **Complete Delivery** | Agent: COD ack + swap entry form | CompleteDeliveryCommand |
| 19 | **Delivery Failure** | Agent: reason code selection | FailDeliveryCommand |
| 20 | **Walk-In Sale** | Outlet: product selector + swap + cash entry | WalkInSale |
| 21 | **Walk-In Sale Confirmation** | Post-sale confirmation with sale_no | WalkInSale |
| 22 | **Inventory — Stock Levels** | Outlet: lots by vendor/size/condition | InventoryLot |
| 23 | **Inventory — Movement History** | Outlet: append-only movement ledger | InventoryMovement |
| 24 | **Stock Adjustment** | Outlet: delta + reason code form | StockAdjustment |
| 52 | **Walk-In Sale History** | Outlet: paginated sales list via `GET /outlets/{id}/walk-in-sales` | WalkInSale |
| 25 | **Cash Receipts List** | Outlet/agent's receipts derived from cash ledger entries (`GET /outlets/{id}/cash-ledger`) | CashReceipt |
| 26 | **Cash Receipt Detail** | Single receipt | CashReceipt |
| 27 | **Cash Report — New** | Agent: select RECORDED receipts to submit | CashReport |
| 28 | **Cash Report — Submitted** | Agent: view submitted report | CashReport |
| 29 | **Cash Reports List** | Agent/Supervisor: paginated reports via `GET /delivery/cash-reports` | CashReport |
| 30 | **Cash Report Accept** | Supervisor: enter counted cash, accept | CashReport → accept |
| 31 | **Cash Ledger** | Outlet: append-only cash ledger entries | CashLedgerEntry |
| 32 | **Reconcile Empty Returns** | Outlet Operator + Cash Supervisor: reconcile RETURNED_EMPTY custody back to outlet stock | DeliveryCustodyItem |
| 33 | **Notifications Inbox** | All users: IN_APP notifications | Notification |
| 34 | **Notification Detail** | Single notification payload | Notification |
| 35 | **My Profile** | User's own profile (view/edit) | User |
| 36 | **Outlets List (Admin)** | Admin: paginated outlet list | Outlet |
| 37 | **Outlet Detail (Admin)** | Admin: outlet master data + status controls | Outlet |
| 38 | **Outlet Create** | Admin: create new outlet | Outlet |
| 39 | **Outlet Edit** | Admin: update outlet fields | Outlet |
| 40 | **Catalog Admin — Vendors** | Admin: vendor list with status | Vendor |
| 41 | **Catalog Admin — Vendor Edit** | Admin: create/update vendor | Vendor |
| 42 | **Catalog Admin — Products** | Admin: product list with status filter | Product |
| 43 | **Catalog Admin — Product Edit** | Admin: create/update product + price. Size selector loads from `GET /sizes` (reference data, immutable in MVP — rendered as `SegmentedControl`). | Product, ProductPrice |
| 44 | **User Lookup** | Permission admin: find user by ID/cognito_sub | User |
| 45 | **User Detail (Admin)** | Admin: user profile + permissions | User, EffectivePermission |
| 46 | **Permission Grants List** | Admin: all active grants | PermissionGrant |
| 47 | **Grant Permission** | Admin: add new grant | PermissionGrant |
| 48 | **Effective Permissions** | Admin/user: flat list of active permissions | EffectivePermission |
| 49 | **Staff Onboarding** | Wizard flow: lookup user → select permission recipe → review grants → confirm → verify effective access | User, PermissionGrant |
| 50 | **Staff Offboard** | Bulk revoke flow: select user → checklist of active grants → confirm → execute batch revoke + deactivate delivery profile | User, PermissionGrant |

---

## Staff Onboarding Wizard (Screen #49) — inline design

> SSDL spec deferred to implementation. This design is sufficient for spec authors.

**Entry:** Permission Manager tab → "New Staff" FAB (also on Permission Grants List #46).

| Step | Action | API Call | States |
|---|---|---|---|
| Step 1 — User Lookup | Search by cognito_sub or user_id. On 404: "User not found. Ensure they have signed in at least once." On found: display_name, phone, status. "Continue" button. | `GET /users/lookup` | `@lookup` |
| Step 2 — Recipe Selection | Load operational-access-recipes as labeled checkbox cards (recipe name, description, grant count). Multi-select. | (client-side from recipes doc) | `@recipe_selection` |
| Step 3 — Grant Preview | Expand selected recipes into flat action→resource list. Show existing grants with "duplicate" badge (skipped by API). | `GET /authorization/grants` | `@review` |
| Step 4 — Confirm | Summary: "Granting X permissions to [name] for outlet [outlet]." Warning if display_name is null. "Grant Permissions" CTA. | — | `@confirming` |
| Step 5 — Delivery Eligibility | Visible only if delivery-agent recipe selected. If API available: form with display_name, phone, ACTIVE toggle. If not: info banner with skip. | (requires GAP-02 API) | `@submitting` |
| Step 6 — Verify | Load effective permissions. Show granted permissions grouped by action category. "Done" → return to #46. | `GET /authorization/effective-permissions` | `@success` |

**Error states:** `@error` (API failure, inline retry), `@duplicate_grant` (all grants already exist — show info, allow confirmation anyway).

---

## Staff Offboard (Screen #50) — inline design

> SSDL spec deferred to implementation.

**Entry:** User Detail Admin (#45) → "Offboard Staff" action (destructive, bottom of screen).

| Step | Action | API Call | States |
|---|---|---|---|
| Step 1 — Grant Checklist | Load all active grants. Render as checkboxes grouped by action category. "Select All" toggle. "X of Y grants selected." | `GET /authorization/grants?user_id=` | `@review` |
| Step 2 — Delivery Agent Check | Visible only if delivery agent profile exists. Toggle: "Also deactivate delivery agent profile?" (default on). Warn: "X in-progress deliveries will complete normally." | `GET /delivery/agent-profiles/{user_id}` (requires GAP-02 API) | `@review` |
| Step 3 — Confirm | Summary: "Revoking X grants from [name]." + delivery agent impact. Warning for SUSPENDED users. Block for service principals. "Revoke Access" CTA (destructive). | — | `@confirming` |
| Step 4 — Execute | Batch `DELETE /authorization/grants/{id}`. If delivery agent: `PATCH /delivery/agent-profiles/{user_id}` with status INACTIVE. Progress per grant. On 409 (already revoked): skip. On 403: stop. | `DELETE /authorization/grants/{id}`, `PATCH /delivery/agent-profiles/{user_id}` | `@executing` |
| Step 5 — Verify | Load effective permissions — should show only self-service grants. "Done" → return to #45. | `GET /authorization/effective-permissions` | `@success` |

**Error states:** `@error` (API failure on some grants — show partial success), `@partial_failure` (some revoked, some failed — list failures with retry per-item).

---

## Navigation Map

```
Auth Flow (Modal/Full-screen):
  Login - Phone Entry → Login - OTP Verification → Home/Dashboard

Bottom Tab Navigation by actor context:
  Customer tabs: [Catalog] [My Orders] [Notifications] [Profile]
  Outlet Operator tabs: [Pending Pool] [Claimed Orders] [Inventory] [Cash] [Profile]
  Delivery Agent tabs: [Task Queue] [Cash Reports] [Notifications] [Profile]
  Admin tabs: [Outlets] [Catalog] [Users/Permissions] [Staff] [Profile]
  Permission Admin tabs: [Users/Permissions] [Staff] [Profile]
  Supervisor tabs: [Cash Reports] [Outlet] [Profile]

**Data scoping:** All outlet-scoped tabs (Pending Pool, Claimed Orders, Inventory, Cash, Task Queue, Cash Reports) display data for the currently selected outlet only. If the user has grants on >1 outlet, the outlet switcher (see Outlet Switcher section below) is visible in the NavBar. Customer and Catalog Administrator tabs are not outlet-scoped.

Stack navigation (push) from each tab:
  Catalog → Product Detail
  Catalog → Cart → Checkout → Order Confirmation
  My Orders → Order Detail (Customer)
  Pending Pool → Pending Order Preview → [Claim action]
  Claimed Orders → Claimed Order Detail → [Mark Ready | Cancel Claim]
  Task Queue → Task Detail → Pickup Confirmation → Complete Delivery | Delivery Failure
  Cash Reports → Cash Report New → Cash Report Submitted
  Cash Reports (supervisor) → Cash Report Accept
  Inventory → Inventory Movements | Stock Adjustment
  Cash → Cash Ledger | Cash Receipts → Receipt Detail
  Outlets (admin) → Outlet Detail → Outlet Edit | Reconcile Empty Returns
  Users/Permissions → User Lookup → User Detail → Grant Permission | Effective Permissions | Staff Offboard
  Staff → Staff Onboarding (wizard)
  Profile → Edit Profile

Modals:
  Confirmation dialogs (Claim, Pickup, Cancel, Fail Delivery, Close Outlet)
  Error/status sheets

Deep Links (from push notifications):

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

FCM data payload: `{ "type": "<EventType>", "reference_id": "<ulid>", "deep_link": "nyange://<screen>/<id>" }`.
Resolution: notification tap → parse payload → cold app stores and routes after auth → warm app navigates directly.

## Outlet Switcher (UI pattern — not a screen)

> The Outlet Switcher is a reusable NavBar UI pattern, not a standalone navigable screen. It has no screen number. Its states are documented in the Home / Dashboard (§11) entry and apply to every outlet-scoped screen that renders the NavBar. Implementers should treat it as a shared component that mounts in the NavBar when `granted_outlets.length > 1`.

Persistent NavBar component for users with grants on >1 outlet. Replaces screen title with "Outlet Name ▼". Tap → bottom sheet listing all granted outlets (name + code). Select → reload outlet-scoped data. States: `@outlet_selected` (default — first granted outlet) ↔ `@switching` (bottom sheet open). `@no_outlet` when zero outlet grants (Home screen only). Excluded for Customer and Catalog Administrator actors.

**Global insufficient-permissions pattern:** After login, call `GET /authorization/effective-permissions`. If only self-service grants exist, show dismissible Home banner: "You have customer access. Staff permissions are granted by your administrator."

```

---

## Screen Ownership (actor access)

> Every screen in the inventory is listed individually. ✓ = accessible. — = not accessible. Conditions noted in parentheses.

| # | Screen | Customer | Outlet Op | Delivery Agt | Cash Sup | Catalog Adm | Outlet Adm | Permission Adm |
|---|---|---|---|---|---|---|---|---|
| 01 | Login — Phone Entry | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 02 | Login — OTP Verification | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 03 | Home / Dashboard | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 04 | Catalog — Product List | ✓ | ✓ | ✓ | — | ✓ | — | — |
| 05 | Catalog — Product Detail | ✓ | ✓ | ✓ | — | ✓ | — | — |
| 06 | Cart / Order Builder | ✓ | — | — | — | — | — | — |
| 07 | Checkout / Delivery Address | ✓ | — | — | — | — | — | — |
| 08 | Order Confirmation | ✓ | — | — | — | — | — | — |
| 09 | My Orders (Customer) | ✓ | — | — | — | — | — | — |
| 10 | Order Detail (Customer) | ✓ | — | — | — | — | — | — |
| 11 | Pending Order Pool | — | ✓ | — | — | — | — | — |
| 12 | Pending Order Preview | — | ✓ | — | — | — | — | — |
| 13 | Claimed Orders | — | ✓ | — | — | — | — | — |
| 14 | Claimed Order Detail | — | ✓ | — | — | — | — | — |
| 15 | Ready Task Queue | — | — | ✓ | — | — | — | — |
| 51 | My Tasks (In-Progress) | — | — | ✓ | — | — | — | — |
| 16 | Task Detail | — | — | ✓ | — | — | — | — |
| 17 | Pickup Confirmation | — | — | ✓ | — | — | — | — |
| 18 | Complete Delivery | — | — | ✓ | — | — | — | — |
| 19 | Delivery Failure | — | — | ✓ | — | — | — | — |
| 20 | Walk-In Sale | — | ✓ | — | — | — | — | — |
| 21 | Walk-In Sale Confirmation | — | ✓ | — | — | — | — | — |
| 22 | Inventory — Stock Levels | — | ✓ | — | — | — | — | — |
| 23 | Inventory — Movement History | — | ✓ | — | — | — | — | — |
| 24 | Stock Adjustment | — | ✓ | — | — | — | — | — |
| 52 | Walk-In Sale History | — | ✓ | — | — | — | — | — |
| 25 | Cash Receipts List | — | ✓ | ✓ (own) | ✓ | — | — | — |
| 26 | Cash Receipt Detail | — | ✓ | ✓ (own) | ✓ | — | — | — |
| 27 | Cash Report — New | — | — | ✓ | — | — | — | — |
| 28 | Cash Report — Submitted | — | — | ✓ | — | — | — | — |
| 29 | Cash Reports List | — | — | ✓ | ✓ | — | — | — |
| 30 | Cash Report Accept | — | — | — | ✓ | — | — | — |
| 31 | Cash Ledger | — | ✓ | — | ✓ | — | — | — |
| 32 | Reconcile Empty Returns | — | ✓ | — | ✓ | — | — | — |
| 33 | Notifications Inbox | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 34 | Notification Detail | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 35 | My Profile | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 36 | Outlets List (Admin) | — | — | — | — | — | ✓ | — |
| 37 | Outlet Detail (Admin) | — | — | — | — | — | ✓ | — |
| 38 | Outlet Create | — | — | — | — | — | ✓ | — |
| 39 | Outlet Edit | — | — | — | — | — | ✓ | — |
| 40 | Catalog Admin — Vendors | — | — | — | — | ✓ | — | — |
| 41 | Catalog Admin — Vendor Edit | — | — | — | — | ✓ | — | — |
| 42 | Catalog Admin — Products | — | — | — | — | ✓ | — | — |
| 43 | Catalog Admin — Product Edit | — | — | — | — | ✓ | — | — |
| 44 | User Lookup | — | — | — | — | — | — | ✓ |
| 45 | User Detail (Admin) | — | — | — | — | — | — | ✓ |
| 46 | Permission Grants List | — | — | — | — | — | — | ✓ |
| 47 | Grant Permission | — | — | — | — | — | — | ✓ |
| 48 | Effective Permissions | ✓ (own) | — | — | — | — | — | ✓ |
| 49 | Staff Onboarding | — | — | — | — | — | — | ✓ |
| 50 | Staff Offboard | — | — | — | — | — | — | ✓ |

---

# Section 11 — UI State Catalog

---

## Login — Phone Entry
- **Default:** Phone number input, "Send OTP" button.
- **Loading:** Button disabled, spinner; "Sending OTP…"
- **Error:** "Invalid phone number format" (client-side), or generic error on Cognito failure.

## Login — OTP Verification
- **Default:** 6-digit code input, "Verify" button, "Resend Code" link.
- **Loading:** Verifying spinner; button disabled.
- **Error:** "Incorrect code. Try again." or "Code expired — resend."
- **Success:** Transition to Home/Dashboard.
- **USER_NOT_ACTIVE (403):** "Your account is unavailable. Please contact support." (session not created)
- **USER_ALIAS_CONFLICT (409):** "Phone number already associated with another account." — [NEEDS CLARIFICATION: UX for alias conflict at login — does user get partial session?]

## Home / Dashboard (Screen #03)
- **@loading:** Skeleton cards for each role tile.
- **@first_login:** After first login, if `display_name` is null, profile completion interstitial with required display_name field and Skip option. Skips allowed — persistent dismissible banner on subsequent loads: "Complete your profile to help delivery agents find you."
- **@insufficient_permissions:** If `GET /authorization/effective-permissions` returns only self-service grants, dismissible banner: "You have customer access. Staff permissions are granted by your administrator."
- **@no_outlet:** User has zero outlet grants. Home shows only non-outlet-scoped tiles (Profile, Notifications, Catalog if self-service). Outlet Switcher not rendered.
- **@outlet_selected:** Default state when user holds ≥1 outlet grant. Role-contextual tiles rendered per actor type. Outlet Switcher visible in NavBar if `granted_outlets.length > 1`. States: `@outlet_selected` ↔ `@switching` (bottom sheet open). Selecting a different outlet reloads outlet-scoped tiles.
- **@populated:** Role-contextual tiles (Pending Orders count, Task Queue count, Inventory alert, etc.) derived from available permissions. Tab bar rendered per actor context (§10 Navigation Map).
- **@error:** Retry button if profile or permissions load fails.

## Pending Order Pool
- **Loading:** Skeleton list items.
- **Empty:** "No pending orders right now. Check back soon."
- **Populated:** List items with order_no, delivery area (locality, city), total amount. "Claim" button per item.
- **OUTLET_NOT_ACTIVE error:** Banner: "Your outlet is not active. Contact your administrator."
- **@claim_conflict:** On 409 from `POST /orders/{id}/claim`, auto-refresh pool, show Toast "Order claimed by another operator.", remove claimed order from visible list.
- **Loading next page:** Loading indicator at list bottom during cursor fetch.

## Pending Order Preview (Screen #12)
- **@claim_conflict:** On 409 from claim action, dismiss preview, return to refreshed pool with same Toast.

## Outlet Detail Admin (Screen #37)
- **@active:** Outlet data displayed. Suspend and Close buttons visible.
- **@confirm_suspend:** Dialog: "Suspending will prevent new orders from being placed at this outlet. Existing claimed orders and in-progress deliveries remain active. Continue?"
- **@confirm_activate:** Dialog: "Activating will restore normal operations for this outlet."
- **@close_blocker_check:** Checklist of blockers with inline resolution links: pending orders count → link to Pending Pool (#11), active claims count → link to Claimed Orders (#13), unreconciled cash count → link to Cash Ledger (#31). "Force Close" button (destructive) enabled after user acknowledges remaining blockers.
- **@suspended:** Outlet data displayed. Activate button visible.
- **@closed:** Read-only outlet data. No actions available.

## Claimed Order Detail
- **Loading:** Full-screen skeleton.
- **Populated:** Order items, full delivery address, COD total. Buttons: "Mark Ready" (if CLAIMED), "Cancel Claim" (if pre-pickup).
- **CLAIMED state:** Both buttons visible.
- **READY_FOR_PICKUP state:** "Mark Ready" replaced by "Awaiting Pickup" label. "Cancel Claim" still visible.
- **Post-pickup states:** All action buttons hidden; status badge shown.

## Task Queue (Delivery Agent)
- **Loading:** Skeleton list.
- **Empty:** "No tasks available right now."
- **Populated:** Task cards with outlet, order reference, creation time. "Assign" or "Pickup" button.
- **OUTLET_NOT_ACTIVE:** Banner warning.

## My Tasks — In-Progress (Screen #51)
- **@loading:** Skeleton list with placeholder stat cards in header.
- **@empty:** "No active tasks. Visit the Task Queue to pick up deliveries."
- **@populated:** Task cards for ASSIGNED and PICKED_UP tasks. Header shows three aggregate stats loaded from `GET /delivery/tasks/my/summary`: task count by status, total COD cash collected, total empty cylinders returned. Stats auto-refresh on pull-to-refresh and app foreground.
- **@error:** Inline error banner with retry.

## Task Detail
- **@ready_for_pickup:** Self-Assign CTA visible. Order summary visible. Delivery address redacted. Back navigation enabled.
- **@assigned:** Pick Up CTA visible. Full delivery address shown. Hardware back disabled (prevents accidental task abandonment).
- **@picked_up:** Order items, delivery address (full), COD amount. Buttons: "Complete Delivery", "Report Failure". Both buttons disabled while loading.
- **@completed:** Read-only summary: timestamp, cash amount, swaps. No actions available.
- **@failed:** Read-only failure reason display. No re-assign action.

## Complete Delivery Form
- **Default:** COD amount (read-only), swap lines pre-populated from custody, returned vendor dropdown per line, cash acknowledgment checkbox (unchecked), optional timestamp.
- **Validation error:** Highlight swap lines with size mismatch. "Please confirm all returned cylinder details."
- **Loading:** "Recording delivery…" spinner.
- **Success:** "Delivery Complete" confirmation screen with timestamp.

## Delivery Failure Screen
- **Default:** Radio group of 6 reason codes. "Confirm Failure" button.
- **Disabled:** Until reason selected.
- **Loading:** Submitting spinner.
- **Success:** "Delivery Failure Reported." No further actions.

## Walk-In Sale Form
- **Default:** Product selector (ACTIVE only). Stock shown as two columns: **Available** (unreserved, sellable now) and **Total** (including reserved). Quantity inputs, swap section per product, cash_received input, running total.
- **Validation:** Real-time total display; cash_received must equal total before submission enabled.
- **INVENTORY_INSUFFICIENT:** "Insufficient stock for selected quantity." per affected line.
- **@stock_conflict:** On 422 from selling reserved stock: inline error "X cylinders of this size are reserved for online orders."
- **@confirm_oversell:** If backend allows overselling (auto-unreserves): dialog "Selling this will release reservations for X online orders. Continue?"
- **Loading:** "Recording sale…"
- **Success:** Sale confirmation with sale_no.

## Inventory — Stock Levels
- **Loading:** Skeleton table.
- **Empty:** "No inventory recorded yet. Create a stock adjustment to start."
- **Populated:** Grouped by vendor → size → condition. Shows on_hand, reserved, available per row. "Adjust" button.

## Stock Adjustment Form
- **Default:** Size category dropdown, vendor selector, condition toggle (FULL/EMPTY), quantity delta input, reason code selector, optional note.
- **Validation:** Sign enforcement per reason (shown inline: "Opening balance requires a positive quantity").
- **Error — INVENTORY_INSUFFICIENT:** "Adjustment would result in negative stock."
- **Loading:** Submitting.
- **Success:** Confirmation; inventory screen refreshes.

## Cash Report — New (Agent)
- **Default:** List of RECORDED ONLINE_COD receipts with amount, date, order_no. Checkboxes. Derived total at bottom.
- **Empty:** "No receipts available for reporting."
- **Populated + selected:** "Submit Report" enabled. Reported total shown.
- **RESOURCE_VERSION_CONFLICT (409):** "One or more receipts already reported. Please refresh."

## Cash Report Accept (Supervisor)
- **Default:** Report details — agent name, receipt list, reported total. "Counted Cash" input field. "Accept" button.
- **Loading:** Processing.
- **Success:** "Report Accepted." Shows counted amount and variance if any.

## Notifications Inbox
- **Loading:** Skeleton cards.
- **Empty:** "No notifications yet."
- **Populated:** Notification cards sorted newest-first. Unread items visually distinct (bold/dot indicator). Tap to mark read.
- **Error:** Retry button.

## My Profile
- **Populated:** Display name, phone, verified badge, status badge.
- **Edit mode:** Inline form for display_name and primary_phone_e164. Save/Cancel.
- **@first_login:** After first login, if display_name is null, show profile completion interstitial before Home. display_name is required. "Skip" available. If skipped, persistent dismissible Home banner: "Complete your profile to help delivery agents find you."
- **RESOURCE_VERSION_CONFLICT:** "Profile updated by another session. Please refresh."

## Reconcile Empty Returns (Screen #32)
- **@loading:** Skeleton placeholder.
- **@empty:** "No empty cylinders to reconcile" empty state with illustration.
- **@ready:** Checkbox list of RETURNED_EMPTY custody items, grouped by vendor × size. Select-all toggle in header.
- **@reconciling:** Progress spinner overlay. Checkboxes disabled.
- **@success:** "X cylinders reconciled to outlet stock" confirmation with checkmark.
- **@error:** Inline error banner with error message and Retry button.

## Permission Grants List (Admin)
- **Loading:** Skeleton.
- **Empty:** "No grants configured yet."
- **Populated:** List with principal, action, resource, status, created_at. REVOKED grants grayed out. "Revoke" action per ACTIVE grant.

## Staff Onboarding (Screen #49) — see §10 inline design
> Full state catalog and 6-step wizard flow documented in the Staff Onboarding Wizard inline design (§10, after screen inventory table). States: `@lookup` → `@recipe_selection` → `@review` → `@confirming` → `@submitting` → `@success` | `@error` | `@duplicate_grant`. Entry: Permission Grants List (#46) FAB or Staff tab.

## Staff Offboard (Screen #50) — see §10 inline design
> Full state catalog and 5-step flow documented in the Staff Offboard inline design (§10, after screen inventory table). States: `@review` → `@confirming` → `@executing` → `@success` | `@partial_failure`. Entry: User Detail Admin (#45) → "Offboard Staff" action.

---

# Section 12 — State Transition Catalog

---

## OnlineOrder Status

| State | Definition |
|---|---|
| `PENDING` | Created by customer; awaiting outlet claim |
| `CLAIMED` | Outlet committed; stock reserved |
| `READY_FOR_PICKUP` | Outlet marked ready; delivery task created |
| `OUT_FOR_DELIVERY` | Agent picked up cylinders; in transit |
| `DELIVERED` | Successfully delivered and COD collected |
| `CUSTOMER_CANCELLED` | Cancelled by customer (pre-pickup) — terminal |
| `DELIVERY_FAILED` | Delivery failed after pickup — terminal |

**Valid transitions:**

| From | To | Trigger | UI |
|---|---|---|---|
| new | PENDING | Customer places order (OP-01) | "Pending" badge |
| PENDING | CLAIMED | Outlet claims (OP-03) | "Claimed" badge; address revealed |
| CLAIMED | READY_FOR_PICKUP | Outlet marks ready (OP-04) | "Ready for Pickup" badge |
| CLAIMED/READY_FOR_PICKUP | PENDING | Outlet cancels claim (OP-14) | Returns to pool |
| READY_FOR_PICKUP | OUT_FOR_DELIVERY | Agent pickups (OP-06) | "Out for Delivery" badge |
| OUT_FOR_DELIVERY | DELIVERED | Agent completes delivery (OP-07) | "Delivered" badge, delivered_at |
| OUT_FOR_DELIVERY | DELIVERY_FAILED | Agent fails delivery (OP-08) | "Delivery Failed" badge |
| PENDING/CLAIMED/READY_FOR_PICKUP | CUSTOMER_CANCELLED | Customer cancels (OP-13) | "Cancelled" badge — permanent |

**Terminal states:** `DELIVERED`, `CUSTOMER_CANCELLED`, `DELIVERY_FAILED` — no further transitions.
**UI color convention:** Standard traffic-light status mapping — PENDING: amber (warning); CLAIMED: blue (info); READY: teal (queued-positive); OUT_FOR_DELIVERY: purple (in-transit); DELIVERED: green (success); CANCELLED: gray (neutral-terminal); DELIVERY_FAILED: red (error). Overridable via design system theme tokens.

---

## DeliveryTask Status

| State | Definition |
|---|---|
| `READY_FOR_PICKUP` | Created when order marked ready; unassigned |
| `ASSIGNED` | Self-assigned by a delivery agent |
| `PICKED_UP` | Cylinders picked up; in agent's custody |
| `DELIVERED` | Successfully delivered — terminal |
| `FAILED` | Failed after pickup — terminal |
| `CANCELLED` | Cancelled due to order/claim cancellation — terminal |

**Valid transitions:**

| From | To | Trigger | Guard |
|---|---|---|---|
| new | READY_FOR_PICKUP | orders.mark_ready | — |
| READY_FOR_PICKUP | ASSIGNED | Agent self-assigns | assigned_agent_user_id must be null |
| READY_FOR_PICKUP/ASSIGNED | PICKED_UP | Agent confirms pickup | ASSIGNED: actor must equal assigned_agent_user_id; READY_FOR_PICKUP: self-assigns atomically |
| PICKED_UP | DELIVERED | Agent completes delivery | Actor = assigned_agent + custody owner |
| PICKED_UP | FAILED | Agent fails delivery | Actor = assigned_agent + custody owner |
| READY_FOR_PICKUP/ASSIGNED | CANCELLED | Customer cancel or outlet claim cancel | No pickup has occurred |

**Prohibited transitions (MVP):** ASSIGNED → READY_FOR_PICKUP (unassign), reassignment to different agent, PICKED_UP → ASSIGNED/READY_FOR_PICKUP.
**History reason codes:** FAILED rows: delivery failure reason code. CANCELLED rows: CUSTOMER_CANCELLED or CLAIM_CANCELLED.

---

## OrderClaim Status

| State | Definition |
|---|---|
| `ACTIVE` | Outlet committed to the order; reservation held |
| `CANCELLED` | Claim released (by outlet or customer) |
| `COMPLETED` | Order successfully delivered |

**Transitions:**
- new → ACTIVE (on claim)
- ACTIVE → CANCELLED (outlet cancel or customer cancel, pre-pickup) — `cancel_reason`: OUTLET_CANCELLED or CUSTOMER_CANCELLED
- ACTIVE → COMPLETED (on delivery completion)

---

## InventoryReservation Status

| State | Definition |
|---|---|
| `ACTIVE` | Stock held for a claimed order |
| `CONSUMED` | Stock taken at pickup |
| `RELEASED` | Hold released (order cancelled) |

**Transitions:**
- new → ACTIVE (on claim)
- ACTIVE → CONSUMED (on pickup)
- ACTIVE → RELEASED (on claim cancel or customer cancel)

---

## CashReceipt Status

| State | Definition |
|---|---|
| `RECORDED` | Cash received; not yet in a report |
| `REPORTED` | Included in a submitted cash report |
| `ACCEPTED` | Cash report accepted by supervisor |

**Transitions:**
- new → RECORDED (walk-in sale or delivery completion)
- RECORDED → REPORTED (included in cash report submission)
- REPORTED → ACCEPTED (cash report accepted)

**Blocked operations:**
- REPORTED/ACCEPTED receipts cannot be added to a new cash report (`RESOURCE_VERSION_CONFLICT`).
- Voiding and reversal are post-MVP.

---

## CashReport Status

| State | Definition |
|---|---|
| `SUBMITTED` | Agent submitted; awaiting supervisor |
| `ACCEPTED` | Supervisor accepted; cash transferred |

**Transitions:**
- new → SUBMITTED (on submit)
- SUBMITTED → ACCEPTED (on supervisor accept)

**Terminal state:** `ACCEPTED`.

---

## ProductPrice Status

| State | Definition |
|---|---|
| `ACTIVE` | The current price used for new orders/sales |
| `SUPERSEDED` | Replaced by a newer price |

**Transition:** ACTIVE → SUPERSEDED (when a new price update occurs; the old active price is superseded).

---

## Vendor Status

| State | Definition |
|---|---|
| `ACTIVE` | Visible in self-service reads; usable in new products/orders |
| `INACTIVE` | Hidden from self-service; usable for historical records and returned empties |

**Transitions:** ACTIVE ↔ INACTIVE via `PATCH /catalog/vendors/{id}`. Inactivation blocked if ACTIVE products reference the vendor.
Vendor `version` starts at 1 and increments once per successful display-name or status mutation; clients do not submit version
preconditions in MVP. Until product behavior lands, the backend treats the absent product table as no ACTIVE products; once the
product table exists, dependency/read failure fails closed and leaves the vendor unchanged.

---

## Product Status

| State | Definition |
|---|---|
| `ACTIVE` | Visible in self-service reads; sellable |
| `INACTIVE` | Hidden from self-service; cannot start new sales/orders |

**Transitions:** ACTIVE ↔ INACTIVE via `PATCH /catalog/products/{id}`. Reactivation requires active vendor, active size, and one ACTIVE price.

---

## Outlet Status

| State | Definition |
|---|---|
| `DRAFT` | Admin setup; no business operations allowed |
| `ACTIVE` | Fully operational; new work allowed |
| `SUSPENDED` | Blocked for new work; in-flight drain only |
| `CLOSED` | Terminal; read-only; after close-readiness checks pass |

**Transitions:**
- DRAFT → ACTIVE (activate)
- ACTIVE → SUSPENDED (suspend)
- SUSPENDED → ACTIVE (re-activate)
- DRAFT/ACTIVE/SUSPENDED → CLOSED (close — requires no blockers)

**Blocked at CLOSED:** All mutations. Update, activate, suspend → `OUTLET_INVALID_STATUS_TRANSITION`.
**Blocked at SUSPENDED:** New claims, walk-in sales, inventory adjustments, new delivery pickups. In-flight delivery completion/failure/cash reporting allowed as drain workflows.

---

## PermissionGrant Status

| State | Definition |
|---|---|
| `ACTIVE` | Grant in effect; Cedar evaluates it |
| `REVOKED` | Grant revoked; Cedar ignores it |

**Transition:** ACTIVE → REVOKED (via `DELETE /authorization/grants/{policy_id}`). No reactivation — re-grant creates a new document.

---

## Notification Status

| State | Definition |
|---|---|
| `PENDING` | Created; worker has not yet claimed it |
| `CLAIMED` | Worker leased it for sending |
| `SENT` | Successfully delivered |
| `FAILED` | Terminal failure after retries |

**Transitions:** System-driven by notification dispatch worker. Not client-controllable. `read_at` is tracked separately via `notification_read_states`.

---

## Task Detail (Screen #16) — UI State Transitions

| Transition | Trigger |
|---|---|
| `@ready_for_pickup` → `@assigned` | tap Self-Assign → `POST /delivery/tasks/{id}/assign` success |
| `@assigned` → `@picked_up` | tap Pick Up → `POST /delivery/tasks/{id}/pickup` success |
| `@picked_up` → `@completed` | tap Complete Delivery → `POST /delivery/tasks/{id}/deliver` success |
| `@picked_up` → `@failed` | tap Fail Delivery → `POST /delivery/tasks/{id}/fail` success |
| `@completed` | (terminal, read-only) |
| `@failed` | (terminal, read-only) |

## Reconcile Empty Returns (Screen #32) — UI State Transitions

| Transition | Trigger |
|---|---|
| `@loading` → `@ready` | `GET` success, items.length > 0 |
| `@loading` → `@empty` | `GET` success, items.length == 0 |
| `@ready` → `@reconciling` | tap Reconcile Selected → `POST` success pending |
| `@reconciling` → `@success` | API success |
| `@reconciling` → `@error` | API failure |
| `@error` → `@reconciling` | tap Retry |
| `@empty` | (terminal, read-only) |
| `@success` | (terminal, auto-dismiss after 3s) |

## My Tasks — In-Progress (Screen #51) — UI State Transitions

| Transition | Trigger |
|---|---|
| `@loading` → `@populated` | `GET /delivery/tasks/my` success, tasks.length > 0 |
| `@loading` → `@empty` | `GET /delivery/tasks/my` success, tasks.length == 0 |
| `@loading` → `@error` | `GET /delivery/tasks/my` failure |
| `@populated` → `@loading` | pull-to-refresh or app foreground |
| `@empty` → `@loading` | pull-to-refresh or navigate to Task Queue and back |
| `@error` → `@loading` | tap Retry |
