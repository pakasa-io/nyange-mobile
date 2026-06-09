# screen.delivery.failure.ssdl.md -- Delivery Failure Report
#
# Delivery failure reason selection screen. Agent selects from exactly 6
# closed-enum reason codes. No free-form notes. On confirmation, task
# becomes FAILED, order becomes DELIVERY_FAILED, and cylinders return to
# outlet FULL stock. Order is terminal -- no re-delivery.

SCREEN DeliveryFailure v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow a delivery agent to report a delivery failure by selecting one
  of exactly 6 predefined reason codes. No free-form notes (by design).
  On confirmation the task is marked FAILED, the order becomes
  DELIVERY_FAILED, and all cylinders in custody return to outlet FULL
  stock. The order is terminal -- no re-delivery path exists.
}

SCOPE {
  in:
    - Radio group of exactly 6 failure reason codes
    - "Confirm Failure" button (disabled until a reason is selected)
    - Submitting state with spinner
    - Error handling
    - Auto-navigate to Task Detail on success

  out:
    - Free-form notes or text input
    - Re-delivery workflow (order is terminal)
    - Partial failure (all-or-nothing)
    - Photo evidence or signature capture
}

ROUTE {
  path: /delivery/tasks/:task_id/fail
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
  - from: TaskDetail
    when: tap "Report Failure" button (task is PICKED_UP and self-assigned)
}

EXIT {
  - to: TaskDetail (with refresh)
    when: failure reported successfully

  - to: TaskDetail
    when: tap back
}

MODEL {
  $task_id!: ID

  # Task context
  $task_reference!: String
  $order_no!: String
  $outlet_name!: String
  $order_item_count!: Integer
  $cylinder_count!: Integer

  # Failure reason (closed enum, exactly 6 codes)
  $selected_failure_reason?: Enum(
    CUSTOMER_UNAVAILABLE,
    CUSTOMER_REFUSED,
    ADDRESS_INACCESSIBLE,
    SAFETY_RISK,
    VEHICLE_OR_AGENT_ISSUE,
    OTHER_OPERATIONAL
  )
  $has_reason_selected: Boolean ==> $selected_failure_reason.exists

  # Reason options for UI rendering
  $failure_reasons: Array(FailureReasonOption)

  # Form state
  $can_submit_failure ==> $has_reason_selected && !$is_submitting
  $is_submitting: Boolean := false
  $submitted: Boolean := false

  # Errors
  $error_msg?: String
  $error_code?: String
}

STRUCT FailureReasonOption {
  $code: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
  $label: String
  $description: String
}

DATA {
  source: remote

  read:
    - route_param: task_id!
    - remote: GET /delivery/tasks/:id (fetch task context for summary)

  write:
    - remote: POST /delivery/tasks/:id/fail
    - analytics: delivery_failure_viewed, delivery_failed
}

