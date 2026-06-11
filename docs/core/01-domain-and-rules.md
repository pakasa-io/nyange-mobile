# Section 1 — Business Domain Specification

> Source: `00-start-here/system-context.md`, `00-start-here/glossary.yml`, `01-business/tenant-and-user-model.md`, `01-business/business-rules.yml`, `01-business/global-invariants.yml`, all `04-modules/*/domain/*.yml` and `04-modules/*/openapi.yml`

**System summary:** A gas cylinder distribution platform. Customers place Cash-on-Delivery online orders. Outlet operators claim orders and prepare stock. Delivery agents pick up and deliver cylinders, collect cash, and return empty cylinders. Outlets also sell directly to walk-in customers. The MVP tracks cylinder counts by outlet × vendor × size × condition (FULL/EMPTY) — not individual serial numbers.

---

## 1.1 Glossary

| Term | Definition |
|---|---|
| **Outlet** | A sales/stock location and the tenant boundary. All outlet-scoped data is isolated by `outlet_id`. |
| **Tenant** | Synonym for outlet. Tenant isolation is per-row by `outlet_id`, not separate database schemas. |
| **Tenant-agnostic user** | A global `users` row with no outlet ownership and no roles. |
| **Cylinder size category** | Reference datum: one of `6KG`, `12KG`, `13KG`, or `20KG`. |
| **Vendor/brand** | Open catalog entry representing a gas cylinder manufacturer or brand. |
| **Product** | A full cylinder for one vendor at one size category. Products are the unit of sale. |
| **Swap** | A transaction detail where the customer returns an empty cylinder and receives a full one. Same size required; vendor may differ. |
| **Reservation** | A hold on available full stock for a claimed online order. |
| **Claim** | An outlet's commitment to fulfill an entire online order. |
| **COD** | Cash on Delivery — the only payment method in MVP. |
| **Ledger** | Append-only financial or inventory record used to derive balances. |
| **Cedar permission** | A permit decision for principal + action + resource + context. The only authorization mechanism. |
| **Role** | Named permission groups — explicitly **prohibited** in this system. |
| **UoW** | Unit of Work transaction context managed at the API edge. |
| **Public number** | Server-generated immutable human-readable display/search identifiers (e.g. `ORD-00000001`, `SALE-00000001`). Not API resource IDs. |

---

## 1.2 Domain Entities

### User
**Definition:** A global application principal. Users are not owned by any outlet.

**Key attributes (mobile-relevant):**
- `id` (ULID) — authoritative API identifier
- `display_name` (string, nullable)
- `primary_phone_e164` (string, nullable) — returned only to self or authorized admin
- `phone_verified` (boolean)
- `status`: `ACTIVE` | `SUSPENDED` | `DELETED`
- `version` (integer, server-managed)
- `cognito_sub` — stable identity key from Cognito (not exposed in public API)

**Relationships:** A user may have Cedar policy grants covering one or many outlets' scopes. A user may optionally have one `DeliveryAgentProfile` row.

**Actors:** Created automatically by Cognito first-login. Updated via `PATCH /users/{id}`. Status not changeable by MVP API.

**Source:** `04-modules/identity-access/domain/user.yml`, `openapi.yml`

---

### Outlet
**Definition:** The sales/stock location and tenant boundary. Every outlet-scoped business record (inventory, orders claimed, delivery tasks, cash) belongs to exactly one outlet.

**Key attributes:**
- `id` (ULID)
- `code` — immutable, unique, uppercase `[A-Z0-9_-]{2,32}`
- `name` (mutable)
- `phone_e164` (nullable, mutable)
- `address_line1`, `address_line2`, `city`, `region`, `country_code` (all nullable, mutable)
- `status`: `DRAFT` | `ACTIVE` | `SUSPENDED` | `CLOSED`
- `version` (integer, server-managed)

