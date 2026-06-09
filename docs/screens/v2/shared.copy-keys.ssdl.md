# Shared Copy Keys

> All `common.*` copy keys reused across screens.
> Screen-specific keys are defined in each screen's COPY section.

---

```ssdl
COPY {
  // --- Error messages ---
  common.error.network: "No connection. Please try again when connected."
  common.error.offline: "You're offline. Connect to the internet to continue."
  common.error.generic: "Something went wrong. Please try again."
  common.error.timeout: "Request timed out. Please try again."
  common.error.not_found: "Item not found."
  common.error.unauthorized: "You don't have permission to perform this action."
  common.error.session_expired: "Your session has expired. Please sign in again."
  common.error.account_unavailable: "Your account is unavailable. Please contact support."
  common.error.version_conflict: "This item was updated by another session. Please refresh."
  common.error.rate_limited: "Too many requests. Please wait before trying again."
  common.error.server: "Server error. Please try again later."

  // --- Outlet status errors ---
  common.outlet_not_active: "Your outlet is not active. Contact your administrator."
  common.outlet_not_active.claim: "Outlet must be active to claim orders."
  common.outlet_not_active.sale: "Outlet must be active to record sales."
  common.outlet_not_active.adjust: "Outlet must be active to adjust stock."
  common.outlet_not_active.pickup: "Outlet must be active for pickup."

  // --- Action labels ---
  common.action.confirm: "Confirm"
  common.action.cancel: "Cancel"
  common.action.save: "Save"
  common.action.retry: "Retry"
  common.action.refresh: "Refresh"
  common.action.back: "Back"
  common.action.done: "Done"
  common.action.close: "Close"
  common.action.submit: "Submit"
  common.action.accept: "Accept"
  common.action.revoke: "Revoke"
  common.action.delete: "Delete"
  common.action.edit: "Edit"
  common.action.create: "Create"
  common.action.add: "Add"
  common.action.view_detail: "View Details"
  common.action.load_more: "Load More"

  // --- Status labels ---
  common.status.pending: "Pending"
  common.status.claimed: "Claimed"
  common.status.ready_for_pickup: "Ready for Pickup"
  common.status.out_for_delivery: "Out for Delivery"
  common.status.delivered: "Delivered"
  common.status.customer_cancelled: "Cancelled"
  common.status.delivery_failed: "Delivery Failed"
  common.status.assigned: "Assigned"
  common.status.picked_up: "Picked Up"
  common.status.failed: "Failed"
  common.status.cancelled: "Cancelled"
  common.status.submitted: "Submitted"
  common.status.accepted: "Accepted"
  common.status.recorded: "Recorded"
  common.status.reported: "Reported"
  common.status.active: "Active"
  common.status.inactive: "Inactive"
  common.status.draft: "Draft"
  common.status.suspended: "Suspended"
  common.status.closed: "Closed"
  common.status.completed: "Completed"
  common.status.full: "Full"
  common.status.empty: "Empty"

  // --- Loading / empty states ---
  common.loading: "Loading…"
  common.loading_more: "Loading more…"
  common.refreshing: "Refreshing…"
  common.saving: "Saving…"
  common.submitting: "Submitting…"
  common.empty.default: "Nothing here yet."
  common.empty.orders: "No orders yet."
  common.empty.notifications: "No notifications yet."
  common.empty.tasks: "No tasks available."
  common.empty.receipts: "No receipts."
  common.empty.reports: "No reports yet."
  common.empty.inventory: "No inventory recorded. Create a stock adjustment to start."
  common.empty.movements: "No movements recorded."
  common.empty.grants: "No permission grants configured."

  // --- Pagination ---
  common.pagination.end: "All items loaded."
  common.pagination.error: "Failed to load more items."

  // --- Confirmation dialogs ---
  common.confirm.are_you_sure: "Are you sure?"
  common.confirm.cannot_undo: "This action cannot be undone."
  common.confirm.cancel_order: "Cancel this order? This cannot be undone."
  common.confirm.cancel_claim: "Release this order back to the pending pool?"
  common.confirm.claim_order: "Claim this order for your outlet?"
  common.confirm.mark_ready: "Mark this order as ready for pickup?"
  common.confirm.pickup: "Confirm that you have physically collected the cylinders?"
  common.confirm.assign: "Assign this delivery task to yourself?"
  common.confirm.fail_delivery: "Report this delivery as failed?"
  common.confirm.reconcile: "Reconcile all returned empty cylinders?"
  common.confirm.close_outlet: "Close this outlet permanently? This cannot be undone."
  common.confirm.revoke_grant: "Revoke this permission grant?"

  // --- Fields / labels ---
  common.field.required: "Required"
  common.field.optional: "Optional"
  common.field.order_no: "Order #"
  common.field.sale_no: "Sale #"
  common.field.report_no: "Report #"
  common.field.receipt_no: "Receipt #"
  common.field.total: "Total"
  common.field.subtotal: "Subtotal"
  common.field.cash_received: "Cash Received"
  common.field.date: "Date"
  common.field.created_at: "Created"
  common.field.updated_at: "Updated"
  common.field.status: "Status"
  common.field.outlet: "Outlet"
  common.field.agent: "Agent"
  common.field.quantity: "Quantity"
  common.field.vendor: "Vendor"
  common.field.size: "Size"
  common.field.condition: "Condition"
  common.field.reason: "Reason"
  common.field.note: "Note"
  common.field.on_hand: "On Hand"
  common.field.reserved: "Reserved"
  common.field.available: "Available"
  common.field.delta: "Adjustment"
  common.field.phone: "Phone"
  common.field.name: "Name"
  common.field.address: "Address"
  common.field.city: "City"
  common.field.region: "Region"
  common.field.delivery_area: "Delivery Area"
  common.field.action: "Action"
  common.field.resource: "Resource"
  common.field.principal: "User"
  common.field.variance: "Variance"
  common.field.counted: "Counted"
  common.field.reported: "Reported"

  // --- Delivery failure reasons ---
  common.failure_reason.customer_unavailable: "Customer unavailable"
  common.failure_reason.customer_refused: "Customer refused delivery"
  common.failure_reason.address_inaccessible: "Address inaccessible"
  common.failure_reason.safety_risk: "Safety risk"
  common.failure_reason.vehicle_or_agent_issue: "Vehicle or agent issue"
  common.failure_reason.other_operational: "Other operational issue"

  // --- Inventory reason codes ---
  common.reason_code.opening_balance: "Opening Balance"
  common.reason_code.restock: "Restock"
  common.reason_code.correction: "Correction"
  common.reason_code.damage_loss: "Damage / Loss"
  common.reason_code.found: "Found"

  // --- Swap / delivery ---
  common.swap.issued: "Issued (Full)"
  common.swap.returned: "Returned (Empty)"
  common.swap.returned_vendor: "Returned Cylinder Vendor"
  common.swap.size_mismatch: "Returned cylinder size does not match issued size."
  common.swap.qty_mismatch: "Returned quantity must equal issued quantity."

  // --- Cash ---
  common.cash.acknowledged: "I confirm I collected the cash from the customer."
  common.cash.cod_amount: "COD Amount"
  common.cash.variance.over: "Cash Over"
  common.cash.variance.short: "Cash Short"

  // --- Agent profile ---
  common.agent_profile.not_active: "Your delivery agent profile is not active. Contact your administrator."

  // --- Permission / auth ---
  common.permission.denied: "Access denied."
  common.permission.user_not_active: "Your account is unavailable. Please contact support."
  common.permission.alias_conflict: "This phone number is already linked to another account."
}
```
