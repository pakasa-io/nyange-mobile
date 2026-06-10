# Section 3 — User Access Flows

> Source: `01-business/tenant-and-user-model.md`, `03-platform/cognito.yml`, `04-modules/identity-access/`, `04-modules/identity-access/workflows/first-login-user-provisioning.yml`, `04-modules/identity-access/staff-onboarding-runbook.yml`, `04-modules/identity-access/operational-access-recipes.yml`, `03-platform/authorization-action-catalog.yml`

---

## 3.1 Authentication & Session Lifecycle

**Auth mechanism:** AWS Cognito, passwordless SMS OTP. Access token is a Cognito JWT (RS256). The mobile app sends `Authorization: Bearer <access-token>` on every request.

**Token requirements the client must enforce:**
- Send only access tokens (not ID tokens or refresh tokens)
- Re-authenticate when any request returns `AUTHENTICATION_REQUIRED` (401)
- Do not send Cognito groups, scopes, or custom claims for authorization — server ignores them

**First login provisioning (automatic, server-side):**
1. User completes Cognito SMS OTP flow and obtains an access token.
2. On the first authenticated API call, the server detects a new `cognito_sub` and creates an `ACTIVE` users row.
3. If the Cognito token contains a verified `phone_number`, the server creates or confirms one PHONE alias (normalized to E.164). If the phone is already claimed by another user → `USER_ALIAS_CONFLICT` (409).
4. The server automatically grants the following self-service Cedar policies:
   - `catalog.size.read` on `System:self-service`
   - `catalog.vendor.read` on `System:self-service`
   - `catalog.product.read` on `System:self-service`
   - `identity.me.read` on `User:self`
   - `identity.user.update` on `User:<self_id>`
   - `orders.create` on `System:self-service`
   - `notifications.read` on `User:self`
   - `notifications.mark_read` on `User:self`
   - `identity.permission.read` on `User:self`
5. Upon order creation, additional per-order grants are provisioned:
   - `orders.self.read` on `Order::<order_id>`
   - `orders.status.read` on `Order::<order_id>`
   - `orders.customer.cancel` on `Order::<order_id>`

**Non-ACTIVE user handling:**
- If a valid token maps to a `SUSPENDED` or `DELETED` user row, the server returns `USER_NOT_ACTIVE` (403) before any Cedar check.
- Mobile client: clear session, show "account unavailable" screen, offer support contact.

**Session end:** No server-side session. The client discards the access token and forces re-authentication through Cognito.

---

## 3.2 Actor Roles & Permission Boundaries

There are no application roles. Access is determined entirely by Cedar policy grants. The following "actor types" are documentation-only groupings based on which actions a user has been granted.

### Customer (Self-Service User)
Automatically provisioned on first login.

**Can see/initiate:**
- Browse ACTIVE products, vendors, sizes (catalog)
- Place online orders (`orders.create`)
- Read own orders and order status
- Cancel own order before pickup
- Read own notifications, mark notifications read
- Read/update own user profile

**Cannot:**
- See other users' orders, inventory, cash, or delivery tasks
- See full delivery addresses of other users' orders
- Access any outlet-scoped operations without additional grants

**First screen after auth:** [INFERRED] Home screen with catalog browsing and order history tabs.

---

### Outlet Operator
Requires explicit grants on a specific `Outlet::<outlet_id>` resource.

**Typical grants (from documentation-only recipes):**
- `orders.pool.read` on `Outlet::<outlet_id>` — view pending order pool
- `orders.claim` on `Outlet::<outlet_id>` — claim orders
- `orders.claim.cancel` on `Outlet::<outlet_id>` — cancel outlet's claim
- `orders.mark_ready` on `Outlet::<outlet_id>` — mark order ready for pickup
- `inventory.read` on `InventoryScope::<outlet_id>`
- `inventory.movement.read` on `InventoryScope::<outlet_id>`
- `inventory.adjust` on `InventoryScope::<outlet_id>`
- `fulfillment.custody.reconcile` on `DeliveryScope::<outlet_id>` — reconcile returned empty cylinders to stock
- `cash.walkin_sale.create` on `CashScope::<outlet_id>`
- `cash.receipt.read` on `CashScope::<outlet_id>`
- `cash.ledger.read` on `CashScope::<outlet_id>`
- `outlets.read` on `Outlet::<outlet_id>`

