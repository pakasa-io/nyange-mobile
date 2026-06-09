# screen.delivery.task-detail.ssdl.md — Delivery Task Detail
#
# Single task detail view with contextual actions based on task status.
# Shows order items, outlet info, timestamps, and conditionally the full
# delivery address (visible only when PICKED_UP via auto-granted orders.read).
# Contextual action buttons depend on task status and agent relationship.

SCREEN DeliveryTaskDetail v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display every detail a delivery agent needs about a specific task:
  status, order reference, outlet info, order items (without prices),
  timestamps, and the delivery address (after pickup). Provides the
  correct contextual action buttons per task status with inline
  loading/transition states.
}

SCOPE {
  in:
    - Task detail fields: status badge, order no, outlet, timestamps
    - Order item list (vendor × size × qty, no prices for delivery)
    - Full delivery address (visible only when PICKED_UP)
    - Contextual action buttons based on task status + agent ownership:
      - READY_FOR_PICKUP: "Assign to Me", "Pick Up"
      - ASSIGNED (self): "Confirm Pickup"
      - PICKED_UP (self): "Complete Delivery", "Report Failure"
      - DELIVERED: "Reconcile Empty Returns" (if granted fulfillment.custody.reconcile)
      - FAILED / CANCELLED: status only, no actions
    - Transitioning state during async operations
    - Pull-to-refresh

  out:
    - Price disclosure for order items (delivery agents see items only)
    - Multi-task view (single task)
    - Reassignment (only self-assign; no transfer)
}

ROUTE {
  path: /delivery/tasks/:task_id
  type: screen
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
  - from: TaskQueue
    when: tap task card or after assign/pickup action

  - from: MyTasks
    when: tap task card

  - from: PickupConfirm, CompleteDelivery, ReportFailure
    when: back navigation after action completes
}

EXIT {
  - to: PickupConfirm
    when: tap "Confirm Pickup"

  - to: CompleteDelivery
    when: tap "Complete Delivery"

  - to: ReportFailure
    when: tap "Report Failure"

  - to: previous_screen
    when: tap back or action completes with auto-pop
}

MODEL {
  $task_id!: ID

  # Task core
  $task_status!: Enum(READY_FOR_PICKUP, ASSIGNED, PICKED_UP, DELIVERED, FAILED, CANCELLED)
  $task_status_label: String ==> formatStatusLabel($task_status)
  $task_reference!: String
  $task_version!: Integer
  $task_created_at!: DateTime
  $task_created_at_display ==> formatDateTime($task_created_at)

  # Assignment
  $assigned_agent_user_id?: ID
  $assigned_agent_name?: String
  $task_is_self_assigned ==> $assigned_agent_user_id == $current_user_id
  $task_assigned_at?: DateTime
  $task_assigned_at_display ==> formatDateTime($task_assigned_at?)
  $task_pickup_at?: DateTime
  $task_pickup_at_display ==> formatDateTime($task_pickup_at?)
  $task_delivered_at?: DateTime
  $task_delivered_at_display ==> formatDateTime($task_delivered_at?)
  $task_failed_at?: DateTime
  $task_failed_at_display ==> formatDateTime($task_failed_at?)
  $task_failure_reason?: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
  $task_failure_reason_label: String ==> formatFailureReasonLabel($task_failure_reason?)

  # Outlet
  $outlet_id!: ID
  $outlet_name!: String

  # Order
  $order_id!: ID
  $order_no!: String
  $order_status!: Enum(PENDING, CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED)
  $order_status_label: String ==> formatOrderStatusLabel($order_status)
  $order_currency!: String
  $order_items: Array(OrderItem)
  $order_item_count: Integer ==> count($order_items)

  # Delivery address (visible only after pickup)
  $delivery_recipient_name?: String
  $delivery_address_line1?: String
  $delivery_address_line2?: String
  $delivery_locality?: String
  $delivery_city?: String
  $delivery_area_summary!: String
  $delivery_full_address_visible: Boolean ==> $task_status in [PICKED_UP, DELIVERED, FAILED]

  # COD amount (visible for PICKED_UP + self)
  $cod_amount_minor?: Integer
  $cod_amount_display ==> formatMoney($cod_amount_minor?, $order_currency)

  # Permissions
  $can_reconcile: Boolean ==> $task_status == DELIVERED && $has_reconcile_grant
  $has_reconcile_grant: Boolean := false

  # Agent profile
  $has_active_profile: Boolean := false

  # Interactive state
  $is_transitioning: Boolean := false
  $transition_action?: String

  # Loading & error
  $is_loading: Boolean := false
  $error_msg?: String
  $error_code?: String
  $toast_msg?: String
}

