# Section 5 — Public API Surface & Contracts

> Source: `04-modules/*/openapi.yml`, `02-engineering/api-standards.yml`, `02-engineering/error-catalog.yml`

**Base URL:** `/v1`

**Universal request requirements:**
- `Authorization: Bearer <cognito-access-token>` on every request
- `Idempotency-Key: <min-8-char-string>` on all mutating commands (POST, PATCH, PUT, DELETE)
- `Content-Type: application/json` on request bodies
- Domain IDs: canonical uppercase ULID strings
- Timestamps: RFC3339 UTC with `Z`

**Universal response envelope:**
```json
// Success
{ "data": <payload>, "meta": { "request_id": "string", "trace_id": "string" } }

// Error
{ "error": { "code": "string", "message": "string", "details": [{ "field", "path", "reason" }] },
  "meta": { "request_id": "string", "trace_id": "string" } }
```

**Idempotency replay:** `Idempotency-Replayed: true` header present when a stored response is returned.

---

## Global Error Codes

| Code | HTTP | When | Client action |
|---|---|---|---|
| `AUTHENTICATION_REQUIRED` | 401 | Invalid/expired/missing token | Re-authenticate, clear session |
| `AUTHORIZATION_DENIED` | 403 | Cedar denied the action | Show "Access denied"; do not retry without permission change |
| `USER_NOT_ACTIVE` | 403 | Valid token, non-ACTIVE user row | Show "Account unavailable"; clear session |
| `ORIGIN_NOT_ALLOWED` | 403 | Browser request from disallowed origin | n/a for native mobile |
| `RESOURCE_NOT_FOUND` | 404 | Resource absent in authorized scope | Show not-found state; do not leak existence |
| `VALIDATION_FAILED` | 400 | Malformed JSON, missing fields, bad params, bad Idempotency-Key | Highlight error fields from `details[]` |
| `REQUEST_BODY_TOO_LARGE` | 413 | Body > 1 MiB | Reduce payload |
| `RATE_LIMITED` | 429 | Throttled | Retry after `Retry-After` seconds |
| `SERVICE_UNAVAILABLE` | 503 | Platform/JWKS failure | Retry with exponential backoff |
| `RESOURCE_VERSION_CONFLICT` | 409 | Lost concurrency race | Re-read resource, retry if appropriate |
| `DUPLICATE_IDEMPOTENCY_KEY` | 409 | Same key, different request body | Generate a new idempotency key |

---

## Catalog API

### `GET /v1/catalog/sizes`
**Purpose:** Load the 4 cylinder size categories (reference data).
**Auth:** `catalog.size.read` on `System:self-service` (auto-granted to all users)
**Request:** No body, no pagination params (unpaginated — exactly 4 rows).
**Response:**
```json
{
  "data": [
    { "id": "ULID", "code": "6KG|12KG|13KG|20KG", "label": "string",
      "weight_kg": 6|12|13|20, "sort_order": int, "active": true }
  ],
  "meta": { "request_id": "...", "trace_id": "..." }
}
```
**UX contract:** Load once on app start; cache indefinitely (data is immutable). Show loading spinner on first load; show cached data immediately on subsequent loads.

---

### `GET /v1/catalog/vendors`
**Purpose:** List vendors. Without `status` filter: ACTIVE only (customer-facing). With `status` filter: catalog-admin view.
**Auth:** Without `status` → `catalog.vendor.read` on `System:self-service`. With `status` → `catalog.vendor.read` on `System:catalog-admin`.
**Query params:** `limit` (1–100, default 50), `cursor` (opaque), `status` (`ACTIVE`|`INACTIVE`, optional).
**Response:** `{ "data": { "items": [Vendor], "next_cursor": string|null }, "meta": {...} }`

**Vendor shape:**
```json
{ "id": "ULID", "name": "string", "normalized_name": "string",
  "status": "ACTIVE|INACTIVE", "version": 1,
  "created_at": "RFC3339", "updated_at": "RFC3339" }
```
**UX contract:** Infinite scroll with cursor. Customer-facing product selector shows ACTIVE vendors only.

---

