# screen.delivery.complete.ssdl.md — Delivery Completion Form
#
# Form for completing a delivery: cash acknowledgment, swap line matching,
# and optional delivery timestamp. All amounts in integer minor units.
# Swap lines are pre-populated from PICKUP_FULL custody. Returned vendor
# may differ from issued; quantities must match exactly.

SCREEN DeliveryComplete v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow a delivery agent to complete a delivery by: (1) reviewing the
  read-only COD amount derived from the order, (2) matching swap lines
  (issued vs returned) where returned vendor may differ but quantity
  must match exactly, (3) acknowledging cash collection, and
  (4) optionally recording the delivery timestamp.
}

SCOPE {
  in:
    - Read-only COD amount display (server-derived, integer minor units)
    - Swap lines pre-populated from PICKUP_FULL custody
    - Each swap line: issued vendor × size × quantity (read-only)
    - Returned vendor dropdown (may differ from issued)
    - Returned quantity input (pre-filled = issued quantity, must equal)
    - Cash acknowledgment checkbox with dynamic amount
    - Optional delivered_at_client timestamp (audit-only, bounds-checked)
    - "Confirm Delivery" button (enabled when all valid)
    - Validating, submitting, and error states

  out:
    - Price disclosure in swap lines (vendor/size/qty only)
    - Partial delivery (all-or-nothing)
    - Signature / photo capture
    - Multi-currency (one currency, integer minor units)
}

ROUTE {
  path: /delivery/tasks/:task_id/complete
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
    when: tap "Complete Delivery" button (task is PICKED_UP and self-assigned)
}

EXIT {
  - to: TaskDetail (with refresh)
    when: delivery succeeds

  - to: TaskDetail
    when: tap back (confirmation required if form has changes)
}

MODEL {
  $task_id!: ID

  # Task context
  $task_reference!: String
  $order_id!: ID
  $order_no!: String
  $order_currency!: String

  # COD (read-only, server-derived)
  $cod_amount_minor!: Integer
  $cod_amount_display ==> formatMoney($cod_amount_minor, $order_currency)

  # Cash acknowledgment
  $acknowledged_cash_collected: Boolean := false
  $cash_ack_label ==> "I confirm I collected {$cod_amount_display} in cash"

  # Swap lines from PICKUP_FULL custody
  $swap_lines: Array(SwapLine)
  $swap_count: Integer ==> count($swap_lines)

  # Swap validity: every line must have matching quantities and a selected returned vendor
  $all_swaps_valid ==> all($swap_lines, swapIsValid)

  # Optional delivery timestamp
  $delivered_at_client?: DateTime
  $delivered_at_client_valid ==> (
    !$delivered_at_client.exists ||
    ($delivered_at_client >= $pickup_at && $delivered_at_client <= now())
  )
  $pickup_at?: DateTime

  # Form state
  $can_submit_delivery ==> $acknowledged_cash_collected && $all_swaps_valid && !$is_submitting
  $is_submitting: Boolean := false
  $is_validating: Boolean := false
  $submitted: Boolean := false

  # Errors
  $error_msg?: String
  $error_code?: String
  $field_errors: Map(ID, String)
}

STRUCT SwapLine {
  $line_index!: Integer
  $size_category_id!: ID
  $size_code!: String
  $issued_vendor_id!: ID
  $issued_vendor_name!: String
  $issued_quantity!: Integer
  $returned_vendor_id?: ID
  $returned_vendor_name?: String
  $returned_quantity!: Integer
  $available_vendors: Array(VendorOption)
  $returned_quantity_valid ==> $returned_quantity == $issued_quantity
  $returned_vendor_selected ==> $returned_vendor_id.exists
  $swap_line_valid ==> $returned_quantity_valid && $returned_vendor_selected
  $field_key_quantity ==> "swap_quantity_{$line_index}"
  $field_key_vendor ==> "swap_vendor_{$line_index}"
}

STRUCT VendorOption {
  $id: ID
  $name: String
}

DATA {
  source: remote

  read:
    - route_param: task_id!
    - remote: GET /delivery/tasks/:id (fetch custody items + COD amount)
    - remote: GET /catalog/vendors (available vendor options for returned)

  write:
    - remote: POST /delivery/tasks/:id/deliver
    - analytics: delivery_complete_viewed, delivery_submitted
}