DATA {
  source: remote

  read:
    - route_param: task_id!

  write:
    - remote: POST /delivery/tasks/:id/assign
    - remote: POST /delivery/tasks/:id/pickup
    - analytics: task_detail_viewed, task_action_tapped
}

COPY {
  delivery.task.detail.title: "Task Detail"
  delivery.task.detail.status: "Status"
  delivery.task.detail.order: "Order"
  delivery.task.detail.outlet: "Outlet"
  delivery.task.detail.items: "Order Items"
  delivery.task.detail.item_row: "{vendor} {size} × {qty}"
  delivery.task.detail.delivery_address: "Delivery Address"
  delivery.task.detail.recipient: "Recipient"
  delivery.task.detail.address_hidden: "Delivery address available after pickup"
  delivery.task.detail.assigned_to: "Assigned to"
  delivery.task.detail.assigned_at: "Assigned"
  delivery.task.detail.pickup_at: "Picked Up"
  delivery.task.detail.delivered_at: "Delivered"
  delivery.task.detail.failed_at: "Failed"
  delivery.task.detail.failure_reason: "Failure Reason"
  delivery.task.detail.created_at: "Created"
  delivery.task.detail.cod_amount: "COD Amount"
  delivery.task.detail.code_not_assigned: "Unassigned"
  delivery.task.detail.btn.assign: "Assign to Me"
  delivery.task.detail.btn.pickup: "Pick Up"
  delivery.task.detail.btn.confirm_pickup: "Confirm Pickup"
  delivery.task.detail.btn.complete: "Complete Delivery"
  delivery.task.detail.btn.fail: "Report Failure"
  delivery.task.detail.btn.reconcile: "Reconcile Empty Returns"
  delivery.task.detail.transition_assigning: "Assigning…"
  delivery.task.detail.transition_picking_up: "Picking up…"
  delivery.task.error.agent_not_active: "Your delivery profile is not active."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#header_bar, #content, #footer, #trans_overlay]
  }

  #header_bar: Header {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: top:md right:md bottom:sm left:md
    children: [#back_btn, #title]
  }

  #back_btn: IconBtn {
    in: #header_bar
    pos: left
    size: sm
    icon: "arrow_back"
    a11y: "Go back"
    on_tap: nav previous_screen
  }

  #title: Txt {
    in: #header_bar
    text: copy.delivery.task.detail.title
    pos: center
    size: lg
    align: center
  }

  #content: Scroll {
    in: #screen
    pos: below(#header_bar)
    size: w:fill h:fill
    pad: md
    behavior: [preserve_scroll_position]
    children: [#loading_skeleton, #error_banner, #detail_content]
  }

  #loading_skeleton: VStack {
    in: #content
    gap: md
    visible_when: @loading

    children {
      #skel_status: Skeleton { size: w:xs h:sm }
      #skel_order: Skeleton { size: w:fill h:md }
      #skel_outlet: Skeleton { size: w:fill h:lg }
      #skel_items: Skeleton { size: w:fill h:xl }
      #skel_address: Skeleton { size: w:fill h:xl }
    }
  }

  #error_banner: Banner {
    in: #content
    pos: top
    type: error
    text: $error_msg
    size: w:fill h:wrap
    visible_when: $error_msg.exists
    a11y: announce_when_visible

    children {
      #error_retry_btn: Btn {
        text: copy.common.retry
        size: w:hug h:sm
        on_tap: fetchTaskDetail()
      }
    }
  }

  #detail_content: VStack {
    in: #content
    pos: top
    gap: lg
    visible_when: !@loading && !$error_msg.exists

    children {
      #section_status: VStack {
        in: #detail_content
        gap: sm

        children {
          #section_label_status: Txt {
            text: copy.delivery.task.detail.status
            size: sm
            color: secondary
            style: label
          }

          #status_badge: Badge {
            text: $task_status_label
            size: sm
            pad: xs
            color: mapStatusColor($task_status)
          }

          #task_ref: Txt {
            text: $task_reference
            size: xs
            color: tertiary
          }
        }
      }

      #section_order: Card {
        in: #detail_content
        pad: md
        gap: sm

        children {
          #section_label_order: Txt {
            text: copy.delivery.task.detail.order
            size: sm
            color: secondary
            style: label
          }

          #order_no_row: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #order_no_val: Txt {
                text: "#{$order_no}"
                size: md
              }

              #order_status_badge: Badge {
                text: $order_status_label
                size: xxs
                pad: xxs
                color: mapOrderStatusColor($order_status)
              }
            }
          }
        }
      }

      #section_outlet: Card {
        in: #detail_content
        pad: md
        gap: sm

        children {
          #section_label_outlet: Txt {
            text: copy.delivery.task.detail.outlet
            size: sm
            color: secondary
            style: label
          }

          #outlet_name_val: Txt {
            text: $outlet_name
            size: md
          }
        }
      }

      #section_items: Card {
        in: #detail_content
        pad: md
        gap: sm

        children {
          #section_label_items: Txt {
            text: copy.delivery.task.detail.items
            size: sm
            color: secondary
            style: label
          }

          #items_list: VStack {
            in: #section_items
            gap: xs

            repeat_for: $order_items as $item

            children {
              #item_row: HStack {
                in: #items_list
                align: main:space_between cross:center
                size: w:fill h:hug

                children {
                  #item_descr: Txt {
                    text: copy.delivery.task.detail.item_row(vendor: $item.vendor_name, size: $item.size_code, qty: $item.quantity)
                    size: md
                  }
                }
              }
            }
          }

          #items_count: Txt {
            text: "{$order_item_count} item(s)"
            size: xs
            color: tertiary
            align: end
          }
        }
      }

      #section_assignment: VStack {
        in: #detail_content
        gap: sm
        visible_when: $task_status != READY_FOR_PICKUP

        children {
          #section_label_assignment: Txt {
            text: copy.delivery.task.detail.assigned_to
            size: sm
            color: secondary
            style: label
          }

          #assigned_agent_name: Txt {
            text: $task_is_self_assigned ? "You" : ($assigned_agent_name || copy.delivery.task.detail.code_not_assigned)
            size: md
          }
        }
      }

      #section_timestamps: VStack {
        in: #detail_content
        gap: xs

        children {
          #ts_created: Txt {
            text: "{copy.delivery.task.detail.created_at} {$task_created_at_display}"
            size: sm
          }

          #ts_assigned: Txt {
            text: "{copy.delivery.task.detail.assigned_at} {$task_assigned_at_display}"
            size: sm
            visible_when: $task_assigned_at.exists
          }

          #ts_picked_up: Txt {
            text: "{copy.delivery.task.detail.pickup_at} {$task_pickup_at_display}"
            size: sm
            visible_when: $task_pickup_at.exists
          }

          #ts_delivered: Txt {
            text: "{copy.delivery.task.detail.delivered_at} {$task_delivered_at_display}"
            size: sm
            visible_when: $task_delivered_at.exists
          }

          #ts_failed: Txt {
            text: "{copy.delivery.task.detail.failed_at} {$task_failed_at_display}"
            size: sm
            visible_when: $task_failed_at.exists
          }
        }
      }

      #section_address: Card {
        in: #detail_content
        pad: md
        gap: sm
        visible_when: $delivery_full_address_visible

        children {
          #section_label_address: Txt {
            text: copy.delivery.task.detail.delivery_address
            size: sm
            color: secondary
            style: label
          }

          #address_recipient: Txt {
            text: "{copy.delivery.task.detail.recipient}: {$delivery_recipient_name}"
            size: md
          }

          #address_line1: Txt {
            text: $delivery_address_line1
            size: md
          }

          #address_line2: Txt {
            text: $delivery_address_line2
            size: md
            visible_when: $delivery_address_line2.exists
          }

          #address_locality: Txt {
            text: "{$delivery_locality}, {$delivery_city}"
            size: md
          }
        }
      }

      #section_address_hidden: Txt {
        in: #detail_content
        text: copy.delivery.task.detail.address_hidden
        size: md
        color: secondary
        align: center
        pad: md
        visible_when: !$delivery_full_address_visible
      }

      #section_cod: VStack {
        in: #detail_content
        gap: sm
        visible_when: $task_status == PICKED_UP && $task_is_self_assigned

        children {
          #section_label_cod: Txt {
            text: copy.delivery.task.detail.cod_amount
            size: sm
            color: secondary
            style: label
          }

          #cod_amount_val: Txt {
            text: $cod_amount_display
            size: lg
          }
        }
      }

      #section_failure_reason: VStack {
        in: #detail_content
        gap: sm
        visible_when: $task_status == FAILED

        children {
          #section_label_failure: Txt {
            text: copy.delivery.task.detail.failure_reason
            size: sm
            color: secondary
            style: label
          }

          #failure_reason_val: Txt {
            text: $task_failure_reason_label
            size: md
          }
        }
      }
    }
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    inset: safe.bottom
    visible_when: !@loading && !$task_is_terminal

    children {
      #action_buttons: VStack {
        in: #footer
        gap: sm
        size: w:fill h:hug

        children {
          #btn_assign: Btn {
            text: copy.delivery.task.detail.btn.assign
            size: w:fill h:lg
            style: primary
            visible_when: $task_status == READY_FOR_PICKUP
            on_tap: assignToMe()
            loading_when: $transition_action == "assign"
            enabled_when: !$is_transitioning
          }

          #btn_pickup: Btn {
            text: copy.delivery.task.detail.btn.pickup
            size: w:fill h:lg
            style: primary
            visible_when: $task_status == READY_FOR_PICKUP
            on_tap: assignAndPickup()
            loading_when: $transition_action == "pickup"
            enabled_when: !$is_transitioning
          }

          #btn_confirm_pickup: Btn {
            text: copy.delivery.task.detail.btn.confirm_pickup
            size: w:fill h:lg
            style: primary
            visible_when: $task_status == ASSIGNED && $task_is_self_assigned
            on_tap: nav PickupConfirm { task_id: $task_id }
            enabled_when: !$is_transitioning
          }

          #btn_complete: Btn {
            text: copy.delivery.task.detail.btn.complete
            size: w:fill h:lg
            style: primary
            visible_when: $task_status == PICKED_UP && $task_is_self_assigned
            on_tap: nav CompleteDelivery { task_id: $task_id }
            enabled_when: !$is_transitioning
          }

          #btn_fail: Btn {
            text: copy.delivery.task.detail.btn.fail
            size: w:fill h:lg
            style: secondary
            destructive: true
            visible_when: $task_status == PICKED_UP && $task_is_self_assigned
            on_tap: nav ReportFailure { task_id: $task_id }
            enabled_when: !$is_transitioning
          }

          #btn_reconcile: Btn {
            text: copy.delivery.task.detail.btn.reconcile
            size: w:fill h:lg
            style: secondary
            visible_when: $can_reconcile
            on_tap: nav ReconcileEmptyReturns { task_id: $task_id }
            enabled_when: !$is_transitioning
          }
        }
      }
    }
  }

  #trans_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_transitioning

    children {
      #trans_spinner: Spinner {
        pos: parent.center
        size: lg
      }

      #trans_label: Txt {
        pos: below(#trans_spinner, md)
        text: $transition_action == "assign"
          ? copy.delivery.task.detail.transition_assigning
          : copy.delivery.task.detail.transition_picking_up
        size: md
        align: center
      }
    }
  }

  #toast: Toast {
    in: #screen
    layer: z:toast
    pos: floating(bottom.center)
    text: $toast_msg
    visible_when: $toast_msg.exists
    behavior: auto_dismiss_after(3000)
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton, hide #detail_content and footer
    allowed_actions: [tapBack]
  }

  @populated {
    trigger: fetchTaskDetail.success
    ui: show #detail_content and conditional footer actions
    allowed_actions: depends on $task_status (see contextual action rules)
  }

  @transitioning {
    trigger: assignToMe.started || assignAndPickup.started
    ui: show #trans_overlay, disable all footer buttons
    allowed_actions: []
  }

  @error {
    trigger: fetchTaskDetail.failure
    ui: show #error_banner with retry
    allowed_actions: [retry, tapBack]
  }

  @terminal {
    trigger: $task_is_terminal == true
    ui: hide footer, show status only
    allowed_actions: [tapBack, pullToRefresh]
  }
}