### `POST /v1/catalog/vendors`
**Purpose:** Create a new vendor.
**Auth:** `catalog.vendor.create` on `System:catalog-admin`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "name": "string (min 1 char)" }
```
**Response:** `Vendor` object.
**Errors:** `CATALOG_VENDOR_EXISTS` (409) — normalized name already exists.
**UX contract:** Show optimistic add; rollback on error. `normalized_name` is server-derived and immutable — display but do not allow editing after creation.

---

### `PATCH /v1/catalog/vendors/{vendor_id}`
**Purpose:** Update vendor display name or status.
**Auth:** `catalog.vendor.update` on `System:catalog-admin`
**Headers:** `Idempotency-Key`
**Request body (min 1 field):**
```json
{ "name": "string", "status": "ACTIVE|INACTIVE" }
```
**Response:** `Vendor` object.
**Errors:** `CATALOG_IN_USE` (409) — cannot inactivate if ACTIVE products reference the vendor. `RESOURCE_NOT_FOUND` (404). `SERVICE_UNAVAILABLE` (503) — product-reference check failed closed.
**Side effects:** Inactivation hides vendor from self-service reads and blocks it from new orders/sales.

---

### `GET /v1/catalog/products`
**Purpose:** List products. Without `status`: ACTIVE only (customer-facing). With `status`: catalog-admin view.
**Auth:** Without `status` → `catalog.product.read` on `System:self-service`. With `status` → `catalog.product.read` on `System:catalog-admin`.
**Query params:** `limit`, `cursor`, `status` (optional).
**Response:** Paginated `Product[]`. Each product includes `active_price`.

**Product shape:**
```json
{ "id": "ULID", "sku": "string", "vendor_id": "ULID", "vendor_name": "string|null",
  "size_category_id": "ULID", "size_code": "string|null", "name": "string",
  "status": "ACTIVE|INACTIVE",
  "active_price": { "id": "ULID", "product_id": "ULID", "currency": "string",
    "amount_minor": int, "status": "ACTIVE", "effective_from": "RFC3339", "created_at": "RFC3339" },
  "created_at": "RFC3339", "updated_at": "RFC3339" }
```

---

### `POST /v1/catalog/products`
**Purpose:** Create a new product.
**Auth:** `catalog.product.create` on `System:catalog-admin`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "sku": "string", "vendor_id": "ULID", "size_category_id": "ULID",
  "name": "string", "initial_price_minor": int (≥0) }
```
**Response:** `Product` object.
**Errors:** `CATALOG_PRODUCT_SKU_EXISTS` (409), `CATALOG_NOT_SELLABLE` (409) — vendor or size inactive. `BUSINESS_RULE_VIOLATION` (422).

---

### `PATCH /v1/catalog/products/{product_id}`
**Purpose:** Update product name or status.
**Auth:** `catalog.product.update` on `System:catalog-admin`
**Headers:** `Idempotency-Key`
**Request body (min 1 field):** `{ "name": "string", "status": "ACTIVE|INACTIVE" }`
**Response:** `Product` object.
**Errors:** `CATALOG_NOT_SELLABLE` (409) — reactivation requires active vendor, active size, and one ACTIVE price. `RESOURCE_NOT_FOUND` (404).

---

### `POST /v1/catalog/products/{product_id}/price`
**Purpose:** Replace the active price for a product.
**Auth:** `catalog.price.update` on `System:catalog-admin`
**Headers:** `Idempotency-Key`
**Request body:** `{ "amount_minor": int (≥0) }`
**Response:** `ProductPrice` object (new ACTIVE price).
**Errors:** `RESOURCE_VERSION_CONFLICT` (409) — concurrent price update.
**Side effects:** Old ACTIVE price becomes `SUPERSEDED`. Future orders/sales use the new price. Existing order snapshots are unaffected.

---

## Orders API

### `GET /v1/orders/my`
**Purpose:** Customer lists their own order history.
**Auth:** `orders.list` on `System:self-service` (auto-granted on first login)
**Query params:** `limit`, `cursor`, `status` (optional: `PENDING`|`CLAIMED`|`READY_FOR_PICKUP`|`OUT_FOR_DELIVERY`|`DELIVERED`|`CUSTOMER_CANCELLED`|`DELIVERY_FAILED`).
**Response:** Paginated `OnlineOrder[]`, newest-first. Full `delivery_address` included for all items (actor is the order customer).
**UX contract:** Replace the client-side stored-IDs workaround — call this endpoint for the customer order history screen.

---

