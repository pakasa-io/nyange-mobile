# Shared Navigation Map

> Top-level navigation structure: tab stacks per actor role, modal destinations,
> deep-link routes, and back-behavior conventions.

---

## Auth Flow

```ssdl
// Auth flow is modal/full-screen. Both screens use replace_stack: true on success
// so the user cannot back into them after authentication.

AUTH_FLOW {
  PhoneEntry -> OTPVerify {
    type: push
    params: { phone_e164: String }
  }

  OTPVerify -> Home {
    type: replace_stack
    // replaces entire navigation stack — user cannot back to auth screens
  }
}
```

---

## Tab Stacks (per actor role)

Tab structure is determined by `Home/Dashboard` after reading effective permissions.
The role determination is derived from Cedar grants, never from a role field.

```ssdl
// Customer tab stack
Customer.tabs {
  Catalog [
    CatalogProductList -> CatalogProductDetail
    CatalogProductList -> Cart -> Checkout -> OrderConfirmation {
      OrderConfirmation: replace_stack: true  // cannot back to Checkout
    }
  ]
  MyOrders [
    MyOrders -> OrderDetailCustomer
    OrderDetailCustomer -> (cancel action, no nav)
  ]
  NotificationsInbox [
    NotificationsInbox -> NotificationDetail
  ]
  Profile []
}

// Outlet Operator tab stack
OutletOperator.tabs {
  PendingPool [
    PendingPool -> PendingOrderPreview -> (claim modal)
  ]
  ClaimedOrders [
    ClaimedOrders -> ClaimedOrderDetail
    // ClaimedOrderDetail hosts: Mark Ready, Cancel Claim (both modals)
  ]
  Inventory [
    InventoryStockLevels -> MovementHistory
    InventoryStockLevels -> StockAdjustment
    WalkInSaleHistory -> WalkInSale -> WalkInSaleConfirmation {
      WalkInSaleConfirmation: replace_stack: true
    }
  ]
  Cash [
    CashReceiptsList -> CashReceiptDetail
    CashLedger
  ]
  Profile []
}

// Delivery Agent tab stack
DeliveryAgent.tabs {
  MyTasks [
    MyTasks -> TaskDetail
    TaskDetail -> PickupConfirmation
    TaskDetail -> CompleteDelivery -> (success, no further nav)
    TaskDetail -> DeliveryFailure -> (success, no further nav)
  ]
  TaskQueue [
    TaskQueue -> TaskDetail   // same TaskDetail as MyTasks
  ]
  CashReports [
    CashReportsList -> CashReportNew -> CashReportSubmitted {
      CashReportSubmitted: replace_stack: true
    }
    CashReportsList -> CashReceiptDetail
  ]
  NotificationsInbox [
    NotificationsInbox -> NotificationDetail
  ]
  Profile []
}

// Cash Supervisor tab stack
CashSupervisor.tabs {
  CashReports [
    CashReportsList -> CashReportAccept -> (success, pop to list)
    CashReportsList -> CashReceiptDetail
    // Reconcile empty returns: entry from TaskDetail when granted
  ]
  CashLedger []
  NotificationsInbox [
    NotificationsInbox -> NotificationDetail
  ]
  Profile []
}

// Catalog Admin tab stack
CatalogAdmin.tabs {
  CatalogVendors [
    CatalogVendors -> CatalogVendorEdit
    CatalogVendors -> CatalogVendorEdit (create)
  ]
  CatalogProducts [
    CatalogProducts -> CatalogProductEdit
    CatalogProducts -> CatalogProductEdit (create)
  ]
  Profile []
}

// Outlet Admin tab stack
OutletAdmin.tabs {
  OutletsList [
    OutletsList -> OutletDetail -> OutletEdit
    OutletsList -> OutletCreate
    // Status change actions (activate/suspend/close) are on OutletDetail
  ]
  Profile []
}

// Permission Admin tab stack
PermissionAdmin.tabs {
  UserLookup [
    UserLookup -> UserDetail -> GrantPermission
    UserDetail -> EffectivePermissions
  ]
  PermissionGrants [
    PermissionGrants -> GrantPermission
    // Revoke action inline on grant row
  ]
  Profile []
}
```

