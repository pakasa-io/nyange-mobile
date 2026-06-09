// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN StockAdjustment v1

META {
  feature: Inventory
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator records a stock adjustment (opening balance, restock, correction,
  damage/loss, or found). Calls POST /v1/outlets/:id/inventory/adjustments.
  Sign of quantity_delta is enforced per reason code.
}

SCOPE {
  in:
    - Size category selector (4 fixed sizes)
    - Vendor selector (ACTIVE only)
    - Condition selector (FULL/EMPTY)
    - Quantity delta input (enforces sign per reason code)
    - Reason code selector
    - Optional reason note
    - Real-time current stock display for context

  out:
    - Bulk adjustments (one at a time)
    - Adjustments when outlet not ACTIVE
}

ROUTE {
  path: /inventory/adjust
  type: screen
  auth: required
  params: {
    outlet_id!: ID
    prefill_lot?: InventoryLot   // optional prefill from lot row
  }
}

ACTORS {
  primary: Outlet Operator
  systems: [InventoryAPI, CatalogAPI, AnalyticsService]
}

ENTRY {
  - from: InventoryStockLevels via Adjust Stock button
}

EXIT {
  - to: InventoryStockLevels on success (pop)
}

MODEL {
  $outlet_id!: ID
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"

  $size_category_id?: ID
  $vendor_id?: ID
  $condition_state: Enum(FULL, EMPTY) := "FULL"
  $quantity_delta: Integer := 0
  $reason_code?: Enum(OPENING_BALANCE, RESTOCK, CORRECTION, DAMAGE_LOSS, FOUND)
  $reason_note?: String

  $sizes: Array(CylinderSizeCategory) := []
  $vendors: Array(Vendor) := []
  $current_lot?: InventoryLot  // loaded after size+vendor+condition selected

  $error_msg?: String
  $is_loading: Boolean := false
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  // Sign enforcement per reason code
  $positive_reasons ==> ["OPENING_BALANCE", "RESTOCK", "FOUND"]
  $negative_reasons ==> ["DAMAGE_LOSS"]
  $sign_valid ==> (
    ($reason_code in $positive_reasons && $quantity_delta > 0) ||
    ($reason_code == "CORRECTION" && $quantity_delta != 0) ||
    ($reason_code in $negative_reasons && $quantity_delta < 0)
  )
  $sign_error_msg ==> (
    $reason_code in $positive_reasons ? "This reason requires a positive quantity." :
    $reason_code == "DAMAGE_LOSS" ? "Damage/Loss requires a negative quantity." : ""
  )
  $form_valid ==> $size_category_id.exists && $vendor_id.exists && $reason_code.exists && $quantity_delta != 0 && $sign_valid
  $can_submit ==> $outlet_is_active && $form_valid && !$is_submitting && !$is_offline
}

DATA {
  source: mixed
  read:
    - route_param: outlet_id
    - route_param: prefill_lot?
    - local: size categories (cached from app start)
    - remote: GET /v1/catalog/vendors (ACTIVE)
        cache: stale_while_revalidate ttl:600
  write:
    - analytics: adjustment events
}

