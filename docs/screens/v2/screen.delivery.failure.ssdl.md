// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN DeliveryFailure v1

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
  Delivery agent reports a failed PICKED_UP delivery by selecting from exactly 6 reason codes.
  Calls POST /v1/delivery/tasks/:id/fail. All PICKUP_FULL custody returns to outlet FULL inventory.
  Order enters DELIVERY_FAILED (terminal). No re-delivery in MVP.
}

SCOPE {
  in:
    - Radio selection of 6 failure reason codes
    - Submit with Idempotency-Key
    - Post-failure confirmation (no further actions)

  out:
    - Free-form failure notes (not in MVP)
    - Re-delivery scheduling (post-MVP)
    - Customer refund (no payment in MVP beyond COD)
}

ROUTE {
  path: /delivery/fail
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
  - from: TaskDetail (PICKED_UP) when Report Failure tapped
}

EXIT {
  - to: MyTasks on success (task FAILED, no further delivery actions)
}

MODEL {
  $task_id!: ID
  $reason?: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
  $error_msg?: String
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $can_submit ==> $reason.exists && !$is_submitting && !$is_offline
}

DATA {
  source: local
  read:
    - route_param: task_id
  write:
    - analytics: delivery failure events
}

COPY {
  delivery_failure.title: "Report Failure"
  delivery_failure.instructions: "Select the reason the delivery could not be completed. Cylinders will be returned to outlet stock."
  delivery_failure.reason_label: "Reason for Failure"
  delivery_failure.submit: "Confirm Failure"
  delivery_failure.warning: "This action is irreversible. The customer order will be marked as Delivery Failed."
  delivery_failure.success_title: "Failure Reported"
  delivery_failure.success_body: "Cylinders have been returned to outlet stock."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#form_content, #form_footer, #form_overlay]
  }

  #form_content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    children: [#failure_title, #instructions_txt, #warning_banner, #reason_section, #error_banner]
  }

  #failure_title: Txt { in: #form_content text: copy.delivery_failure.title style: heading_lg }

  #instructions_txt: Txt {
    in: #form_content
    pos: below(#failure_title, md)
    text: copy.delivery_failure.instructions
    style: body_md
  }

  #warning_banner: Banner {
    in: #form_content
    type: warning
    text: copy.delivery_failure.warning
    pos: below(#instructions_txt, md)
    size: w:fill h:wrap
  }

  #reason_section: VStack {
    in: #form_content
    pos: below(#warning_banner, lg)
    gap: sm
    children: [#reason_label, #reason_group]
  }
  #reason_label: Txt { in: #reason_section text: copy.delivery_failure.reason_label style: heading_sm }

  #reason_group: VStack { in: #reason_section gap: md children: [#r1, #r2, #r3, #r4, #r5, #r6] }

  #r1: Radio {
    in: #reason_group
    label: copy.common.failure_reason.customer_unavailable
    value: "CUSTOMER_UNAVAILABLE"
    bind: $reason
    size: w:fill h:lg
    a11y: "Customer unavailable"
  }
  #r2: Radio {
    in: #reason_group
    label: copy.common.failure_reason.customer_refused
    value: "CUSTOMER_REFUSED"
    bind: $reason
    size: w:fill h:lg
    a11y: "Customer refused delivery"
  }
  #r3: Radio {
    in: #reason_group
    label: copy.common.failure_reason.address_inaccessible
    value: "ADDRESS_INACCESSIBLE"
    bind: $reason
    size: w:fill h:lg
    a11y: "Address inaccessible"
  }
  #r4: Radio {
    in: #reason_group
    label: copy.common.failure_reason.safety_risk
    value: "SAFETY_RISK"
    bind: $reason
    size: w:fill h:lg
    a11y: "Safety risk"
  }
  #r5: Radio {
    in: #reason_group
    label: copy.common.failure_reason.vehicle_or_agent_issue
    value: "VEHICLE_OR_AGENT_ISSUE"
    bind: $reason
    size: w:fill h:lg
    a11y: "Vehicle or agent issue"
  }
  #r6: Radio {
    in: #reason_group
    label: copy.common.failure_reason.other_operational
    value: "OTHER_OPERATIONAL"
    bind: $reason
    size: w:fill h:lg
    a11y: "Other operational issue"
  }

  #error_banner: Banner {
    in: #form_content
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    animate: slide_down(sm)
    a11y: announce_when_visible
  }

  #form_footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    children: [#submit_btn]
  }

  #submit_btn: Btn {
    in: #form_footer
    text: copy.delivery_failure.submit
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_submitting
    on_tap: reportFailure()
    a11y: "Confirm delivery failure"
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: $is_submitting children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @idle { trigger: screen.appear; ui: show form, disable #submit_btn }
  @reason_selected { trigger: $reason.exists; ui: enable #submit_btn }
  @submitting { trigger: reportFailure.started }
  @success { trigger: reportFailure.succeeded }
  @error { trigger: reportFailure.failed }
}

STATE_TRANSITIONS {
  @idle + radio.selected -> @reason_selected
  @reason_selected + tap #submit_btn -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @reason_selected
}

LIFECYCLE {
  on screen.appear do set @idle
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #error_banner { enter: slide_down(sm) reduced_motion: instant }
}

VALIDATION {
  VAL-01: $reason.empty => "Select a reason for failure"
}

BUSINESS_RULES {
  BR-01: Exactly 6 reason codes — closed enum. No free-form notes in MVP.
  BR-02: Failure is irreversible. DELIVERY_FAILED is terminal for the order.
  BR-03: All PICKUP_FULL custody returned to outlet FULL inventory (server-side atomically).
  BR-04: No COD receipt created on failure (no cash collected).
  BR-05: Idempotency-Key required.
  BR-06: No offline mutations.
  BR-07: RESOURCE_VERSION_CONFLICT (409) = idempotency replay (already failed); treat as success.
}

ACTIONS {
  reportFailure() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("fail_task_" + $task_id)
    $is_submitting := true
    $error_msg := null
    set @submitting

    emit failure_submitted { task_id: $task_id, reason: $reason }

    response = await FulfillmentAPI.failTask($task_id, {
      reason: $reason,
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit delivery_failed_reported { task_id: $task_id, reason: $reason }
        set @success
        nav MyTasks { presentation: pop_to_root }
      }
      409 RESOURCE_VERSION_CONFLICT => {
        // Idempotency replay — already failed
        set @success
        nav MyTasks { presentation: pop_to_root }
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }
}

FLOW {
  on screen.appear do set @idle
  on radio.changed do recompute $can_submit
  on tap #submit_btn when $can_submit do reportFailure()
}

API {
  FulfillmentAPI.failTask {
    request: POST /v1/delivery/tasks/:task_id/fail
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { reason: Enum }
    success 200: {}
    errors: {
      401: session_expired             // handled: globally
      409: outlet_not_active           // handled: ERR-409
      409: resource_version_conflict   // handled: ERR-409-vc (idempotency)
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on failure.success -> MyTasks { route: /delivery/my-tasks; presentation: pop_to_root_of_stack }
  back_behavior { default: pop_to TaskDetail }
}

ANALYTICS {
  delivery_failure_viewed { trigger: screen.view; props: { task_id: $task_id } }
  failure_submitted { trigger: tap #submit_btn; props: { task_id: $task_id, reason: $reason } }
  delivery_failed_reported { trigger: failTask.success; props: { task_id: $task_id, reason: $reason } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Report Delivery Failure"
  focus_order: [#warning_banner, #reason_group, #submit_btn]
  screen_reader {
    #warning_banner: announce_when_visible
    #reason_group: "Select reason for delivery failure, required"
    #submit_btn: "Confirm delivery failure, this action is irreversible"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: OUTLET_NOT_ACTIVE; ui: show error; recovery: contact admin }
  ERR-409-vc { when: RESOURCE_VERSION_CONFLICT; treat as success; nav to MyTasks }
  ERR-OFFLINE { when: $is_offline; ui: disable submit; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show error; recovery: retry with same idempotency key }
}

ACCEPTANCE {
  AC-01:
    Given DeliveryFailure opened
    Then 6 radio buttons are shown and Submit is disabled

  AC-02:
    Given user selects a reason
    Then Submit is enabled

  AC-03:
    Given valid reason selected
    When user taps Confirm Failure
    Then POST .../fail called with reason and Idempotency-Key

  AC-04:
    Given failure reported successfully
    Then user navigated to MyTasks; task no longer in list

  AC-05:
    Given $is_offline
    Then Submit is disabled

  AC-06:
    Given idempotency replay
    Then treat as success and navigate to MyTasks

  AC-07:
    Given no reason selected
    Then Submit remains disabled