COPY {
  delivery.failure.title: "Report Delivery Failure"
  delivery.failure.description: "Select the reason this delivery could not be completed. This action cannot be undone."
  delivery.failure.reason_label: "Failure Reason"
  delivery.failure.reason_required: "Please select a failure reason"
  delivery.failure.order: "Order"
  delivery.failure.outlet: "Outlet"
  delivery.failure.items: "{count} cylinders"
  delivery.failure.submit: "Confirm Failure"
  delivery.failure.submitting: "Reporting failure..."
  delivery.failure.success: "Delivery Failure Reported"
  delivery.failure.success_detail: "Cylinders will be returned to outlet stock."
  delivery.failure.terminal_note: "This order is now closed and cannot be re-delivered."

  # Reason labels (6 codes only)
  delivery.failure.reasons.customer_unavailable: "Customer Unavailable"
  delivery.failure.reasons.customer_unavailable_desc: "Customer was not present at the delivery address"
  delivery.failure.reasons.customer_refused: "Customer Refused"
  delivery.failure.reasons.customer_refused_desc: "Customer declined to accept the delivery"
  delivery.failure.reasons.address_inaccessible: "Address Inaccessible"
  delivery.failure.reasons.address_inaccessible_desc: "Cannot reach the delivery location"
  delivery.failure.reasons.safety_risk: "Safety Risk"
  delivery.failure.reasons.safety_risk_desc: "Safety concerns prevent completing the delivery"
  delivery.failure.reasons.vehicle_issue: "Vehicle or Agent Issue"
  delivery.failure.reasons.vehicle_issue_desc: "Vehicle breakdown or agent unable to proceed"
  delivery.failure.reasons.other: "Other Operational"
  delivery.failure.reasons.other_desc: "Any other operational reason not covered above"

  delivery.failure.error.generic: "Failed to report. Please try again."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#header_bar, #content, #footer]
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
    text: copy.delivery.failure.title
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
    children: [#loading_skeleton, #error_banner, #form_content]
  }

  #loading_skeleton: VStack {
    in: #content
    gap: md
    visible_when: @loading

    children {
      #skel_context: Skeleton { size: w:fill h:lg }
      #skel_desc: Skeleton { size: w:fill h:md }
      #skel_r1: Skeleton { size: w:fill h:md }
      #skel_r2: Skeleton { size: w:fill h:md }
      #skel_r3: Skeleton { size: w:fill h:md }
      #skel_r4: Skeleton { size: w:fill h:md }
      #skel_r5: Skeleton { size: w:fill h:md }
      #skel_r6: Skeleton { size: w:fill h:md }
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
        visible_when: $error_code == "NETWORK" or $error_code == "TIMEOUT"
        on_tap: submitFailure()
      }
    }
  }

  #form_content: VStack {
    in: #content
    pos: top
    gap: lg
    visible_when: !@loading && !$error_msg.exists

    children {
      #context_card: Card {
        in: #form_content
        pad: md
        gap: sm

        children {
          #context_order: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #order_label: Txt {
                text: copy.delivery.failure.order
                size: sm
                color: secondary
              }

              #order_value: Txt {
                text: "#{$order_no}"
                size: md
              }
            }
          }

          #context_outlet: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #outlet_label: Txt {
                text: copy.delivery.failure.outlet
                size: sm
                color: secondary
              }

              #outlet_value: Txt {
                text: $outlet_name
                size: md
              }
            }
          }

          #context_items: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #items_label: Txt {
                text: "Cylinders"
                size: sm
                color: secondary
              }

              #items_value: Txt {
                text: copy.delivery.failure.items(count: $cylinder_count)
                size: md
              }
            }
          }
        }
      }

      #description_card: Card {
        in: #form_content
        pad: md
        gap: sm
        color: warning_bg

        children {
          #warning_icon: Icon {
            pos: top.left
            size: sm
            icon: "warning_amber"
          }

          #warning_text: Txt {
            text: copy.delivery.failure.description
            size: md
            color: warning
          }

          #terminal_note: Txt {
            text: copy.delivery.failure.terminal_note
            size: sm
            color: secondary
          }
        }
      }

      #reason_section: VStack {
        in: #form_content
        gap: sm

        children {
          #reason_label: Txt {
            text: copy.delivery.failure.reason_label
            size: md
            style: label
          }

          #reason_error: Txt {
            text: copy.delivery.failure.reason_required
            size: xs
            color: red
            visible_when: !$has_reason_selected && $is_submitting
          }

          #reason_radio_group: VStack {
            gap: xs

            repeat_for: $failure_reasons as $reason

            children {
              #reason_option: Card {
                in: #reason_radio_group
                pad: md
                gap: xs
                size: w:fill h:hug
                selected_when: $selected_failure_reason == $reason.code
                enabled_when: !$is_submitting
                on_tap: selectReason($reason.code)

                children {
                  #reason_radio: Radio {
                    bind: $selected_failure_reason?
                    value: $reason.code
                    label: $reason.label
                    size: w:fill h:hug
                    enabled_when: !$is_submitting
                    a11y: "{$reason.label}, {$reason.description}"
                  }

                  #reason_desc: Txt {
                    text: $reason.description
                    size: xs
                    color: secondary
                    pad: left:xl
                    visible_when: $selected_failure_reason == $reason.code
                  }
                }
              }
            }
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
    visible_when: !@loading && !$error_msg.exists

    children {
      #confirm_btn: Btn {
        text: $is_submitting
          ? copy.delivery.failure.submitting
          : copy.delivery.failure.submit
        size: w:fill h:lg
        style: primary
        destructive: true
        enabled_when: $can_submit_failure
        loading_when: $is_submitting
        on_tap: submitFailure()
        a11y: "Confirm failure, double tap to proceed"
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton, hide form and footer
    allowed_actions: [tapBack]
  }

  @idle {
    trigger: data.loaded
    ui: show form, $selected_failure_reason := null, #confirm_btn disabled
    allowed_actions: [selectReason, tapBack]
  }

  @ready {
    trigger: $has_reason_selected == true
    ui: #confirm_btn enabled
    allowed_actions: [selectReason, submitFailure, tapBack]
  }

  @submitting {
    trigger: submitFailure.started
    ui: #confirm_btn shows spinner, radio group disabled
    allowed_actions: []
  }

  @error {
    trigger: api.failure
    ui: show #error_banner, re-enable form
    allowed_actions: [selectReason, retry, tapBack]
  }

  @success {
    trigger: failTask.success
    ui: none (navigate away)
    allowed_actions: [navigate]
  }
}

