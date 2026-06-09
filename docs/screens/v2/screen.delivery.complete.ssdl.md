// @import shared.layout.ssdl.md#FormShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.models.ssdl.md#swap_item
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN CompleteDelivery v1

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
  Delivery agent completes a PICKED_UP delivery by:
  1. Confirming cash collected (mandatory checkbox)
  2. Entering returned cylinder vendor per swap line (quantity pre-filled from custody)
  3. Optionally entering delivery timestamp
  4. Calling POST /v1/delivery/tasks/:id/deliver

  Server creates COD CashReceipt, CashLedgerEntry, CylinderSwap,
  InventoryMovements, and transitions task → DELIVERED, order → DELIVERED.
}

SCOPE {
  in:
    - Display COD amount (read-only from order total)
    - Pre-populated swap lines from PICKUP_FULL custody (one per size_category × issued_vendor)
    - Returned vendor selector per swap line
    - Cash acknowledgment checkbox (required)
    - Optional delivered_at_client timestamp
    - Submit with Idempotency-Key

  out:
    - Cash amount override (server-authoritative)
    - Partial delivery
    - Photo proof of delivery (post-MVP)
}

ROUTE {
  path: /delivery/complete
  type: screen
  auth: required
  params: {
    task_id!: ID
    order!: OnlineOrder   // passed from TaskDetail (already loaded)
  }
}

ACTORS {
  primary: Delivery Agent
  systems: [FulfillmentAPI, AnalyticsService]
}

ENTRY {
  - from: TaskDetail (PICKED_UP task) when Complete Delivery tapped
}

EXIT {
  - to: MyTasks on success (task complete, no further actions)
}

MODEL {
  $task_id!: ID
  $order!: OnlineOrder
  $task?: DeliveryTask
  $swap_items: Array(SwapItem) := []
  // SwapItem = { size_category_id: ID, issued_vendor_id: ID, issued_quantity: Integer,
  //              returned_vendor_id?: ID, returned_quantity: Integer }
  $acknowledged_cash: Boolean := false
  $delivered_at_client?: DateTime
  $error_msg?: String
  $is_loading: Boolean := false
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String
  $vendors: Array(Vendor) := []   // for returned vendor selectors

  $cod_display ==> formatMoney($order.total_minor, $order.currency)
  $all_returned_vendors_set ==> $swap_items.all(i => i.returned_vendor_id.exists)
  $swap_quantities_valid ==> $swap_items.all(i => i.returned_quantity == i.issued_quantity)
  $swap_valid ==> $all_returned_vendors_set && $swap_quantities_valid
  $can_submit ==> $acknowledged_cash && $swap_valid && !$is_submitting && !$is_offline
}

DATA {
  source: mixed
  read:
    - route_param: task_id
    - route_param: order
    - remote: GET /v1/delivery/tasks/:task_id (to load custody aggregate)
        cache: none
    - local: vendor catalog cache (for returned vendor dropdown)
  write:
    - analytics: delivery completion events
}