COPY {
  delivery.complete.title: "Complete Delivery"
  delivery.complete.order: "Order"
  delivery.complete.cod_amount: "Amount to Collect"
  delivery.complete.cash_ack: "I confirm I collected {amount} in cash"
  delivery.complete.swap_title: "Returned Cylinders"
  delivery.complete.swap_issued: "Issued: {vendor_name} {size_code} × {quantity}"
  delivery.complete.swap_returned_vendor: "Returned Brand"
  delivery.complete.swap_returned_quantity: "Returned"
  delivery.complete.swap_qty_hint: "Must equal {quantity}"
  delivery.complete.timestamp_label: "Delivery Time (optional)"
  delivery.complete.submit: "Confirm Delivery"
  delivery.complete.submitting: "Completing delivery…"
  delivery.complete.success: "Delivery Complete"
  delivery.complete.success_detail: "COD receipt recorded and swap registered."
  delivery.complete.error.swap_size_mismatch: "All swap quantities must match issued quantities."
  delivery.complete.error.vendor_required: "Please select a returned brand for all lines."
  delivery.complete.error.business_violation: "Cannot complete: {detail}"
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
    on_tap: confirmBack()
  }

  #title: Txt {
    in: #header_bar
    text: copy.delivery.complete.title
    pos: center
    size: lg
    align: center
  }

  #content: Scroll {
    in: #screen
    pos: below(#header_bar)
    size: w:fill h:fill
    pad: md
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll, preserve_scroll_position]
    children: [#loading_skeleton, #error_banner, #form_content]
  }

  #loading_skeleton: VStack {
    in: #content
    gap: md
    visible_when: @loading

    children {
      #skel_cod: Skeleton { size: w:fill h:lg }
      #skel_swap1: Skeleton { size: w:fill h:xl }
      #skel_swap2: Skeleton { size: w:fill h:xl }
      #skel_timestamp: Skeleton { size: w:fill h:md }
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
  }

  #form_content: VStack {
    in: #content
    pos: top
    gap: lg
    visible_when: !@loading && !$error_msg.exists

    children {
      #section_context: Card {
        in: #form_content
        pad: md
        gap: sm

        children {
          #context_order: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #order_label: Txt {
                text: copy.delivery.complete.order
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

      #section_cod: Card {
        in: #form_content
        pad: md
        gap: sm

        children {
          #cod_label: Txt {
            text: copy.delivery.complete.cod_amount
            size: sm
            color: secondary
            style: label
          }

          #cod_amount: Txt {
            text: $cod_amount_display
            size: xl
            align: center
            style: label
          }

          #cod_note: Txt {
            text: "Cash on Delivery — collect from recipient"
            size: xs
            color: tertiary
            align: center
          }
        }
      }

      #section_swaps: VStack {
        in: #form_content
        gap: md

        children {
          #swaps_title: Txt {
            text: copy.delivery.complete.swap_title
            size: md
            style: label
          }

          #swap_lines: VStack {
            gap: md

            repeat_for: $swap_lines as $swap_line

            children {
              #swap_line_card: Card {
                in: #swap_lines
                pad: md
                gap: sm
                size: w:fill h:hug

                children {
                  #issued_info: Txt {
                    text: copy.delivery.complete.swap_issued(
                      vendor_name: $swap_line.issued_vendor_name,
                      size_code: $swap_line.size_code,
                      quantity: $swap_line.issued_quantity
                    )
                    size: md
                    style: label
                  }

                  #returned_vendor_picker: VStack {
                    gap: xs

                    children {
                      #vendor_label: Txt {
                        text: copy.delivery.complete.swap_returned_vendor
                        size: sm
                        color: secondary
                      }

                      #vendor_select: Select {
                        bind: $swap_line.returned_vendor_id?
                        options: $swap_line.available_vendors
                        option_label: vendor -> vendor.name
                        option_value: vendor -> vendor.id
                        placeholder: "Select returned brand"
                        size: w:fill h:lg
                        enabled_when: !$is_submitting
                        on_change: onChangeSwapVendor($swap_line.line_index, selected)
                      }
                    }
                  }

                  #returned_quantity_input: VStack {
                    gap: xs

                    children {
                      #quantity_label: Txt {
                        text: copy.delivery.complete.swap_returned_quantity
                        size: sm
                        color: secondary
                      }

                      #quantity_input: Input {
                        bind: $swap_line.returned_quantity
                        keyboard: number
                        placeholder: "{$swap_line.issued_quantity}"
                        size: w:fill h:lg
                        enabled_when: !$is_submitting
                        on_change: onChangeSwapQuantity($swap_line.line_index)
                      }

                      #quantity_hint: Txt {
                        text: copy.delivery.complete.swap_qty_hint(quantity: $swap_line.issued_quantity)
                        size: xs
                        color: secondary
                      }

                      #quantity_error: Txt {
                        text: lookupFieldError($swap_line.field_key_quantity)
                        size: xs
                        color: red
                        visible_when: hasFieldError($swap_line.field_key_quantity)
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }

      #section_cash_ack: VStack {
        in: #form_content
        gap: sm

        children {
          #cash_ack_checkbox: Chk {
            label: $cash_ack_label
            bind: $acknowledged_cash_collected
            size: w:fill h:hug
            enabled_when: !$is_submitting
            a11y: "I confirm I collected {$cod_amount_display} in cash, required"
          }

          #cash_ack_error: Txt {
            text: "You must confirm cash collection"
            size: xs
            color: red
            visible_when: $acknowledged_cash_collected == false && $is_validating
          }
        }
      }

      #section_timestamp: VStack {
        in: #form_content
        gap: sm

        children {
          #timestamp_label: Txt {
            text: copy.delivery.complete.timestamp_label
            size: sm
            color: secondary
            style: label
          }

          #timestamp_picker: DatePicker {
            bind: $delivered_at_client?
            size: w:fill h:lg
            min_date: $pickup_at
            max_date: now()
            enabled_when: !$is_submitting
            a11y: "Delivery time, optional"
          }

          #timestamp_error: Txt {
            text: "Time must be after pickup and not in the future"
            size: xs
            color: red
            visible_when: $delivered_at_client.exists && !$delivered_at_client_valid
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
          ? copy.delivery.complete.submitting
          : copy.delivery.complete.submit
        size: w:fill h:lg
        style: primary
        enabled_when: $can_submit_delivery
        loading_when: $is_submitting
        on_tap: submitDelivery()
        a11y: "Confirm delivery, double tap to proceed"
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton, hide form content and footer
    allowed_actions: [tapBack]
  }

  @idle {
    trigger: data.loaded
    ui: show form with all fields, #confirm_btn disabled
    allowed_actions: [editSwaps, toggleCashAck, setTimestamp, tapBack]
  }

  @validating {
    trigger: submitDelivery.started
    ui: $is_validating := true, validate all fields
    allowed_actions: [tapBack]
  }

  @submitting {
    trigger: validation passed, API call started
    ui: #confirm_btn shows spinner, all controls disabled
    allowed_actions: []
  }

  @error {
    trigger: api.failure or validation failure
    ui: show #error_banner or field errors, re-enable form
    allowed_actions: [editSwaps, toggleCashAck, setTimestamp, retry]
  }

  @success {
    trigger: deliverTask.success
    ui: none (navigate away)
    allowed_actions: [navigate]
  }
}