VALIDATION {
  VAL-DF-01: !$has_reason_selected => "Please select a failure reason"
}

BUSINESS_RULES {
  BR-DF-01: Failure reasons are a closed enum of exactly 6 codes.
    No free-form text notes. This is by design to enforce structured
    reporting and prevent the need for natural language processing.

  BR-DF-02: The 6 reason codes are:
    CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE,
    SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL.

  BR-DF-03: On successful failure report:
    - Task transitions from PICKED_UP -> FAILED
    - Order transitions from OUT_FOR_DELIVERY -> DELIVERY_FAILED
    - All custody items (PICKUP_FULL) are released
    - Cylinders return to outlet FULL stock (server-side inventory movement:
      DELIVERY_FAILED_RETURN_FULL)
    - Order is terminal: no re-delivery path exists

  BR-DF-04: The failure command must include an Idempotency-Key header.
    Server rejects duplicate idempotency keys (409).

  BR-DF-05: Only the assigned agent (self) can report a failure.
    Task must be in PICKED_UP status. The server enforces this.

  BR-DF-06: Once a delivery is failed, it cannot be undone or re-delivered.
    If the customer still wants the order, a new order must be placed.
}

ACTIONS {
  fetchContextData() {
    set @loading
    $error_msg := null

    emit delivery_failure_viewed {
      task_id: $task_id
    }

    response = await DeliveryTaskAPI.getTask({
      params: { id: $task_id }
    })

    match response.status:
      200 => {
        $task_reference := response.body.task_reference
        $order_no := response.body.order_no
        $outlet_name := response.body.outlet_name
        $cylinder_count := sum(response.body.custody_items, quantity)

        # Initialize the 6 reason options (always the same)
        $failure_reasons := [
          FailureReasonOption {
            code: CUSTOMER_UNAVAILABLE,
            label: copy.delivery.failure.reasons.customer_unavailable,
            description: copy.delivery.failure.reasons.customer_unavailable_desc
          },
          FailureReasonOption {
            code: CUSTOMER_REFUSED,
            label: copy.delivery.failure.reasons.customer_refused,
            description: copy.delivery.failure.reasons.customer_refused_desc
          },
          FailureReasonOption {
            code: ADDRESS_INACCESSIBLE,
            label: copy.delivery.failure.reasons.address_inaccessible,
            description: copy.delivery.failure.reasons.address_inaccessible_desc
          },
          FailureReasonOption {
            code: SAFETY_RISK,
            label: copy.delivery.failure.reasons.safety_risk,
            description: copy.delivery.failure.reasons.safety_risk_desc
          },
          FailureReasonOption {
            code: VEHICLE_OR_AGENT_ISSUE,
            label: copy.delivery.failure.reasons.vehicle_issue,
            description: copy.delivery.failure.reasons.vehicle_issue_desc
          },
          FailureReasonOption {
            code: OTHER_OPERATIONAL,
            label: copy.delivery.failure.reasons.other,
            description: copy.delivery.failure.reasons.other_desc
          }
        ]

        set @idle
      }
      else => {
        $error_msg := response.body.message || copy.delivery.failure.error.generic
        set @error
      }
  }

  selectReason(code) {
    $selected_failure_reason := code
    recompute $can_submit_failure
    if $has_reason_selected:
      set @ready
  }

  submitFailure() {
    if !$can_submit_failure:
      $is_submitting := true  # trigger validation error display
      return

    set @submitting
    $is_submitting := true
    $error_msg := null

    emit delivery_failed {
      task_id: $task_id,
      reason: $selected_failure_reason
    }

    response = await DeliveryTaskAPI.failTask({
      params: { id: $task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() },
      body: {
        failure_reason: $selected_failure_reason
      }
    })

    $is_submitting := false

    match response.status:
      200 => {
        $submitted := true
        set @success

        emit delivery_failure_completed {
          task_id: $task_id,
          reason: $selected_failure_reason
        }

        nav TaskDetail { task_id: $task_id, just_failed: true }
      }
      409 => {
        $error_msg := "This task was already reported as failed."
        set @error

        emit delivery_failure_conflict {
          task_id: $task_id
        }
      }
      else => {
        $error_msg := response.body.message || copy.delivery.failure.error.generic
        $error_code := response.body.error_code
        set @error

        emit delivery_failure_submit_error {
          task_id: $task_id,
          error_code: $error_code
        }
      }
  }
}