### `POST /v1/orders`
**Purpose:** Customer creates a new online COD order.
**Auth:** `orders.create` on `System:self-service`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{
  "items": [{ "product_id": "ULID", "quantity": int (≥1) }],
  "delivery_address": {
    "recipient_name": "string (1-120)",
    "recipient_phone_e164": "+[1-9][0-9]{1,14}",
    "address_line1": "string (1-160)",
    "address_line2": "string|null (≤160)",
    "locality": "string (1-120)",
    "city": "string (1-120)",
    "administrative_area": "string|null (≤120)",
    "country_code": "string [A-Z]{2}",
    "delivery_instructions": "string|null (≤500)"
  },
  "customer_note": "string|null (≤500)"
}
```
**Response:** `OnlineOrder` object (full, including delivery_address for the customer).
**Errors:** `CATALOG_NOT_SELLABLE` (409), `BUSINESS_RULE_VIOLATION` (422).
**Side effects:** Creates per-order Cedar grants (`orders.self.read`, `orders.status.read`, `orders.customer.cancel`).
**UX contract:** Loading state during submission. On success → Order Confirmation screen. On `CATALOG_NOT_SELLABLE` → prompt user to update cart.

---

### `GET /v1/orders/pending?outlet_id=<ULID>`
**Purpose:** Outlet operator reads the pending order pool for an outlet.
**Auth:** `orders.pool.read` on `Outlet::<outlet_id>`
**Query params:** `outlet_id` (required), `limit`, `cursor`.
**Response:** Paginated `PendingOrderSummary[]`.
**PendingOrderSummary:** `{ id, order_no, status, currency, total_minor, delivery_area: { locality, city, administrative_area, country_code } }`
**Note:** No PII. Full address only available after claiming.
**Errors:** `OUTLET_NOT_ACTIVE` (409) — outlet must be ACTIVE.

---

### `GET /v1/orders/{order_id}`
**Purpose:** Read a single order.
**Auth:** `orders.self.read` (customer) or `orders.read` (operational) on `Order::<order_id>`.
**Response:** `OnlineOrder` object. `delivery_address` field present only for customer self-read and authorized outlet/delivery workflow reads; null otherwise.
**Errors:** `RESOURCE_NOT_FOUND` (404).

---

### `POST /v1/orders/{order_id}/claim`
**Purpose:** Outlet operator claims an entire pending order.
**Auth:** `orders.claim` on `Outlet::<outlet_id>` (from request body)
**Headers:** `Idempotency-Key`
**Request body:** `{ "outlet_id": "ULID" }`
**Response:** `OrderClaim` object.
**Errors:** `ORDER_NOT_PENDING` (409), `ACTIVE_CLAIM_EXISTS` (409), `OUTLET_NOT_ACTIVE` (409), `INVENTORY_INSUFFICIENT` (422). `RESOURCE_NOT_FOUND` (404).

---

### `POST /v1/orders/{order_id}/claim/cancel`
**Purpose:** Outlet operator cancels the outlet's active claim.
**Auth:** `orders.claim.cancel` on `Outlet::<outlet_id>` (resolved from claimed_outlet_id)
**Headers:** `Idempotency-Key`
**Request body:** `{ "reason": "string|null (≤500)" }` — PII must not be included in reason.
**Response:** `OnlineOrder` object (now PENDING).
**Errors:** `ORDER_NOT_CANCELLABLE` (409) — post-pickup. `OUTLET_NOT_ACTIVE` (409).
**Side effects:** Releases reservation. Cancels READY_FOR_PICKUP/ASSIGNED delivery task (reason: CLAIM_CANCELLED).

---

### `POST /v1/orders/{order_id}/ready`
**Purpose:** Outlet operator marks claimed order ready for pickup.
**Auth:** `orders.mark_ready` on `Outlet::<outlet_id>` (resolved from claimed_outlet_id)
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope` (data null).
**Errors:** `ORDER_NOT_PENDING` (409) — not in CLAIMED state. `OUTLET_NOT_ACTIVE` (409). `RESOURCE_VERSION_CONFLICT` (409).
**Side effects:** Creates `DeliveryTask` (READY_FOR_PICKUP). Queues IN_APP/SMS notifications.

---

