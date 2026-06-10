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
| Read outlet details | Outlet detail |

**Can participate in but not initiate:** Receiving notifications about delivery task updates.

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
| Read order detail incl. full address (PICKED_UP only) | Task detail → View Order (`GET /orders/{id}` — auto-granted at pickup) |
| Self-assign task | Task detail → Assign |
| Pick up order | Task detail → Confirm Pickup |
| Complete delivery | Delivery task (PICKED_UP) → Complete |
| Fail delivery | Delivery task (PICKED_UP) → Report Failure |
| Submit cash report | Cash Reports → New Report |
| View own cash reports | Cash Reports list (`GET /delivery/cash-reports`) |
| Register FCM token | Automatic on login |
| View own notifications | Notifications tab |

**Address access:** The full delivery address on `GET /orders/{id}` is accessible after pickup. The pickup workflow auto-grants `orders.read` on `Order::<order_id>` to the assigned agent — no separate operational grant required.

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
| Reconcile empty returns (if also granted `fulfillment.custody.reconcile`) | Delivered task detail |

---

## Catalog Administrator

**Navigation entry point after auth:** Catalog management screen.

**Can initiate:** Create/update vendor, create/update product, update product price.
**Explicitly unavailable:** Inventory operations, order operations, cash operations.

---

## Outlet Administrator

**Navigation entry point after auth:** Outlets admin list.

**Can initiate:** Create outlet, update outlet master data, activate/suspend/close outlet.

---

## Permission Administrator

**Navigation entry point after auth:** User lookup / Permission grants screen.

**Can initiate:** Look up users, grant permissions, revoke permissions, view effective permissions, view grants list.
**Explicitly unavailable:** Cannot create roles, bundles, or groups. Cannot change user status.

---

# Section 10 — Screen & Navigation Architecture

> [INFERRED] from domain entities, operations, and actor flows.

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
| 15b | **My Tasks (In-Progress)** | Delivery agent: ASSIGNED + PICKED_UP tasks via `GET /delivery/tasks/my` | DeliveryTask |
| 16 | **Task Detail** | Delivery agent: single task with order info and actions | DeliveryTask |
| 17 | **Pickup Confirmation** | Delivery agent confirms physical pickup | DeliveryTask → pickup |
| 18 | **Complete Delivery** | Agent: COD ack + swap entry form | CompleteDeliveryCommand |
| 19 | **Delivery Failure** | Agent: reason code selection | FailDeliveryCommand |
| 20 | **Walk-In Sale** | Outlet: product selector + swap + cash entry | WalkInSale |
| 21 | **Walk-In Sale Confirmation** | Post-sale confirmation with sale_no | WalkInSale |
| 22 | **Inventory — Stock Levels** | Outlet: lots by vendor/size/condition | InventoryLot |
| 23 | **Inventory — Movement History** | Outlet: append-only movement ledger | InventoryMovement |
| 24 | **Stock Adjustment** | Outlet: delta + reason code form | StockAdjustment |
| 24b | **Walk-In Sale History** | Outlet: paginated sales list via `GET /outlets/{id}/walk-in-sales` | WalkInSale |
| 25 | **Cash Receipts List** | [INFERRED] Outlet/agent's receipts | CashReceipt |
| 26 | **Cash Receipt Detail** | Single receipt | CashReceipt |
| 27 | **Cash Report — New** | Agent: select RECORDED receipts to submit | CashReport |
| 28 | **Cash Report — Submitted** | Agent: view submitted report | CashReport |
| 29 | **Cash Reports List** | Agent/Supervisor: paginated reports via `GET /delivery/cash-reports` | CashReport |
| 30 | **Cash Report Accept** | Supervisor: enter counted cash, accept | CashReport → accept |
| 31 | **Cash Ledger** | Outlet: append-only cash ledger entries | CashLedgerEntry |
| 32 | **Reconcile Empty Returns** | Supervisor: reconcile RETURNED_EMPTY custody | DeliveryCustodyItem |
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
| 43 | **Catalog Admin — Product Edit** | Admin: create/update product + price | Product, ProductPrice |
| 44 | **User Lookup** | Permission admin: find user by ID/cognito_sub | User |
| 45 | **User Detail (Admin)** | Admin: user profile + permissions | User, EffectivePermission |
| 46 | **Permission Grants List** | Admin: all active grants | PermissionGrant |
| 47 | **Grant Permission** | Admin: add new grant | PermissionGrant |
| 48 | **Effective Permissions** | Admin/user: flat list of active permissions | EffectivePermission |

---