VALIDATION {
  VAL-TD-01: !$has_active_profile => "Delivery profile not active"
}

BUSINESS_RULES {
  BR-TD-01: Delivery address is ONLY displayed when $delivery_full_address_visible
    is true (task is PICKED_UP or later). This is auto-granted via orders.read
    permission after pickup.

  BR-TD-02: COD amount is server-derived and read-only. It is fetched from the
    server, never calculated client-side.

  BR-TD-03: Order items show vendor × size × quantity only. Prices are NOT
    displayed to delivery agents (minimal information principle —
    delivery agents do not need to know pricing).

  BR-TD-04: "Assign to Me" button is only available for READY_FOR_PICKUP tasks.
    Requires ACTIVE DeliveryAgentProfile + fulfillment.task.assign grant.

  BR-TD-05: "Confirm Pickup" button is only available for ASSIGNED tasks
    where the assigned agent is the current user. Navigates to the
    PickupConfirm modal.

  BR-TD-06: "Complete Delivery" and "Report Failure" buttons are only
    available for PICKED_UP tasks where the assigned agent is the
    current user.

  BR-TD-07: "Reconcile Empty Returns" button is only available for DELIVERED
    tasks if the agent holds the fulfillment.custody.reconcile grant.

  BR-TD-08: When task is DELIVERED / FAILED / CANCELLED (terminal), the
    footer is completely hidden and no actions are available.

  BR-TD-09: All mutating commands include an Idempotency-Key header.
    Client generates a UUID v4 per command.

  BR-TD-10: After successful assign or pickup, the screen refreshes task
    data to reflect the new status and display updated action buttons.
}

