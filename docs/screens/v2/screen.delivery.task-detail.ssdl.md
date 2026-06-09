// @import shared.layout.ssdl.md#DefaultShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.models.ssdl.md#task_status
// @import shared.models.ssdl.md#idempotency_key
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN TaskDetail v1

META {
  feature: Delivery / Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Delivery agent views task details and drives the delivery workflow:
  Assign (READY_FOR_PICKUP → ASSIGNED), Confirm Pickup (→ PICKED_UP),
  Complete Delivery (→ DELIVERED), or Report Failure (→ FAILED).

  Address visibility is state-dependent:
  - READY_FOR_PICKUP / ASSIGNED: delivery_area only (redacted)
  - PICKED_UP: full delivery address revealed
}

SCOPE {
  in:
    - Task detail with order items and status
    - Assign to self (READY_FOR_PICKUP tasks)
    - Confirm Pickup (navigates to PickupConfirmation)
    - Navigate to CompleteDelivery or DeliveryFailure (PICKED_UP tasks)
    - Full address revealed only after PICKED_UP
    - Reconcile empties (supervisor grant)

  out:
    - Reassigning to another agent (prohibited in MVP)
    - Customer contact
}

ROUTE {
  path: /delivery/tasks/:task_id
  type: screen
  auth: required
  params: {
    task_id!: ID
    outlet_id?: ID   // optional; resolved from task if missing
  }
  deep_links: ["/delivery/tasks/:task_id"]
}

