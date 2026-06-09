// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN PickupConfirmation v1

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
  Delivery agent confirms physical pickup of cylinders from outlet.
  Calls POST /v1/delivery/tasks/:id/pickup which transitions task to PICKED_UP,
  consumes the inventory reservation, creates PICKUP_FULL custody items, and
  transitions the order to OUT_FOR_DELIVERY. After pickup, full address is available.
}

SCOPE {
  in:
    - Display task/order summary for confirmation
    - Confirm Pickup button (POST .../pickup)
    - Handle errors: DELIVERY_AGENT_NOT_ACTIVE, RESERVATION_NOT_ACTIVE, OUTLET_NOT_ACTIVE

  out:
    - Swap entry (CompleteDelivery)
    - Cash collection (CompleteDelivery)
}

ROUTE {
  path: /delivery/tasks/:task_id/pickup
  type: screen
  auth: required
  params: {
    task_id!: ID
  }
}

ACTORS {
  primary: Delivery Agent
  systems: [FulfillmentAPI, AnalyticsService]
}

ENTRY {
  - from: TaskDetail when Confirm Pickup tapped
}

EXIT {
  - to: TaskDetail on success (task now PICKED_UP, full address shown)
  - to: TaskDetail on error
}

MODEL {
  $task_id!: ID
  $task?: DeliveryTask
  $order?: OnlineOrder
  $error_msg?: String
  $is_loading: Boolean := false
  $is_confirming: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String
}

DATA {
  source: remote
  read:
    - route_param: task_id
    - remote: GET /v1/delivery/tasks/:task_id
        cache: none
  write:
    - analytics: pickup events
}

COPY {
  pickup_confirm.title: "Confirm Pickup"
  pickup_confirm.instructions: "Physically collect all cylinders from the outlet before confirming."
  pickup_confirm.items_label: "Items to Collect"
  pickup_confirm.confirm: "I Have Collected the Cylinders"
  pickup_confirm.error.agent_not_active: "Your delivery agent profile is not active. Contact your administrator."
  pickup_confirm.error.reservation_expired: "This order was cancelled. Return all cylinders to outlet stock."
  pickup_confirm.error.outlet_not_active: "Outlet is not active. Contact your administrator."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #overlay]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    children: [#pickup_title, #instructions_banner, #items_section, #error_banner]
  }

  #pickup_title: Txt { in: #content text: copy.pickup_confirm.title style: heading_lg }

  #instructions_banner: Banner {
    in: #content
    type: info
    text: copy.pickup_confirm.instructions
    pos: below(#pickup_title, md)
    size: w:fill h:wrap
  }

  #items_section: VStack {
    in: #content
    pos: below(#instructions_banner, lg)
    gap: sm
    children: [#items_label, #items_list]
  }
  #items_label: Txt { in: #items_section text: copy.pickup_confirm.items_label style: heading_sm }
  #items_list: VStack { in: #items_section gap: xs }

  #error_banner: Banner {
    in: #content
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    animate: slide_down(sm)
    a11y: announce_when_visible
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    children: [#confirm_pickup_btn]
  }

  #confirm_pickup_btn: Btn {
    in: #footer
    text: copy.pickup_confirm.confirm
    size: w:fill h:lg
    style: label_lg
    enabled_when: !$is_confirming && !$is_offline
    loading_when: $is_confirming
    on_tap: confirmPickup()
    a11y: "Confirm I have collected the cylinders"
  }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadTask.succeeded }
  @confirming { trigger: confirmPickup.started }
  @error { trigger: confirmPickup.failed }
  @success { trigger: confirmPickup.succeeded }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loaded + tap #confirm_pickup_btn -> @confirming
  @confirming + api.success -> @success
  @confirming + api.failure -> @loaded  // show error, stay on screen
  @success -> exit (pop to TaskDetail, which refreshes to PICKED_UP)
}

LIFECYCLE {
  on screen.appear do loadTask()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #error_banner { enter: slide_down(sm) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: Idempotency-Key required on POST .../pickup.
  BR-02: DELIVERY_AGENT_NOT_ACTIVE (409) → show agent profile error.
  BR-03: RESERVATION_NOT_ACTIVE (409) → order was cancelled; agent must return cylinders to outlet.
  BR-04: OUTLET_NOT_ACTIVE (409) → outlet suspended; show error.
  BR-05: No offline mutations — disable confirm button when $is_offline.
  BR-06: After success, task is PICKED_UP and full address is now authorized. Pop to TaskDetail.
  BR-07: Inventory reservation is consumed atomically by server on pickup.
}