**Cannot (without additional grants):**
- Access another outlet's data
- Manage outlet status (activate/suspend/close)
- Accept cash reports
- Manage permissions

**First screen after auth:** [INFERRED] Outlet dashboard with pending order pool.

---

### Delivery Agent
Requires explicit `DeliveryScope` and `CashScope` grants plus an `ACTIVE` `DeliveryAgentProfile` row.

**Typical grants:**
- `fulfillment.ready.read` on `DeliveryScope::<outlet_id>`
- `fulfillment.task.assign` on `DeliveryScope::<outlet_id>`
- `fulfillment.task.pickup` on `DeliveryScope::<outlet_id>`
- `fulfillment.task.deliver` on `DeliveryScope::<outlet_id>`
- `fulfillment.task.fail` on `DeliveryScope::<outlet_id>`
- `fulfillment.task.read` on `DeliveryScope::<outlet_id>`
- `cash.report.submit` on `CashScope::<outlet_id>`

**Additional requirement (not a Cedar grant):** An `ACTIVE` `delivery_agent_profiles` row is required before assign and pickup.

**Cannot initiate:** Walk-in sales, inventory adjustments, claiming orders, marking orders ready, accepting cash reports.

**First screen after auth:** [INFERRED] Ready task queue for their assigned outlet.

---

### Cash Supervisor / Manager
Requires explicit `CashScope` grants.

**Typical grants:**
- `cash.report.accept` on `CashScope::<outlet_id>`
- `cash.receipt.read` on `CashScope::<outlet_id>`
- `cash.ledger.read` on `CashScope::<outlet_id>`
- `fulfillment.custody.reconcile` on `DeliveryScope::<outlet_id>` — reconcile returned empty cylinders to stock

**First screen after auth:** [INFERRED] Submitted cash reports list.

---

### Catalog Administrator
Requires system-level catalog grants.

**Typical grants:**
- `catalog.vendor.create` on `System:catalog-admin`
- `catalog.vendor.update` on `System:catalog-admin`
- `catalog.product.create` on `System:catalog-admin`
- `catalog.product.update` on `System:catalog-admin`
- `catalog.price.update` on `System:catalog-admin`
- `catalog.vendor.read` on `System:catalog-admin` (to see INACTIVE vendors)
- `catalog.product.read` on `System:catalog-admin`

**First screen after auth:** [INFERRED] Catalog management screen.

---

### Outlet Administrator
Requires outlet management grants.

**Typical grants:**
- `outlets.create` on `System:outlets-admin`
- `outlets.read` on `Outlet::<outlet_id>` (per outlet)
- `outlets.update` on `Outlet::<outlet_id>`
- `outlets.activate` on `Outlet::<outlet_id>`
- `outlets.suspend` on `Outlet::<outlet_id>`
- `outlets.close` on `Outlet::<outlet_id>`

---

### Permission Administrator (Identity Admin)
Requires system authorization grants.

**Typical grants:**
- `identity.permission.grant` on `System:authorization`
- `identity.permission.revoke` on `System:authorization`
- `identity.permission.read` on `System:authorization`
- `identity.user.read` on `System:users-admin`

**Can:** Grant and revoke Cedar policy documents, look up users by user_id or cognito_sub.
**Cannot:** Create roles, groups, or permission bundles. Cannot change user status.

---

### Staff Onboarding Flow [INFERRED from runbook]

1. Operator creates Cognito account for the staff user (outside the app).
2. Staff user signs in via SMS OTP → first-login provisioning creates ACTIVE user with self-service grants only.
3. Permission manager uses `GET /users/lookup?cognito_sub=<sub>` to resolve the user's `users.id`.
4. Permission manager issues `POST /authorization/grants` for each required action/resource tuple.
5. For delivery agents: controlled operational setup creates an `ACTIVE` `delivery_agent_profiles` row for the user.
6. Permission manager verifies via `GET /authorization/effective-permissions?principal_user_id=<id>`.