**Relationships:** Owns inventory lots, claimed orders, delivery tasks, cash receipts, walk-in sales, and cash ledger entries.

**Actors:** Created/managed by users with `outlets.create` / `outlets.update` / `outlets.activate` / `outlets.suspend` / `outlets.close` grants on `System:outlets-admin` or `Outlet::<id>`.

**Source:** `04-modules/outlets/domain/outlet.yml`, `openapi.yml`

---

### CylinderSizeCategory
**Definition:** Immutable reference data. Exactly four rows exist: 6KG, 12KG, 13KG, 20KG.

**Key attributes:**
- `id` (ULID, deterministic seed)
- `code`: `6KG` | `12KG` | `13KG` | `20KG`
- `label` (display string)
- `weight_kg`: 6 | 12 | 13 | 20
- `sort_order` (integer)
- `active` (boolean, always true in MVP)

**Relationships:** Referenced by Product, InventoryLot, swap items.

**Actors:** Read-only; seeded at deployment. No create/update/delete by any actor.

**Source:** `04-modules/catalog/domain/cylindersizecategory.yml`, `openapi.yml`

---

### Vendor
**Definition:** A gas cylinder manufacturer or brand. Open catalog; not an enum.

**Key attributes:**
- `id` (ULID)
- `name` (display name, mutable)
- `normalized_name` (immutable, derived once at creation)
- `status`: `ACTIVE` | `INACTIVE`
- `version` (server-managed; starts at 1 and increments once per successful display-name or status mutation)

**Relationships:** Referenced by Product, InventoryLot, swap lines.

**Actors:** Created/updated by users with `catalog.vendor.create` / `catalog.vendor.update` grants on `System:catalog-admin`.

**Source:** `04-modules/catalog/domain/vendor.yml`

---

### Product
**Definition:** A full gas cylinder for one vendor at one size category. Unit of sale for both online orders and walk-in sales.

**Key attributes:**
- `id` (ULID)
- `sku` (immutable, operator-supplied, normalized unique)
- `vendor_id` (immutable reference)
- `size_category_id` (immutable reference)
- `name` (mutable display name)
- `status`: `ACTIVE` | `INACTIVE`
- `active_price` — embedded `ProductPrice` (the current price)

**Relationships:** A product has one or more `ProductPrice` history rows; only the `ACTIVE` one is used for new orders/sales.

**Actors:** Created/updated by users with `catalog.product.create` / `catalog.product.update` / `catalog.price.update` grants on `System:catalog-admin`. Read by customers via `catalog.product.read` on `System:self-service`.

**Source:** `04-modules/catalog/domain/product.yml`, `productprice.yml`

---

### ProductPrice
**Definition:** A point-in-time price for a product. Prices are replaced (not updated) — each replacement sets the old price to `SUPERSEDED` and creates a new `ACTIVE` row.

**Key attributes:**
- `id` (ULID)
- `product_id`
- `currency` (ISO 4217, deployment-configured)
- `amount_minor` (integer minor units)
- `status`: `ACTIVE` | `SUPERSEDED`
- `effective_from` — when this price became active
- `effective_until` (null for ACTIVE; set when superseded)

**Source:** `04-modules/catalog/domain/productprice.yml`

---

### OnlineOrder
**Definition:** A customer-placed Cash-on-Delivery order. Contains a snapshot of item prices at time of creation — prices never change after creation.

**Key attributes:**
- `id` (ULID)
- `order_no` (display identifier, e.g. `ORD-00000001`)
- `customer_user_id`
- `status`: `PENDING` | `CLAIMED` | `READY_FOR_PICKUP` | `OUT_FOR_DELIVERY` | `DELIVERED` | `CUSTOMER_CANCELLED` | `DELIVERY_FAILED`
- `claimed_outlet_id` (nullable; set on claim, retained after cancellation for history)
- `active_claim_id` (nullable; cleared on cancellation/completion)
- `payment_method`: always `CASH_ON_DELIVERY`
- `currency`, `subtotal_minor`, `total_minor` (immutable after creation)
- `items[]` — snapshot of product, vendor, size, price per line
- `delivery_area` — non-PII subset always visible
- `delivery_address` — full PII; visible only to customer self-read and authorized outlet/delivery workflow
- `customer_note` (nullable)
- `version`