COPY {
  complete_delivery.title: "Complete Delivery"
  complete_delivery.cod_section: "Cash on Delivery"
  complete_delivery.cod_label: "Amount to Collect"
  complete_delivery.cod_note: "This amount is fixed. Enter exactly this amount from the customer."
  complete_delivery.swap_section: "Return Empty Cylinders"
  complete_delivery.swap_instructions: "For each cylinder delivered, select the vendor of the empty cylinder the customer is returning. Size must match."
  complete_delivery.issued_label: "Issued (Full)"
  complete_delivery.returned_label: "Returned (Empty) Vendor"
  complete_delivery.ack_label: "I confirm I collected {amount} in cash from the customer."
  complete_delivery.delivered_at_label: "Delivery Time (optional)"
  complete_delivery.submit: "Confirm Delivery Complete"
  complete_delivery.error.swap_size: "Returned cylinder size must match issued size."
  complete_delivery.error.swap_qty: "Returned quantity must equal issued quantity."
  complete_delivery.error.ack_required: "Please confirm you collected the cash."
  complete_delivery.success_title: "Delivery Complete!"
  complete_delivery.success_body: "Cash receipt recorded. Returned cylinders in custody."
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
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#complete_title, #cod_section, #swap_section, #ack_section, #time_section, #error_section]
  }

  #complete_title: Txt { in: #form_content text: copy.complete_delivery.title style: heading_lg }

  // COD Section — read-only amount
  #cod_section: Card {
    in: #form_content
    pos: below(#complete_title, lg)
    pad: md
    gap: sm
    children: [#cod_header, #cod_amount_row, #cod_note_txt]
  }
  #cod_header: Txt { in: #cod_section text: copy.complete_delivery.cod_section style: heading_sm }
  #cod_amount_row: HStack { in: #cod_section align: main:space_between children: [#cod_label, #cod_value] }
  #cod_label: Txt { in: #cod_amount_row text: copy.complete_delivery.cod_label style: label_md }
  #cod_value: Txt { in: #cod_amount_row text: $cod_display style: heading_md }
  #cod_note_txt: Txt { in: #cod_section text: copy.complete_delivery.cod_note style: body_sm }

  // Swap Section — pre-populated from custody
  #swap_section: VStack {
    in: #form_content
    pos: below(#cod_section, lg)
    gap: md
    children: [#swap_header, #swap_instructions, #swap_lines]
  }
  #swap_header: Txt { in: #swap_section text: copy.complete_delivery.swap_section style: heading_sm }
  #swap_instructions: Txt { in: #swap_section text: copy.complete_delivery.swap_instructions style: body_sm }

  #swap_lines: VStack { in: #swap_section gap: md }

  #swap_line: Card {
    repeat_for: $swap_items as $item
    in: #swap_lines
    pad: md
    gap: sm
    children: [#line_issued_row, #line_returned_row]
  }

  #line_issued_row: HStack { in: #swap_line align: main:space_between children: [#issued_label, #issued_info] }
  #issued_label: Txt { in: #line_issued_row text: copy.complete_delivery.issued_label style: label_sm }
  #issued_info: Txt { in: #line_issued_row text: $item.issued_vendor_name + " · " + $item.size_code + " × " + $item.issued_quantity style: body_md }

  #line_returned_row: VStack { in: #swap_line gap: xs children: [#returned_label, #returned_vendor_select] }
  #returned_label: Txt { in: #line_returned_row text: copy.complete_delivery.returned_label style: label_sm }
  #returned_vendor_select: Select {
    in: #line_returned_row
    bind: $item.returned_vendor_id
    options: $vendors.filter(v => v.status == "ACTIVE")
    placeholder: "Select vendor"
    size: w:fill h:lg
    a11y: "Returned cylinder vendor for " + $item.size_code
  }

  // Cash Acknowledgment Checkbox
  #ack_section: HStack {
    in: #form_content
    pos: below(#swap_section, lg)
    gap: sm
    align: main:start cross:start
    children: [#ack_checkbox, #ack_label_txt]
  }
  #ack_checkbox: Chk {
    in: #ack_section
    bind: $acknowledged_cash
    a11y: "Cash collection acknowledgment checkbox, required"
  }
  #ack_label_txt: Txt {
    in: #ack_section
    text: copy.complete_delivery.ack_label { amount: $cod_display }
    style: body_md
    size: w:fill h:wrap
  }

  // Optional delivery timestamp
  #time_section: VStack {
    in: #form_content
    pos: below(#ack_section, md)
    gap: xs
    children: [#time_label, #time_input]
  }
  #time_label: Txt { in: #time_section text: copy.complete_delivery.delivered_at_label style: label_md }
  #time_input: DatePicker {
    in: #time_section
    bind: $delivered_at_client
    mode: datetime
    size: w:fill h:lg
    validation: none
    a11y: "Delivery timestamp, optional"
  }

  #error_section: Banner {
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
    text: copy.complete_delivery.submit
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_submitting
    on_tap: submitDelivery()
    a11y: "Confirm delivery complete"
  }

  #form_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
    children: [#spinner]
  }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadCustody.succeeded }
  @submitting { trigger: submitDelivery.started }
  @error { trigger: submitDelivery.failed }
  @success { trigger: submitDelivery.succeeded }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loaded + tap #submit_btn when $can_submit -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @loaded
  @success -> exit (replace to success state in MyTasks)
}