**Note:** Steps 1, 5 are outside the mobile API. The mobile app supports steps 3, 4, and 6 via the admin screens.

---

### Role Transitions

There are no role transitions in the traditional sense — capability changes are effected by granting or revoking Cedar policy documents.

**Gaining outlet operator access:** Permission admin grants outlet-specific actions. Takes effect immediately on the next Cedar evaluation.

**Losing access:** Permission admin revokes the relevant policy documents via `DELETE /authorization/grants/{policy_id}`, or the Cognito account is disabled outside the app. Access removed immediately.

---

## 3.3 Permission Boundary Summary (UX Outcomes)

| What | Customer | Outlet Operator | Delivery Agent | Cash Supervisor | Catalog Admin | Outlet Admin | Permission Admin |
|---|---|---|---|---|---|---|---|
| Browse catalog | Visible (ACTIVE only) | Visible (ACTIVE only) | Visible (ACTIVE only) | — | Visible (all statuses) | — | — |
| Place order | Enabled | — | — | — | — | — | — |
| Pending order pool | Hidden | Visible (own outlet) | Hidden | — | — | — | — |
| Full delivery address | Own orders only | After claim | After assignment | — | — | — | — |
| Claim order | Hidden | Enabled (own outlet, ACTIVE) | Hidden | — | — | — | — |
| Mark ready | Hidden | Enabled (own claimed order) | Hidden | — | — | — | — |
| Delivery task queue | Hidden | Hidden | Visible (own outlet) | — | — | — | — |
| Assign/Pickup/Deliver | Hidden | Hidden | Enabled (own outlet, ACTIVE profile) | — | — | — | — |
| Walk-in sale | Hidden | Enabled (ACTIVE outlet) | Hidden | — | — | — | — |
| Inventory read/adjust | Hidden | Enabled (own outlet) | Hidden | — | — | — | — |
| Cash ledger/receipt | Hidden | Enabled (own outlet) | Receipts: own COD | Enabled | — | — | — |
| Submit cash report | Hidden | Hidden | Enabled (own receipts) | — | — | — | — |
| Accept cash report | Hidden | Hidden | Hidden | Enabled | — | — | — | — |
| Manage catalog | Hidden | Hidden | Hidden | — | Enabled | — | — |
| Manage outlet status | Hidden | Hidden | Hidden | — | — | Enabled | — |
| Grant/revoke permissions | Hidden | Hidden | Hidden | — | — | — | Enabled |
| Read own notifications | Visible | Visible | Visible | Visible | Visible | Visible | Visible |

---

# Section 4 — Workflows & Business Process Flows

> Source: `04-modules/*/workflows/*.yml`, `04-modules/*/state-transitions.yml`, `01-business/order-fulfillment-rules.yml`, `01-business/inventory-and-swap-rules.yml`, `01-business/cash-and-ledger-rules.yml`

---

## WF-01: Customer Places Online Order

**Trigger:** Customer taps "Place Order" on the order review screen.
**Actor:** Customer (requires `orders.create` on `System:self-service`)

**Preconditions:**
- Customer authenticated with ACTIVE user account
- Cart contains ≥1 ACTIVE product items
- Delivery address provided and valid

**Sequence:**
1. Customer reviews cart (products, quantities, computed total).
   UI: Order summary with line items, total amount, delivery address form.
2. Customer taps "Confirm Order".
   UI: Loading spinner. Client generates and attaches `Idempotency-Key`.
3. Server validates products are ACTIVE, prices exist, order total > 0.
4. Server creates `OnlineOrder` (status: PENDING), `OnlineOrderItem` snapshots, grants customer `orders.self.read`, `orders.status.read`, `orders.customer.cancel` on the new order.
5. Response returns the full `OnlineOrder` DTO.
   UI: Transition to Order Confirmation screen with order_no. Notification may arrive shortly.

**Happy path outcome:** Order is `PENDING`, appears in outlet operators' pending pools.

**Failure modes:**
- `CATALOG_NOT_SELLABLE` (409): One or more products became INACTIVE between cart load and submission. UI: "Some items are no longer available. Please update your cart."
- `VALIDATION_FAILED` (400): Missing required fields, invalid delivery address format. UI: Highlight invalid fields.
- `AUTHENTICATION_REQUIRED` (401): Session expired. UI: Re-login prompt.