**Relationships:** Has one OrderClaim (when claimed). Generates one DeliveryTask on `READY_FOR_PICKUP`. Has one InventoryReservation while claimed.

**Actors:** Created by customers. Claimed by outlet operators. Cancelled by customers (pre-pickup) or outlet operators (pre-pickup).

**Source:** `04-modules/orders/domain/onlineorder.yml`, `openapi.yml`

---

### OnlineOrderItem
**Definition:** A line in an online order. Snapshot of product details and price at order creation time — immutable.

**Key attributes:**
- `id` (ULID)
- `product_id`, `vendor_id`, `size_category_id` — snapshot
- `product_name`, `vendor_name`, `size_code` — snapshot strings
- `quantity`, `unit_price_minor`, `line_total_minor`

**Source:** `04-modules/orders/domain/onlineorderitem.yml`

---

### OrderClaim
**Definition:** An outlet's commitment to fulfill an entire online order. One active claim maximum per order.

**Key attributes:**
- `id` (ULID)
- `order_id`, `outlet_id`, `claimed_by_user_id`
- `reservation_id` (nullable; references the InventoryReservation)
- `status`: `ACTIVE` | `CANCELLED` | `COMPLETED`
- `cancel_reason`: `CUSTOMER_CANCELLED` | `OUTLET_CANCELLED` (nullable)

**Relationships:** Associated with one OnlineOrder and one InventoryReservation.

**Source:** `04-modules/orders/domain/orderclaim.yml`

---

### DeliveryTask
**Definition:** A fulfillment work item created when an order is marked ready for pickup. Drives the delivery agent's workflow.

**Key attributes:**
- `id` (ULID)
- `order_id`, `outlet_id`
- `status`: `READY_FOR_PICKUP` | `ASSIGNED` | `PICKED_UP` | `DELIVERED` | `FAILED` | `CANCELLED`
- `assigned_agent_user_id` (nullable)
- `pickup_at`, `delivered_at`, `failed_at` (nullable timestamps)
- `failure_reason`: `CUSTOMER_UNAVAILABLE` | `CUSTOMER_REFUSED` | `ADDRESS_INACCESSIBLE` | `SAFETY_RISK` | `VEHICLE_OR_AGENT_ISSUE` | `OTHER_OPERATIONAL` (nullable)
- `version`

**Relationships:** One per online order. Has delivery custody items. Generates a COD CashReceipt on successful delivery.

**Source:** `04-modules/fulfillment/domain/deliverytask.yml`

---

### DeliveryAgentProfile
**Definition:** Operational eligibility metadata for a user acting as delivery agent. Does **not** grant authorization — Cedar policies still required. The profile is an additional gate before assignment and pickup.

**Key attributes:**
- `user_id` (references users.id)
- `status`: `ACTIVE` | `INACTIVE`
- `display_name`, `phone_e164` (optional)

**Relationships:** Associated 1:1 with a User.

**Source:** `04-modules/fulfillment/domain/deliveryagentprofile.yml`

---

### DeliveryCustodyItem
**Definition:** A cylinder in a delivery agent's physical possession. Created at pickup, consumed at delivery or returned at failure.

**Key attributes:**
- `delivery_task_id`, `agent_user_id`
- `size_category_id`, `vendor_id`
- `condition_state`: `FULL` | `EMPTY`
- `custody_type`: `PICKUP_FULL` | `RETURNED_EMPTY` | `FAILED_RETURN_FULL`
- `status`: `IN_CUSTODY` | `DELIVERED` | `RECONCILED` | `RETURNED`
- `quantity`

