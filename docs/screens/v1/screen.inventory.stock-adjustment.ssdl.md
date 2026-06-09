# screen.inventory.stock-adjustment.ssdl.md — Stock Adjustment Form
#
# Form to adjust outlet inventory stock levels. Supports five reason
# codes with sign enforcement. Shows current stock level and warns
# if adjustment would result in negative stock.

SCREEN StockAdjustment v1

META {
  feature: Inventory
  owner: Inventory Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet operators to adjust inventory quantities with a
  controlled workflow. Reason codes enforce sign direction
  (positive only, negative only, or either). Real-time feedback
  shows current stock and warns if the adjustment would go negative.
}

SCOPE {
  in:
    - Size category dropdown
    - Vendor selector
    - Condition toggle (FULL/EMPTY)
    - Quantity delta input
    - Reason code selector
    - Optional note
    - Real-time: current stock level display
    - Real-time: negative stock warning
    - Validation: sign enforcement per reason code, zero delta rejected
    - Loading, submitting, error states

  out:
    - Batch adjustments
    - Auto-reconciliation
}

ROUTE {
  path: /inventory/adjust
  type: screen
  auth: required
  params: {
    outlet_id!: ID
    prefill_size?: String
    prefill_vendor_id?: ID
    prefill_condition?: Enum(FULL, EMPTY)
  }
}

ACTORS {
  primary: OutletOperator
  secondary: InventoryService
  systems: [AnalyticsService]
}

ENTRY {
  - from: StockLevels
    when: tap "Adjust Stock" button (global or per-lot)

  - from: WalkInSaleConfirmation
    when: inventory context
}

EXIT {
  - to: StockLevels
    when: adjustment succeeds or back

  - to: TabShell
    when: back from nested entry
}

MODEL {
  $outlet_id!: ID

  $adj_size_category_id?: ID
  $adj_vendor_id?: ID
  $adj_condition_state: Enum(FULL, EMPTY) := FULL
  $adj_quantity_delta?: Integer
  $adj_reason_code?: Enum(OPENING_BALANCE, RESTOCK, DAMAGE_LOSS, FOUND, CORRECTION)
  $adj_reason_note?: String

  $available_sizes: Array(SizeOption) := []
  $available_vendors: Array(VendorOption) := []

  $current_on_hand?: Integer
  $current_has_data: Boolean ==> $adj_size_category_id.exists && $adj_vendor_id.exists
  $would_be_negative ==> $current_has_data && ($current_on_hand + $adj_quantity_delta) < 0

  $adj_is_positive: Boolean ==> $adj_quantity_delta > 0
  $adj_delta_valid_direction ==> (
    ($adj_reason_code in [OPENING_BALANCE, RESTOCK, FOUND] && $adj_is_positive) or
    ($adj_reason_code == DAMAGE_LOSS && !$adj_is_positive) or
    ($adj_reason_code == CORRECTION)
  )
  $adj_delta_nonzero ==> $adj_quantity_delta.exists && $adj_quantity_delta != 0
  $form_valid ==> $adj_size_category_id.exists && $adj_vendor_id.exists && $adj_delta_nonzero && $adj_reason_code.exists && $adj_delta_valid_direction

  $sign_hint_text: String ==> deriveSignHint($adj_reason_code)

  $is_loading: Boolean := true
  $is_submitting: Boolean := false
  $is_lookup_pending: Boolean := false
  $error_msg?: String
  $submit_error_msg?: String

  $reason_codes: Array(ReasonCode) := [
    { code: OPENING_BALANCE, label: "Opening Balance", allowed_sign: positive },
    { code: RESTOCK,          label: "Restock",          allowed_sign: positive },
    { code: DAMAGE_LOSS,      label: "Damage / Loss",    allowed_sign: negative },
    { code: FOUND,            label: "Found Cylinders",  allowed_sign: positive },
    { code: CORRECTION,       label: "Correction",       allowed_sign: either }
  ]

  $prefill_size?: String
  $prefill_vendor_id?: ID
  $prefill_condition?: Enum(FULL, EMPTY)
}

STRUCT SizeOption {
  $id: ID
  $code: String
  $label: String
}

STRUCT VendorOption {
  $id: ID
  $name: String
}

STRUCT ReasonCode {
  $code: Enum(OPENING_BALANCE, RESTOCK, DAMAGE_LOSS, FOUND, CORRECTION)
  $label: String
  $allowed_sign: Enum(positive, negative, either)
}