ACTIONS {
  fetchTaskDetail() {
    set @loading
    $is_loading := true
    $error_msg := null

    emit task_detail_viewed {
      task_id: $task_id
    }

    response = await DeliveryTaskAPI.getTask({
      params: { id: $task_id }
    })

    $is_loading := false

    match response.status:
      200 => {
        populateFromResponse(response.body)
        set @populated

        if $task_is_terminal:
          set @terminal
      }
      404 => {
        $error_msg := "Task not found. It may have been removed."
        set @error
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        $error_code := response.body.error_code
        set @error
      }
  }

  populateFromResponse(body) {
    $task_status := body.task_status
    $task_reference := body.task_reference
    $task_version := body.task_version
    $task_created_at := body.task_created_at
    $outlet_id := body.outlet_id
    $outlet_name := body.outlet_name
    $order_id := body.order_id
    $order_no := body.order_no
    $order_status := body.order_status
    $order_currency := body.order_currency
    $order_items := body.order_items
    $delivery_area_summary := body.area_summary
    $assigned_agent_user_id := body.assigned_agent_user_id
    $assigned_agent_name := body.assigned_agent_name
    $task_assigned_at := body.assigned_at
    $task_pickup_at := body.pickup_at
    $task_delivered_at := body.delivered_at
    $task_failed_at := body.failed_at
    $task_failure_reason := body.failure_reason
    $cod_amount_minor := body.cod_amount_minor
    $has_reconcile_grant := body.has_reconcile_grant

    if body.delivery_recipient_name.exists:
      $delivery_recipient_name := body.delivery_recipient_name
      $delivery_address_line1 := body.delivery_address_line1
      $delivery_address_line2 := body.delivery_address_line2
      $delivery_locality := body.delivery_locality
      $delivery_city := body.delivery_city
  }

  assignToMe() {
    $is_transitioning := true
    $transition_action := "assign"

    emit task_assign_tapped {
      task_id: $task_id,
      source: "task_detail"
    }

    response = await DeliveryTaskAPI.assignTask({
      params: { id: $task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() }
    })

    $is_transitioning := false

    match response.status:
      200 => {
        emit task_assigned {
          task_id: $task_id
        }
        $toast_msg := "Task assigned to you."
        await fetchTaskDetail()
      }
      409 => {
        $error_msg := "This task was already assigned to someone else."
        await fetchTaskDetail()
      }
      422 => {
        $error_msg := copy.delivery.task.error.agent_not_active
        set @error
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        set @error
      }
  }

  assignAndPickup() {
    $is_transitioning := true
    $transition_action := "pickup"

    emit task_pickup_tapped {
      task_id: $task_id,
      source: "task_detail"
    }

    response = await DeliveryTaskAPI.pickupTask({
      params: { id: $task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() }
    })

    $is_transitioning := false

    match response.status:
      200 => {
        emit task_picked_up {
          task_id: $task_id
        }
        $toast_msg := "Task picked up. Delivery address is now available."
        await fetchTaskDetail()
      }
      409 => {
        $error_msg := "This task was already picked up by someone else."
        await fetchTaskDetail()
      }
      422 => {
        $error_msg := copy.delivery.task.error.agent_not_active
        set @error
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        set @error
      }
  }
}

