# shared.delivery-model.ssdl.md — Shared Delivery Model Fields
#
# Common model fields for delivery tasks, custody, and swap items.

SHARED_MODEL Delivery v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

MODEL {
  # DeliveryTask
  $task_id: ID
  $task_status: Enum(READY_FOR_PICKUP, ASSIGNED, PICKED_UP, DELIVERED, FAILED, CANCELLED)
  $task_outlet_id: ID
  $task_order_id: ID
  $assigned_agent_user_id?: ID
  $task_pickup_at?: DateTime
  $task_delivered_at?: DateTime
  $task_failed_at?: DateTime
  $task_failure_reason?: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
  $task_version: Integer
  $task_created_at: DateTime

  # Derived
  $task_is_self_assigned ==> $assigned_agent_user_id == $current_user_id
  $can_self_assign ==> $task_status == READY_FOR_PICKUP
  $can_pickup ==> $task_status in [READY_FOR_PICKUP, ASSIGNED] && $has_active_profile
  $can_complete_delivery ==> $task_status == PICKED_UP && $task_is_self_assigned
  $can_fail_delivery ==> $task_status == PICKED_UP && $task_is_self_assigned
  $can_reconcile ==> $task_status == DELIVERED
  $task_is_terminal ==> $task_status in [DELIVERED, FAILED, CANCELLED]

  # Agent Profile
  $has_active_profile: Boolean := false
  $agent_profile_status?: Enum(ACTIVE, INACTIVE)

  # Custody
  $custody_items: Array(CustodyItem)

  # Delivery Completion
  $acknowledged_cash_collected: Boolean := false
  $swap_items: Array(SwapLine)
  $swap_valid ==> all($swap_items, swap_quantities_match)
  $delivered_at_client?: DateTime
  $can_submit_delivery ==> $acknowledged_cash_collected && $swap_valid && $can_complete_delivery

  # Failure
  $selected_failure_reason?: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
  $can_submit_failure ==> $selected_failure_reason.exists && $can_fail_delivery
}

STRUCT CustodyItem {
  $size_category_id: ID
  $size_code: String
  $vendor_id: ID
  $vendor_name: String
  $condition_state: Enum(FULL, EMPTY)
  $custody_type: Enum(PICKUP_FULL, RETURNED_EMPTY)
  $quantity: Integer
  $status: Enum(IN_CUSTODY, DELIVERED, RECONCILED, RETURNED)
}

STRUCT SwapLine {
  $size_category_id!: ID
  $size_code: String
  $issued_vendor_id!: ID
  $issued_vendor_name: String
  $issued_quantity!: Integer
  $returned_vendor_id?: ID
  $returned_vendor_name?: String
  $returned_quantity!: Integer
  $swap_valid ==> $returned_quantity == $issued_quantity && $returned_vendor_id.exists
}

VALIDATION {
  VAL-D01: !$acknowledged_cash_collected => "You must confirm cash collection"
  VAL-D02: !$swap_valid => "All swap lines must have matching returned quantity and a selected vendor"
  VAL-D03: $returned_quantity != $issued_quantity => "Returned quantity must equal issued quantity"
}