### `POST /v1/orders/{order_id}/cancel`
**Purpose:** Customer cancels their own order (pre-pickup only).
**Auth:** `orders.customer.cancel` on `Order::<order_id>` (exact per-order grant)
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope` (data null).
**Errors:** `ORDER_NOT_CANCELLABLE` (409) — PICKED_UP or later state.
**Side effects:** Releases reservation, cancels claim, cancels delivery task.

---

## Fulfillment API

### `GET /v1/delivery/tasks/my`
**Purpose:** Delivery agent lists their own in-progress (ASSIGNED and PICKED_UP) tasks.
**Auth:** `fulfillment.my_tasks.read` on `User:self` (auto-granted on first login)
**Query params:** `limit`, `cursor`.
**Response:** Paginated `DeliveryTask[]` where `assigned_agent_user_id = actor` and `status ∈ {ASSIGNED, PICKED_UP}`, newest-first.
**Note:** READY_FOR_PICKUP (unassigned) and terminal tasks excluded. Use `GET /delivery/tasks/{id}` for historical single-task reads.
**UX contract:** Use this as the primary "My Tasks" / in-progress screen. Call on foreground and after pickup/assign actions.

### `GET /v1/delivery/tasks/my/summary`
**Purpose:** Aggregate summary of the delivery agent's tasks — counts by status, total cash collected, total empties returned. Designed for the My Tasks (#51) header stats.
**Auth:** `fulfillment.my_tasks.read` on `User:self` (same action as list endpoint)
**Response:** `DeliveryTaskSummary` — non-paginated, single object.

```json
{
  "total_tasks": 5,
  "assigned_count": 1,
  "picked_up_count": 2,
  "completed_count": 2,
  "failed_count": 0,
  "total_cash_collected": 85000,
  "total_empties_returned": 4
}
```

**UX contract:** Call alongside `GET /delivery/tasks/my` to populate the aggregate header on the My Tasks screen. Auto-refresh on pull-to-refresh and app foreground.

---

### `GET /v1/delivery/ready-orders?outlet_id=<ULID>`
**Purpose:** Delivery agent reads the queue of unassigned READY_FOR_PICKUP tasks.
**Auth:** `fulfillment.ready.read` on `DeliveryScope::<outlet_id>`
**Query params:** `outlet_id` (required), `limit`, `cursor`.
**Response:** Paginated `DeliveryTask[]` (only READY_FOR_PICKUP with assigned_agent_user_id null).
**Errors:** `OUTLET_NOT_ACTIVE` (409).

**DeliveryTask shape:**
```json
{ "id": "ULID", "order_id": "ULID", "outlet_id": "ULID",
  "status": "READY_FOR_PICKUP|ASSIGNED|PICKED_UP|DELIVERED|FAILED|CANCELLED",
  "assigned_agent_user_id": "ULID|null",
  "pickup_at": "RFC3339|null", "delivered_at": "RFC3339|null",
  "failed_at": "RFC3339|null",
  "failure_reason": "enum|null",
  "version": int, "created_at": "RFC3339", "updated_at": "RFC3339" }