FLOW {
  on screen.view do fetchTaskDetail()

  on tap #back_btn when !$is_transitioning do nav previous_screen

  on tap #btn_assign do assignToMe()

  on tap #btn_pickup do assignAndPickup()

  on tap #btn_confirm_pickup do nav PickupConfirm { task_id: $task_id }

  on tap #btn_complete do nav CompleteDelivery { task_id: $task_id }

  on tap #btn_fail do nav ReportFailure { task_id: $task_id }

  on tap #btn_reconcile do nav ReconcileEmptyReturns { task_id: $task_id }
}

API {
  DeliveryTaskAPI.getTask {
    request: GET /delivery/tasks/{id}
    params: {
      id!: ID
    }

    success 200: {
      task_id: ID
      task_status: Enum(READY_FOR_PICKUP, ASSIGNED, PICKED_UP, DELIVERED, FAILED, CANCELLED)
      task_reference: String
      task_version: Integer
      task_created_at: DateTime
      outlet_id: ID
      outlet_name: String
      order_id: ID
      order_no: String
      order_status: Enum(PENDING, CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED)
      order_currency: String
      order_items: Array({
        product_id: ID
        product_name: String
        vendor_id: ID
        vendor_name: String
        size_category_id: ID
        size_code: String
        quantity: Integer
      })
      area_summary: String
      assigned_agent_user_id?: ID
      assigned_agent_name?: String
      assigned_at?: DateTime
      pickup_at?: DateTime
      delivered_at?: DateTime
      failed_at?: DateTime
      failure_reason?: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
      delivery_recipient_name?: String
      delivery_address_line1?: String
      delivery_address_line2?: String
      delivery_locality?: String
      delivery_city?: String
      cod_amount_minor?: Integer
      has_reconcile_grant: Boolean
    }

    errors: {
      403: insufficient_permissions
      404: task_not_found
      500: server_error
    }
  }

  DeliveryTaskAPI.assignTask {
    request: POST /delivery/tasks/{id}/assign
    params: {
      id!: ID
    }
    headers: {
      Idempotency-Key!: String
    }

    success 200: {
      task_id: ID
      status: "ASSIGNED"
    }

    errors: {
      403: insufficient_permissions
      409: task_already_assigned or idempotency_conflict
      410: task_cancelled_or_invalid
      422: DELIVERY_AGENT_NOT_ACTIVE or OUTLET_NOT_ACTIVE or RESERVATION_NOT_ACTIVE
      500: server_error
    }
  }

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
      status: "PICKED_UP"
      custody_items: Array(CustodyItem)
    }

    errors: {
      403: insufficient_permissions
      409: task_mismatch or idempotency_conflict
      422: DELIVERY_AGENT_NOT_ACTIVE or OUTLET_NOT_ACTIVE or RESERVATION_NOT_ACTIVE
      500: server_error
    }
  }
}

