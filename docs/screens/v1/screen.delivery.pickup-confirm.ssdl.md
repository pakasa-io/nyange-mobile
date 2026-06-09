# screen.delivery.pickup-confirm.ssdl.md — Delivery Pickup Confirmation
#
# Modal dialog/sheet presented from Task Detail when the agent is ready
# to confirm collection of cylinders. Requires explicit acknowledgment
# checkbox before the agent can confirm pickup.
#
# On confirmation: task -> PICKED_UP, order -> OUT_FOR_DELIVERY,
# inventory reservation consumed, PICKUP_FULL custody items created.

SCREEN DeliveryPickupConfirm v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Present the pickup confirmation step as a bottom sheet / modal.
  The agent reviews the order items and cylinder count, checks an
  acknowledgment box, then confirms pickup. On success the task moves
  to PICKED_UP, custody items are created, and the delivery address
  becomes available.
}

SCOPE {
  in:
    - Order item list (vendor × size × qty, no prices)
    - Total cylinder count
    - "I confirm I have collected all cylinders" checkbox
    - "Confirm Pickup" button (disabled until checkbox is checked)
    - Confirming state with spinner
    - Error states for RESERVATION_NOT_ACTIVE, DELIVERY_AGENT_NOT_ACTIVE
    - Auto-dismiss on success with callback to Task Detail

  out:
    - Partial pickup (all-or-nothing)
    - Inventory lot selection (server resolves reservation automatically)
    - Signature / photo capture
}

ROUTE {
  path: /delivery/tasks/:task_id/pickup-confirm
  type: modal
  auth: required
  params: {
    task_id!: ID
  }
}

ACTORS {
  primary: DeliveryAgent
  secondary: DeliveryTaskAPI
  systems: [AnalyticsService]
}

ENTRY {
  - from: TaskDetail
    when: tap "Confirm Pickup" button (task is ASSIGNED and self-assigned)

  - from: TaskQueue
    when: tap "Pick Up" button on a READY_FOR_PICKUP task (assign + pickup flow)
}

EXIT {
  - to: TaskDetail (with refresh)
    when: pickup succeeds, modal auto-dismisses

  - to: TaskDetail
    when: user cancels / dismisses modal
}

MODEL {
  $task_id!: ID

  # Task context (pre-filled from previous screen)
  $task_reference!: String
  $order_no!: String
  $outlet_name!: String
  $order_items: Array(OrderItem)
  $order_item_count: Integer ==> count($order_items)
  $total_cylinder_count: Integer ==> sum($order_items, quantity)

  # Acknowledgment
  $items_collected_acknowledged: Boolean := false

  # Form state
  $can_confirm_pickup ==> $items_collected_acknowledged && !$is_confirming
  $is_confirming: Boolean := false
  $has_confirmed: Boolean := false

  # Errors
  $error_msg?: String
  $error_code?: String
}

DATA {
  source: remote

  read:
    - route_param: task_id!
    - passed_param: task_reference, order_no, outlet_name, order_items
    - remote: GET /delivery/tasks/:id (to fetch latest state before proceeding)

  write:
    - remote: POST /delivery/tasks/:id/pickup
    - analytics: pickup_confirm_viewed, pickup_confirmed
}

COPY {
  delivery.pickup.title: "Confirm Pickup"
  delivery.pickup.outlet: "Outlet"
  delivery.pickup.order: "Order"
  delivery.pickup.items_title: "Cylinders to Collect"
  delivery.pickup.item_row: "{vendor} {size} × {qty}"
  delivery.pickup.total_count: "Total cylinders: {count}"
  delivery.pickup.checkbox: "I confirm I have collected all cylinders for this order"
  delivery.pickup.submit: "Confirm Pickup"
  delivery.pickup.confirming: "Confirming pickup…"
  delivery.pickup.success: "Pickup confirmed."
  delivery.error.reservation_inactive: "Order is no longer active."
}