```

---

### `GET /v1/delivery/tasks/{delivery_task_id}`
**Purpose:** Read a single delivery task (any status, for history/status check).
**Auth:** `fulfillment.task.read` on `DeliveryScope::<outlet_id>` (resolved from task)
**Response:** `DeliveryTask` object.
**Errors:** `RESOURCE_NOT_FOUND` (404).

---

### `POST /v1/delivery/tasks/{delivery_task_id}/assign`
**Purpose:** Delivery agent self-assigns a READY_FOR_PICKUP task.
**Auth:** `fulfillment.task.assign` on `DeliveryScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope` (data null). Re-read task to get updated state.
**Errors:** `DELIVERY_AGENT_NOT_ACTIVE` (409), `OUTLET_NOT_ACTIVE` (409), `RESOURCE_VERSION_CONFLICT` (409).

---

### `POST /v1/delivery/tasks/{delivery_task_id}/pickup`
**Purpose:** Delivery agent confirms pickup of cylinders from outlet.
**Auth:** `fulfillment.task.pickup` on `DeliveryScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope` (data null).
**Errors:** `DELIVERY_AGENT_NOT_ACTIVE` (409), `OUTLET_NOT_ACTIVE` (409), `RESERVATION_NOT_ACTIVE` (409), `RESOURCE_VERSION_CONFLICT` (409).
**Side effects:** Consumes inventory reservation, creates PICKUP_FULL custody items, transitions order to OUT_FOR_DELIVERY.

---

### `POST /v1/delivery/tasks/{delivery_task_id}/deliver`
**Purpose:** Delivery agent completes delivery — records COD cash and returned empties.
**Auth:** `fulfillment.task.deliver` on `DeliveryScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{
  "acknowledged_cash_collected": true,
  "delivered_at_client": "RFC3339 with explicit timezone|null",
  "swap_items": [
    {
      "size_category_id": "ULID",
      "issued_vendor_id": "ULID",
      "issued_quantity": int (≥1),
      "returned_vendor_id": "ULID",
      "returned_quantity": int (≥1, must equal issued_quantity)
    }
  ]
}
```
**Constraints:**
- `acknowledged_cash_collected` must be `true` (not just present).
- `delivered_at_client`: optional, must be ≥ `pickup_at` and ≤ transaction_time + 5 minutes.
- `swap_items`: exactly one line per PICKUP_FULL custody aggregate (size_category_id × issued_vendor_id). No custody row IDs in request.
**Response:** `SuccessEnvelope` (data null).
**Errors:** `INVALID_SWAP_SIZE` (422), `BUSINESS_RULE_VIOLATION` (422), `OUTLET_NOT_ACTIVE` (409), `RESOURCE_VERSION_CONFLICT` (409).
**Side effects:** COD CashReceipt (RECORDED), CashLedgerEntry (COD_CASH_IN for agent), CylinderSwap, InventoryMovements, task → DELIVERED, order → DELIVERED.

---

### `POST /v1/delivery/tasks/{delivery_task_id}/fail`
**Purpose:** Delivery agent reports delivery failure.
**Auth:** `fulfillment.task.fail` on `DeliveryScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "reason": "CUSTOMER_UNAVAILABLE|CUSTOMER_REFUSED|ADDRESS_INACCESSIBLE|SAFETY_RISK|VEHICLE_OR_AGENT_ISSUE|OTHER_OPERATIONAL" }
```
**Response:** `SuccessEnvelope` (data null).
**Errors:** `OUTLET_NOT_ACTIVE` (409), `RESOURCE_VERSION_CONFLICT` (409).
**Side effects:** All PICKUP_FULL custody → outlet FULL inventory. Task → FAILED. Order → DELIVERY_FAILED.

---

### `POST /v1/delivery/tasks/{delivery_task_id}/reconcile-empty-returns`
**Purpose:** Outlet Operator or Cash Supervisor reconciles returned empty cylinders back to outlet inventory.
**Auth:** `fulfillment.custody.reconcile` on `DeliveryScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope` (data null).
**Errors:** `OUTLET_NOT_ACTIVE` (409), `RESOURCE_VERSION_CONFLICT` (409), `BUSINESS_RULE_VIOLATION` (422) — task not DELIVERED or no unreconciled custody.

---

## Inventory API

### `GET /v1/outlets/{outlet_id}/inventory/lots`
**Purpose:** Read current stock levels for an outlet.
**Auth:** `inventory.read` on `InventoryScope::<outlet_id>`
**Query params:** `outlet_id` (path), `limit`, `cursor`.
**Response:** Paginated `InventoryLot[]`, sorted by vendor_id asc, size_category_id asc, stock_status asc.

**InventoryLot shape:**
```json
{ "id": "ULID", "outlet_id": "ULID", "size_category_id": "ULID", "vendor_id": "ULID",
  "condition_state": "FULL|EMPTY", "quantity_on_hand": int, "quantity_reserved": int,
  "quantity_available": int, "version": int, "created_at": "RFC3339", "updated_at": "RFC3339" }
```

---

### `GET /v1/outlets/{outlet_id}/inventory/movements`
**Purpose:** Read the inventory movement history for an outlet.
**Auth:** `inventory.movement.read` on `InventoryScope::<outlet_id>`
**Query params:** `limit`, `cursor`. Sorted by `created_at desc, id desc`.
**Response:** Paginated `InventoryMovement[]`.

---

### `POST /v1/outlets/{outlet_id}/inventory/adjustments`
**Purpose:** Create a stock adjustment (opening balance, restock, correction, damage/loss, found).
**Auth:** `inventory.adjust` on `InventoryScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "size_category_id": "ULID", "vendor_id": "ULID",
  "condition_state": "FULL|EMPTY", "quantity_delta": int (non-zero),
  "reason_code": "OPENING_BALANCE|RESTOCK|CORRECTION|DAMAGE_LOSS|FOUND",
  "reason_note": "string|null (≤500)" }