NAVIGATION {
  on tap #back_btn -> previous_screen {
    presentation: pop
  }

  on tap #btn_confirm_pickup -> PickupConfirm {
    route: /delivery/tasks/:task_id/pickup-confirm
    params: { task_id: $task_id }
    presentation: modal
  }

  on tap #btn_complete -> CompleteDelivery {
    route: /delivery/tasks/:task_id/complete
    params: { task_id: $task_id }
    presentation: push
  }

  on tap #btn_fail -> ReportFailure {
    route: /delivery/tasks/:task_id/fail
    params: { task_id: $task_id }
    presentation: push
  }

  on tap #btn_reconcile -> ReconcileEmptyReturns {
    route: /delivery/tasks/:task_id/reconcile
    params: { task_id: $task_id }
    presentation: push
  }

  back_behavior {
    default: pop
  }
}

ANALYTICS {
  task_detail_viewed {
    trigger: screen.view
    props: {
      task_id: $task_id,
      task_status: $task_status
    }
  }

  task_assign_tapped {
    trigger: tap #btn_assign
    props: {
      task_id: $task_id,
      source: "task_detail"
    }
  }

  task_assigned {
    trigger: assignTask.success
    props: { task_id: $task_id }
  }

  task_pickup_tapped {
    trigger: tap #btn_pickup
    props: {
      task_id: $task_id,
      source: "task_detail"
    }
  }

  task_picked_up {
    trigger: pickupTask.success
    props: { task_id: $task_id }
  }

  task_complete_tapped {
    trigger: tap #btn_complete
    props: { task_id: $task_id }
  }

  task_fail_tapped {
    trigger: tap #btn_fail
    props: { task_id: $task_id }
  }

  task_reconcile_tapped {
    trigger: tap #btn_reconcile
    props: { task_id: $task_id }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Task Detail"

  focus_order: [
    #back_btn,
    #status_badge,
    #order_no_val,
    #items_list (first item),
    #section_address (if visible),
    #btn_assign (if visible),
    #btn_pickup (if visible),
    #btn_confirm_pickup (if visible),
    #btn_complete (if visible),
    #btn_fail (if visible),
    #btn_reconcile (if visible)
  ]

  screen_reader {
    #title: "Task Detail"
    #status_badge: "{$task_status_label}"
    #task_ref: "Task {$task_reference}"
    #order_no_val: "Order {$order_no}, {$order_status_label}"
    #outlet_name_val: "Outlet {$outlet_name}"
    #item_descr: "{$item.vendor_name}, {$item.size_code}, quantity {$item.quantity}"
    #address_recipient: "Recipient {$delivery_recipient_name}"
    #address_hidden: "Delivery address available after pickup"
    #btn_assign: "Assign this task to me, double tap to confirm"
    #btn_pickup: "Pick up this task, double tap to confirm"
    #btn_confirm_pickup: "Confirm pickup, navigates to pickup confirmation"
    #btn_complete: "Complete delivery, navigates to delivery form"
    #btn_fail: "Report delivery failure, navigates to failure form"
    #btn_reconcile: "Reconcile empty returns"
    #error_banner: announce_when_visible
    #toast: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-TD-404 {
    when: task not found
    ui: show #error_banner with task not found message
    recovery: navigate back to task list
  }

  ERR-TD-409 {
    when: task conflict during assign/pickup
    ui: show error banner, auto-refresh task detail
    recovery: review updated task state
  }

  ERR-TD-422 {
    when: DELIVERY_AGENT_NOT_ACTIVE, OUTLET_NOT_ACTIVE, or RESERVATION_NOT_ACTIVE
    ui: show #error_banner with specific error
    recovery: fix profile/outlet state or navigate away
  }

  ERR-TD-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry via "Retry" button
  }

  ERR-TD-TIMEOUT {
    when: API request times out
    ui: show #error_banner with copy.common.error.generic
    recovery: retry via "Retry" button
  }
}