COPY {
  adjust.title: copy.inventory.adjust.title
  adjust.size: copy.inventory.adjust.size
  adjust.vendor: copy.inventory.adjust.vendor
  adjust.condition: copy.inventory.adjust.condition
  adjust.condition_full: copy.inventory.adjust.condition_full
  adjust.condition_empty: copy.inventory.adjust.condition_empty
  adjust.delta: copy.inventory.adjust.delta
  adjust.reason: copy.inventory.adjust.reason
  adjust.note: copy.inventory.adjust.note
  adjust.current_stock: copy.inventory.adjust.current_stock
  adjust.negative_warning: copy.inventory.adjust.negative_warning
  adjust.sign_hint: copy.inventory.adjust.sign_hint
  adjust.submit: copy.inventory.adjust.submit
  adjust.submitting: "Saving…"
  adjust.success: copy.inventory.adjust.success
}

UI {
  #screen: SafeArea {
    in: #tab_content
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll, preserve_scroll_position]
    children: [#header, #error_banner, #form, #stock_feedback, #warnings, #footer]
  }

  #header: VStack {
    in: #content
    gap: xs
    children {
      #title: Txt {
        text: copy.adjust.title
        size: xl
      }
    }
  }

  #error_banner: Banner {
    in: #content
    pos: below(#header, md)
    text: $submit_error_msg? or $error_msg?
    visible_when: $submit_error_msg.exists or $error_msg.exists
    size: w:fill h:hug
    pad: sm
  }

  #form: VStack {
    in: #content
    pos: below(#error_banner, md)
    gap: md
    align: stretch
    children: [#size_field, #vendor_field, #condition_field, #delta_field, #reason_field, #note_field]
  }

  #size_field: VStack {
    in: #form
    gap: xxs
    children {
      #size_label: Txt {
        text: copy.adjust.size
        size: sm
      }
      #size_select: Select {
        bind: $adj_size_category_id
        options: $available_sizes
        option_label: "{code} — {label} ({weight_kg} kg)"
        size: w:fill h:lg
        on_change: {
          recompute $current_has_data
          lookupCurrentStock()
        }
      }
    }
  }

  #vendor_field: VStack {
    in: #form
    gap: xxs
    children {
      #vendor_label: Txt {
        text: copy.adjust.vendor
        size: sm
      }
      #vendor_select: Select {
        bind: $adj_vendor_id
        options: $available_vendors
        option_label: "{name}"
        size: w:fill h:lg
        on_change: {
          recompute $current_has_data
          lookupCurrentStock()
        }
      }
    }
  }

  #condition_field: VStack {
    in: #form
    gap: xxs
    children {
      #condition_label: Txt {
        text: copy.adjust.condition
        size: sm
      }
      #condition_toggle: HStack {
        gap: md
        children {
          #toggle_full: Chk {
            label: copy.adjust.condition_full
            bind: $adj_condition_state == FULL
            on_change: if selected => $adj_condition_state := FULL
                      else => $adj_condition_state := EMPTY
          }
          #toggle_empty: Chk {
            label: copy.adjust.condition_empty
            bind: $adj_condition_state == EMPTY
            on_change: if selected => $adj_condition_state := EMPTY
                      else => $adj_condition_state := FULL
          }
        }
      }
    }
  }

  #delta_field: VStack {
    in: #form
    gap: xxs
    children {
      #delta_label: Txt {
        text: copy.adjust.delta
        size: sm
      }
      #delta_input: Input {
        bind: $adj_quantity_delta
        label: copy.adjust.delta
        keyboard: number_pad
        placeholder: "0"
        size: w:fill h:lg
        on_change: {
          recompute $adj_is_positive
          recompute $adj_delta_valid_direction
          recompute $would_be_negative
          recompute $form_valid
        }
      }
      #sign_hint: Txt {
        text: format(copy.adjust.sign_hint, $sign_hint_text)
        size: xxs
        visible_when: $adj_reason_code.exists && $adj_quantity_delta.exists
      }
    }
  }

  #reason_field: VStack {
    in: #form
    gap: xxs
    children {
      #reason_label: Txt {
        text: copy.adjust.reason
        size: sm
      }
      #reason_select: Select {
        bind: $adj_reason_code
        options: $reason_codes
        option_label: "{label}"
        size: w:fill h:lg
        on_change: {
          recompute $adj_delta_valid_direction
          recompute $sign_hint_text
          recompute $form_valid
        }
      }
    }
  }

  #note_field: VStack {
    in: #form
    gap: xxs
    children {
      #note_label: Txt {
        text: copy.adjust.note
        size: sm
      }
      #note_input: TextArea {
        bind: $adj_reason_note
        label: copy.adjust.note
        size: w:fill h:md
        placeholder: "Optional reason for this adjustment"
      }
    }
  }

  #stock_feedback: VStack {
    in: #content
    pos: below(#form, md)
    gap: xs
    visible_when: $current_has_data
    children {
      #current_stock_label: Txt {
        text: format(copy.inventory.adjust.current_stock, $current_on_hand)
        size: sm
      }
    }
  }

  #warnings: VStack {
    in: #content
    pos: below(#stock_feedback, sm)
    gap: xs
    children {
      #negative_warning: Txt {
        text: copy.inventory.adjust.negative_warning
        size: sm
        visible_when: $would_be_negative
      }
      #direction_warning: Txt {
        text: format("This reason requires a {sign} quantity", $sign_hint_text)
        size: sm
        visible_when: $adj_reason_code.exists && $adj_quantity_delta.exists && !$adj_delta_valid_direction
      }
      #zero_warning: Txt {
        text: "Quantity cannot be zero"
        size: sm
        visible_when: $adj_quantity_delta.exists && $adj_quantity_delta == 0
      }
    }
  }

  #footer: Footer {
    in: #content
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    children: [#submit_btn]
  }

  #submit_btn: Btn {
    in: #footer
    text: copy.adjust.submit
    size: w:fill h:lg
    enabled_when: $form_valid && !$is_submitting
    loading_when: $is_submitting
    on_tap: submitAdjustment()
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show loading spinner, hide form
    allowed_actions: []
  }

  @loaded {
    trigger: api.success loadLookups
    ui: show form fields, apply prefill if any
    allowed_actions: [editFields, submit]
  }

  @lookup_pending {
    trigger: size or vendor changed
    ui: show subtle loading indicator next to stock feedback
    allowed_actions: [editFields]
  }

  @submitting {
    trigger: tap #submit_btn
    ui: disable all fields, show spinner in button
    allowed_actions: []
  }

  @submit_error {
    trigger: api.failure SubmitAdjustment
    ui: show #error_banner, re-enable form
    allowed_actions: [editFields, resubmit]
  }

  @success {
    trigger: api.success SubmitAdjustment
    ui: show success toast, navigate back
    allowed_actions: []
  }

  @load_error {
    trigger: api.failure loadLookups
    ui: show error with retry
    allowed_actions: [retry]
  }
}