```
**Response:** `SuccessEnvelope` (data null).
**Errors:** `INVENTORY_INSUFFICIENT` (422), `BUSINESS_RULE_VIOLATION` (422), `OUTLET_NOT_ACTIVE` (409).

---

## Payments Cash API

### `GET /v1/outlets/{outlet_id}/walk-in-sales`
**Purpose:** List walk-in sales for an outlet.
**Auth:** `cash.walkin_sale.read` on `CashScope::<outlet_id>`
**Query params:** `outlet_id` (path), `limit`, `cursor`. Sorted newest-first.
**Response:** Paginated `WalkInSale[]`.

---

### `GET /v1/delivery/cash-reports?outlet_id=<ULID>`
**Purpose:** List cash reports for an outlet. Delivery agents see only their own reports; supervisors with `cash.report.accept` see all outlet reports.
**Auth:** `cash.report.read` on `CashScope::<outlet_id>`
**Query params:** `outlet_id` (required), `limit`, `cursor`. Sorted newest-first.
**Response:** Paginated `CashReport[]`.
**Note:** Server filters to `agent_user_id = actor` when the actor holds only `cash.report.submit` (agent scope); supervisors see all.

---

### `POST /v1/notifications/device-tokens`
**Purpose:** Register an FCM device token for push notification delivery.
**Auth:** `notifications.device_token.register` on `User:self` (auto-granted on first login)
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "token": "string (1-4096 chars — FCM registration token)", "platform": "android|ios" }
```
**Behaviour:** Upserts one token per (user_id, platform). Registering the same token again is a no-op.
**Response:** `SuccessEnvelope` (data null).
**UX contract:** Call on every successful authentication and whenever the Firebase SDK fires `onNewToken`. The server sends a **silent data-only FCM push** when an IN_APP notification is queued for the user; on receipt the app refreshes `GET /notifications/my`.

---

### `DELETE /v1/notifications/device-tokens`
**Purpose:** Unregister an FCM device token (call on sign-out).
**Auth:** `notifications.device_token.register` on `User:self`
**Headers:** `Idempotency-Key`
**Request body:** `{ "platform": "android|ios" }`
**Response:** `SuccessEnvelope` (data null). Missing token is a no-op.
**UX contract:** Call during sign-out to stop push delivery to this device.

---

### `POST /v1/outlets/{outlet_id}/walk-in-sales`
**Purpose:** Record an in-person cylinder sale.
**Auth:** `cash.walkin_sale.create` on `CashScope::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{
  "items": [{ "product_id": "ULID", "quantity": int (≥1) }],
  "cash_received_minor": int (≥0, must equal server-derived total),
  "swaps": [
    { "product_id": "ULID", "issued_quantity": int (≥1),
      "returned_vendor_id": "ULID", "returned_quantity": int (≥1, must equal issued) }
  ]
}
```
**Response:** `WalkInSale` object.
**Errors:** `CATALOG_NOT_SELLABLE` (409), `OUTLET_NOT_ACTIVE` (409), `INVENTORY_INSUFFICIENT` (422), `INVALID_SWAP_SIZE` (422), `BUSINESS_RULE_VIOLATION` (422).
**Side effects:** Creates WalkInSale, CashReceipt (WALKIN_SALE/RECORDED), CashLedgerEntry (WALKIN_CASH_IN), InventoryMovements.

---

### `GET /v1/outlets/{outlet_id}/cash-ledger`
**Purpose:** Read the cash ledger for an outlet.
**Auth:** `cash.ledger.read` on `CashScope::<outlet_id>`
**Query params:** `limit`, `cursor`. Sorted by `created_at desc, id desc`.
**Response:** Paginated `CashLedgerEntry[]`.

---

### `GET /v1/cash/receipts/{receipt_id}`
**Purpose:** Read a single cash receipt.
**Auth:** `cash.receipt.read` on `CashScope::<outlet_id>` (resolved from receipt)
**Response:** `CashReceipt` object.
**Errors:** `RESOURCE_NOT_FOUND` (404).

---

### `POST /v1/delivery/cash-reports`
**Purpose:** Delivery agent submits selected ONLINE_COD receipts for supervisor reconciliation.
**Auth:** `cash.report.submit` on `CashScope::<outlet_id>` (from request body)
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "outlet_id": "ULID", "receipt_ids": ["ULID", ...] (min 1, unique),
  "reported_total_minor": int|null (optional display-only confirmation) }