ACTORS {
  primary: Delivery Agent
  secondary: Cash Supervisor (reconcile action)
  systems: [FulfillmentAPI, OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: TaskQueue when task row tapped
  - from: MyTasks when task row tapped
  - from: DeepLink (/delivery/tasks/:task_id)
}

EXIT {
  - to: PickupConfirmation when Confirm Pickup tapped
  - to: CompleteDelivery when Complete Delivery tapped
  - to: DeliveryFailure when Report Failure tapped
  - to: ReconcileEmptyReturns when Reconcile tapped (supervisor)
}

MODEL {
  $task_id!: ID
  $task?: DeliveryTask
  $order?: OnlineOrder
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"
  $error_msg?: String
  $is_loading: Boolean := false
  $is_assigning: Boolean := false
  $assign_confirm_open: Boolean := false
  $idempotency_key?: String

  // Task status helpers (from shared.models.ssdl.md#task_status)
  $task_status ==> $task.status
  $task_is_ready ==> $task_status == "READY_FOR_PICKUP"
  $task_is_assigned ==> $task_status == "ASSIGNED"
  $task_is_picked_up ==> $task_status == "PICKED_UP"
  $task_terminal ==> $task_status in ["DELIVERED", "FAILED", "CANCELLED"]

  // Address visibility rule:
  // Full address revealed ONLY after PICKED_UP (server enforces via authorization)
  $show_full_address ==> $task_is_picked_up
  $show_redacted_area ==> !$show_full_address && !$task_terminal

  // Actions availability
  $can_assign ==> $task_is_ready && $outlet_is_active
  $can_pickup ==> ($task_is_ready || $task_is_assigned) && $outlet_is_active
  $can_complete ==> $task_is_picked_up
  $can_fail ==> $task_is_picked_up

  // Supervisor reconcile
  $can_reconcile ==> $task_status == "DELIVERED"  // guard with Cedar at runtime
}

DATA {
  source: remote
  read:
    - route_param: task_id
    - remote: GET /v1/delivery/tasks/:task_id
        cache: none
    - remote: GET /v1/orders/:order_id (fetched after task loaded)
        cache: none
  write:
    - analytics: task detail events
}

COPY {
  task_detail.title: "Task Detail"
  task_detail.section_order: "Order Items"
  task_detail.section_address: "Delivery Address"
  task_detail.address_redacted: "Full address available after pickup."
  task_detail.assign: "Assign to Me"
  task_detail.assign_confirm_title: "Assign this task to yourself?"
  task_detail.assign_confirm_body: "The task will be removed from the shared queue."
  task_detail.confirm_pickup: "Confirm Pickup"
  task_detail.complete_delivery: "Complete Delivery"
  task_detail.report_failure: "Report Failure"
  task_detail.reconcile_empties: "Reconcile Empty Returns"
  task_detail.agent_profile_error: "Your delivery agent profile is not active. Contact your administrator."
  task_detail.cod_amount: "COD Amount"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #assign_dialog, #overlay]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    children: [#task_header, #outlet_banner, #order_items_section, #address_section, #cod_section, #error_banner]
  }

  #task_header: HStack {
    in: #content
    align: main:space_between cross:center
    children: [#task_id_txt, #task_status_badge]
  }
  #task_id_txt: Txt { in: #task_header text: "Task #" + $task.id.substr(0,8) style: heading_md }
  #task_status_badge: Badge { in: #task_header text: localizeStatus($task_status) style: label_md }

  #outlet_banner: Banner {
    in: #content
    type: warning
    text: copy.common.outlet_not_active
    visible_when: !$outlet_is_active && !$task_terminal
  }

  #order_items_section: VStack {
    in: #content
    pos: below(#task_header, lg)
    gap: sm
    children: [#items_label, #items_list]
  }
  #items_label: Txt { in: #order_items_section text: copy.task_detail.section_order style: heading_sm }
  #items_list: VStack { in: #order_items_section gap: xs }

  #address_section: VStack {
    in: #content
    pos: below(#order_items_section, lg)
    gap: sm
    children: [#addr_label, #addr_full, #addr_redacted_notice]
  }
  #addr_label: Txt { in: #address_section text: copy.task_detail.section_address style: heading_sm }

  #addr_full: VStack {
    in: #address_section
    gap: xs
    visible_when: $show_full_address
    children: [#addr_name, #addr_phone, #addr_line1, #addr_line2, #addr_area_txt]
  }
  #addr_name: Txt { in: #addr_full text: $order.delivery_address.recipient_name style: body_md }
  #addr_phone: Txt { in: #addr_full text: $order.delivery_address.recipient_phone_e164 style: body_sm }
  #addr_line1: Txt { in: #addr_full text: $order.delivery_address.address_line1 style: body_md }
  #addr_line2: Txt { in: #addr_full text: $order.delivery_address.address_line2 style: body_sm visible_when: $order.delivery_address.address_line2.exists }
  #addr_area_txt: Txt { in: #addr_full text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_sm }

  #addr_redacted_notice: Txt {
    in: #address_section
    text: copy.task_detail.address_redacted
    style: body_sm
    visible_when: $show_redacted_area
  }

  #cod_section: HStack {
    in: #content
    visible_when: $task_is_picked_up
    align: main:space_between
    children: [#cod_label, #cod_amount]
  }
  #cod_label: Txt { in: #cod_section text: copy.task_detail.cod_amount style: label_md }
  #cod_amount: Txt { in: #cod_section text: formatMoney($order.total_minor, $order.currency) style: heading_sm }

  #error_banner: Banner { in: #content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    gap: sm
    visible_when: !$task_terminal
    children: [#assign_btn, #pickup_btn, #complete_btn, #fail_btn, #reconcile_btn]
  }

  #assign_btn: Btn {
    in: #footer
    text: copy.task_detail.assign
    size: w:fill h:lg style: label_lg
    visible_when: $can_assign
    loading_when: $is_assigning
    enabled_when: $can_assign && !$is_assigning
    on_tap: { $assign_confirm_open := true }
  }

  #pickup_btn: Btn {
    in: #footer
    text: copy.task_detail.confirm_pickup
    size: w:fill h:lg style: label_lg
    visible_when: $can_pickup
    enabled_when: $outlet_is_active
    on_tap: nav PickupConfirmation { task_id: $task_id }
  }

  #complete_btn: Btn {
    in: #footer
    text: copy.task_detail.complete_delivery
    size: w:fill h:lg style: label_lg
    visible_when: $can_complete
    on_tap: nav CompleteDelivery { task_id: $task_id, order: $order }
  }

  #fail_btn: Btn {
    in: #footer
    text: copy.task_detail.report_failure
    size: w:fill h:md style: label_md
    visible_when: $can_fail
    on_tap: nav DeliveryFailure { task_id: $task_id }
  }

  #reconcile_btn: Btn {
    in: #footer
    text: copy.task_detail.reconcile_empties
    size: w:fill h:md style: label_md
    visible_when: $can_reconcile
    on_tap: nav ReconcileEmptyReturns { task_id: $task_id }
  }

  #assign_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $assign_confirm_open
    children: [#ad_title, #ad_body, #ad_actions]
  }
  #ad_title: Txt { in: #assign_dialog text: copy.task_detail.assign_confirm_title style: heading_md }
  #ad_body: Txt { in: #assign_dialog text: copy.task_detail.assign_confirm_body style: body_md }
  #ad_actions: HStack { in: #assign_dialog gap: md children: [#ad_cancel, #ad_confirm] }
  #ad_cancel: Btn { in: #ad_actions text: copy.common.action.cancel style: label_md on_tap: { $assign_confirm_open := false } }
  #ad_confirm: Btn {
    in: #ad_actions
    text: copy.task_detail.assign
    style: label_md
    loading_when: $is_assigning
    enabled_when: !$is_assigning
    on_tap: assignTask()
  }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadTask.succeeded }
  @error { trigger: loadTask.failed }
  @assigning { trigger: assignTask.started }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + tap #assign_btn -> @loaded  // dialog shown
  @assigning + api.success -> @loaded   // status changes in-place, reload
  @assigning + api.failure -> @loaded
}