VALIDATION {
  VAL-ADJ-01: !$adj_size_category_id.exists => "Size category is required"
  VAL-ADJ-02: !$adj_vendor_id.exists => "Vendor is required"
  VAL-ADJ-03: !$adj_quantity_delta.exists => "Quantity is required"
  VAL-ADJ-04: $adj_quantity_delta == 0 => "Quantity cannot be zero"
  VAL-ADJ-05: !$adj_reason_code.exists => "Reason is required"
  VAL-ADJ-06: !$adj_delta_valid_direction => "This reason requires a {sign} quantity"
}

BUSINESS_RULES {
  BR-ADJ-01: OPENING_BALANCE, RESTOCK, and FOUND reasons require positive delta only.
  BR-ADJ-02: DAMAGE_LOSS reason requires negative delta only.
  BR-ADJ-03: CORRECTION reason allows either positive or negative delta.
  BR-ADJ-04: Zero delta is rejected for all reason codes.
  BR-ADJ-05: Current stock level shown in real-time when size and vendor are selected.
  BR-ADJ-06: Negative stock warning shown but does not block submission (overdraft allowed for corrections).
  BR-ADJ-07: Every adjustment creates an immutable movement history entry.
  BR-ADJ-08: Adjustment requires idempotency key.
  BR-ADJ-09: Outlet must be ACTIVE.
}

FLOW {
  on screen.view do loadLookups()

  on change #size_select do lookupCurrentStock()

  on change #vendor_select do lookupCurrentStock()

  on tap #submit_btn when $form_valid do submitAdjustment()
}