---

## WF-02: Outlet Operator Views Pending Order Pool

**Trigger:** Operator opens the Pending Orders screen or refreshes the list.
**Actor:** Outlet Operator (requires `orders.pool.read` on `Outlet::<outlet_id>`)

**Preconditions:**
- Operator has `orders.pool.read` grant for the target outlet
- Outlet must be ACTIVE (DRAFT/SUSPENDED/CLOSED return `OUTLET_NOT_ACTIVE`)

**Sequence:**
1. App calls `GET /orders/pending?outlet_id=<id>` (paginated, newest-first).
2. Server returns `PendingOrderSummary[]` — each item has `id`, `order_no`, `status=PENDING`, `currency`, `total_minor`, `delivery_area` (locality, city, country_code). **No PII.**
3. UI: Scrollable list of pending orders showing order number, delivery area, total, and a "Claim" button.
4. Operator scrolls to load more (cursor pagination).

**Empty state:** "No pending orders" message.

**Note:** The pool is **not filtered by available stock.** Stock check happens at claim time.

---

## WF-03: Outlet Operator Claims an Order

**Trigger:** Operator taps "Claim" on a pending order.
**Actor:** Outlet Operator (requires `orders.claim` on `Outlet::<outlet_id>`)

**Preconditions:**
- Order status is `PENDING`
- Outlet status is `ACTIVE`
- No other active claim exists for the order
- Sufficient FULL stock available for all order lines

**Sequence:**
1. Operator taps "Claim" and optionally reviews order details.
   UI: Confirmation dialog showing order items and total.
2. Client calls `POST /orders/{order_id}/claim` with `{ outlet_id }`.
   Client generates `Idempotency-Key`.
3. Server atomically: checks order status, checks outlet ACTIVE, checks no existing active claim, reserves stock for all lines.
4. Server creates `OrderClaim` (status: ACTIVE), `InventoryReservation` (status: ACTIVE), transitions order to `CLAIMED`.
5. Response returns `OrderClaim` DTO.
   UI: Order moves to "My Orders" / Claimed view. Order shows full delivery address now.

**Failure modes:**
- `ORDER_NOT_PENDING` (409): Order was already claimed by another outlet. UI: "Order is no longer available."
- `ACTIVE_CLAIM_EXISTS` (409): Concurrent claim from another outlet. Same handling as above.
- `INVENTORY_INSUFFICIENT` (422): Not enough FULL stock. UI: "Insufficient stock for this order. Check inventory before trying again."
- `OUTLET_NOT_ACTIVE` (409): Outlet not in ACTIVE status. UI: "Your outlet is not active."

---

## WF-04: Outlet Operator Marks Order Ready for Pickup

**Trigger:** Operator taps "Mark Ready" on a claimed order.
**Actor:** Outlet Operator (requires `orders.mark_ready` on `Outlet::<outlet_id>`)

**Preconditions:**
- Order status is `CLAIMED`
- Outlet status is `ACTIVE`
- The actor's outlet is the `claimed_outlet_id`

**Sequence:**
1. Operator verifies stock is physically packed and ready.
   UI: Claimed order detail screen with "Mark Ready" button.
2. Client calls `POST /orders/{order_id}/ready`.
3. Server transitions order to `READY_FOR_PICKUP`, creates `DeliveryTask` (status: READY_FOR_PICKUP), queues notification intent for delivery agents.
4. Response: empty `SuccessEnvelope`.
   UI: Order status updates to "Ready for Pickup". Delivery task becomes visible to delivery agents.

**Failure modes:**
- `ORDER_NOT_PENDING` (409): Order not in CLAIMED state. UI: Refresh order status.
- `OUTLET_NOT_ACTIVE` (409): Outlet suspended mid-workflow. UI: Notify operator.
- `RESOURCE_VERSION_CONFLICT` (409): Concurrent modification. UI: Retry with fresh data.

---

## WF-05: Delivery Agent Views Ready Task Queue