## Navigation Map

```
Auth Flow (Modal/Full-screen):
  Login - Phone Entry → Login - OTP Verification → Home/Dashboard

Bottom Tab Navigation by actor context:
  Customer tabs: [Catalog] [My Orders] [Notifications] [Profile]
  Outlet Operator tabs: [Pending Pool] [Claimed Orders] [Inventory] [Cash] [Profile]
  Delivery Agent tabs: [Task Queue] [Cash Reports] [Notifications] [Profile]
  Admin tabs: [Outlets] [Catalog] [Users/Permissions] [Profile]
  Supervisor tabs: [Cash Reports] [Outlet] [Profile]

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
  Users/Permissions → User Lookup → User Detail → Grant Permission | Effective Permissions
  Profile → Edit Profile

Modals:
  Confirmation dialogs (Claim, Pickup, Cancel, Fail Delivery, Close Outlet)
  Error/status sheets

Deep Links (from push notifications):
  /orders/{id} → Order Detail (Customer) or Claimed Order Detail (Outlet) — context-dependent
  /delivery/tasks/{id} → Task Detail (Delivery Agent)
  /notifications/my → Notifications Inbox
```

---

## Screen Ownership (actor access)

| Screen | Customer | Outlet Operator | Delivery Agent | Cash Supervisor | Catalog Admin | Outlet Admin | Permission Admin |
|---|---|---|---|---|---|---|---|
| Login screens | All | All | All | All | All | All | All |
| Catalog - Product List | ✓ | ✓ | ✓ | — | ✓ (all statuses) | — | — |
| Cart / Checkout | ✓ | — | — | — | — | — | — |
| My Orders (Customer) | ✓ | — | — | — | — | — | — |
| Order Detail (Customer) | ✓ | — | — | — | — | — | — |
| Pending Pool | — | ✓ | — | — | — | — | — |
| Claimed Orders / Detail | — | ✓ | — | — | — | — | — |
| Task Queue / Detail | — | — | ✓ | — | — | — | — |
| Complete/Fail Delivery | — | — | ✓ | — | — | — | — |
| Walk-In Sale | — | ✓ | — | — | — | — | — |
| Inventory | — | ✓ | — | — | — | — | — |
| Cash Receipts / Ledger | — | ✓ | ✓ (own) | ✓ | — | — | — |
| Cash Report (submit) | — | — | ✓ | — | — | — | — |
| Cash Report (accept) | — | — | — | ✓ | — | — | — |
| Reconcile Empties | — | — | — | ✓ | — | — | — |
| Notifications Inbox | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| My Profile | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Outlets (admin) | — | — | — | — | — | ✓ | — |
| Catalog Admin | — | — | — | — | ✓ | — | — |
| User Lookup / Permissions | — | — | — | — | — | — | ✓ |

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

## Home / Dashboard
- **Loading:** Skeleton cards for each role tile.
- **Populated:** Role-contextual tiles (Pending Orders count, Task Queue count, Inventory alert, etc.) derived from available permissions.
- **Error:** Retry button if profile load fails.

## Pending Order Pool
- **Loading:** Skeleton list items.
- **Empty:** "No pending orders right now. Check back soon."
- **Populated:** List items with order_no, delivery area (locality, city), total amount. "Claim" button per item.
- **OUTLET_NOT_ACTIVE error:** Banner: "Your outlet is not active. Contact your administrator."
- **Loading next page:** Loading indicator at list bottom during cursor fetch.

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

## Task Detail (PICKED_UP)
- **Populated:** Order items, delivery address (full), COD amount. Buttons: "Complete Delivery", "Report Failure".
- **Disabled states:** Both buttons disabled while loading.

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
- **Default:** Product selector (ACTIVE only), quantity inputs, swap section per product, cash_received input, running total.
- **Validation:** Real-time total display; cash_received must equal total before submission enabled.
- **INVENTORY_INSUFFICIENT:** "Insufficient stock for selected quantity." per affected line.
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
- **RESOURCE_VERSION_CONFLICT:** "Profile updated by another session. Please refresh."

## Permission Grants List (Admin)
- **Loading:** Skeleton.
- **Empty:** "No grants configured yet."
- **Populated:** List with principal, action, resource, status, created_at. REVOKED grants grayed out. "Revoke" action per ACTIVE grant.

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
**UI color convention:** [INFERRED] PENDING: amber; CLAIMED: blue; READY: teal; OUT_FOR_DELIVERY: purple; DELIVERED: green; CANCELLED: gray; DELIVERY_FAILED: red.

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