VALIDATION {
  VAL-C-01: !$acknowledged_cash_collected => "You must confirm cash collection"
  VAL-C-02: !$all_swaps_valid => "All swap lines must have matching returned quantity and a selected vendor"
  VAL-C-03: $returned_quantity != $issued_quantity => "Returned quantity must equal issued quantity"
  VAL-C-04: !$returned_vendor_selected => "Please select a returned brand for each line"
  VAL-C-05: $delivered_at_client.exists && !$delivered_at_client_valid => "Delivery time must be after pickup and not in the future"
}

VALIDATION_UI {
  show field error after:
    - field.blur
    - submit attempted

  clear field error when:
    - user edits field

  form_submit:
    - set $is_validating := true
    - show all field errors
    - validate swap lines
}

BUSINESS_RULES {
  BR-C-01: COD amount is read-only and server-derived from the order total.
    The client MUST NOT compute or allow editing of the COD amount.

  BR-C-02: Swap lines are pre-populated from PICKUP_FULL custody items.
    - issued_vendor × size_code × issued_quantity are read-only
    - returned_quantity must equal issued_quantity for each line
    - returned_vendor_id may differ from issued_vendor_id
    - Same size_category_id is implied (size stays the same)
    - An empty CustodyItem array is valid only when the order had no
      full cylinders to deliver (theoretical zero-delivery edge case)

  BR-C-03: Cash acknowledgment checkbox text dynamically includes the
    formatted COD amount (integer minor units -> display currency).

  BR-C-04: delivered_at_client is optional. When provided:
    - Must be >= $pickup_at (can't deliver before picking up)
    - Must be <= now() (can't be a future time)
    - Bounds-checked client-side before submission

  BR-C-05: On successful delivery:
    - Task transitions from PICKED_UP -> DELIVERED
    - Order transitions from OUT_FOR_DELIVERY -> DELIVERED
    - COD receipt is created (server-side)
    - Swap is recorded (server-side)
    - Inventory movements: SALE_ISSUE_FULL and SALE_RETURN_EMPTY

  BR-C-06: The deliver command must include an Idempotency-Key header.
    Server rejects duplicate idempotency keys (409 with idempotency_conflict).

  BR-C-07: submitted_at timestamp is always server-assigned. The optional
    $delivered_at_client is sent as an audit-only field and does not
    replace the server timestamp.

  BR-C-08: All monetary values are in integer minor units (e.g. 125000
    for 1,250.00). No decimals, no floats. One currency per outlet.

  BR-C-09: "Confirm Delivery" button is disabled until:
    - All swap quantities match issued quantities
    - All swap lines have a selected returned vendor
    - Cash acknowledgment checkbox is checked
    - Form is not currently submitting
}

ACTIONS {
  fetchFormData() {
    set @loading
    $error_msg := null

    emit delivery_complete_viewed {
      task_id: $task_id
    }

    response = await DeliveryTaskAPI.getTask({
      params: { id: $task_id }
    })

    match response.status:
      200 => {
        populateForm(response.body)
        set @idle
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        set @error
      }
  }

  populateForm(body) {
    $task_reference := body.task_reference
    $order_id := body.order_id
    $order_no := body.order_no
    $order_currency := body.order_currency
    $cod_amount_minor := body.cod_amount_minor
    $pickup_at := body.pickup_at

    $swap_lines := map(body.custody_items, (item, index) => SwapLine {
      line_index: index,
      size_category_id: item.size_category_id,
      size_code: item.size_code,
      issued_vendor_id: item.vendor_id,
      issued_vendor_name: item.vendor_name,
      issued_quantity: item.quantity,
      returned_vendor_id: null,
      returned_vendor_name: null,
      returned_quantity: item.quantity,  # pre-fill = issued
      available_vendors: $vendor_options
    })
  }

  onChangeSwapVendor(line_index: Integer, vendor_id?: ID) {
    $swap_lines[line_index].returned_vendor_id := vendor_id
    recompute $all_swaps_valid
    recompute $can_submit_delivery
    clearFieldError($swap_lines[line_index].field_key_vendor)
  }

  onChangeSwapQuantity(line_index: Integer) {
    recompute $swap_lines[line_index].returned_quantity_valid
    recompute $swap_lines[line_index].swap_line_valid
    recompute $all_swaps_valid
    recompute $can_submit_delivery

    if !$swap_lines[line_index].returned_quantity_valid:
      setFieldError(
        $swap_lines[line_index].field_key_quantity,
        "Must equal {$swap_lines[line_index].issued_quantity}"
      )
    else:
      clearFieldError($swap_lines[line_index].field_key_quantity)
  }

  submitDelivery() {
    $is_validating := true

    for each $swap_line in $swap_lines:
      if !$swap_line.swap_line_valid:
        return  # field errors already set

    if !$acknowledged_cash_collected:
      return

    $is_validating := false
    set @submitting
    $is_submitting := true
    $error_msg := null

    emit delivery_submitted {
      task_id: $task_id,
      swap_count: $swap_count
    }

    response = await DeliveryTaskAPI.deliverTask({
      params: { id: $task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() },
      body: {
        swap_lines: $swap_lines.map(line => {
          size_category_id: line.size_category_id,
          issued_vendor_id: line.issued_vendor_id,
          issued_quantity: line.issued_quantity,
          returned_vendor_id: line.returned_vendor_id,
          returned_quantity: line.returned_quantity
        }),
        delivered_at_client: $delivered_at_client?,
        cash_collected: $acknowledged_cash_collected
      }
    })

    $is_submitting := false

    match response.status:
      200 => {
        $submitted := true
        set @success

        emit delivery_completed {
          task_id: $task_id,
          swap_count: $swap_count,
          cod_amount_minor: $cod_amount_minor
        }

        nav TaskDetail { task_id: $task_id, just_delivered: true }
      }
      422 => {
        match response.body.error_code:
          "INVALID_SWAP_SIZE" => {
            $error_msg := copy.delivery.complete.error.swap_size_mismatch
          }
          "BUSINESS_RULE_VIOLATION" => {
            $error_msg := copy.delivery.complete.error.business_violation(detail: response.body.message)
          }
          else => {
            $error_msg := response.body.message || copy.common.error.generic
          }
        set @error

        emit delivery_failed {
          task_id: $task_id,
          error_code: $error_code
        }
      }
      409 => {
        $error_msg := "This delivery was already completed or modified."
        set @error

        emit delivery_conflict {
          task_id: $task_id
        }
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        set @error

        emit delivery_failed {
          task_id: $task_id,
          error_code: response.status
        }
      }
  }

  confirmBack() {
    if hasUnsavedChanges():
      presentUnsaveDialog()
    else:
      nav previous_screen
  }

  hasUnsavedChanges() {
    return any($swap_lines, l -> l.returned_vendor_id.exists) ||
      $acknowledged_cash_collected
  }

  presentUnsaveDialog() {
    show confirmation dialog: "Discard changes? All swap selections will be lost."
    on confirm: nav previous_screen
    on cancel: dismiss dialog
  }
}

FLOW {
  on screen.view do fetchFormData()

  on tap #back_btn do confirmBack()

  on change #vendor_select do onChangeSwapVendor($swap_line.line_index, selected)

  on change #quantity_input do onChangeSwapQuantity($swap_line.line_index)

  on change #cash_ack_checkbox do {
    recompute $can_submit_delivery
    if $is_validating && $acknowledged_cash_collected:
      clearFieldError("cash_ack")
  }

  on change #timestamp_picker do recompute $can_submit_delivery

  on tap #confirm_btn when $can_submit_delivery do submitDelivery()
}

API {
  DeliveryTaskAPI.getTask {
    request: GET /delivery/tasks/{id}
    params: {
      id!: ID
    }

    success 200: {
      task_reference: String
      order_id: ID
      order_no: String
      order_currency: String
      cod_amount_minor: Integer
      pickup_at: DateTime
      custody_items: Array({
        size_category_id: ID
        size_code: String
        vendor_id: ID
        vendor_name: String
        quantity: Integer
        condition_state: "FULL"
        custody_type: "PICKUP_FULL"
        status: "IN_CUSTODY"
      })
    }

    errors: {
      404: task_not_found
      500: server_error
    }
  }

  DeliveryTaskAPI.deliverTask {
    request: POST /delivery/tasks/{id}/deliver
    params: {
      id!: ID
    }
    headers: {
      Idempotency-Key!: String
    }
    body: {
      swap_lines: Array({
        size_category_id: ID
        issued_vendor_id: ID
        issued_quantity: Integer
        returned_vendor_id: ID
        returned_quantity: Integer
      })
      delivered_at_client?: DateTime
      cash_collected: Boolean
    }

    success 200: {
      task_id: ID
      task_status: "DELIVERED"
      order_status: "DELIVERED"
      cod_receipt: {
        receipt_id: ID
        receipt_no: String
        amount_minor: Integer
        status: "RECORDED"
      }
    }

    errors: {
      403: insufficient_permissions
      409: task_already_delivered or idempotency_conflict
      422: INVALID_SWAP_SIZE, BUSINESS_RULE_VIOLATION
      500: server_error
    }

    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on delivery.success -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: {
      task_id: $task_id,
      just_delivered: true
    }
    presentation: replace_current
  }

  on tap #back_btn (no unsaved changes) -> previous_screen {
    presentation: pop
  }

  back_behavior {
    default: confirm before leaving with unsaved changes
  }
}