```
**Response:** `CashReport` object.
**Errors:** `RESOURCE_NOT_FOUND` (404) — receipt not owned by actor or outlet. `RESOURCE_VERSION_CONFLICT` (409) — receipt already reported. `OUTLET_NOT_ACTIVE` (409). `VALIDATION_FAILED` (400) — duplicate IDs or total mismatch.
**Side effects:** Receipts marked REPORTED. CashReport created (SUBMITTED).

---

### `POST /v1/delivery/cash-reports/{cash_report_id}/accept`
**Purpose:** Supervisor accepts a submitted cash report after counting physical cash.
**Auth:** `cash.report.accept` on `CashScope::<outlet_id>` (resolved from report)
**Headers:** `Idempotency-Key`
**Request body:** `{ "counted_cash_minor": int (≥0) }`
**Response:** `SuccessEnvelope` (data null).
**Errors:** `RESOURCE_NOT_FOUND` (404), `OUTLET_NOT_ACTIVE` (409), `RESOURCE_VERSION_CONFLICT` (409).
**Side effects:** Report → ACCEPTED. Receipts → ACCEPTED. CashLedgerEntries: CASH_REPORT_AGENT_DEBIT (agent), CASH_REPORT_OUTLET_CREDIT (outlet). If variance: CASH_OVER_SHORT entry for agent.

---

## Outlets API

### `GET /v1/outlets`
**Purpose:** List outlets the actor is permitted to read.
**Auth:** `outlets.read` per returned Outlet (filters by per-row Cedar check).
**Query params:** `limit`, `cursor`. Sorted by `name asc, id asc`.
**Response:** Paginated `OutletSummary[]`: `{ id, code, name, status, city, region, country_code, version }`.

---

### `POST /v1/outlets`
**Purpose:** Create a new outlet (starts as DRAFT).
**Auth:** `outlets.create` on `System:outlets-admin`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "code": "string (2-32, server normalizes to [A-Z0-9_-]{2,32})", "name": "string (1-160)",
  "phone_e164": "+...|null", "address_line1": "string|null",
  "address_line2": "string|null", "city": "string|null",
  "region": "string|null", "country_code": "AA|null" }
```
**Response:** `Outlet` object (status: DRAFT).
**Errors:** `OUTLET_CODE_EXISTS` (409).

---

### `GET /v1/outlets/{outlet_id}`
**Purpose:** Read a single outlet.
**Auth:** `outlets.read` on `Outlet::<outlet_id>`
**Response:** `Outlet` object (full with all address fields).
**Errors:** `RESOURCE_NOT_FOUND` (404).

---

### `PATCH /v1/outlets/{outlet_id}`
**Purpose:** Update mutable outlet fields (name, phone, address).
**Auth:** `outlets.update` on `Outlet::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body (min 1 field):** `{ name, phone_e164, address_line1, address_line2, city, region, country_code }`
**Constraints:** `code` and `status` not patchable. CLOSED outlets → `OUTLET_INVALID_STATUS_TRANSITION`.
**Response:** `Outlet` object.

---

### `POST /v1/outlets/{outlet_id}/activate`
**Purpose:** Transition outlet DRAFT|SUSPENDED → ACTIVE.
**Auth:** `outlets.activate` on `Outlet::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope`.
**Errors:** `OUTLET_INVALID_STATUS_TRANSITION` (409).

---

### `POST /v1/outlets/{outlet_id}/suspend`
**Purpose:** Transition outlet ACTIVE → SUSPENDED.
**Auth:** `outlets.suspend` on `Outlet::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope`.
**Side effects:** Does not cancel claims, reassign tasks, or move cash. Does not automatically cancel anything.

---

### `POST /v1/outlets/{outlet_id}/close`
**Purpose:** Transition outlet to CLOSED (terminal).
**Auth:** `outlets.close` on `Outlet::<outlet_id>`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope`.
**Errors:** `OUTLET_CLOSURE_BLOCKED` (409) — outstanding claims, reservations, tasks, custody, unreported COD, submitted reports, or reserved stock remain. `OUTLET_INVALID_STATUS_TRANSITION` (409).

---

## Identity Access API

### `GET /v1/me`
**Purpose:** Read the current user's own profile.
**Auth:** `identity.me.read` on `User:self` (auto-granted on first login)
**Response:** `User` object including `primary_phone_e164`.

**User shape:**
```json
{ "id": "ULID", "display_name": "string|null", "primary_phone_e164": "string|null",
  "phone_verified": bool, "status": "ACTIVE|SUSPENDED|DELETED",
  "version": int, "created_at": "RFC3339", "updated_at": "RFC3339" }
```

---

### `GET /v1/users/lookup?user_id=<ULID>` or `?cognito_sub=<string>`
**Purpose:** Admin exact lookup of an existing user by app ID or Cognito sub.
**Auth:** `identity.user.read` on `System:users-admin`
**Constraints:** Exactly one of `user_id` or `cognito_sub` required. Does not provision missing users.
**Response:** `User` object.
**Errors:** `RESOURCE_NOT_FOUND` (404).