UI {
  #screen: Sheet {
    size: w:screen h:hug
    behavior: safe_area_aware
    pad: top:lg right:md bottom:lg left:md
    children: [#handle, #content]
  }

  #handle: Divider {
    in: #screen
    pos: top.center
    size: w:sm h:xxs
    color: secondary
  }

  #content: VStack {
    in: #screen
    pos: below(#handle, md)
    gap: lg
    size: w:fill h:hug

    children {
      #title: Txt {
        text: copy.delivery.pickup.title
        size: lg
        align: center
      }

      #context_section: Card {
        pad: md
        gap: sm
        size: w:fill h:hug

        children {
          #outlet_row: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #outlet_label: Txt {
                text: copy.delivery.pickup.outlet
                size: sm
                color: secondary
              }

              #outlet_value: Txt {
                text: $outlet_name
                size: md
              }
            }
          }

          #order_row: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #order_label: Txt {
                text: copy.delivery.pickup.order
                size: sm
                color: secondary
              }

              #order_value: Txt {
                text: "#{$order_no}"
                size: md
              }
            }
          }
        }
      }

      #items_section: VStack {
        gap: sm
        size: w:fill h:hug

        children {
          #items_title: Txt {
            text: copy.delivery.pickup.items_title
            size: md
            style: label
          }

          #items_list: VStack {
            gap: xs

            repeat_for: $order_items as $item

            children {
              #item_row: HStack {
                in: #items_list
                align: main:space_between cross:center
                size: w:fill h:hug

                children {
                  #item_descr: Txt {
                    text: copy.delivery.pickup.item_row(vendor: $item.vendor_name, size: $item.size_code, qty: $item.quantity)
                    size: md
                  }
                }
              }
            }
          }

          #total_count: Txt {
            text: copy.delivery.pickup.total_count(count: $total_cylinder_count)
            size: md
            align: end
            style: label
          }
        }
      }

      #error_banner: Banner {
        type: error
        text: $error_msg
        size: w:fill h:wrap
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #ack_checkbox: Chk {
        label: copy.delivery.pickup.checkbox
        bind: $items_collected_acknowledged
        size: w:fill h:hug
        enabled_when: !$is_confirming
        a11y: "I confirm I have collected all cylinders for this order, required"
      }

      #confirm_btn: Btn {
        text: $is_confirming
          ? copy.delivery.pickup.confirming
          : copy.delivery.pickup.submit
        size: w:fill h:lg
        style: primary
        enabled_when: $can_confirm_pickup
        loading_when: $is_confirming
        on_tap: confirmPickup()
        a11y: "Confirm pickup, double tap to proceed"
      }

      #cancel_btn: Btn {
        text: copy.common.cancel
        size: w:fill h:lg
        style: secondary
        enabled_when: !$is_confirming
        on_tap: dismissModal()
        a11y: "Cancel, go back to task detail"
      }
    }
  }
}

STATES {
  @idle {
    trigger: modal presented
    ui: $items_collected_acknowledged := false, #confirm_btn disabled
    allowed_actions: [toggleCheckbox, dismiss]
  }

  @ready {
    trigger: $items_collected_acknowledged == true
    ui: #confirm_btn enabled
    allowed_actions: [confirmPickup, toggleCheckbox, dismiss]
  }

  @confirming {
    trigger: confirmPickup.started
    ui: #confirm_btn shows spinner, all controls disabled except cancel
    allowed_actions: []
  }

  @success {
    trigger: confirmPickup.succeeded
    ui: none (modal auto-dismiss)
    allowed_actions: []
  }

  @error {
    trigger: confirmPickup.failed
    ui: show #error_banner, re-enable controls
    allowed_actions: [retry, editCheckbox, dismiss]
  }
}

VALIDATION {
  VAL-PC-01: !$items_collected_acknowledged => "You must confirm you have collected the cylinders"
}

BUSINESS_RULES {
  BR-PC-01: Pickup is an all-or-nothing operation. All cylinders in the
    order must be collected at once. No partial pickup.

  BR-PC-02: On successful pickup:
    - Task transitions from ASSIGNED -> PICKED_UP
    - Order transitions from READY_FOR_PICKUP -> OUT_FOR_DELIVERY
    - Inventory reservation is consumed (server-side)
    - Custody items of type PICKUP_FULL are created for each item
    - Delivery address becomes visible (auto-granted via orders.read)

  BR-PC-03: The pickup command must include an Idempotency-Key header.
    Retrying the same request with the same key is safe.

  BR-PC-04: If RESERVATION_NOT_ACTIVE is returned, the order is no longer
    valid. The modal should show the error and the agent should dismiss.
    The task may need to be cancelled server-side.

  BR-PC-05: If DELIVERY_AGENT_NOT_ACTIVE is returned, the agent cannot
    proceed. Show the error and disable the confirmation button.
}

ACTIONS {
  onModalPresented() {
    emit pickup_confirm_viewed {
      task_id: $task_id
    }

    set @idle
  }

  confirmPickup() {
    if !$can_confirm_pickup:
      return

    set @confirming
    $is_confirming := true
    $error_msg := null

    emit pickup_confirmed {
      task_id: $task_id,
      item_count: $order_item_count
    }

    response = await DeliveryTaskAPI.pickupTask({
      params: { id: $task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() }
    })

    $is_confirming := false

    match response.status:
      200 => {
        $has_confirmed := true
        set @success

        emit pickup_completed {
          task_id: $task_id,
          custody_items_count: count(response.body.custody_items)
        }

        dismissModal(result: "pickup_confirmed")
      }
      409 => {
        $error_msg := "This task has already been picked up or modified. Please go back."
        set @error

        emit pickup_conflict {
          task_id: $task_id
        }
      }
      422 => {
        $error_msg := response.body.error_code == "RESERVATION_NOT_ACTIVE"
          ? copy.delivery.error.reservation_inactive
          : response.body.message || copy.common.error.generic
        $error_code := response.body.error_code
        set @error

        emit pickup_failed {
          task_id: $task_id,
          error_code: $error_code
        }
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        set @error

        emit pickup_failed {
          task_id: $task_id,
          error_code: response.status
        }
      }
  }

  dismissModal(result?: String) {
    pop result: result? || "cancelled"
  }
}