---

## Modal Destinations

```ssdl
// Confirmation sheets — rendered as bottom Sheet, not full push
MODALS {
  ClaimConfirmDialog     { type: sheet, triggers_from: PendingOrderPreview }
  MarkReadyConfirmDialog { type: sheet, triggers_from: ClaimedOrderDetail }
  CancelClaimDialog      { type: sheet, triggers_from: ClaimedOrderDetail }
  CancelOrderDialog      { type: sheet, triggers_from: OrderDetailCustomer }
  PickupConfirmDialog    { type: sheet, triggers_from: TaskDetail }
  FailDeliverySheet      { type: sheet, triggers_from: TaskDetail }
  CloseOutletDialog      { type: sheet, triggers_from: OutletDetail }
  RevokeGrantDialog      { type: sheet, triggers_from: PermissionGrants, UserDetail }
  ReconcileEmptiesDialog { type: sheet, triggers_from: TaskDetail }
}
```

---

## Deep Link Routes

```ssdl
DEEP_LINKS {
  "/orders/:order_id" {
    // Runtime role resolution:
    // - Customer (orders.self.read) -> OrderDetailCustomer
    // - Outlet Operator (orders.read) -> ClaimedOrderDetail
    target: role_resolved
    params: { order_id!: ID }
  }

  "/delivery/tasks/:task_id" {
    target: TaskDetail
    params: { task_id!: ID }
    auth: required
  }

  "/notifications/my" {
    target: NotificationsInbox
    auth: required
  }
}
```

---

## Back Behavior Conventions

```ssdl
BACK_BEHAVIOR_CONVENTIONS {
  // Auth screens: back is DISABLED after successful auth (replace_stack)
  auth_screens: disabled

  // Confirmation screens (OrderConfirmation, WalkInSaleConfirmation, CashReportSubmitted):
  // Back goes to the list, not the form
  confirmation_screens: pop_to_list

  // Modal sheets: dismisses sheet, returns to triggering screen
  sheets: dismiss

  // All other screens: standard back (pop to previous stack entry)
  default: previous_screen
}
```

---

## Post-Action Navigation Conventions

```ssdl
POST_ACTION_NAV {
  // After order cancellation -> pop to MyOrders
  order.customer_cancel.success -> pop_to MyOrders

  // After outlet claim cancel -> pop to ClaimedOrders (order removed from list)
  order.claim_cancel.success -> pop_to ClaimedOrders

  // After mark ready -> stay on ClaimedOrderDetail (status updates)
  order.mark_ready.success -> stay

  // After task assign -> stay on TaskDetail (status updates) or nav to MyTasks
  task.assign.success -> stay

  // After task pickup -> stay on TaskDetail (address revealed)
  task.pickup.success -> stay

  // After complete delivery -> replace with success confirmation
  task.deliver.success -> replace CompleteDeliverySuccess

  // After fail delivery -> replace with failure confirmation
  task.fail.success -> replace DeliveryFailureConfirmed

  // After walk-in sale -> replace with WalkInSaleConfirmation
  walkin.create.success -> replace WalkInSaleConfirmation

  // After cash report submit -> replace with CashReportSubmitted
  cash_report.submit.success -> replace CashReportSubmitted

  // After cash report accept -> pop to CashReportsList
  cash_report.accept.success -> pop_to CashReportsList

  // After stock adjustment -> pop to InventoryStockLevels
  inventory.adjust.success -> pop_to InventoryStockLevels

  // After grant permission -> pop to UserDetail
  permission.grant.success -> pop_to UserDetail
}
```