LIFECYCLE {
  on screen.appear do loadTask()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #assign_dialog { enter: slide_up(sm) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: Full delivery address shown ONLY when task is PICKED_UP. Server enforces via authorization.
  BR-02: Assign action available only for READY_FOR_PICKUP tasks with outlet ACTIVE.
  BR-03: Pickup button navigates to PickupConfirmation (separate screen for focus).
  BR-04: DELIVERY_AGENT_NOT_ACTIVE (409) on assign or pickup → show agent profile error.
  BR-05: RESOURCE_VERSION_CONFLICT (409) on assign → task taken by another agent; refresh and show queue empty.
  BR-06: Idempotency-Key required on POST /v1/delivery/tasks/:id/assign.
  BR-07: Supervisor with fulfillment.custody.reconcile grant sees Reconcile button on DELIVERED tasks.
}

ACTIONS {
  loadTask() {
    set @loading
    response = await FulfillmentAPI.getTask($task_id)
    match response.status:
      200 => {
        $task := response.body.data
        // Load order if PICKED_UP (full address authorized after pickup)
        if $task_is_picked_up || $task_is_assigned:
          loadOrder($task.order_id)
        else:
          loadOrderSummary($task.order_id)  // no address
        set @loaded
      }
      404 => { $error_msg := copy.common.error.not_found; set @error }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadOrder(order_id: ID) {
    response = await OrdersAPI.getOrder(order_id)
    if response.status == 200: $order := response.body.data
  }

  loadOrderSummary(order_id: ID) {
    response = await OrdersAPI.getOrder(order_id)
    if response.status == 200:
      $order := response.body.data
      // delivery_address will be null (not authorized yet); only delivery_area shown
  }

  assignTask() {
    resolveIdempotencyKey("assign_task_" + $task_id)
    $is_assigning := true
    $assign_confirm_open := false
    $error_msg := null

    response = await FulfillmentAPI.assignTask($task_id, { idempotency_key: $idempotency_key })
    $is_assigning := false

    match response.status:
      200 => {
        emit task_assigned { task_id: $task_id }
        loadTask()  // refresh to ASSIGNED status
      }
      409 DELIVERY_AGENT_NOT_ACTIVE => {
        $error_msg := copy.task_detail.agent_profile_error
      }
      409 OUTLET_NOT_ACTIVE => {
        $outlet_status := "SUSPENDED"
        $error_msg := copy.common.outlet_not_active
      }
      409 RESOURCE_VERSION_CONFLICT => {
        $error_msg := "This task was assigned to another agent. Refreshing..."
        loadTask()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadTask()
  on tap #assign_btn when $can_assign do { $assign_confirm_open := true }
  on tap #ad_cancel do { $assign_confirm_open := false }
  on tap #ad_confirm do assignTask()
  on tap #pickup_btn do nav PickupConfirmation { task_id: $task_id }
  on tap #complete_btn do nav CompleteDelivery { task_id: $task_id, order: $order }
  on tap #fail_btn do nav DeliveryFailure { task_id: $task_id }
  on tap #reconcile_btn do nav ReconcileEmptyReturns { task_id: $task_id }
}

API {
  FulfillmentAPI.getTask {
    request: GET /v1/delivery/tasks/:task_id
    auth: bearer
    success 200: { data: DeliveryTask }
    errors: {
      401: session_expired  // handled: globally
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  FulfillmentAPI.assignTask {
    request: POST /v1/delivery/tasks/:task_id/assign
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired              // handled: globally
      409: delivery_agent_not_active    // handled: ERR-409-agent
      409: outlet_not_active            // handled: ERR-409-outlet
      409: resource_version_conflict    // handled: ERR-409-vc
      500: server_error                 // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }

  OrdersAPI.getOrder {
    request: GET /v1/orders/:order_id
    auth: bearer
    success 200: { data: OnlineOrder }
    errors: {
      401: session_expired  // handled: globally
      403: not_authorized   // handled: silently (address not yet authorized)
      404: not_found        // handled: silently
      500: server_error     // handled: silently
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  on pickup_btn.tap -> PickupConfirmation {
    route: /delivery/tasks/:task_id/pickup
    params: { task_id: $task_id }
  }

  on complete_btn.tap -> CompleteDelivery {
    route: /delivery/complete
    params: { task_id: $task_id, order: $order }
  }

  on fail_btn.tap -> DeliveryFailure {
    route: /delivery/fail
    params: { task_id: $task_id }
  }

  on reconcile_btn.tap -> ReconcileEmptyReturns {
    route: /delivery/reconcile
    params: { task_id: $task_id }
  }

  back_behavior { default: previous_screen }
}

ANALYTICS {
  task_detail_viewed { trigger: screen.view; props: { task_id: $task_id, status: $task_status } }
  assign_confirmed { trigger: tap #ad_confirm; props: { task_id: $task_id } }
  task_assigned { trigger: assignTask.success; props: { task_id: $task_id } }
  pickup_tapped { trigger: tap #pickup_btn; props: { task_id: $task_id } }
  complete_tapped { trigger: tap #complete_btn; props: { task_id: $task_id } }
  fail_tapped { trigger: tap #fail_btn; props: { task_id: $task_id } }
  privacy { never_send: [$order.delivery_address] }
}

A11Y {
  screen_title: "Task Detail"
  focus_order: [#task_header, #order_items_section, #address_section, #assign_btn, #pickup_btn, #complete_btn, #fail_btn]
  screen_reader {
    #task_status_badge: "Status: {status}"
    #addr_redacted_notice: announce_when_visible
    #assign_btn: "Assign this task to yourself"
    #complete_btn: "Complete Delivery"
    #fail_btn: "Report delivery failure"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: task not found; ui: show error; recovery: go back }
  ERR-409-agent {
    when: DELIVERY_AGENT_NOT_ACTIVE
    ui: show copy.task_detail.agent_profile_error
    recovery: contact administrator
  }
  ERR-409-outlet {
    when: OUTLET_NOT_ACTIVE
    ui: show outlet inactive banner
    recovery: contact administrator
  }
  ERR-409-vc {
    when: RESOURCE_VERSION_CONFLICT
    ui: show "task taken by another agent" message; refresh
    recovery: check Task Queue for other tasks
  }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given READY_FOR_PICKUP task
    Then "Assign to Me" button is visible, delivery_area shown (no full address)

  AC-02:
    Given ASSIGNED task (actor is assigned agent)
    Then "Confirm Pickup" button visible, delivery_area shown

  AC-03:
    Given PICKED_UP task
    Then "Complete Delivery" and "Report Failure" visible
    And FULL delivery address is shown

  AC-04:
    Given user assigns task successfully
    Then task status updates to ASSIGNED

  AC-05:
    Given DELIVERY_AGENT_NOT_ACTIVE on assign
    Then agent profile error message shown

  AC-06:
    Given RESOURCE_VERSION_CONFLICT on assign
    Then "task taken" message shown and task refreshes

  AC-07:
    Given terminal task (DELIVERED/FAILED/CANCELLED)
    Then action buttons are hidden

  AC-08:
    Given deep link to /delivery/tasks/:id
    Then task is loaded and correct actions shown based on status