ACTIONS {
  loadLookups() {
    set @loading
    $is_loading := true
    $error_msg := null

    parallel {
      sizes_response = await GET /catalog/sizes
      vendors_response = await GET /catalog/vendors { params: { status: "ACTIVE" } }
    }

    $is_loading := false

    if sizes_response.status == 200: $available_sizes := sizes_response.data.sizes
    if vendors_response.status == 200: $available_vendors := vendors_response.data.vendors

    applyPrefixIfPresent()
    set @loaded
    emit stock_adjustment_viewed { outlet_id: $outlet_id }

    if $current_has_data: lookupCurrentStock()
  }

  applyPrefixIfPresent() {
    if $prefill_size.exists: {
      $adj_size_category_id := findSizeIdByCode($available_sizes, $prefill_size)
    }
    if $prefill_vendor_id.exists: {
      $adj_vendor_id := $prefill_vendor_id
    }
    if $prefill_condition.exists: {
      $adj_condition_state := $prefill_condition
    }
  }

  lookupCurrentStock() {
    if !$current_has_data: return
    set @lookup_pending
    $is_lookup_pending := true

    response = await GET /outlets/{outlet_id}/inventory/lots {
      params: {
        size_category_id: $adj_size_category_id,
        vendor_id: $adj_vendor_id,
        condition_state: $adj_condition_state
      }
    }

    $is_lookup_pending := false

    match response.status:
      200 => {
        if count(response.data.lots) > 0: {
          $current_on_hand := response.data.lots[0].quantity_on_hand
        } else: {
          $current_on_hand := 0
        }
        recompute $would_be_negative
      }
      else => {
        $current_on_hand := null
      }
  }

  submitAdjustment() {
    if !$form_valid: return

    set @submitting
    $is_submitting := true
    $submit_error_msg := null

    $idempotency_key := generateIdempotencyKey($outlet_id, now(), "adjustment")

    response = await POST /outlets/{outlet_id}/inventory/adjustments {
      body: {
        size_category_id: $adj_size_category_id,
        vendor_id: $adj_vendor_id,
        condition_state: $adj_condition_state,
        quantity_delta: $adj_quantity_delta,
        reason_code: $adj_reason_code,
        reason_note: $adj_reason_note?
      }
      headers: {
        Idempotency-Key: $idempotency_key
      }
    }

    $is_submitting := false

    match response.status:
      201 => {
        emit stock_adjustment_submitted {
          outlet_id: $outlet_id,
          size_code: selected_size_code,
          vendor_name: selected_vendor_name,
          quantity_delta: $adj_quantity_delta,
          reason_code: $adj_reason_code
        }
        show toast copy.adjust.success
        nav back
      }
      409 when response.code == INVENTORY_INSUFFICIENT => {
        $submit_error_msg := "Adjustment would result in negative stock for this lot."
        set @submit_error
      }
      409 when response.code == BUSINESS_RULE_VIOLATION => {
        $submit_error_msg := "Adjustment violates business rules. Review reason code and quantity."
        set @submit_error
      }
      403 => {
        $submit_error_msg := "Your outlet is not active."
        set @submit_error
      }
      else => {
        $submit_error_msg := copy.common.error.generic
        set @submit_error
      }
  }
}

API {
  GetSizes {
    request: GET /catalog/sizes
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        sizes: Array({
          id: ID
          code: String
          label: String
          weight_kg: Integer
        })
      }
    }
    errors: {
      401: unauthorized
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: timed(600)
  }

  GetActiveVendors {
    request: GET /catalog/vendors
    params: {
      status: "ACTIVE"
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        vendors: Array({
          id: ID
          name: String
        })
      }
    }
    errors: {
      401: unauthorized
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: timed(600)
  }

  LookupCurrentStock {
    request: GET /outlets/:outlet_id/inventory/lots
    params: {
      outlet_id!: ID
      size_category_id: ID
      vendor_id: ID
      condition_state: Enum(FULL, EMPTY)
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        lots: Array({
          quantity_on_hand: Integer
        })
      }
    }
    timeout_ms: 5000
    retry: exponential_backoff(1)
    cache: no_store
  }

  SubmitAdjustment {
    request: POST /outlets/:outlet_id/inventory/adjustments
    body: {
      size_category_id: ID
      vendor_id: ID
      condition_state: Enum(FULL, EMPTY)
      quantity_delta: Integer
      reason_code: Enum(OPENING_BALANCE, RESTOCK, DAMAGE_LOSS, FOUND, CORRECTION)
      reason_note?: String
    }
    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }
    success 201: {
      data: {
        adjustment_id: ID
        lot_id: ID
        new_quantity_on_hand: Integer
      }
    }
    errors: {
      400: invalid_request
      403: outlet_not_active
      409: [INVENTORY_INSUFFICIENT, BUSINESS_RULE_VIOLATION]
      500: server_error
    }
    timeout_ms: 15000
    retry: none
    cache: no_store
  }
}

