# Section 6 — Mobile-Specific Constraints

> Source: `02-engineering/api-standards.yml`, `01-business/business-rules.yml` (BR-041, BR-042, BR-056), `02-engineering/request-guardrails.yml`

---

## Offline Behavior

**The MVP API has no offline sync protocol.** All operations require network connectivity.

**Recommended client behavior:**
- Cache reference data locally (cylinder sizes, active vendor/product list) with a reasonable TTL (e.g. 10 minutes for catalog, 30 seconds for inventory lots).
- Cache the authenticated user's profile and effective permissions at session start; refresh on 403 responses.
- All mutating commands require network. Show a clear offline error state ("No connection. Please try again when connected.") rather than queuing mutations silently.
- Pending order pool and delivery task queue should refresh on app foreground.
- **Offline indicator:** Show a persistent `NetworkBanner` when the device is offline or the last API call failed with a network error. Text: "No connectivity. Last updated X min ago." Hidden when connectivity restores and a successful API call completes.
- **Stale-data pattern:** All list screens show a "Last updated X min ago" timestamp below the navigation bar. Pull-to-refresh triggers a fresh fetch. On pull-to-refresh failure (network error), show the offline indicator and keep stale data visible.
- **Delivery mutation retry:** On Complete Delivery (#18) and Delivery Failure (#19) screens, if the API call fails with a network error, show a Retry button instead of navigating away. Preserve the idempotency key for the retry. On 409 (idempotency replay), treat as success — the server already processed the original request.
- **Post-MVP offline queue:** For future consideration — agents queue mutations locally, flush when online, display pending count badge: "3 pending syncs."

**No conflict resolution needed:** All mutations are server-authoritative. The server uses optimistic locking via `Idempotency-Key` + version tracking internally. Clients do not submit `version` fields.

---

## Idempotency Key Management

**Rule:** Every mutating command (POST/PATCH/PUT/DELETE) requires `Idempotency-Key` (min 8 chars).

**Client implementation:**
1. Generate a UUID v4 or random 16+ char alphanumeric key per command attempt.
2. Persist the key before sending the request (e.g. to local storage keyed by operation + entity).
3. On network error or timeout: retry with the **same** idempotency key. The server returns the stored response with `Idempotency-Replayed: true` if already processed.
4. On success: discard the stored key.
5. On `DUPLICATE_IDEMPOTENCY_KEY` (409): the same key was used for a different operation — generate a new key and retry.
6. On `RESOURCE_VERSION_CONFLICT` (409): re-read the resource and decide whether to retry with a **new** key.

---

## Pagination

**Pattern:** Cursor-based. Never use page numbers or offsets.

**Request params:**
- `limit`: 1–100 (default 50). Do not exceed 100.
- `cursor`: opaque server-generated string from previous `next_cursor`.

**Response shape:**
```json
{ "data": { "items": [...], "next_cursor": "string|null" } }
```
- `next_cursor = null` means no more pages.
- Do not construct, decode, or modify the cursor.

**Infinite scroll implementation:**
1. First load: call with no cursor.
2. Append items to local list.
3. When user scrolls near bottom: call with `cursor = last next_cursor`.
4. Stop loading when `next_cursor` is null.
5. On pull-to-refresh: reset list and cursor, call fresh first page.

**Default sorts (know these for UI ordering):**
- Pending orders, tasks, notifications, ledger: newest-first (`created_at desc, id desc`)
- Catalog products/vendors, outlets: name ascending (`name asc, id asc`)
- Inventory movements: `created_at desc, id desc`
- Inventory lots: `vendor_id asc, size_category_id asc, stock_status asc`
- Permission grants: newest-first

**Exception:** `GET /catalog/sizes` is unpaginated (exactly 4 rows). Do not send pagination params.

---

## Rate Limits & Retry

- `RATE_LIMITED` (429) includes a `Retry-After` header when app-generated.
- Implement exponential backoff: start at 1 second, double on each retry, cap at 30 seconds, max 3–5 retries.
- Do NOT retry `401`, `403`, `404`, `422`. These are logic errors, not transient failures.
- Retry with the same idempotency key on `503` and network timeouts.
- Retry with the same idempotency key on `429` after the Retry-After window.

---

## Optimistic Updates & Rollback

**Candidates for optimistic UI:**
- Marking notification as read: optimistic local `read_at` update; rollback on 404.
- Order cancel: optimistic status change to "Cancelling…"; rollback on `ORDER_NOT_CANCELLABLE`.
- Walk-in sale: show confirmation immediately; rollback entire sale on any error.

**Do NOT optimistically update:**
- Inventory adjustments — must confirm new quantities from server response.
- Order claiming — stock check result is authoritative.
- Delivery pickup — custody creation is authoritative.
- Cash report submission — receipt state changes are authoritative.

---

## FCM Push Notifications

The server sends a **silent data-only FCM push** when an IN_APP notification is queued for the user. The push carries no payload, title, or PII — it is purely a wake-up signal.

**Mobile app responsibilities:**
1. **On auth success:** Call `POST /notifications/device-tokens` with `{ token, platform }`.
2. **On `onNewToken` callback:** Call `POST /notifications/device-tokens` again with the new token and same idempotency key pattern.
3. **On receiving a silent FCM push:** Call `GET /notifications/my` to fetch updated inbox state.
4. **On sign-out:** Call `DELETE /notifications/device-tokens` with `{ platform }` before clearing the session.

**FCM token handling rules:**
- Store the FCM token in device secure storage, not memory only.
- Do not include the FCM token in logs, analytics, or error reports.
- Handle `NOT_REGISTERED` / `INVALID_ARGUMENT` FCM responses during local sending gracefully — the server will also detect and purge invalid tokens.

---

## Authentication Token Lifecycle

- Access tokens expire per Cognito config (typically 1 hour).
- On `AUTHENTICATION_REQUIRED` (401): initiate re-authentication via Cognito SMS OTP.
- Store tokens in device secure storage (iOS Keychain / Android Keystore), not plain SharedPreferences or AsyncStorage.
- Do not store refresh tokens for server-side exchange — MVP API only accepts access tokens.

---

## Platform-Specific Notes

[NEEDS CLARIFICATION: iOS/Android min versions not specified in source docs.]

**[INFERRED] General guidance:**
- Use platform push notification channels (APNs/FCM) to trigger in-app notification inbox refresh; the payload itself comes from `GET /notifications/my`.
- Background fetch for delivery task queue refresh is appropriate for delivery agents.
- For image/photo proof of delivery: post-MVP feature; no blob upload in MVP API.

---

## Performance-Sensitive Operations

| Operation | Why sensitive | Guidance |
|---|---|---|
| `GET /orders/pending` | High-frequency polling by outlet operators | Cache with 10-15s TTL; show stale indicator; pull-to-refresh |
| `GET /delivery/ready-orders` | Delivery agents polling for work | Same as above |
| `GET /outlets/{id}/inventory/lots` | May have many lots; paginated | Lazy-load with cursor; show summary counts in header |
| `POST /orders/{id}/claim` | High contention during busy periods | Show loading state; handle `ACTIVE_CLAIM_EXISTS` gracefully |
| `GET /notifications/my` | Badge count update | Refresh on foreground; cache locally |

---

# Section 7 — Business Operations Catalog

---

## OP-01: Create Online Order

**Actor:** Customer
**Entry point:** Order Review screen → "Confirm Order" button
**Preconditions:** Authenticated ACTIVE user; ≥1 ACTIVE product in cart; valid delivery address

**Steps:**
1. Customer taps "Confirm Order".
   UI: Loading spinner; button disabled.
2. `POST /v1/orders` with items, delivery_address, optional customer_note.
   UI: Optimistic transition to "Order Placed" screen.
3. Server creates order (PENDING), grants customer per-order Cedar policies.
   UI: Order confirmation screen with `order_no`. Notification badge may update.

**Outcomes:**
- Success: Order is PENDING. System state: OnlineOrder created, per-order Cedar grants created.
- `CATALOG_NOT_SELLABLE` (409): Show "Some items unavailable — update your cart."
- `VALIDATION_FAILED` (400): Highlight invalid fields.

**Post-conditions:** Order visible in customer's order history. Visible to outlet operators in pending pool.
**Related:** WF-01; enables OP-03 (Claim Order).

---

## OP-02: View Pending Order Pool

**Actor:** Outlet Operator
**Entry point:** Pending Orders tab
**Preconditions:** `orders.pool.read` grant; outlet ACTIVE

**Steps:**
1. App calls `GET /v1/orders/pending?outlet_id=<id>`.
   UI: List of pending orders (order_no, delivery_area, total). No PII shown.
2. Operator scrolls; app loads next page via cursor.

**Outcomes:**
- Success: Scrollable list of PENDING orders.
- Empty: "No pending orders" state.
- `OUTLET_NOT_ACTIVE`: "Your outlet is not active — contact your administrator."

**Related:** Enables OP-03.

---

## OP-03: Claim Order

**Actor:** Outlet Operator
**Entry point:** Pending Order item → "Claim" button
**Preconditions:** `orders.claim` grant; order PENDING; outlet ACTIVE; sufficient FULL stock

**Steps:**
1. Operator taps "Claim" → confirmation dialog.
   UI: Confirmation showing order items.
2. `POST /v1/orders/{id}/claim` with outlet_id.
   UI: Loading.
3. Server reserves stock, transitions order to CLAIMED, creates OrderClaim.
   UI: Order moves to "Claimed Orders". Full delivery address now visible.

**Outcomes:**
- Success: OrderClaim ACTIVE; InventoryReservation ACTIVE; OnlineOrder CLAIMED.
- `INVENTORY_INSUFFICIENT`: "Insufficient stock. Adjust inventory before claiming."
- `ORDER_NOT_PENDING` / `ACTIVE_CLAIM_EXISTS`: "Order no longer available."
- `OUTLET_NOT_ACTIVE`: "Outlet is not active."

**Post-conditions:** Order locked to outlet. Stock reserved. Enables OP-04.
**Related:** WF-03.

---

## OP-04: Mark Order Ready for Pickup

**Actor:** Outlet Operator
**Entry point:** Claimed Order detail → "Mark Ready" button
**Preconditions:** `orders.mark_ready` grant; order CLAIMED; outlet ACTIVE

**Steps:**
1. Operator confirms stock physically packed → taps "Mark Ready".
2. `POST /v1/orders/{id}/ready`.
   UI: Loading.
3. Server creates DeliveryTask (READY_FOR_PICKUP); order → READY_FOR_PICKUP.
   UI: Order status updates. DeliveryTask appears in agent queue.

**Outcomes:**
- Success: DeliveryTask READY_FOR_PICKUP created. Notification queued.
- `OUTLET_NOT_ACTIVE`: Error message.

**Related:** WF-04; enables OP-05.

---

## OP-05: Self-Assign Delivery Task

**Actor:** Delivery Agent
**Entry point:** Task Queue → task item → "Assign to Me"
**Preconditions:** `fulfillment.task.assign` grant; ACTIVE DeliveryAgentProfile; task READY_FOR_PICKUP; no other agent assigned

**Steps:**
1. Agent taps "Assign to Me".
2. `POST /v1/delivery/tasks/{id}/assign`.
3. Task → ASSIGNED with agent's user_id.
   UI: Task moves to "My Tasks" list.

**Outcomes:**
- Success: Task ASSIGNED.
- `DELIVERY_AGENT_NOT_ACTIVE` (409): "Your delivery profile is not active."
- `RESOURCE_VERSION_CONFLICT` (409): Task taken by another agent. Refresh queue.

**Related:** OP-06 (pickup).

---

## OP-06: Pick Up Delivery

**Actor:** Delivery Agent
**Entry point:** Assigned or ready task → "Confirm Pickup"
**Preconditions:** `fulfillment.task.pickup` grant; ACTIVE DeliveryAgentProfile; reservation ACTIVE; ASSIGNED (if agent pre-assigned) or READY_FOR_PICKUP

**Steps:**
1. Agent physically collects cylinders from outlet, taps "Confirm Pickup".
2. `POST /v1/delivery/tasks/{id}/pickup`.
3. Server consumes reservation, creates PICKUP_FULL custody items, task → PICKED_UP, order → OUT_FOR_DELIVERY.
   UI: Task shows "Out for Delivery". Full delivery address now accessible.

**Outcomes:**
- Success: Custody items created; reservation consumed.
- `RESERVATION_NOT_ACTIVE`: "Order was cancelled — return cylinders to stock."
- `DELIVERY_AGENT_NOT_ACTIVE`: "Profile not active."

**Related:** WF-06; enables OP-07 or OP-08.

---

## OP-07: Complete Delivery

**Actor:** Delivery Agent
**Entry point:** PICKED_UP task → "Complete Delivery"
**Preconditions:** `fulfillment.task.deliver` grant; task PICKED_UP; agent is assigned agent; all swap data available

**Steps:**
1. Agent collects COD cash and empty cylinders. Opens delivery screen.
   UI: COD amount shown (read-only). Swap form pre-populated with custody groups.
2. Agent selects returned vendor per swap line. Checks cash acknowledgment box.
3. Optionally enters delivered_at_client.
4. `POST /v1/delivery/tasks/{id}/deliver`.
5. Server records COD receipt, creates swap, records inventory movements, task → DELIVERED, order → DELIVERED.
   UI: "Delivery Complete" confirmation.

**Outcomes:**
- Success: All records created atomically.
- `INVALID_SWAP_SIZE`: "Returned cylinder size doesn't match."
- `BUSINESS_RULE_VIOLATION`: Recheck swap quantities or cash acknowledgment.

**Post-conditions:** CashReceipt (RECORDED) available for cash report. Empties in custody awaiting reconciliation.
**Related:** WF-07; enables OP-09 (cash report), OP-15 (reconcile empties).

---

## OP-08: Fail Delivery

**Actor:** Delivery Agent
**Entry point:** PICKED_UP task → "Report Failure"
**Preconditions:** `fulfillment.task.fail` grant; task PICKED_UP; agent is assigned agent

**Steps:**
1. Agent taps "Report Failure". Selects reason from 6-item radio list.
2. `POST /v1/delivery/tasks/{id}/fail`.
3. All PICKUP_FULL custody returned to outlet FULL stock. Task → FAILED. Order → DELIVERY_FAILED.
   UI: "Delivery failed" confirmation. No further actions on this task.

**Post-conditions:** Stock restored. Order terminal. No COD receipt created.
**Related:** WF-08.

---

## OP-09: Submit Cash Report

**Actor:** Delivery Agent
**Entry point:** Cash Reports screen → "New Report"
**Preconditions:** `cash.report.submit` grant; ≥1 RECORDED ONLINE_COD receipt belonging to actor

**Steps:**
1. Agent reviews RECORDED COD receipts. Selects receipts to include.
2. Optionally enters reported_total_minor for confirmation.
3. `POST /v1/delivery/cash-reports`.
4. Server marks receipts REPORTED, creates CashReport (SUBMITTED).
   UI: Cash report created with report_no and derived total.

**Related:** WF-09; enables OP-10.

---

## OP-10: Accept Cash Report

**Actor:** Cash Supervisor
**Entry point:** Cash Reports list → SUBMITTED report → "Accept"
**Preconditions:** `cash.report.accept` grant; report SUBMITTED

**Steps:**
1. Supervisor counts physical cash. Enters counted amount.
2. `POST /v1/delivery/cash-reports/{id}/accept`.
3. Server records ACCEPTED, writes ledger entries (agent debit, outlet credit, optional variance).
   UI: Report shows "Accepted". Variance displayed if counted ≠ reported.

**Related:** WF-10.

---

## OP-11: Record Walk-In Sale

**Actor:** Outlet Operator
**Entry point:** Walk-In Sales screen → "New Sale"
**Preconditions:** `cash.walkin_sale.create` grant; outlet ACTIVE; ACTIVE products; sufficient FULL stock

**Steps:**
1. Operator selects products, quantities. Enters swap info (returned vendor per line). Enters cash received.
2. `POST /v1/outlets/{id}/walk-in-sales`.
3. Atomic: WalkInSale, CashReceipt, CashLedgerEntry, InventoryMovements created.
   UI: Sale confirmation with sale_no.

**Related:** WF-11.

---

## OP-12: Adjust Stock

**Actor:** Outlet Operator
**Entry point:** Inventory screen → "Adjust Stock"
**Preconditions:** `inventory.adjust` grant; outlet ACTIVE

**Steps:**
1. Operator fills in: size category, vendor, condition (FULL/EMPTY), delta, reason code, optional note.
2. `POST /v1/outlets/{id}/inventory/adjustments`.
3. InventoryLot updated; InventoryMovement created.
   UI: Updated stock quantities shown.

**Related:** WF-12.

---

## OP-13: Customer Cancel Order

**Actor:** Customer
**Entry point:** Order detail → "Cancel Order"
**Preconditions:** `orders.customer.cancel` grant; order PENDING/CLAIMED/READY_FOR_PICKUP

**Steps:**
1. Customer confirms cancellation.
2. `POST /v1/orders/{id}/cancel`.
3. Atomically: reservation released (if any), claim cancelled (if any), delivery task cancelled (if any), order → CUSTOMER_CANCELLED.
   UI: Order shows "Cancelled" — terminal.

**Related:** WF-13.

---

## OP-14: Outlet Cancel Claim

**Actor:** Outlet Operator
**Entry point:** Claimed order → "Cancel Claim"
**Preconditions:** `orders.claim.cancel` grant; order CLAIMED/READY_FOR_PICKUP; pre-pickup

**Steps:**
1. Operator cancels claim with optional safe note.
2. `POST /v1/orders/{id}/claim/cancel`.
3. Reservation released; claim CANCELLED; delivery task CANCELLED; order → PENDING.
   UI: Order returns to pool.

**Related:** WF-14.

---

## OP-15: Reconcile Empty Returns

**Actor:** Outlet Operator or Cash Supervisor (both receive `fulfillment.custody.reconcile` in their operational access recipe)
**Entry point:** Delivered task detail → "Reconcile Empty Returns"
**Preconditions:** `fulfillment.custody.reconcile` grant (included in Outlet Operator and Cash Supervisor recipes); task DELIVERED; unreconciled RETURNED_EMPTY custody rows

**Steps:**
1. Operator or Supervisor taps "Reconcile".
2. `POST /v1/delivery/tasks/{id}/reconcile-empty-returns`.
3. RETURNED_EMPTY custody rows → RECONCILED; positive EMPTY InventoryMovements created.
   UI: Task shows all empties reconciled. Inventory EMPTY counts increase.

**Related:** WF-15.

---

## OP-16: Create Outlet

**Actor:** Outlet Admin
**Entry point:** Outlets admin screen → "Create Outlet"
**Preconditions:** `outlets.create` on `System:outlets-admin`

**Steps:**
1. Admin fills in code and name (required), optional phone/address.
2. `POST /v1/outlets`.
3. Outlet created (DRAFT, version 1).

---

## OP-17: Change Outlet Status

**Actor:** Outlet Admin
**Entry point:** Outlet detail → status action button
**Preconditions:** Appropriate status-change grant; valid transition

**Transitions:** DRAFT/SUSPENDED → ACTIVE; ACTIVE → SUSPENDED; DRAFT/ACTIVE/SUSPENDED → CLOSED (blocked if blockers exist).

---

## OP-18: Create/Update Catalog (Vendor, Product, Price)

**Actor:** Catalog Admin
**Entry point:** Catalog admin screen
**Operations:** Create vendor, update vendor name/status, create product, update product name/status, update product price.
**All require:** Respective `catalog.*` grants on `System:catalog-admin`.

---

## OP-19: Grant Permission

**Actor:** Permission Admin
**Entry point:** User detail → "Grant Permission"
**Preconditions:** `identity.permission.grant` on `System:authorization`; target user ACTIVE

**Steps:**
1. Admin looks up user: `GET /v1/users/lookup`.
2. Admin selects action_id, resource_type, resource_id.
3. `POST /v1/authorization/grants`.

---

## OP-20: Revoke Permission

**Actor:** Permission Admin
**Entry point:** User permissions list → grant row → "Revoke"
**Preconditions:** `identity.permission.revoke` on `System:authorization`

**Steps:**
1. Admin identifies policy_id from grants list or effective permissions.
2. `DELETE /v1/authorization/grants/{policy_id}`.

---

## OP-21: Update User Profile

**Actor:** User (self) or authorized admin
**Entry point:** Profile screen → "Edit Profile"
**Preconditions:** `identity.user.update` on `User::<id>`

**Steps:**
1. User updates display_name and/or primary_phone_e164.
2. `PATCH /v1/users/{id}`.

---

## OP-22: Mark Notification Read

**Actor:** Any authenticated user (self only)
**Entry point:** Notification item tap
**Preconditions:** `notifications.mark_read` on `User:self`; IN_APP notification owned by actor

**Steps:**
1. User taps notification.
2. `POST /v1/notifications/{id}/read`.
3. `notification_read_states` record created; `read_at` populated.

---

## OP-23: Register FCM Device Token

**Actor:** Any authenticated user (self only)
**Entry point:** On successful authentication; on Firebase `onNewToken` callback
**Preconditions:** `notifications.device_token.register` on `User:self` (auto-granted); FCM token available from Firebase SDK

**Steps:**
1. App obtains FCM token from Firebase SDK.
2. `POST /v1/notifications/device-tokens` with `{ token, platform }`.
3. Server upserts token for (user_id, platform). No UI feedback needed — silent background call.

**Related:** Enables OP-24 (FCM silent push triggers inbox refresh).

---

## OP-24: Receive FCM Push — Refresh Notifications

**Actor:** System / FCM (triggers app-side action)
**Entry point:** Firebase `onMessage` / `onBackgroundMessage` callback
**Preconditions:** FCM token registered (OP-23); user authenticated

**Steps:**
1. Firebase delivers a silent data-only push to the device.
2. App calls `GET /v1/notifications/my` to fetch current IN_APP inbox state.
3. UI updates notification badge count and list.

---

## OP-25: Unregister FCM Device Token (Sign-Out)

**Actor:** Any authenticated user (self only)
**Entry point:** Sign-out flow
**Preconditions:** `notifications.device_token.register` on `User:self`

**Steps:**
1. User initiates sign-out.
2. App calls `DELETE /v1/notifications/device-tokens` with `{ platform }` before clearing tokens.
3. App clears local session (Cognito token, stored data).
4. Server removes stored FCM token; no further pushes sent to this device.

---

# Section 8 — Entity Operation Matrix

| Entity | Create | Read | List | Update | Delete | Transition |
|---|---|---|---|---|---|---|
| **User** | [Documented] Auto via first-login | [Documented] `/me`, `/users/{id}` | [Blocked — no user directory] | [Documented] `PATCH /users/{id}` (display_name, phone only) | [Blocked — no MVP delete] | [Blocked — status not API-changeable] |
| **Outlet** | [Documented] `POST /outlets` | [Documented] `GET /outlets/{id}` | [Documented] `GET /outlets` | [Documented] `PATCH /outlets/{id}` | [Blocked — no delete] | [Documented] activate/suspend/close |
| **CylinderSizeCategory** | [Blocked — seed only] | [Documented] `GET /catalog/sizes` | [Documented] `GET /catalog/sizes` | [Blocked — immutable] | [Blocked — immutable] | [Blocked — no transitions] |
| **Vendor** | [Documented] `POST /catalog/vendors` | [INFERRED] via list | [Documented] `GET /catalog/vendors` | [Documented] `PATCH /catalog/vendors/{id}` | [Blocked — no delete; use INACTIVE] | [Documented] ACTIVE ↔ INACTIVE via update |
| **Product** | [Documented] `POST /catalog/products` | [INFERRED] via list | [Documented] `GET /catalog/products` | [Documented] `PATCH /catalog/products/{id}` | [Blocked — no delete; use INACTIVE] | [Documented] ACTIVE ↔ INACTIVE via update |
| **ProductPrice** | [Documented] via `POST /catalog/products/{id}/price` | [Documented] embedded in Product | [Blocked — no standalone list] | [Blocked — replace only via price update] | [Blocked — no delete] | [Documented] ACTIVE → SUPERSEDED on replacement |
| **OnlineOrder** | [Documented] `POST /orders` | [Documented] `GET /orders/{id}` | [Documented] `GET /orders/pending` (pool only) | [Blocked — snapshots immutable] | [Blocked — no delete] | [Documented] PENDING→CLAIMED→READY→OUT→DELIVERED/FAILED/CANCELLED |
| **OrderClaim** | [Documented] `POST /orders/{id}/claim` | [Documented] embedded in order response | [Blocked — no standalone list] | [Blocked — no update] | [Blocked — no delete] | [Documented] ACTIVE → CANCELLED/COMPLETED |
| **DeliveryTask** | [Documented] Auto via mark_ready | [Documented] `GET /delivery/tasks/{id}` | [Documented] `GET /delivery/ready-orders` | [Blocked — no direct update] | [Blocked — no delete] | [Documented] READY_FOR_PICKUP→ASSIGNED→PICKED_UP→DELIVERED/FAILED; CANCELLED |
| **InventoryLot** | [INFERRED] Auto-created on first movement | [INFERRED] via list | [Documented] `GET /outlets/{id}/inventory/lots` | [Blocked — derived from movements] | [Blocked — no delete] | [Blocked — no status transitions; quantities derived] |
| **InventoryMovement** | [Documented] via adjust/sale/fulfillment | [INFERRED] via list | [Documented] `GET /outlets/{id}/inventory/movements` | [Blocked — append-only] | [Blocked — append-only] | [Blocked — no transitions] |
| **InventoryReservation** | [Documented] Auto on order claim | [Blocked — no public read endpoint] | [Blocked — no public list] | [Blocked — system-managed] | [Blocked — no delete] | [Documented] ACTIVE → CONSUMED/RELEASED |
| **WalkInSale** | [Documented] `POST /outlets/{id}/walk-in-sales` | [INFERRED] via response | [Blocked — no list endpoint in MVP] | [Blocked — immutable after creation] | [Blocked — no delete] | [Blocked — only COMPLETED in MVP] |
| **CashReceipt** | [Documented] Auto via delivery/walk-in | [Documented] `GET /cash/receipts/{id}` | [Blocked — no list endpoint; access via ledger] | [Blocked — system-managed] | [Blocked — no delete] | [Documented] RECORDED → REPORTED → ACCEPTED |
| **CashReport** | [Documented] `POST /delivery/cash-reports` | [INFERRED] via response | [Blocked — no list endpoint in MVP] | [Blocked — no update] | [Blocked — no delete] | [Documented] SUBMITTED → ACCEPTED |
| **CashLedgerEntry** | [Documented] Auto via sales/deliveries/reports | [INFERRED] via list | [Documented] `GET /outlets/{id}/cash-ledger` | [Blocked — append-only] | [Blocked — append-only] | [Blocked — no transitions] |
| **DeliveryCustodyItem** | [Documented] Auto at pickup | [Blocked — no public single-read] | [Blocked — no public list] | [Blocked — system-managed] | [Blocked — no delete] | [Documented] IN_CUSTODY → RECONCILED/RETURNED |
| **PermissionGrant** | [Documented] `POST /authorization/grants` | [Documented] `GET /authorization/grants` + effective-permissions | [Documented] `GET /authorization/grants` | [Blocked — no patch; revoke only] | [Documented] `DELETE /authorization/grants/{id}` | [Documented] ACTIVE → REVOKED |
| **Notification** | [Blocked — system-generated only] | [INFERRED] via list | [Documented] `GET /notifications/my` | [Blocked — read-state only via mark_read] | [Blocked — no delete] | [Documented] PENDING→CLAIMED→SENT/FAILED |
| **DeliveryAgentProfile** | [Blocked — controlled setup outside public API] | [Blocked — no public read in MVP] | [Blocked — no public list] | [Blocked — outside public API] | [Blocked — no delete] | [INFERRED] ACTIVE ↔ INACTIVE via controlled setup |
| **ServicePrincipal** | [Blocked — config seed only] | [Blocked — no public read] | [Blocked — no public list] | [Blocked — config only] | [Blocked — no delete] | [Blocked — no public transitions] |