FLOW {
  on screen.view do fetchContextData()

  on tap #back_btn when !$is_submitting do nav previous_screen

  on tap #reason_option do selectReason(reason_code)

  on tap #reason_radio do selectReason(reason_code)

  on tap #confirm_btn when $can_submit_failure do submitFailure()
}

API {
  DeliveryTaskAPI.getTask {
    request: GET /delivery/tasks/{id}
    params: {
      id!: ID
    }

    success 200: {
      task_reference: String
      order_no: String
      outlet_name: String
      custody_items: Array({
        quantity: Integer
      })
    }

    errors: {
      404: task_not_found
      500: server_error
    }
  }

  DeliveryTaskAPI.failTask {
    request: POST /delivery/tasks/{id}/fail
    params: {
      id!: ID
    }
    headers: {
      Idempotency-Key!: String
    }
    body: {
      failure_reason: Enum(
        CUSTOMER_UNAVAILABLE,
        CUSTOMER_REFUSED,
        ADDRESS_INACCESSIBLE,
        SAFETY_RISK,
        VEHICLE_OR_AGENT_ISSUE,
        OTHER_OPERATIONAL
      )
    }

    success 200: {
      task_id: ID
      task_status: "FAILED"
      order_status: "DELIVERY_FAILED"
      failure_reason: Enum(CUSTOMER_UNAVAILABLE, CUSTOMER_REFUSED, ADDRESS_INACCESSIBLE, SAFETY_RISK, VEHICLE_OR_AGENT_ISSUE, OTHER_OPERATIONAL)
      failed_at: DateTime
    }

    errors: {
      403: insufficient_permissions (not the assigned agent)
      409: task_already_failed or idempotency_conflict
      422: invalid_failure_reason (unknown reason code)
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on failure.success -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: {
      task_id: $task_id,
      just_failed: true
    }
    presentation: replace_current
  }

  on tap #back_btn -> previous_screen {
    presentation: pop
  }

  back_behavior {
    default: pop
    when @submitting: disabled
  }
}