NAVIGATION {
  on submitAdjustment.success -> back {
    destination: previous_screen (StockLevels)
    show_toast: copy.adjust.success
  }

  back_behavior {
    default: previous_screen
    when form_dirty: show discard confirmation dialog
  }
}

ANALYTICS {
  stock_adjustment_viewed {
    trigger: screen.view
    props: { outlet_id: $outlet_id, has_prefill: $prefill_size.exists }
  }

  stock_adjustment_submitted {
    trigger: SubmitAdjustment returns 201
    props: {
      outlet_id: $outlet_id,
      reason_code: $adj_reason_code,
      quantity_delta: $adj_quantity_delta
    }
  }

  stock_adjustment_failed {
    trigger: SubmitAdjustment returns error
    props: { error_code: response.code, reason_code: $adj_reason_code }
  }
}

A11Y {
  screen_title: copy.adjust.title

  focus_order: [
    #title,
    #size_select,
    #vendor_select,
    #condition_toggle,
    #delta_input,
    #reason_select,
    #note_input,
    #submit_btn
  ]

  screen_reader {
    #size_select: "Cylinder size, currently {selected size or none}"
    #vendor_select: "Vendor or brand, currently {selected vendor or none}"
    #condition_toggle: "Condition, full or empty"
    #delta_input: "Quantity change, enter a positive or negative number"
    #reason_select: "Reason for adjustment, {selected reason or none}"
    #sign_hint: announce when "This reason requires a {sign} quantity"
    #negative_warning: announce_when_visible
    #submit_btn: "Save Adjustment button"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    delta_input_return: next #note_input
    note_input_return: dismiss_keyboard
  }
}

ERRORS {
  ERR-ADJ-409-INVENTORY {
    when: SubmitAdjustment returns INVENTORY_INSUFFICIENT
    ui: show #error_banner
    recovery: adjust quantity upward or change lot
  }

  ERR-ADJ-409-BUSINESS {
    when: SubmitAdjustment returns BUSINESS_RULE_VIOLATION
    ui: show #error_banner
    recovery: review reason code and quantity sign
  }

  ERR-ADJ-403 {
    when: SubmitAdjustment returns 403
    ui: show outlet not active error
    recovery: navigate to outlet detail
  }

  ERR-ADJ-NETWORK {
    when: network unavailable during submit
    ui: show connectivity error
    recovery: resubmit with same idempotency key
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator opens stock adjustment form
    Then size, vendor, condition (default FULL), quantity delta, reason, and note fields are displayed

  AC-02:
    Given prefill params provided (from stock levels tap)
    Then size, vendor, and condition are pre-filled

  AC-03:
    Given user selects size and vendor
    Then current stock level is fetched and displayed as "Current stock: {on_hand}"

  AC-04:
    Given reason OPENING_BALANCE, RESTOCK, or FOUND selected
    Then only positive quantity deltas are accepted; negative or zero shows direction warning

  AC-05:
    Given reason DAMAGE_LOSS selected
    Then only negative quantity deltas are accepted; positive shows direction warning

  AC-06:
    Given reason CORRECTION selected
    Then both positive and negative deltas are accepted

  AC-07:
    Given quantity delta of 0 on any reason
    Then validation shows "Quantity cannot be zero" and submit is disabled

  AC-08:
    Given valid form
    When user taps "Save Adjustment"
    Then POST /outlets/:id/inventory/adjustments is called with Idempotency-Key

  AC-09:
    Given adjustment succeeds (201)
    Then success toast "Stock adjusted successfully." and navigate back to StockLevels

  AC-10:
    Given delta would make stock negative
    Then warning "Adjustment would result in negative stock" is shown (but submission not blocked)

  AC-11:
    Given outlet is not ACTIVE
    Then submit returns 403 and error banner is shown
}