**Trigger:** Agent opens the Task Queue screen.
**Actor:** Delivery Agent (requires `fulfillment.ready.read` on `DeliveryScope::<outlet_id>`)

**Preconditions:**
- Agent has `fulfillment.ready.read` grant for the outlet
- Outlet must be ACTIVE

**Sequence:**
1. App calls `GET /delivery/ready-orders?outlet_id=<id>` (paginated).
2. Server returns `DeliveryTask[]` where status=`READY_FOR_PICKUP` and `assigned_agent_user_id=null`.
3. UI: List of unassigned ready tasks showing task id, order reference, creation time.

**Note:** This endpoint shows only unassigned tasks. ASSIGNED tasks already claimed by someone else are not shown here. For assigned/in-progress tasks, use `GET /delivery/tasks/{id}`.

---

## WF-06: Delivery Agent Self-Assigns and Picks Up

**Trigger:** Agent taps "Assign" or "Pickup" on a ready task.
**Actor:** Delivery Agent (requires `fulfillment.task.assign` and `fulfillment.task.pickup` on `DeliveryScope::<outlet_id>`)
**Additional requirement:** ACTIVE `delivery_agent_profiles` row.

**Assign sequence:**
1. Agent taps "Assign to Me" on a `READY_FOR_PICKUP` task.
   UI: Confirmation dialog.
2. Client calls `POST /delivery/tasks/{id}/assign` (no body).
3. Server transitions task to `ASSIGNED`, sets `assigned_agent_user_id` to actor.
4. Response: empty `SuccessEnvelope`. Client re-reads task to show updated state.

**Pickup sequence (can follow assign or combine — a `READY_FOR_PICKUP` task can also be picked up directly, which self-assigns and picks up in one step):**
1. Agent at outlet confirms physical cylinders received.
   UI: Task detail showing order items with "Confirm Pickup" button.
2. Client calls `POST /delivery/tasks/{id}/pickup` (no body).
3. Server checks `assigned_agent_user_id` equals actor, checks ACTIVE profile, checks reservation is ACTIVE.
4. Server transitions task to `PICKED_UP`, consumes inventory reservation, creates `DeliveryCustodyItem` rows (PICKUP_FULL per product line), transitions order to `OUT_FOR_DELIVERY`.
5. Response: empty `SuccessEnvelope`.
   UI: Task now shows "Out for Delivery" state. Navigation shows full delivery address.

**Failure modes:**
- `DELIVERY_AGENT_NOT_ACTIVE` (409): Profile inactive. UI: "Contact your administrator to activate your delivery profile."
- `OUTLET_NOT_ACTIVE` (409): Outlet suspended. UI: "Outlet is not active."
- `RESERVATION_NOT_ACTIVE` (409): Reservation was released (order cancelled). UI: "Order is no longer active."
- `RESOURCE_VERSION_CONFLICT` (409): Another agent picked up simultaneously. UI: Refresh and show task unavailable.

---

## WF-07: Delivery Agent Completes Delivery

**Trigger:** Agent taps "Complete Delivery" after delivering to customer.
**Actor:** Delivery Agent (requires `fulfillment.task.deliver` on `DeliveryScope::<outlet_id>`)

**Preconditions:**
- Task status is `PICKED_UP`
- `assigned_agent_user_id` equals actor
- All PICKUP_FULL custody items exist and belong to this task
- `acknowledged_cash_collected` must be `true`
- `swap_items` must match custody aggregates exactly (one line per size_category_id × issued_vendor_id)
- `returned_quantity` must equal `issued_quantity` for each line

**Sequence:**
1. Agent arrives at delivery location, collects cash from customer, receives empty cylinders.
   UI: Delivery detail screen showing order total (read-only), swap item entry form.
2. Agent fills in returned vendor for each swap line (returned quantity is pre-filled from custody).
3. Agent checks "I confirm I collected KES X.XX in cash" checkbox.
4. Optional: agent enters `delivered_at_client` timestamp (display only, subject to bounds validation).
5. Client calls `POST /delivery/tasks/{id}/deliver` with `CompleteDeliveryCommand`.
6. Server validates swap items against locked custody aggregates, creates COD `CashReceipt` (RECORDED), records `CashLedgerEntry` (COD_CASH_IN for agent), creates `CylinderSwap`, records inventory movements (RESERVATION_CONSUME_FULL for issued, RETURNED_EMPTY → in custody for empties), transitions task to `DELIVERED`, transitions order to `DELIVERED`.
7. Response: empty `SuccessEnvelope`.
   UI: Task shows "Delivered" with timestamp. Order history shows "Delivered".