LIFECYCLE {
  on screen.appear do { loadCustody(); loadVendors() }
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #error_section { enter: slide_down(sm) reduced_motion: instant }
}

VALIDATION {
  VAL-01: !$acknowledged_cash => copy.complete_delivery.error.ack_required
  VAL-02: !$all_returned_vendors_set => "Select returned vendor for each swap line"
  VAL-03: !$swap_quantities_valid => copy.complete_delivery.error.swap_qty
}

VALIDATION_UI {
  show field error after: [submit attempted]
  clear field error when: user edits field
}

BUSINESS_RULES {
  BR-01: acknowledged_cash_collected must be true — server rejects false.
  BR-02: returned_quantity must equal issued_quantity per swap line — server enforces.
  BR-03: Swap lines pre-populated from PICKUP_FULL custody aggregates (size_category × issued_vendor).
  BR-04: Returned vendor may differ from issued vendor (same size required).
  BR-05: COD amount is read-only — server sets it from order.total_minor. Client does not submit amount.
  BR-06: delivered_at_client must be ≥ pickup_at and ≤ server transaction time + 5 minutes.
  BR-07: Idempotency-Key required.
  BR-08: No offline mutations.
  BR-09: INVALID_SWAP_SIZE (422) → returned size doesn't match issued — client validation should prevent this.
  BR-10: Server creates CashReceipt (RECORDED), CashLedgerEntry (COD_CASH_IN for agent) atomically.
}

