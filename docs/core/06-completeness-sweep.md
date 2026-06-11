# Completeness Sweep

---

## Entity Coverage Check

### Every entity in Section 1 appears in Sections 7, 8, and 12 (if stateful)

| Entity | Sec 7 (Operations) | Sec 8 (Matrix) | Sec 12 (Transitions) |
|---|---|---|---|
| User | OP-19, OP-20, OP-21 | ✓ | N/A (status not API-changeable) |
| Outlet | OP-16, OP-17 | ✓ | ✓ |
| CylinderSizeCategory | (reference read only) | ✓ | N/A (immutable) |
| Vendor | OP-18 | ✓ | ✓ |
| Product | OP-18 | ✓ | ✓ |
| ProductPrice | OP-18 | ✓ | ✓ |
| OnlineOrder | OP-01–03, OP-13, OP-14 | ✓ | ✓ |
| OnlineOrderItem | Covered via order ops | [INFERRED in matrix as part of order] | N/A |
| OrderClaim | OP-03, OP-14 | ✓ | ✓ |
| DeliveryTask | OP-04–08, OP-15 | ✓ | ✓ |
| DeliveryAgentProfile | (WF-06 prerequisite; controlled setup) | ✓ | [INFERRED transitions] |
| DeliveryCustodyItem | OP-06, OP-07, OP-08, OP-15 | ✓ | [Covered in Section 12 via task transitions] |
| InventoryLot | OP-12, OP-11, OP-03 | ✓ | N/A (derived quantity, no status) |
| InventoryMovement | OP-12 | ✓ | N/A (append-only) |
| InventoryReservation | OP-03, OP-06, OP-13, OP-14 | ✓ | ✓ |
| CylinderSwap | OP-07, OP-11 | [Covered via delivery/walk-in] | N/A |
| WalkInSale | OP-11 | ✓ | N/A (only COMPLETED state in MVP) |
| CashReceipt | OP-09, OP-10, OP-11 | ✓ | ✓ |
| CashReport | OP-09, OP-10 | ✓ | ✓ |
| CashLedgerEntry | OP-10, OP-11 | ✓ | N/A (append-only) |
| Notification | OP-22 | ✓ | ✓ |
| PermissionGrant | OP-19, OP-20 | ✓ | ✓ |
| ServicePrincipal | (config seed only) | ✓ | N/A |

---

## Actor Coverage Check

### Every actor in Section 3 appears in Section 9

| Actor | Section 9 |
|---|---|
| Customer | ✓ |
| Outlet Operator | ✓ |
| Delivery Agent | ✓ |
| Cash Supervisor | ✓ |
| Catalog Administrator | ✓ |
| Outlet Administrator | ✓ |
| Permission Administrator | ✓ |
| Service Principal | Not in Section 9 (internal worker, not a mobile app user) ✓ |

---

## Operation Coverage Check

### Every operation in Section 7 has a screen in Section 10 and UI states in Section 11