**Failure modes:**
- `INVALID_SWAP_SIZE` (422): Returned empty size doesn't match issued size. UI: "Returned cylinder size does not match issued size."
- `BUSINESS_RULE_VIOLATION` (422): Quantity mismatch, missing swap lines, or acknowledged_cash_collected is false. UI: "Please review swap details and confirm cash collection."
- `OUTLET_NOT_ACTIVE` (409): Rare edge case (outlet suspended after pickup). Show error; agent can still complete as this is a drain workflow — [NEEDS CLARIFICATION: server behavior when outlet suspended during delivery drain].
- `RESOURCE_VERSION_CONFLICT` (409): Duplicate attempt after first succeeded. UI: Show stored result (Idempotency-Replayed header).

---

## WF-08: Delivery Agent Fails Delivery

**Trigger:** Agent taps "Report Failure" on a PICKED_UP task.
**Actor:** Delivery Agent (requires `fulfillment.task.fail` on `DeliveryScope::<outlet_id>`)

**Preconditions:**
- Task status is `PICKED_UP`
- `assigned_agent_user_id` equals actor

**Sequence:**
1. Agent cannot complete delivery; selects a reason code.
   UI: Reason code selection screen (radio buttons): CUSTOMER_UNAVAILABLE / CUSTOMER_REFUSED / ADDRESS_INACCESSIBLE / SAFETY_RISK / VEHICLE_OR_AGENT_ISSUE / OTHER_OPERATIONAL.
2. Client calls `POST /delivery/tasks/{id}/fail` with `{ reason }`.
3. Server transitions task to `FAILED`, returns all `PICKUP_FULL` custody to outlet FULL inventory (one movement per custody row), transitions order to `DELIVERY_FAILED`.
4. Response: empty `SuccessEnvelope`.
   UI: Task shows "Failed" with reason. Order history shows "Delivery Failed". No re-delivery option.

**Failure modes:**
- `RESOURCE_VERSION_CONFLICT` (409): Already completed/failed. Return stored idempotency result.

---

## WF-09: Delivery Agent Submits Cash Report

**Trigger:** Agent taps "Submit Cash Report" after accumulating COD receipts.
**Actor:** Delivery Agent (requires `cash.report.submit` on `CashScope::<outlet_id>`)

**Preconditions:**
- At least one RECORDED ONLINE_COD receipt belonging to the actor
- Receipts belong to the same outlet
- No receipt already in another submitted or accepted report

**Sequence:**
1. Agent reviews their RECORDED COD receipts.
   UI: List of RECORDED receipts with amounts, dates, order references. Checkboxes to select.
2. Agent selects receipts to include and optionally enters `reported_total_minor` for display confirmation.
3. Client calls `POST /delivery/cash-reports` with `{ outlet_id, receipt_ids, reported_total_minor? }`.
4. Server verifies receipts belong to actor + outlet, derives total server-side, marks selected receipts `REPORTED`, creates `CashReport` (status: SUBMITTED).
5. Response: `CashReport` DTO.
   UI: Cash report created, shows submitted report with `report_no` and server-derived total.

**Failure modes:**
- `RESOURCE_NOT_FOUND` (404): Receipt ID doesn't belong to actor or outlet.
- `RESOURCE_VERSION_CONFLICT` (409): Receipt already in another report.
- `OUTLET_NOT_ACTIVE` (409): Outlet suspended.
- `VALIDATION_FAILED` (400): Duplicate receipt_ids in the same request, or reported_total_minor mismatch.

---

## WF-10: Supervisor Accepts Cash Report

**Trigger:** Supervisor opens a SUBMITTED cash report and counts physical cash.
**Actor:** Cash Supervisor (requires `cash.report.accept` on `CashScope::<outlet_id>`)