ANALYTICS {
  delivery_complete_viewed {
    trigger: screen.view
    props: {
      task_id: $task_id,
      swap_count: $swap_count
    }
  }

  delivery_submitted {
    trigger: tap #confirm_btn
    props: {
      task_id: $task_id,
      swap_count: $swap_count
    }
  }

  delivery_completed {
    trigger: deliverTask.success
    props: {
      task_id: $task_id,
      swap_count: $swap_count,
      cod_amount_minor: $cod_amount_minor
    }
  }

  delivery_failed {
    trigger: deliverTask.failure
    props: {
      task_id: $task_id,
      error_code: $error_code
    }
  }

  delivery_conflict {
    trigger: deliverTask 409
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
  screen_title: "Complete Delivery"

  focus_order: [
    #back_btn,
    #cod_amount,
    #swap_lines (first vendor select, first quantity input),
    #cash_ack_checkbox,
    #timestamp_picker,
    #confirm_btn
  ]

  screen_reader {
    #title: "Complete Delivery"
    #order_value: "Order {$order_no}"
    #cod_amount: "Amount to collect {$cod_amount_display}"
    #issued_info: "Issued {$swap_line.issued_vendor_name} {$swap_line.size_code}, {$swap_line.issued_quantity} cylinders"
    #vendor_select: "Select returned brand for {$swap_line.issued_vendor_name} {$swap_line.size_code}"
    #quantity_input: "Returned quantity, must equal {$swap_line.issued_quantity}"
    #cash_ack_checkbox: "I confirm I collected {$cod_amount_display} in cash, required"
    #timestamp_picker: "Delivery time, optional"
    #error_banner: announce_when_visible
    #confirm_btn: "Confirm delivery, double tap to proceed"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion

  keyboard {
    quantity_input_return: focus next quantity or #confirm_btn on last
  }
}

ERRORS {
  ERR-C-422-SWAP {
    when: INVALID_SWAP_SIZE
    ui: show #error_banner with swap size mismatch message
    recovery: correct returned quantities to match issued
  }

  ERR-C-422-BUSINESS {
    when: BUSINESS_RULE_VIOLATION
    ui: show #error_banner with detail message
    recovery: resolve rule violation (e.g. custody items no longer match)
  }

  ERR-C-409 {
    when: task conflict (already delivered or idempotency conflict)
    ui: show #error_banner with conflict message
    recovery: navigate back to Task Detail, which will show updated status
  }

  ERR-C-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry submission
  }

  ERR-C-TIMEOUT {
    when: API request times out
    ui: show #error_banner with copy.common.error.generic
    recovery: retry submission (idempotency key ensures safety)
  }
}

ACCEPTANCE {
  AC-C-01:
    Given user navigates to /delivery/tasks/:task_id/complete
    Then the screen fetches task data
    And the COD amount is displayed as read-only
    And swap lines are pre-populated from PICKUP_FULL custody items

  AC-C-02:
    Given swap lines are loaded
    Then each line shows issued vendor × size × quantity (read-only)
    And returned quantity is pre-filled to match issued quantity
    And returned vendor dropdown shows available vendors
    And "Confirm Delivery" button is disabled

  AC-C-03:
    Given user selects all returned vendors and quantities match
    When user checks cash acknowledgment
    Then "Confirm Delivery" button becomes enabled

  AC-C-04:
    Given a swap line's returned quantity does not match issued
    Then a field error is shown
    And "Confirm Delivery" button remains disabled

  AC-C-05:
    Given all valid and user taps "Confirm Delivery"
    Then POST /delivery/tasks/:id/deliver is called with idempotency key
    And the button shows a loading spinner
    And all form controls are disabled

  AC-C-06:
    Given server returns 200 for delivery
    Then user is navigated to Task Detail with just_delivered param
    And Task Detail shows DELIVERED status

  AC-C-07:
    Given server returns 422 with INVALID_SWAP_SIZE
    Then error banner shows swap size mismatch message
    And user can correct swap quantities

  AC-C-08:
    Given optional delivery timestamp is set to a future time
    Then a field error is shown
    And form submission is blocked

  AC-C-09:
    Given user has unsaved changes and taps back
    Then a confirmation dialog is shown ("Discard changes?")
    And user must confirm before navigating away

  AC-C-10:
    Given screen reader is enabled
    Then all fields, swap lines, amounts, and buttons are announced correctly
}