| Operation | Screen (Sec 10) | UI States (Sec 11) |
|---|---|---|
| OP-01 Create Online Order | Cart, Checkout, Order Confirmation (#06, #07, #08) | ✓ (Checkout form states) |
| OP-02 View Pending Pool | Pending Order Pool (#11) | ✓ |
| OP-03 Claim Order | Pending Order Preview (#12), Claimed Order Detail (#14) | ✓ |
| OP-04 Mark Ready | Claimed Order Detail (#14) | ✓ |
| OP-05 Self-Assign Task | Task Detail (#16) | ✓ |
| OP-06 Pick Up Delivery | Pickup Confirmation (#17) | ✓ |
| OP-07 Complete Delivery | Complete Delivery (#18) | ✓ |
| OP-08 Fail Delivery | Delivery Failure (#19) | ✓ |
| OP-09 Submit Cash Report | Cash Report New (#27) | ✓ |
| OP-10 Accept Cash Report | Cash Report Accept (#30) | ✓ |
| OP-11 Record Walk-In Sale | Walk-In Sale (#20, #21) | ✓ |
| OP-12 Adjust Stock | Stock Adjustment (#24) | ✓ |
| OP-13 Customer Cancel Order | Order Detail Customer (#10) | ✓ |
| OP-14 Outlet Cancel Claim | Claimed Order Detail (#14) | ✓ |
| OP-15 Reconcile Empty Returns | Reconcile Empty Returns (#32) | ✓ |
| OP-16 Create Outlet | Outlet Create (#38) | [GAP: UI states for Outlet Create not detailed in Sec 11] |
| OP-17 Change Outlet Status | Outlet Detail Admin (#37) | [GAP: UI states for outlet status actions not detailed] |
| OP-18 Manage Catalog | Catalog Admin screens (#40–43) | [GAP: Catalog admin UI states not detailed in Sec 11] |
| OP-19 Grant Permission | Grant Permission (#47) | [GAP: Permission grant form UI states not detailed] |
| OP-20 Revoke Permission | Permission Grants List (#46) | [GAP: Revoke confirmation states not detailed] |
| OP-21 Update User Profile | My Profile (#35) | ✓ |
| OP-22 Mark Notification Read | Notifications Inbox (#33) | ✓ |

---

## State Coverage Check

### Every state in Section 12 has at least one operation reaching it (and one leaving it unless terminal)

| State Machine | All states reachable | All non-terminal states have exit transition |
|---|---|---|
| OnlineOrder | ✓ | ✓ |
| DeliveryTask | ✓ | ✓ |
| OrderClaim | ✓ | ✓ |
| InventoryReservation | ✓ | ✓ |
| CashReceipt | ✓ | ✓ (ACCEPTED is terminal in MVP) |
| CashReport | ✓ | ✓ (ACCEPTED is terminal) |
| ProductPrice | ✓ | ✓ |
| Vendor status | ✓ | ✓ |
| Product status | ✓ | ✓ |
| Outlet status | ✓ | ✓ (CLOSED is terminal) |
| PermissionGrant status | ✓ | REVOKED is terminal ✓ |
| Notification status | ✓ | SENT/FAILED are terminal ✓ |

---

## API Contract Coverage Check

### Every API in Section 5 maps to an operation in Section 7

| Endpoint | Operation |
|---|---|
| GET /catalog/sizes | OP-18 (Catalog read); also referenced in OP-01 and OP-11 setup |
| GET /catalog/vendors | OP-18 |
| POST /catalog/vendors | OP-18 |
| PATCH /catalog/vendors/{id} | OP-18 |
| GET /catalog/products | OP-18, OP-01 |
| POST /catalog/products | OP-18 |
| PATCH /catalog/products/{id} | OP-18 |
| POST /catalog/products/{id}/price | OP-18 |
| POST /orders | OP-01 |
| GET /orders/pending | OP-02 |
| GET /orders/{id} | OP-02, OP-03 (after claim) |
| POST /orders/{id}/claim | OP-03 |
| POST /orders/{id}/claim/cancel | OP-14 |
| POST /orders/{id}/ready | OP-04 |
| POST /orders/{id}/cancel | OP-13 |
| GET /delivery/ready-orders | OP-05 |
| GET /delivery/tasks/{id} | OP-05, OP-06, OP-07, OP-08 |
| POST /delivery/tasks/{id}/assign | OP-05 |
| POST /delivery/tasks/{id}/pickup | OP-06 |
| POST /delivery/tasks/{id}/deliver | OP-07 |
| POST /delivery/tasks/{id}/fail | OP-08 |
| POST /delivery/tasks/{id}/reconcile-empty-returns | OP-15 |
| GET /outlets/{id}/inventory/lots | OP-12, inventory views |
| GET /outlets/{id}/inventory/movements | OP-12 history |
| POST /outlets/{id}/inventory/adjustments | OP-12 |
| POST /outlets/{id}/walk-in-sales | OP-11 |
| GET /outlets/{id}/cash-ledger | Cash ledger view |
| GET /cash/receipts/{id} | Cash receipt view |
| POST /delivery/cash-reports | OP-09 |
| POST /delivery/cash-reports/{id}/accept | OP-10 |
| GET /outlets | Outlet list view |
| POST /outlets | OP-16 |
| GET /outlets/{id} | Outlet detail |
| PATCH /outlets/{id} | OP-17 (update) |
| POST /outlets/{id}/activate | OP-17 |
| POST /outlets/{id}/suspend | OP-17 |
| POST /outlets/{id}/close | OP-17 |
| GET /me | Profile screen |
| GET /users/lookup | WF-16 staff onboarding |
| GET /users/{id} | User detail (admin) |
| PATCH /users/{id} | OP-21 |
| GET /authorization/grants | OP-19, OP-20 (list) |
| POST /authorization/grants | OP-19 |
| DELETE /authorization/grants/{id} | OP-20 |
| GET /authorization/effective-permissions | WF-16 step 6 |
| GET /notifications/my | Notifications inbox |
| POST /notifications/{id}/read | OP-22 |

---

## Resolved Gaps (2026-06-08)

The following gaps from the initial sweep were resolved by updating the source documentation at `/Users/geof/repos/nyange/docs`:

| Gap | Resolution | Source files changed |
|---|---|---|
| No customer order history list endpoint | Added `GET /v1/orders/my` with `orders.list` action auto-granted on first login | `orders/openapi.yml`, `orders/authorization-matrix.yml`, `identity-access/workflows/first-login-user-provisioning.yml`, `authorization-action-catalog.yml` |
| No delivery agent in-progress tasks list | Added `GET /v1/delivery/tasks/my` with `fulfillment.my_tasks.read` action auto-granted on first login | `fulfillment/openapi.yml`, `fulfillment/authorization-matrix.yml`, `first-login-user-provisioning.yml`, `authorization-action-catalog.yml` |
| No walk-in sale or cash report history list endpoints | Added `GET /v1/outlets/{id}/walk-in-sales` and `GET /v1/delivery/cash-reports` with new `cash.walkin_sale.read` and `cash.report.read` actions | `payments-cash/openapi.yml`, `payments-cash/authorization-matrix.yml`, `authorization-action-catalog.yml` |
| Push notification delivery mechanism undocumented | Documented FCM as the push channel; added `POST/DELETE /v1/notifications/device-tokens` with `notifications.device_token.register` action; silent data-only push triggers `GET /notifications/my` | `notifications/openapi.yml`, `notifications/authorization-matrix.yml`, `notifications/module-spec.md`, `first-login-user-provisioning.yml`, `authorization-action-catalog.yml` |
| Delivery agent address access path unclear | Pickup workflow now auto-grants `orders.read` on `Order::<order_id>` to the assigned agent at PICKED_UP transition | `fulfillment/workflows/pickup-order.yml`, `orders/authorization-matrix.yml` |

---

## Identified Gaps

**[GAP: Sec 11 - Outlet admin screens missing]** UI states for Outlet Create (#38), Outlet Edit (#39), Outlet status-change actions (#37) were not detailed in Section 11. Resolve: add UI state entries for outlet admin screens covering loading, validation errors (OUTLET_CODE_EXISTS, OUTLET_INVALID_STATUS_TRANSITION, OUTLET_CLOSURE_BLOCKED), success transitions, and the close-readiness blocker checklist.

**[GAP: Sec 11 - Catalog admin screens missing]** UI states for Vendor Edit (#41) and Product/Price Edit (#43) not detailed. Resolve: add states for CATALOG_VENDOR_EXISTS (409), CATALOG_IN_USE (409 inactivation blocked), CATALOG_NOT_SELLABLE (409 reactivation failure), CATALOG_PRODUCT_SKU_EXISTS (409).

**[GAP: Sec 11 - Permission admin screens missing]** UI states for Grant Permission (#47) and revoke confirmation not detailed. Resolve: add DUPLICATE_POLICY_GRANT (409), BUSINESS_RULE_VIOLATION (422 for invalid action/resource), and revoke confirmation states.

**[GAP: Sec 10 - Walk-in sale list screen missing]** OP-11 creates a WalkInSale but no "Walk-In Sale History / List" screen was inventoried. Source docs have no list endpoint for walk-in sales in MVP (only creation + single receipt read). Resolve: either confirm no list screen is needed in MVP (the sale response is the receipt), or flag that a walk-in sale list endpoint is [NEEDS CLARIFICATION] for the mobile team.

**[GAP: Sec 10 - My Assigned Tasks / In-Progress screen missing]** Delivery agents need a way to see their ASSIGNED and PICKED_UP tasks (not just READY_FOR_PICKUP). The ready-orders endpoint only shows unassigned. Resolve: add a "My Tasks" screen that reads ASSIGNED/PICKED_UP tasks — [NEEDS CLARIFICATION: is there a dedicated endpoint for this, or does the agent use `GET /delivery/tasks/{id}` by stored task IDs?]. The `GET /delivery/ready-orders` endpoint only returns READY_FOR_PICKUP with no assigned agent — agents must have a separate in-progress task view using `GET /delivery/tasks/{id}` by known task IDs.

**[GAP: Sec 5 - No list endpoint for walk-in sales or cash reports (agent view)]** There is no `GET /outlets/{id}/walk-in-sales` or `GET /delivery/cash-reports` list endpoint documented in the OpenAPI specs. Agents and operators cannot browse their history without using the cash ledger or receipt endpoints. This is an MVP constraint — [NEEDS CLARIFICATION: is this intentional, or are list endpoints deferred?]

**[GAP: Sec 7 - No explicit "View My Order (Customer)" operation documented]** OP-01 covers creation, but there is no OP entry for "customer reads their order list." The `GET /orders/pending` endpoint is outlet-only; there is no `GET /orders/my` endpoint. [INFERRED: customers access orders via `GET /orders/{id}` with per-order grants. There is no paginated customer order history endpoint in MVP.] Resolve: confirm with backend team whether customer order history list is post-MVP or accessible through a different mechanism.

**[RESOLVED — was gap: Sec 6 offline/push notification behavior]** FCM integration is now documented: payload shape + notification→deep-link table (`05` §10), token register/refresh/unregister and push-triggered refresh (`04` OP-23–OP-25). Real-time updates reach the app exclusively via FCM push → refresh, plus pull-to-refresh and 409-driven auto-refresh. Polling and WebSocket transports are deliberately on hold per the MVP Scope Holds rule in `AGENTS.md`.

---

## Assumptions Made During Reconstruction

**[ASSUMPTION: Bottom tab navigation per actor context]** Source docs describe no navigation architecture. Tabs inferred from actor workflows and screen inventory. Reasoning: actors have distinct primary workstreams that map naturally to tab-based navigation on mobile.

**[RESOLVED — was assumption]** Delivery agent address access is explicit: the pickup workflow auto-grants `orders.read` on `Order::<order_id>` to the assigned agent at PICKED_UP transition. No separate operational grant is required.

**[RESOLVED — was assumption]** Customer order history is served by `GET /v1/orders/my` (`orders.list` action, auto-granted). Client-side ID caching is no longer required.

**[ASSUMPTION: DeliveryAgentProfile is ACTIVE/INACTIVE only]** Source docs state profile can be created or updated with status ACTIVE, and that delivery completion/failure drain workflows are not blocked by INACTIVE profile. INACTIVE status inferred from "missing or INACTIVE profile blocks assignment and pickup" language.

**[ASSUMPTION: CashReceipt for walk-in sale is WALKIN_CASH_IN and not reportable]** Walk-in sale receipts are source_type WALKIN_SALE. Only ONLINE_COD receipts are included in cash reports (source confirmed: "Eligible ONLINE_COD receipts"). Walk-in receipts flow directly to WALKIN_CASH_IN ledger entries and do not appear in cash report submission UI.

**[ASSUMPTION: Deep link targets]** Order and task deep links (from push notifications) inferred from notification events (OrderReadyForPickup, DeliveryTaskAssigned, etc.). Target screen mapping is implementation-specific.

**[ASSUMPTION: UI color conventions for status badges]** No color palette specified. Standard traffic light conventions assumed (green=success/active, amber=pending/in-progress, red=failed/cancelled, gray=terminal/inactive). Implement with a theming system for easy overrides.