**Source:** `04-modules/fulfillment/domain/deliverycustodyitem.yml`

---

### InventoryLot
**Definition:** The current stock level for one outlet × vendor × size × condition combination. Derived from append-only movements.

**Key attributes:**
- `id` (ULID)
- `outlet_id`, `size_category_id`, `vendor_id`
- `condition_state`: `FULL` | `EMPTY`
- `quantity_on_hand` (≥ 0)
- `quantity_reserved` (≤ `quantity_on_hand`)
- `quantity_available` = `quantity_on_hand` − `quantity_reserved`
- `version`

**Source:** `04-modules/inventory/domain/inventorylot.yml`

---

### InventoryMovement
**Definition:** Append-only ledger record of every stock change. Never updated or deleted.

**Key attributes:**
- `outlet_id`, `size_category_id`, `vendor_id`, `condition_state`
- `quantity_delta` — positive = stock entering outlet; negative = stock leaving
- `movement_type`: `ADJUSTMENT` | `SALE_ISSUE_FULL` | `SALE_RETURN_EMPTY` | `RESERVATION_CONSUME_FULL` | `DELIVERY_RETURN_EMPTY` | `DELIVERY_FAILED_RETURN_FULL`
- `source_module`, `source_type`, `source_id`
- `actor_user_id` (nullable)

**Source:** `04-modules/inventory/domain/inventorymovement.yml`

---

### InventoryReservation
**Definition:** A hold on available full stock for a claimed online order. Released when claim is cancelled or consumed at pickup.

**Key attributes:**
- `id` (ULID)
- `outlet_id`, `order_id`, `claim_id`
- `status`: `ACTIVE` | `CONSUMED` | `RELEASED`
- Items: `size_category_id`, `vendor_id`, `quantity` per reserved line

**Source:** `04-modules/inventory/domain/inventoryreservation.yml`

---

### CylinderSwap
**Definition:** The return of an empty cylinder and issuance of a full one as part of a sale or delivery. Same size required; vendor may differ.

**Key attributes:**
- `id` (ULID)
- `source_type`: `WALKIN_SALE` | `ONLINE_DELIVERY`
- `source_id`
- Items: `size_category_id`, `issued_vendor_id`, `issued_quantity`, `returned_vendor_id`, `returned_quantity`

**Source:** `04-modules/inventory/domain/cylinderswap.yml`

---

### WalkInSale
**Definition:** A direct in-person sale at an outlet. Atomically records sale, cash receipt, cash ledger entries, inventory movements, and swap details.

**Key attributes:**
- `id` (ULID)
- `sale_no` (display identifier, e.g. `SALE-00000001`)
- `outlet_id`, `sold_by_user_id`
- `status`: `COMPLETED` (only terminal state in MVP public API)
- `currency`, `cash_received_minor`, `total_minor`
- `swap_id` (nullable)

**Source:** `04-modules/payments-cash/domain/walkinsale.yml`

---

### CashReceipt
**Definition:** A record of cash received. Created for walk-in sales and COD deliveries.

**Key attributes:**
- `id` (ULID)
- `receipt_no` (display identifier, e.g. `RCPT-00000001`)
- `source_type`: `WALKIN_SALE` | `ONLINE_COD`
- `source_id`
- `outlet_id`, `collected_by_user_id`, `payer_user_id` (nullable)
- `currency`, `amount_minor`
- `status`: `RECORDED` | `REPORTED` | `ACCEPTED`

**Source:** `04-modules/payments-cash/domain/cashreceipt.yml`

---

### CashReport
**Definition:** A delivery agent's batch submission of ONLINE_COD receipts to a supervisor for cash handover reconciliation.