**Preconditions:**
- CashReport status is `SUBMITTED`

**Sequence:**
1. Supervisor reviews report: agent, receipts, reported total.
   UI: Cash report detail screen with "Accept" button and count field.
2. Supervisor physically counts cash, enters `counted_cash_minor`.
3. Client calls `POST /delivery/cash-reports/{id}/accept` with `{ counted_cash_minor }`.
4. Server transitions report to `ACCEPTED`, marks receipts `ACCEPTED`, writes:
   - `CASH_REPORT_AGENT_DEBIT` entry (negative) for delivery agent
   - `CASH_REPORT_OUTLET_CREDIT` entry (positive) for outlet
   - If counted ≠ reported: `CASH_OVER_SHORT` entry for delivery agent; `variance_reason_code` = `CASH_OVER` or `CASH_SHORT`
5. Response: empty `SuccessEnvelope`.
   UI: Report shows "Accepted" with counted amount, variance if any.

---

## WF-11: Outlet Operator Records Walk-In Sale

**Trigger:** Operator taps "New Walk-In Sale".
**Actor:** Outlet Operator (requires `cash.walkin_sale.create` on `CashScope::<outlet_id>`)

**Preconditions:**
- Outlet status is `ACTIVE`
- Products selected are ACTIVE
- FULL stock available
- Each sale line has a corresponding swap line (returned empty for issued full)

**Sequence:**
1. Operator selects products and quantities.
   UI: Product selector (ACTIVE only), quantity inputs, running total.
2. For each product line, operator enters returned empty cylinder info (may be different vendor).
   UI: Per-line swap entry: returned vendor selector, returned quantity (must equal issued).
3. Operator enters cash received. Must equal computed sale total.
4. Client calls `POST /outlets/{outlet_id}/walk-in-sales` with items + swaps + cash_received_minor.
5. Server atomically validates stock, records `WalkInSale`, `CashReceipt` (WALKIN_SALE, RECORDED then immediately treated as WALKIN_CASH_IN), `CashLedgerEntry` (WALKIN_CASH_IN for outlet), `InventoryMovement` entries (SALE_ISSUE_FULL negative, SALE_RETURN_EMPTY positive).
6. Response: `WalkInSale` DTO.
   UI: Success confirmation with `sale_no`. Inventory screen reflects new stock levels.

**Failure modes:**
- `INVENTORY_INSUFFICIENT` (422): Not enough FULL stock.
- `INVALID_SWAP_SIZE` (422): Returned empty size ≠ issued full size.
- `CATALOG_NOT_SELLABLE` (409): Product became inactive between load and submit.
- `OUTLET_NOT_ACTIVE` (409): Outlet not active.

---

## WF-12: Outlet Operator Adjusts Stock

**Trigger:** Operator taps "Adjust Stock".
**Actor:** Outlet Operator (requires `inventory.adjust` on `InventoryScope::<outlet_id>`)

**Preconditions:**
- Outlet status is `ACTIVE`
- Delta sign matches reason code: OPENING_BALANCE/RESTOCK/FOUND → positive; DAMAGE_LOSS → negative; CORRECTION → either

**Sequence:**
1. Operator selects size category, vendor, condition (FULL/EMPTY), enters delta quantity, selects reason code.
   UI: Form with validation — shows current stock level, prevents zero delta, enforces sign per reason.
2. Client calls `POST /outlets/{outlet_id}/inventory/adjustments`.
3. Server validates delta sign, checks no negative on_hand result, checks available ≥ reserved for FULL lots.
4. Creates one `stock_adjustment` record and one append-only `InventoryMovement`.
5. Response: empty `SuccessEnvelope`.
   UI: Inventory lot screen updates to show new quantities.

---

## WF-13: Customer Cancels Order

**Trigger:** Customer taps "Cancel Order" on their order detail screen.
**Actor:** Customer (requires `orders.customer.cancel` on `Order::<order_id>`)

**Preconditions:**
- Order status is `PENDING`, `CLAIMED`, or `READY_FOR_PICKUP`
- No pickup has occurred

**Sequence:**
1. Customer taps "Cancel Order".
   UI: Confirmation dialog ("Are you sure? This cannot be undone.").