ACTIONS {
  loadTask() {
    set @loading
    response = await FulfillmentAPI.getTask($task_id)
    match response.status:
      200 => { $task := response.body.data; set @loaded }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  confirmPickup() {
    if $is_offline: $error_msg := copy.common.error.offline; return
    resolveIdempotencyKey("pickup_" + $task_id)
    $is_confirming := true
    $error_msg := null
    set @confirming

    emit pickup_submitted { task_id: $task_id }

    response = await FulfillmentAPI.pickupTask($task_id, { idempotency_key: $idempotency_key })
    $is_confirming := false

    match response.status:
      200 => {
        emit pickup_confirmed { task_id: $task_id }
        set @success
        nav_back()  // TaskDetail will reload to PICKED_UP, full address shown
      }
      409 DELIVERY_AGENT_NOT_ACTIVE => {
        $error_msg := copy.pickup_confirm.error.agent_not_active
      }
      409 RESERVATION_NOT_ACTIVE => {
        $error_msg := copy.pickup_confirm.error.reservation_expired
      }
      409 OUTLET_NOT_ACTIVE => {
        $error_msg := copy.pickup_confirm.error.outlet_not_active
      }
      409 RESOURCE_VERSION_CONFLICT => {
        // Idempotency replay — already picked up
        emit pickup_confirmed { task_id: $task_id }
        set @success
        nav_back()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadTask()
  on tap #confirm_pickup_btn do confirmPickup()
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

  FulfillmentAPI.pickupTask {
    request: POST /v1/delivery/tasks/:task_id/pickup
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired             // handled: globally
      409: delivery_agent_not_active   // handled: ERR-409-agent
      409: outlet_not_active           // handled: ERR-409-outlet
      409: reservation_not_active      // handled: ERR-409-res
      409: resource_version_conflict   // handled: ERR-409-vc (idempotency replay)
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on pickup.success -> TaskDetail {
    presentation: pop  // returns to TaskDetail which refreshes to PICKED_UP
  }
  back_behavior { default: pop_to TaskDetail }
}

ANALYTICS {
  pickup_screen_viewed { trigger: screen.view; props: { task_id: $task_id } }
  pickup_submitted { trigger: tap #confirm_pickup_btn; props: { task_id: $task_id } }
  pickup_confirmed { trigger: pickupTask.success; props: { task_id: $task_id } }
  pickup_failed { trigger: pickupTask.failure; props: { error_code: Integer } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Confirm Pickup"
  focus_order: [#instructions_banner, #items_section, #confirm_pickup_btn]
  screen_reader {
    #confirm_pickup_btn: "I have collected all cylinders, confirm pickup"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409-agent {
    when: DELIVERY_AGENT_NOT_ACTIVE
    ui: show agent profile error
    recovery: contact admin to activate profile
  }
  ERR-409-res {
    when: RESERVATION_NOT_ACTIVE
    ui: show reservation expired error; guide to return cylinders
    recovery: return cylinders to outlet stock
  }
  ERR-409-outlet {
    when: OUTLET_NOT_ACTIVE
    ui: show outlet not active error
    recovery: contact administrator
  }
  ERR-OFFLINE {
    when: $is_offline
    ui: disable confirm button; show offline error
    recovery: connect to network
  }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given ASSIGNED task opened for pickup
    Then order items are listed and "Confirm Pickup" button is enabled

  AC-02:
    Given user taps Confirm Pickup
    Then POST .../pickup called with Idempotency-Key
    And user returns to TaskDetail with PICKED_UP status and full address

  AC-03:
    Given DELIVERY_AGENT_NOT_ACTIVE (409)
    Then agent profile error shown

  AC-04:
    Given RESERVATION_NOT_ACTIVE (409)
    Then cancellation error shown with instruction to return cylinders

  AC-05:
    Given $is_offline
    Then Confirm Pickup is disabled

  AC-06:
    Given idempotency replay (RESOURCE_VERSION_CONFLICT after first success)
    Then treat as success and pop to TaskDetail