**Key attributes:**
- `id` (ULID)
- `report_no` (display identifier, e.g. `CASHRPT-00000001`)
- `agent_user_id`
- `status`: `SUBMITTED` | `ACCEPTED`
- `currency`, `reported_total_minor` (server-derived sum of selected receipts)
- `counted_cash_minor` (null until acceptance; physical cash counted by supervisor)
- `variance_reason_code`: `CASH_OVER` | `CASH_SHORT` (null when no variance)
- `accepted_by_user_id` (nullable)

**Source:** `04-modules/payments-cash/domain/cashreport.yml`

---

### CashLedgerEntry
**Definition:** Append-only record of every financial movement. Never updated or deleted.

**Key attributes:**
- `owner_type`: `OUTLET` | `DELIVERY_AGENT` | `PLATFORM`
- `owner_id`
- `entry_type`: `WALKIN_CASH_IN` | `COD_CASH_IN` | `CASH_REPORT_AGENT_DEBIT` | `CASH_REPORT_OUTLET_CREDIT` | `CASH_OVER_SHORT`
- `currency`, `amount_delta_minor` — positive = custody increases; negative = custody decreases
- `source_type`: `WALKIN_SALE` | `ONLINE_COD` | `CASH_REPORT`
- `source_id`, `cash_receipt_id` (nullable)

**Source:** `04-modules/payments-cash/domain/cashledgerentry.yml`

---

### Notification
**Definition:** An in-app notification delivered to a specific user. SMS channel also exists but is not exposed via inbox API.

**Key attributes:**
- `id` (ULID)
- `channel`: `IN_APP`
- `status`: `PENDING` | `CLAIMED` | `SENT` | `FAILED`
- `payload` (JSON object, redacted — no PII, no delivery address, no phone)
- `read_at` (nullable — from `notification_read_states`)

**Source:** `04-modules/notifications/domain/notification.yml`

---

### PermissionGrant
**Definition:** A Cedar policy document granting one principal access to perform one action on one resource. Managed by permission administrators.

**Key attributes:**
- `policy_id` (server-generated deterministic string)
- `principal_type`: `User` | `Service`
- `principal_user_id` (nullable)
- `principal_service_principal_id` (nullable)
- `action_id` — from the authorization action catalog
- `resource_type`, `resource_id`
- `status`: `ACTIVE` | `REVOKED`
- `valid_from`, `valid_until` (null in MVP), `policy_hash`

**Source:** `04-modules/identity-access/domain/permissiongrant.yml`

---

### ServicePrincipal
**Definition:** A configuration-seeded internal worker identity (e.g. notification dispatch worker). Not a user; has no Cognito subject, PII, or ownership of business records.

**Key attributes:**
- `id` (ULID)
- `status`: `ACTIVE` | `INACTIVE`
- Cannot be created, deleted, or rotated through HTTP APIs.

**Source:** `04-modules/identity-access/domain/serviceprincipal.yml`

---

## 1.3 Entity Relationships (Summary)

```
User ──────────────────────── has many ──── PermissionGrant
User ──────────────────────── has 0-1 ──── DeliveryAgentProfile

Outlet ─────────────────────── has many ──── InventoryLot
Outlet ─────────────────────── has many ──── WalkInSale
Outlet ─────────────────────── has many ──── CashLedgerEntry
Outlet ─────────────────────── has many ──── CashReceipt (scoped via outlet_id)
Outlet ─────────────────────── has many ──── OnlineOrder (claimed_outlet_id)
Outlet ─────────────────────── has many ──── DeliveryTask

OnlineOrder ────────────────── has 0-1 ──── OrderClaim (active)
OnlineOrder ────────────────── has 0-1 ──── InventoryReservation (active)
OnlineOrder ────────────────── has 0-1 ──── DeliveryTask
OnlineOrder ────────────────── has many ──── OnlineOrderItem

DeliveryTask ───────────────── has many ──── DeliveryCustodyItem
DeliveryTask ───────────────── has 0-1 ──── CashReceipt (ONLINE_COD on delivery)
DeliveryTask ───────────────── has 0-1 ──── CylinderSwap (on delivery)

WalkInSale ──────────────────── has many ──── CashReceipt (WALKIN_SALE)
WalkInSale ──────────────────── has 0-1 ──── CylinderSwap

Product ──── belongs to ──── Vendor
Product ──── belongs to ──── CylinderSizeCategory
Product ──── has many ──── ProductPrice (one ACTIVE, others SUPERSEDED)
```