2. Client calls `POST /orders/{order_id}/cancel` (no body).
3. Server atomically:
   - If CLAIMED or READY_FOR_PICKUP: releases `InventoryReservation`, sets claim to `CANCELLED` (cancel_reason: CUSTOMER_CANCELLED), cancels any READY_FOR_PICKUP or ASSIGNED delivery task (history reason: CUSTOMER_CANCELLED)
   - Transitions order to `CUSTOMER_CANCELLED`
4. Response: empty `SuccessEnvelope`.
   UI: Order shows "Cancelled" — permanent. No "re-order" prompt (post-MVP).

**Failure modes:**
- `ORDER_NOT_CANCELLABLE` (409): Order is PICKED_UP or later. UI: "Order is already out for delivery and cannot be cancelled."

---

## WF-14: Outlet Cancels Claim

**Trigger:** Outlet Operator taps "Cancel Claim" on a claimed order.
**Actor:** Outlet Operator (requires `orders.claim.cancel` on `Outlet::<outlet_id>`)

**Preconditions:**
- Order status is `CLAIMED` or `READY_FOR_PICKUP`
- No pickup has occurred
- Actor's outlet is the `claimed_outlet_id`

**Sequence:**
1. Operator taps "Release Order" / "Cancel Claim".
   UI: Optional note entry (safe operational text only — no PII allowed).
2. Client calls `POST /orders/{order_id}/claim/cancel` with optional `{ reason }`.
3. Server atomically:
   - Releases `InventoryReservation`
   - Cancels `OrderClaim` (cancel_reason: OUTLET_CANCELLED)
   - If delivery task exists (READY_FOR_PICKUP or ASSIGNED): cancels it (history reason: CLAIM_CANCELLED)
   - Returns order to `PENDING`
4. Response: `OnlineOrder` DTO with status `PENDING`.
   UI: Order disappears from "My Orders" and reappears in the pending pool.

---

## WF-15: Reconcile Empty Returns

**Trigger:** Outlet Operator or Cash Supervisor opens a DELIVERED task and taps "Reconcile Empty Returns".
**Actor:** User with `fulfillment.custody.reconcile` on `DeliveryScope::<outlet_id>` (included in Outlet Operator and Cash Supervisor operational access recipes)

**Preconditions:**
- Task status is `DELIVERED`
- Has RETURNED_EMPTY/IN_CUSTODY custody rows not yet RECONCILED

**Sequence:**
1. Operator or Supervisor reviews the task's returned empty cylinders.
   UI: Task detail showing returned empty custody lines.
2. Client calls `POST /delivery/tasks/{id}/reconcile-empty-returns` (no body).
3. Server writes positive EMPTY `InventoryMovement` entries for each RETURNED_EMPTY/IN_CUSTODY row, marks those rows `RECONCILED`.
4. Response: empty `SuccessEnvelope`.
   UI: Task shows all empties reconciled. Inventory screen reflects new EMPTY stock.

---

## WF-16: Staff Onboarding (Permission Admin)

**Trigger:** Permission admin needs to grant a new staff user access.

**Sequence (mobile-side steps):**
1. Admin navigates to "User Lookup".
2. Admin calls `GET /users/lookup?cognito_sub=<sub>` to find the user's app ID.
   UI: Shows user profile with current permissions.
3. Admin navigates to "Grant Permission".
4. For each required action/resource tuple: `POST /authorization/grants`.
   UI: Form with principal_type (User), principal_user_id, action_id, resource_type, resource_id.
5. Admin verifies via `GET /authorization/effective-permissions?principal_user_id=<id>`.
   UI: Shows flat list of all granted actions/resources.

---

## WF-17: Permission Admin Revokes Access

**Trigger:** Admin needs to remove a user's access to a specific action.

**Sequence:**
1. Admin views user's effective permissions or the grants list.
2. Admin identifies the policy document to revoke.
3. Client calls `DELETE /authorization/grants/{policy_id}`.
   Client generates `Idempotency-Key`.
4. Server marks policy as `REVOKED`.
   UI: Grant removed from the list. User can no longer perform that action.