COPY {
  adjustment.title: "Adjust Stock"
  adjustment.size_label: "Size Category"
  adjustment.vendor_label: "Vendor"
  adjustment.condition_label: "Condition"
  adjustment.delta_label: "Quantity Adjustment"
  adjustment.delta_hint: "Enter positive to add, negative to subtract"
  adjustment.reason_label: "Reason"
  adjustment.note_label: "Note (optional)"
  adjustment.current_stock: "Current: {on_hand} on hand, {available} available"
  adjustment.submit: "Apply Adjustment"
  adjustment.error.insufficient: "Adjustment would result in negative stock."
  adjustment.error.sign: "Quantity sign does not match reason code."
  adjustment.error.zero: "Quantity must not be zero."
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
    children: [#adj_title, #outlet_banner, #size_select, #vendor_select, #condition_toggle, #current_stock_banner, #delta_input, #reason_select, #note_input, #sign_error_banner, #error_section]
  }

  #adj_title: Txt { in: #form_content text: copy.adjustment.title style: heading_lg }

  #outlet_banner: Banner { in: #form_content type: warning text: copy.common.outlet_not_active.adjust visible_when: !$outlet_is_active }

  #size_select: Select {
    in: #form_content
    label: copy.adjustment.size_label
    bind: $size_category_id
    options: $sizes
    size: w:fill h:lg
    on_change: loadCurrentLot()
    a11y: "Size category selector"
  }

  #vendor_select: Select {
    in: #form_content
    label: copy.adjustment.vendor_label
    bind: $vendor_id
    options: $vendors.filter(v => v.status == "ACTIVE")
    size: w:fill h:lg
    on_change: loadCurrentLot()
    a11y: "Vendor selector"
  }

  #condition_toggle: HStack {
    in: #form_content
    gap: md
    children: [#cond_full_btn, #cond_empty_btn]
  }
  #cond_full_btn: Btn { in: #condition_toggle text: "Full" size: w:fill h:md on_tap: { $condition_state := "FULL"; loadCurrentLot() } }
  #cond_empty_btn: Btn { in: #condition_toggle text: "Empty" size: w:fill h:md on_tap: { $condition_state := "EMPTY"; loadCurrentLot() } }

  #current_stock_banner: Banner {
    in: #form_content
    type: info
    text: copy.adjustment.current_stock { on_hand: $current_lot.quantity_on_hand, available: $current_lot.quantity_available }
    visible_when: $current_lot.exists
    size: w:fill h:hug
  }

  #delta_input: Input {
    in: #form_content
    label: copy.adjustment.delta_label
    placeholder: copy.adjustment.delta_hint
    bind: $quantity_delta
    keyboard: number
    size: w:fill h:lg
    on_blur: validate $quantity_delta
    a11y: "Quantity adjustment, positive to add, negative to subtract"
  }

  #reason_select: Select {
    in: #form_content
    label: copy.adjustment.reason_label
    bind: $reason_code
    options: [
      { value: "OPENING_BALANCE", label: copy.common.reason_code.opening_balance },
      { value: "RESTOCK", label: copy.common.reason_code.restock },
      { value: "CORRECTION", label: copy.common.reason_code.correction },
      { value: "DAMAGE_LOSS", label: copy.common.reason_code.damage_loss },
      { value: "FOUND", label: copy.common.reason_code.found }
    ]
    size: w:fill h:lg
    a11y: "Reason code for adjustment"
  }

  #note_input: TextArea {
    in: #form_content
    label: copy.adjustment.note_label
    bind: $reason_note
    size: w:fill h:hug
    maxlength: 500
    validation: none
  }

  #sign_error_banner: Banner {
    in: #form_content
    type: warning
    text: $sign_error_msg
    visible_when: $reason_code.exists && $quantity_delta != 0 && !$sign_valid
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
    text: copy.adjustment.submit
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_submitting
    on_tap: submitAdjustment()
    a11y: "Apply stock adjustment"
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadCatalog.succeeded }
  @submitting { trigger: submitAdjustment.started }
  @success { trigger: submitAdjustment.succeeded }
  @error { trigger: submitAdjustment.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loaded + tap #submit_btn when $can_submit -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @loaded
}

LIFECYCLE {
  on screen.appear do { loadCatalog(); prefillFromLot() }
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #error_section { enter: slide_down(sm) reduced_motion: instant }
}

VALIDATION {
  VAL-01: $size_category_id.empty => "Select a size category"
  VAL-02: $vendor_id.empty => "Select a vendor"
  VAL-03: $reason_code.empty => "Select a reason"
  VAL-04: $quantity_delta == 0 => copy.adjustment.error.zero
  VAL-05: !$sign_valid => $sign_error_msg
}

BUSINESS_RULES {
  BR-01: Outlet must be ACTIVE — show banner and disable submit if not.
  BR-02: Sign enforcement: OPENING_BALANCE/RESTOCK/FOUND → positive only; DAMAGE_LOSS → negative only; CORRECTION → either.
  BR-03: Cannot produce negative on_hand. Cannot make available < reserved for FULL lots.
  BR-04: Zero delta is rejected by server (and client validates).
  BR-05: Idempotency-Key required.
  BR-06: No offline mutations.
}