FLOW {
  on screen.view do onModalPresented()

  on change #ack_checkbox do {
    recompute $can_confirm_pickup
    if $can_confirm_pickup:
      set @ready
    else:
      set @idle
  }

  on tap #confirm_btn when $can_confirm_pickup do confirmPickup()

  on tap #cancel_btn do dismissModal()
}

API {
  DeliveryTaskAPI.pickupTask {
    request: POST /delivery/tasks/{id}/pickup
    params: {
      id!: ID
    }
    headers: {
      Idempotency-Key!: String
    }

    success 200: {
      task_id: ID
      task_status: "PICKED_UP"
      order_status: "OUT_FOR_DELIVERY"
      custody_items: Array({
        custody_item_id: ID
        size_category_id: ID
        size_code: String
        vendor_id: ID
        vendor_name: String
        condition_state: "FULL"
        custody_type: "PICKUP_FULL"
        quantity: Integer
        status: "IN_CUSTODY"
      })
    }

    errors: {
      403: insufficient_permissions
      409: task_already_picked_up or idempotency_conflict
      422: DELIVERY_AGENT_NOT_ACTIVE, OUTLET_NOT_ACTIVE, or RESERVATION_NOT_ACTIVE
      500: server_error
    }

    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on pickup.success -> previous_screen {
    presentation: dismiss
    result: pickup_confirmed
  }

  on cancel -> previous_screen {
    presentation: dismiss
    result: cancelled
  }

  back_behavior {
    default: dismiss with result cancelled
    when @confirming: disabled (prevent accidental dismiss during API call)
  }
}

ANALYTICS {
  pickup_confirm_viewed {
    trigger: screen.view
    props: {
      task_id: $task_id,
      item_count: $order_item_count
    }
  }

  pickup_confirmed {
    trigger: tap #confirm_btn
    props: {
      task_id: $task_id,
      item_count: $order_item_count
    }
  }

  pickup_completed {
    trigger: pickupTask.success
    props: {
      task_id: $task_id,
      custody_items_count: Integer
    }
  }

  pickup_failed {
    trigger: pickupTask.failure
    props: {
      task_id: $task_id,
      error_code: $error_code
    }
  }

  pickup_conflict {
    trigger: pickupTask 409
    props: {
      task_id: $task_id
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Confirm Pickup"

  focus_order: [
    #ack_checkbox,
    #confirm_btn,
    #cancel_btn
  ]

  screen_reader {
    #title: "Confirm Pickup"
    #outlet_value: "Outlet {$outlet_name}"
    #order_value: "Order {$order_no}"
    #item_descr: "{$item.vendor_name}, {$item.size_code}, quantity {$item.quantity}"
    #total_count: "Total {$total_cylinder_count} cylinders"
    #ack_checkbox: "I confirm I have collected all cylinders for this order, required"
    #error_banner: announce_when_visible
    #confirm_btn: "Confirm Pickup, double tap to proceed"
    #cancel_btn: "Cancel"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-PC-409 {
    when: pickle.conflict (double-pickup or idempotency conflict)
    ui: show #error_banner, disable confirm button
    recovery: dismiss modal, task detail will refresh with updated status
  }

  ERR-PC-422-RESERVATION {
    when: RESERVATION_NOT_ACTIVE
    ui: show #error_banner with reservation error
    recovery: dismiss modal and check task state
  }

  ERR-PC-422-AGENT {
    when: DELIVERY_AGENT_NOT_ACTIVE
    ui: show #error_banner with agent profile error
    recovery: contact administrator, disable confirm button
  }

  ERR-PC-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry confirmation or dismiss and try later
  }

  ERR-PC-TIMEOUT {
    when: API request times out
    ui: show #error_banner with copy.common.error.generic
    recovery: retry or dismiss and check task state
  }
}

ACCEPTANCE {
  AC-PC-01:
    Given modal is presented for an ASSIGNED task
    Then the order items list is shown with vendor, size, and quantity
    And total cylinder count is shown
    And "Confirm Pickup" button is disabled

  AC-PC-02:
    Given agent checks "I confirm I have collected all cylinders"
    Then "Confirm Pickup" button becomes enabled

  AC-PC-03:
    Given agent taps "Confirm Pickup" with checkbox checked
    Then POST /delivery/tasks/:id/pickup is called with idempotency key
    And the button shows a loading spinner
    And all controls are disabled

  AC-PC-04:
    Given server returns 200 for pickup
    Then modal auto-dismisses with result "pickup_confirmed"
    And Task Detail refreshes showing PICKED_UP status

  AC-PC-05:
    Given server returns 422 with RESERVATION_NOT_ACTIVE
    Then error banner shows "Order is no longer active."
    And agent can dismiss the modal

  AC-PC-06:
    Given agent taps "Cancel"
    Then modal dismisses with result "cancelled"
    And Task Detail remains unchanged

  AC-PC-07:
    Given screen reader is enabled
    Then all items, counts, checkbox label, and buttons are announced correctly
}