ACTIONS {
  loadCustody() {
    set @loading
    response = await FulfillmentAPI.getTask($task_id)
    if response.status == 200:
      $task := response.body.data
      // Build swap_items from PICKUP_FULL custody aggregates
      buildSwapItems($task)
      set @loaded
    else:
      $error_msg := copy.common.error.generic; set @error
  }

  buildSwapItems(task: DeliveryTask) {
    // Group PICKUP_FULL custody by size_category_id × issued_vendor_id
    // Pre-fill returned_quantity = issued_quantity; returned_vendor_id = null (user selects)
    $swap_items := task.custody_items
      .filter(c => c.custody_type == "PICKUP_FULL")
      .groupBy(c => c.size_category_id + "_" + c.vendor_id)
      .map(group => ({
        size_category_id: group.size_category_id,
        size_code: group.size_code,
        issued_vendor_id: group.vendor_id,
        issued_vendor_name: group.vendor_name,
        issued_quantity: group.total_quantity,
        returned_vendor_id: null,
        returned_quantity: group.total_quantity
      }))
  }

  loadVendors() {
    cached = localLoad("vendors_active")
    if cached.exists: $vendors := cached; return
    response = await CatalogAPI.listVendors({ limit: 100 })
    if response.status == 200:
      $vendors := response.body.data.items
      localStore("vendors_active", $vendors, ttl: 600)
  }

  submitDelivery() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("deliver_" + $task_id)
    $is_submitting := true
    $error_msg := null
    set @submitting

    emit delivery_submitted { task_id: $task_id }

    response = await FulfillmentAPI.deliverTask($task_id, {
      acknowledged_cash_collected: true,
      delivered_at_client: $delivered_at_client,
      swap_items: $swap_items.map(i => ({
        size_category_id: i.size_category_id,
        issued_vendor_id: i.issued_vendor_id,
        issued_quantity: i.issued_quantity,
        returned_vendor_id: i.returned_vendor_id,
        returned_quantity: i.returned_quantity
      })),
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit delivery_completed { task_id: $task_id }
        set @success
        nav MyTasks { replace_stack: false }  // pop delivery screens, show fresh my tasks
      }
      422 INVALID_SWAP_SIZE => {
        $error_msg := copy.complete_delivery.error.swap_size
      }
      422 BUSINESS_RULE_VIOLATION => {
        $error_msg := copy.common.error.generic
      }
      409 RESOURCE_VERSION_CONFLICT => {
        // Idempotency replay — already delivered
        emit delivery_completed { task_id: $task_id }
        set @success
        nav MyTasks { replace_stack: false }
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do { loadCustody(); loadVendors() }
  on tap #submit_btn when $can_submit do submitDelivery()
  on chk.change #ack_checkbox do recompute $can_submit
  on select.change #returned_vendor_select do recompute $swap_valid
}

API {
  FulfillmentAPI.getTask {
    request: GET /v1/delivery/tasks/:task_id
    auth: bearer
    success 200: { data: DeliveryTask }
    errors: {
      401: session_expired  // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  FulfillmentAPI.deliverTask {
    request: POST /v1/delivery/tasks/:task_id/deliver
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {
      acknowledged_cash_collected: true,
      delivered_at_client: DateTime|null,
      swap_items: [{ size_category_id: ID, issued_vendor_id: ID, issued_quantity: Integer,
                     returned_vendor_id: ID, returned_quantity: Integer }]
    }
    success 200: {}
    errors: {
      401: session_expired             // handled: globally
      409: outlet_not_active           // handled: ERR-409
      409: resource_version_conflict   // handled: ERR-409-vc (idempotency)
      422: invalid_swap_size           // handled: ERR-422-swap
      422: business_rule_violation     // handled: ERR-422
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 20000
    retry: none
  }
}

NAVIGATION {
  on delivery.success -> MyTasks { route: /delivery/my-tasks; presentation: pop_to_root_of_stack }
  back_behavior { default: pop_to TaskDetail }
}

ANALYTICS {
  complete_delivery_viewed { trigger: screen.view; props: { task_id: $task_id } }
  delivery_submitted { trigger: tap #submit_btn; props: { task_id: $task_id, swap_line_count: $swap_items.count } }
  delivery_completed { trigger: deliverTask.success; props: { task_id: $task_id } }
  delivery_failed_api { trigger: deliverTask.failure; props: { error_code: Integer } }
  privacy { never_send: [$order.delivery_address] }
}

A11Y {
  screen_title: "Complete Delivery"
  focus_order: [#cod_section, #swap_lines, #ack_checkbox, #time_input, #submit_btn]
  screen_reader {
    #cod_value: "COD amount: {cod_display}, read only"
    #ack_checkbox: "I confirm I collected {cod_display} in cash, required"
    #submit_btn: "Confirm delivery complete"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: OUTLET_NOT_ACTIVE; ui: show error; recovery: contact admin }
  ERR-409-vc { when: RESOURCE_VERSION_CONFLICT; treat as success; nav to MyTasks }
  ERR-422-swap {
    when: INVALID_SWAP_SIZE
    ui: show copy.complete_delivery.error.swap_size
    recovery: verify returned cylinders match issued sizes
  }
  ERR-422 {
    when: BUSINESS_RULE_VIOLATION
    ui: show generic error; highlight unset fields
    recovery: check acknowledgment and swap data
  }
  ERR-OFFLINE { when: $is_offline; ui: disable submit; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry with same idempotency key }
}

ACCEPTANCE {
  AC-01:
    Given CompleteDelivery opened for PICKED_UP task
    Then COD amount shown read-only, swap lines pre-populated

  AC-02:
    Given acknowledged_cash is unchecked
    Then Submit is disabled

  AC-03:
    Given all returned vendors selected and cash acknowledged
    Then Submit is enabled

  AC-04:
    Given valid submission
    When user taps Submit
    Then POST .../deliver called with acknowledged_cash=true and swap_items
    And Idempotency-Key included

  AC-05:
    Given delivery succeeds
    Then user navigated to MyTasks, task no longer in list

  AC-06:
    Given INVALID_SWAP_SIZE (422)
    Then swap size error shown

  AC-07:
    Given $is_offline
    Then Submit is disabled

  AC-08:
    Given idempotency replay (RESOURCE_VERSION_CONFLICT)
    Then treat as success and navigate to MyTasks