---

# Section 2 — Business Rules & Invariants

> Source: `01-business/business-rules.yml`, `01-business/global-invariants.yml`, `01-business/cash-and-ledger-rules.yml`, `01-business/inventory-and-swap-rules.yml`, `01-business/order-fulfillment-rules.yml`

---

### Auth & Authorization

**[System]: Every authenticated API operation calls Cedar for a principal/action/resource/context decision.**
UX implication: No screen is accessible without a valid Cognito Bearer token. Any expired or invalid token shows an authentication prompt. No operation bypasses Cedar — even self-service reads require a valid grant.

**[System]: Roles, role tables, Cognito groups, and role-like permission bundles are prohibited.**
UX implication: The app must never display a "role" selector or infer capabilities from profile type. All visible actions are derived from Cedar effective permissions.

**[User]: Non-ACTIVE users cannot authorize API operations.**
UX implication: A suspended or deleted user account shows `USER_NOT_ACTIVE` (403) on any request. The mobile client must handle this by redirecting to an "account unavailable" screen and clearing the session.

**[User]: User status cannot be changed through MVP APIs.**
UX implication: No in-app suspend/delete/reactivate affordances exist.

**[System]: Initial production permissions are seeded from deployment config; no first-user-wins.**
UX implication: New users get only self-service grants automatically. Staff access requires a permission admin to explicitly grant policies.

---

### Catalog

**[Product/Vendor]: Only ACTIVE products and vendors appear in customer self-service catalog reads.**
UX implication: Inactive products/vendors are hidden from the order placement screen and walk-in sale product selector. They remain visible in admin catalog management views when `status` filter is supplied.

**[CylinderSizeCategory]: Exactly 6KG, 12KG, 13KG, 20KG. Immutable.**
UX implication: The size filter list is always exactly four items. No create/edit/delete UI needed.

**[Product]: SKU and vendor/size associations are immutable after creation.**
UX implication: The product edit screen shows SKU and vendor/size as read-only. Changing them requires creating a new product.

**[ProductPrice]: Price snapshots on orders never change.**
UX implication: Order details always display the price captured at order creation, not the current catalog price.

**[ProductPrice]: Only one ACTIVE price per product at any time. Price update supersedes the previous one.**
UX implication: The price update UI replaces, not adds. Show current active price prominently.

---

### Outlets

**[Outlet]: ACTIVE is the only status that allows new outlet business operations.**
UX implication: Inventory adjustment, order claiming, walk-in sales, delivery tasks, and cash operations are all blocked for DRAFT, SUSPENDED, or CLOSED outlets. Show outlet status prominently; block action buttons with a status explanation for non-ACTIVE outlets.

**[Outlet]: SUSPENDED allows only drain workflows (completing in-flight obligations).**
UX implication: Delivery agents may still complete PICKED_UP deliveries and submit cash reports. Outlet operators cannot start new claims or walk-in sales.

**[Outlet]: CLOSED is terminal and requires no active claims, reservations, tasks, custody, COD cash obligations, or reserved stock.**
UX implication: Close button is disabled unless all blockers are cleared. Show a checklist of blocking conditions.

**[Outlet]: `code` is immutable and unique after creation.**
UX implication: Code field is read-only in the outlet edit form.

---

### Orders & Claims

**[OnlineOrder]: New orders enter PENDING with no claimed outlet.**
UX implication: Newly created orders appear in the pending pool for all authorized outlets.