ACCEPTANCE {
  AC-TD-01:
    Given user navigates to /delivery/tasks/:task_id
    Then the screen shows a loading skeleton
    And fetches task detail from GET /delivery/tasks/:id

  AC-TD-02:
    Given task is READY_FOR_PICKUP
    Then the footer shows "Assign to Me" and "Pick Up" buttons
    And delivery address is hidden with note

  AC-TD-03:
    Given task is ASSIGNED and assigned to current user
    Then the footer shows "Confirm Pickup" button

  AC-TD-04:
    Given task is PICKED_UP and assigned to current user
    Then the footer shows "Complete Delivery" and "Report Failure" buttons
    And delivery address is fully visible
    And COD amount is displayed

  AC-TD-05:
    Given task is DELIVERED and agent has reconcile grant
    Then the footer shows "Reconcile Empty Returns" button

  AC-TD-06:
    Given task is FAILED or CANCELLED
    Then the footer is hidden
    And no action buttons are available

  AC-TD-07:
    Given user taps "Assign to Me" and succeeds
    Then task detail refreshes with ASSIGNED status
    And "Confirm Pickup" button appears

  AC-TD-08:
    Given user taps "Confirm Pickup"
    Then PickupConfirm modal is presented

  AC-TD-09:
    Given user taps "Complete Delivery"
    Then CompleteDelivery screen is pushed

  AC-TD-10:
    Given user taps "Report Failure"
    Then ReportFailure screen is pushed

  AC-TD-11:
    Given screen reader is enabled
    Then all fields, statuses, items, and buttons are announced correctly
}