---

### `GET /v1/users/{user_id}`
**Purpose:** Read a specific user by ID.
**Auth:** `identity.user.read` on `User::<user_id>`
**Response:** `User` object (`primary_phone_e164` returned only for self or authorized readers).
**Errors:** `RESOURCE_NOT_FOUND` (404).

---

### `PATCH /v1/users/{user_id}`
**Purpose:** Update user's display_name or primary_phone_e164.
**Auth:** `identity.user.update` on `User::<user_id>`
**Headers:** `Idempotency-Key`
**Request body (min 1 field):**
```json
{ "display_name": "string|null (≤160)", "primary_phone_e164": "+...|null (≤16)" }
```
**Constraints:** `status` cannot be changed via this API.
**Response:** `User` object.
**Errors:** `RESOURCE_VERSION_CONFLICT` (409).

---

### `GET /v1/authorization/grants`
**Purpose:** Admin list of all Cedar policy grant documents.
**Auth:** `identity.permission.read` on `System:authorization`
**Query params:** `limit`, `cursor`. Sorted newest-first.
**Response:** Paginated `PermissionGrant[]`.

**PermissionGrant shape:**
```json
{ "policy_id": "string", "principal_type": "User|Service",
  "principal_user_id": "ULID|null", "principal_service_principal_id": "ULID|null",
  "action_id": "string", "resource_type": "string", "resource_id": "string",
  "status": "ACTIVE|REVOKED", "valid_from": "RFC3339", "valid_until": null,
  "policy_hash": "string", "created_at": "RFC3339", "updated_at": "RFC3339" }
```

---

### `POST /v1/authorization/grants`
**Purpose:** Grant a Cedar permission to a user or service principal.
**Auth:** `identity.permission.grant` on `System:authorization`
**Headers:** `Idempotency-Key`
**Request body:**
```json
{ "principal_type": "User|Service",
  "principal_user_id": "ULID|null",
  "principal_service_principal_id": "ULID|null",
  "action_id": "string",
  "resource_type": "string",
  "resource_id": "string" }
```
**Constraints:** User targets require ACTIVE `principal_user_id`. Service targets require an action marked `service_principal_allowed`. Reserved post-MVP actions rejected.
**Response:** `PermissionGrant` object.
**Errors:** `DUPLICATE_POLICY_GRANT` (409) — same tuple already active. `BUSINESS_RULE_VIOLATION` (422) — invalid action/resource combination.

---

### `DELETE /v1/authorization/grants/{policy_id}`
**Purpose:** Revoke a Cedar permission.
**Auth:** `identity.permission.revoke` on `System:authorization`
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope`.
**Errors:** `RESOURCE_NOT_FOUND` (404), `RESOURCE_VERSION_CONFLICT` (409).

---

### `GET /v1/authorization/effective-permissions`
**Purpose:** List a user's flattened active action/resource grants.
**Auth:** Without `principal_user_id` or self-id → `identity.permission.read` on `User:self`. Another user's ID → `identity.permission.read` on `System:authorization`.
**Query params:** `principal_user_id` (optional ULID), `limit`, `cursor`.
**Response:** Paginated `EffectivePermission[]`: `{ principal_user_id, action_id, resource_type, resource_id, valid_until: null }`.
**Note:** Returns empty page for non-ACTIVE users. Service principal permissions not included.

---

## Notifications API

### `GET /v1/notifications/my`
**Purpose:** Read the authenticated user's IN_APP notification inbox.
**Auth:** `notifications.read` on `User:self` (auto-granted on first login)
**Query params:** `limit`, `cursor`. Sorted newest-first.
**Response:** Paginated `Notification[]`.

**Notification shape:**
```json
{ "id": "ULID", "channel": "IN_APP", "status": "PENDING|CLAIMED|SENT|FAILED",
  "payload": { /* redacted JSON — no PII, no delivery address */ },
  "read_at": "RFC3339|null", "created_at": "RFC3339" }
```

---

### `POST /v1/notifications/{notification_id}/read`
**Purpose:** Mark one IN_APP notification as read.
**Auth:** `notifications.mark_read` on `User:self` (auto-granted on first login)
**Headers:** `Idempotency-Key`
**Request body:** None.
**Response:** `SuccessEnvelope`.
**Errors:** `RESOURCE_NOT_FOUND` (404) — SMS-only, other-user, or missing notification.
**Note:** Writes to `notification_read_states`; does not change outbox status.