**[OnlineOrder]: All permitted outlet claimers may see the PENDING pool. Delivery address and PII are redacted before claim.**
UX implication: The pool list shows only `delivery_area` (locality, city, country_code), not the full address. Full address appears only after the outlet claims the order.

**[OnlineOrder]: An outlet may claim an entire order only; partial claims are prohibited.**
UX implication: Claim button applies to the whole order. No per-item claim selection.

**[OnlineOrder]: At most one active claim per order.**
UX implication: Once an order is claimed, the Claim button disappears from the pool for other operators. A claimed order shows `ACTIVE_CLAIM_EXISTS` (409) if another claim is attempted.

**[OnlineOrder]: Claim requires all required stock lines to be reserved atomically.**
UX implication: If any product line is insufficiently stocked, the whole claim fails with `INVENTORY_INSUFFICIENT` (422). The UI must show which items caused the failure from the error details.

**[OnlineOrder]: Customer cancellation allowed only before pickup (PENDING, CLAIMED, READY_FOR_PICKUP).**
UX implication: Cancel button is only visible in these states. A PICKED_UP or later order shows a grayed-out or absent cancel affordance.

**[OnlineOrder]: Outlet claim cancellation before pickup releases reservation and returns order to PENDING.**
UX implication: After outlet cancellation, the order reappears in the pool. Any active delivery task is cancelled.

**[OnlineOrder]: PENDING, CLAIMED, READY_FOR_PICKUP → CUSTOMER_CANCELLED is terminal. Order never returns to pool.**
UX implication: Customer-cancelled orders are shown as terminal in order history. They do not reappear in the pending pool.

---

### Fulfillment & Delivery

**[DeliveryTask]: A READY_FOR_PICKUP task can only be self-assigned by the acting delivery agent.**
UX implication: No dispatcher assigns tasks in MVP. The assign action uses the authenticated user's identity.

**[DeliveryTask]: ASSIGNED tasks can be picked up only by the assigned agent.**
UX implication: The pickup button is disabled/hidden if the task's `assigned_agent_user_id` doesn't match the current user.

**[DeliveryTask]: PICKED_UP → DELIVERED requires acknowledged_cash_collected = true and correct swap items.**
UX implication: Delivery completion screen requires a mandatory cash acknowledgment checkbox and one swap line per size/vendor group in custody.

**[DeliveryTask]: Delivery failure after pickup is terminal for the order. All PICKUP_FULL custody returns to outlet FULL stock.**
UX implication: After failure, the order enters `DELIVERY_FAILED` — no re-delivery or customer reschedule in MVP. The UI should not suggest retry.

**[DeliveryTask]: failure_reason is a closed enum; no free-form notes in MVP.**
UX implication: The failure screen shows a radio selection of exactly 6 reason codes.

**[DeliveryTask]: Swap input must exactly match PICKUP_FULL custody aggregated by size_category_id × issued_vendor_id.**
UX implication: The complete-delivery screen pre-populates swap lines from locked custody state. The user must confirm returned vendor and quantity for each line.

**[DeliveryAgentProfile]: Missing or INACTIVE profile blocks assignment and pickup with DELIVERY_AGENT_NOT_ACTIVE (409).**
UX implication: Show a specific error: "Your delivery agent profile is not active. Contact your administrator."

**[EmptyReturn Reconciliation]: Task-scoped only. Must be done by a supervisor after delivery (not by the delivery agent).**
UX implication: Reconcile button appears on a DELIVERED task detail for users with `fulfillment.custody.reconcile` grant.

---

### Inventory

**[InventoryLot]: `available = on_hand − reserved`. Reserved quantity never exceeds on_hand.**
UX implication: The inventory screen shows all three values. Only `available` cylinders can be used for new sales/claims.

**[InventoryMovement]: Append-only. Every movement has a source document.**
UX implication: No movement editing. History is read-only.