ANALYTICS {
  delivery_failure_viewed {
    trigger: screen.view
    props: {
      task_id: $task_id
    }
  }

  delivery_failed {
    trigger: tap #confirm_btn
    props: {
      task_id: $task_id,
      reason: $selected_failure_reason
    }
  }

  delivery_failure_completed {
    trigger: failTask.success
    props: {
      task_id: $task_id,
      reason: $selected_failure_reason
    }
  }

  delivery_failure_conflict {
    trigger: failTask 409
    props: {
      task_id: $task_id
    }
  }

  delivery_failure_submit_error {
    trigger: failTask.failure
    props: {
      task_id: $task_id,
      error_code: $error_code
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Report Delivery Failure"

  focus_order: [
    #back_btn,
    #reason_radio_group (first reason),
    #confirm_btn
  ]

  screen_reader {
    #title: "Report Delivery Failure"
    #order_value: "Order {$order_no}"
    #outlet_value: "Outlet {$outlet_name}"
    #items_value: "{$cylinder_count} cylinders"
    #description_card: "Select the reason this delivery could not be completed. This action cannot be undone."
    #terminal_note: "This order is now closed and cannot be re-delivered."
    #reason_radio: "{$reason.label}, {$reason.description}"
    #error_banner: announce_when_visible
    #confirm_btn: "Confirm failure, destructive action, double tap to proceed"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion

  keyboard {
    no_keyboard_input: radio_selection_only
  }
}

ERRORS {
  ERR-DF-422 {
    when: invalid_failure_reason
    ui: show #error_banner with invalid reason message
    recovery: select a valid reason from the 6 options
  }

  ERR-DF-409 {
    when: task conflict (already failed or idempotency conflict)
    ui: show #error_banner with conflict message
    recovery: navigate back to Task Detail, which will show FAILED status
  }

  ERR-DF-403 {
    when: not the assigned agent
    ui: show #error_banner with copy.common.error.unauthorized
    recovery: navigate back to Task Detail
  }

  ERR-DF-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry submission
  }

  ERR-DF-TIMEOUT {
    when: API request times out
    ui: show #error_banner with copy.common.error.generic
    recovery: retry submission (idempotency key ensures safety)
  }
}

ACCEPTANCE {
  AC-DF-01:
    Given user navigates to /delivery/tasks/:task_id/fail
    Then the order, outlet, and cylinder count are displayed
    And a warning box explains the action cannot be undone
    And exactly 6 radio options are shown
    And "Confirm Failure" button is disabled

  AC-DF-02:
    Given no reason is selected
    Then "Confirm Failure" button is disabled

  AC-DF-03:
    Given user selects a reason code
    Then the reason description is shown under the radio
    And "Confirm Failure" button becomes enabled

  AC-DF-04:
    Given user selects a different reason
    Then the previous description hides and the new one shows

  AC-DF-05:
    Given a reason is selected
    When user taps "Confirm Failure"
    Then POST /delivery/tasks/:id/fail is called with idempotency key
    And the body contains exactly the selected reason code
    And the button shows a loading spinner

  AC-DF-06:
    Given server returns 200 for failure
    Then user is navigated to Task Detail with just_failed param
    And Task Detail shows FAILED status with the reason

  AC-DF-07:
    Given server returns 422 for invalid reason
    Then user sees an error message
    And user can still select a different reason

  AC-DF-08:
    Given server returns 409 (already failed)
    Then user sees a conflict message
    And user can navigate back to Task Detail

  AC-DF-09:
    Given there is no free-form text input on the screen
    Then the screen only shows radio options for the 6 reason codes

  AC-DF-10:
    Given screen reader is enabled
    Then each radio option announces its label and description
    And the warning message and terminal note are announced
    And "Confirm Failure" is announced as destructive
}