ACTIONS {
  loadCatalog() {
    set @loading
    sizesResp = await CatalogAPI.listSizes()
    vendorsResp = await CatalogAPI.listVendors({ limit: 100 })
    if sizesResp.status == 200 && vendorsResp.status == 200:
      $sizes := sizesResp.body.data
      $vendors := vendorsResp.body.data.items
      set @loaded
    else: set @error
  }

  prefillFromLot() {
    if $prefill_lot.exists:
      $size_category_id := $prefill_lot.size_category_id
      $vendor_id := $prefill_lot.vendor_id
      $condition_state := $prefill_lot.condition_state
      loadCurrentLot()
  }

  loadCurrentLot() {
    if !$size_category_id.exists || !$vendor_id.exists: return
    // Find matching lot from inventory cache
    $current_lot := inventory.findLot($outlet_id, $size_category_id, $vendor_id, $condition_state)
  }

  submitAdjustment() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("adjust_" + $outlet_id + "_" + $size_category_id + "_" + $vendor_id)
    $is_submitting := true
    $error_msg := null
    set @submitting

    emit adjustment_submitted { outlet_id: $outlet_id, delta: $quantity_delta, reason: $reason_code }

    response = await InventoryAPI.createAdjustment($outlet_id, {
      size_category_id: $size_category_id,
      vendor_id: $vendor_id,
      condition_state: $condition_state,
      quantity_delta: $quantity_delta,
      reason_code: $reason_code,
      reason_note: $reason_note,
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit adjustment_recorded { outlet_id: $outlet_id }
        set @success
        nav_back()  // returns to InventoryStockLevels
      }
      409 OUTLET_NOT_ACTIVE => { $outlet_status := "SUSPENDED" }
      422 INVENTORY_INSUFFICIENT => { $error_msg := copy.adjustment.error.insufficient }
      422 BUSINESS_RULE_VIOLATION => { $error_msg := copy.common.error.generic }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do { loadCatalog(); prefillFromLot() }
  on select.change #size_select do loadCurrentLot()
  on select.change #vendor_select do loadCurrentLot()
  on tap #cond_full_btn do { $condition_state := "FULL"; loadCurrentLot() }
  on tap #cond_empty_btn do { $condition_state := "EMPTY"; loadCurrentLot() }
  on tap #submit_btn when $can_submit do submitAdjustment()
}

API {
  InventoryAPI.createAdjustment {
    request: POST /v1/outlets/:outlet_id/inventory/adjustments
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {
      size_category_id: ID, vendor_id: ID, condition_state: String,
      quantity_delta: Integer, reason_code: String, reason_note: String|null
    }
    success 200: {}
    errors: {
      401: session_expired          // handled: globally
      409: outlet_not_active        // handled: ERR-409
      422: inventory_insufficient   // handled: ERR-422
      422: business_rule_violation  // handled: ERR-422
      500: server_error             // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on adjustment.success -> InventoryStockLevels { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  adjustment_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  adjustment_submitted { trigger: tap #submit_btn; props: { reason: $reason_code, delta: $quantity_delta } }
  adjustment_recorded { trigger: createAdjustment.success; props: { outlet_id: $outlet_id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Adjust Stock"
  focus_order: [#size_select, #vendor_select, #condition_toggle, #delta_input, #reason_select, #note_input, #submit_btn]
  screen_reader {
    #sign_error_banner: announce_when_visible
    #current_stock_banner: "Current stock: {on_hand} on hand, {available} available"
    #submit_btn: "Apply stock adjustment"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: OUTLET_NOT_ACTIVE; ui: show outlet banner; recovery: contact admin }
  ERR-422 { when: INVENTORY_INSUFFICIENT; ui: show copy.adjustment.error.insufficient; recovery: reduce delta }
  ERR-OFFLINE { when: $is_offline; ui: disable submit; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given form opened
    Then all selectors empty and Submit disabled

  AC-02:
    Given RESTOCK reason selected with negative delta
    Then sign error banner shown and Submit disabled

  AC-03:
    Given DAMAGE_LOSS reason with negative delta and all fields valid
    Then Submit enabled

  AC-04:
    Given valid submission
    Then POST .../adjustments called with Idempotency-Key
    And user returned to InventoryStockLevels

  AC-05:
    Given INVENTORY_INSUFFICIENT (422)
    Then stock error shown

  AC-06:
    Given outlet is SUSPENDED
    Then banner shown and Submit disabled

  AC-07:
    Given prefill_lot route param provided
    Then size, vendor, and condition are pre-selected