**[StockAdjustment]: OPENING_BALANCE, RESTOCK, FOUND → positive delta only. DAMAGE_LOSS → negative only. CORRECTION → either sign. Zero delta rejected.**
UX implication: The adjustment form validates delta sign against reason code before submission.

**[StockAdjustment]: Cannot produce negative on_hand. Cannot make available < reserved for FULL lots.**
UX implication: Show real-time remaining stock feedback before submission.

---

### Cash & Payments

**[CashReceipt]: Amount must equal the persisted order/sale total. Server-derived; client cannot override.**
UX implication: The COD completion screen shows the order total as read-only. No amount entry field.

**[CashReceipt]: Walk-in cash_received_minor must equal server-derived sale total.**
UX implication: Walk-in sale form validates that `cash_received_minor` equals the computed line total before allowing submission.

**[CashReport]: submitted receipts must be RECORDED ONLINE_COD receipts owned by the acting agent.**
UX implication: The cash report submission screen shows only the agent's RECORDED receipts. Already-reported or accepted receipts are excluded.

**[CashReport]: counted_cash_minor supplied by supervisor at acceptance. Variance → CASH_OVER_SHORT ledger entry.**
UX implication: The accept form has a single cash count field. No approval workflow for variance in MVP — acceptance always succeeds if the report is SUBMITTED.

**[CashLedgerEntry]: Immutable. Corrections are new rows.**
UX implication: No editing of ledger entries. `LEDGER_IMMUTABLE` (422) if attempted.

---

### Money

**[Money]: Integer minor units only. One deployment-configured currency.**
UX implication: All amounts displayed in the local currency unit. Never show decimal division beyond the currency's minor-unit convention (e.g. for KES, 100 minor = KES 1.00). No multi-currency UI.

**[Money]: No taxes, delivery fees, discounts, deposits, refunds, partial payments, or price overrides in MVP.**
UX implication: Order total = sum(unit_price_minor × quantity). No fee line items, coupon fields, or split-payment screens.

---

### Notifications

**[Notification]: IN_APP inbox only. SMS rows not exposed via API.**
UX implication: The notification inbox shows only IN_APP notifications for the authenticated user. No SMS history, no bulk read/delete.

**[Notification]: Delivery never affects order, fulfillment, inventory, or cash state.**
UX implication: Notification failure is silently handled. No retry prompt needed from the mobile app.

---

### Data & PII

**[PII]: Full delivery address visible only to order customer, claimed outlet/delivery workflow, and SMS dispatch.**
UX implication: Pending pool items must not show address, recipient name, or phone. Full address only appears after claiming.

**[SMS PII]: Target phone numbers cleared 30 days after terminal notification status.**
UX implication: Historic notifications may show null phone in any admin views — this is expected.

**[Records]: Core business records retained indefinitely. No customer erasure workflow in MVP.**
UX implication: No "delete my account" or "erase my data" screen.

---

### API & Transport

**[Idempotency]: All mutating commands require `Idempotency-Key` header (min 8 chars).**
UX implication: The mobile client must generate and persist idempotency keys for every write operation. On retry, resend the same key to get a replay response instead of a duplicate.

**[Pagination]: Default 50, max 100. Opaque cursor. Newest-first for event/order/task/notification lists. Name-ascending for catalog/outlet lists.**
UX implication: All list screens use cursor-based infinite scroll. Never use page numbers or offsets.

**[Request size]: 1 MiB maximum JSON body.**
UX implication: No file uploads in MVP API. If attaching images (post-MVP), the client must enforce size limits before upload.

**[Timestamps]: All API timestamps are RFC3339 UTC with `Z`.**
UX implication: Parse and display in the device's local timezone. Store internally as UTC.

**[Domain IDs]: Canonical uppercase ULID strings.**
UX implication: All `id` fields are uppercase ULID strings (e.g. `01ARZ3NDEKTSV4RRFFQ69G5FAV`). Validate before sending; malformed IDs return `VALIDATION_FAILED` (400).
