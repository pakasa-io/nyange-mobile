// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#swap_item
// @import shared.models.ssdl.md#idempotency_key
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN WalkInSale v1

META {
  feature: Sales
  owner: Commerce Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator records an in-person walk-in cylinder sale. Selects products,
  quantities, returned empty vendor per line (swap), and cash received.
  Calls POST /v1/outlets/:id/walk-in-sales. Atomically creates WalkInSale,
  CashReceipt, CashLedgerEntry, and InventoryMovements.
}

SCOPE {
  in:
    - Product selector (ACTIVE only)
    - Quantity inputs
    - Swap entry per line (returned vendor, returned quantity = issued)
    - Cash received input (must equal server-derived total)
    - Outlet ACTIVE guard

  out:
    - Price overrides (not in MVP)
    - Multiple payment methods (COD walk-in only)
    - Customer info collection
}

ROUTE {
  path: /sales/walk-in
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: Outlet Operator
  systems: [WalkInSalesAPI, CatalogAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard or Inventory tab
}

EXIT {
  - to: WalkInSaleConfirmation on success (replace_stack: true)
}

MODEL {
  $outlet_id!: ID
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"

  $sale_lines: Array(SaleLine) := []
  // SaleLine = { product_id: ID, product_name: String, vendor_name: String,
  //              size_code: String, unit_price_minor: Integer, currency: String,
  //              quantity: Integer, returned_vendor_id?: ID, returned_quantity: Integer }

  $cash_received_minor: Integer := 0
  $error_msg?: String
  $is_loading: Boolean := false
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String
  $products: Array(Product) := []
  $vendors: Array(Vendor) := []

  $display_total ==> sum($sale_lines.map(l => l.unit_price_minor * l.quantity))
  $total_display ==> formatMoney($display_total, $sale_lines[0].currency ?? "")
  $cash_matches_total ==> $cash_received_minor == $display_total
  $all_swaps_valid ==> $sale_lines.all(l => l.returned_vendor_id.exists && l.returned_quantity == l.quantity)
  $has_lines ==> $sale_lines.count > 0
  $can_submit ==> $outlet_is_active && $has_lines && $cash_matches_total && $all_swaps_valid && !$is_submitting && !$is_offline
}

DATA {
  source: mixed
  read:
    - route_param: outlet_id
    - remote: GET /v1/catalog/products (ACTIVE only)
        cache: stale_while_revalidate ttl:300
    - remote: GET /v1/catalog/vendors (ACTIVE only)
        cache: stale_while_revalidate ttl:600
  write:
    - analytics: walk-in sale events
}

COPY {
  walk_in.title: "New Walk-In Sale"
  walk_in.section_items: "Items"
  walk_in.add_product: "Add Product"
  walk_in.section_swap: "Returned Empty Cylinders"
  walk_in.section_cash: "Cash Payment"
  walk_in.cash_label: "Cash Received"
  walk_in.cash_hint: "Must equal total: {total}"
  walk_in.total: "Total"
  walk_in.submit: "Record Sale"
  walk_in.remove_line: "Remove"
  walk_in.returned_vendor: "Returned Vendor"
  walk_in.error.insufficient_stock: "Insufficient stock for selected quantity."
  walk_in.error.catalog_not_sellable: "A selected product is no longer available."
  walk_in.error.swap_size: "Returned cylinder size must match issued size."
  walk_in.error.cash_mismatch: "Cash received must equal the total amount."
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
    children: [#walk_in_title, #outlet_banner, #items_section, #swap_section, #cash_section, #error_section]
  }

  #walk_in_title: Txt { in: #form_content text: copy.walk_in.title style: heading_lg }

  #outlet_banner: Banner {
    in: #form_content
    type: warning
    text: copy.common.outlet_not_active.sale
    visible_when: !$outlet_is_active
  }

  #items_section: VStack {
    in: #form_content
    pos: below(#walk_in_title, lg)
    gap: md
    children: [#items_label, #sale_lines_list, #add_product_btn]
  }
  #items_label: Txt { in: #items_section text: copy.walk_in.section_items style: heading_sm }

  #sale_lines_list: VStack { in: #items_section gap: md }

  #sale_line: Card {
    repeat_for: $sale_lines as $line
    in: #sale_lines_list
    pad: md
    gap: sm
    children: [#line_name, #line_qty_row, #line_price, #line_remove_btn]
  }
  #line_name: Txt { in: #sale_line text: $line.product_name + " · " + $line.vendor_name + " · " + $line.size_code style: body_lg }
  #line_qty_row: HStack { in: #sale_line align: main:space_between cross:center children: [#line_qty_label, #line_qty_stepper] }
  #line_qty_label: Txt { in: #line_qty_row text: "Qty" style: label_md }
  #line_qty_stepper: Stepper { in: #line_qty_row bind: $line.quantity min: 1 max: 99 on_change: updateLineQty($line) a11y: "Quantity for " + $line.product_name }
  #line_price: Txt { in: #sale_line text: formatMoney($line.unit_price_minor * $line.quantity, $line.currency) style: label_md }
  #line_remove_btn: Btn { in: #sale_line text: copy.walk_in.remove_line size: w:hug h:sm style: label_sm on_tap: removeLine($line) }

  #add_product_btn: Btn {
    in: #items_section
    text: copy.walk_in.add_product
    size: w:fill h:lg
    style: label_lg
    enabled_when: $outlet_is_active
    on_tap: showProductSelector()
  }

  #swap_section: VStack {
    in: #form_content
    pos: below(#items_section, lg)
    gap: md
    visible_when: $has_lines
    children: [#swap_label, #swap_lines]
  }
  #swap_label: Txt { in: #swap_section text: copy.walk_in.section_swap style: heading_sm }
  #swap_lines: VStack { in: #swap_section gap: md }

  #swap_line_card: Card {
    repeat_for: $sale_lines as $line
    in: #swap_lines
    pad: md
    gap: sm
    children: [#sl_issued, #sl_returned]
  }
  #sl_issued: Txt { in: #swap_line_card text: $line.product_name + " × " + $line.quantity + " (Full)" style: body_md }
  #sl_returned: Select {
    in: #swap_line_card
    label: copy.walk_in.returned_vendor
    bind: $line.returned_vendor_id
    options: $vendors.filter(v => v.status == "ACTIVE")
    placeholder: "Select returned vendor"
    size: w:fill h:lg
    a11y: "Returned vendor for " + $line.product_name
  }

  #cash_section: VStack {
    in: #form_content
    pos: below(#swap_section, lg)
    gap: md
    visible_when: $has_lines
    children: [#cash_label, #total_row, #cash_input]
  }
  #cash_label: Txt { in: #cash_section text: copy.walk_in.section_cash style: heading_sm }
  #total_row: HStack { in: #cash_section align: main:space_between children: [#total_label, #total_value] }
  #total_label: Txt { in: #total_row text: copy.walk_in.total style: label_md }
  #total_value: Txt { in: #total_row text: $total_display style: heading_sm }

  #cash_input: Input {
    in: #cash_section
    label: copy.walk_in.cash_label
    placeholder: copy.walk_in.cash_hint { total: $total_display }
    bind: $cash_received_minor
    keyboard: number
    size: w:fill h:lg
    on_blur: validate $cash_received_minor
    a11y: "Cash received amount, must equal total"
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
    text: copy.walk_in.submit
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_submitting
    on_tap: submitSale()
    a11y: "Record sale"
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadCatalog.succeeded }
  @submitting { trigger: submitSale.started }
  @success { trigger: submitSale.succeeded }
  @error { trigger: submitSale.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loaded + tap #submit_btn when $can_submit -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @loaded
}

LIFECYCLE {
  on screen.appear do { loadCatalog(); loadVendors() }
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #error_section { enter: slide_down(sm) reduced_motion: instant }
}

VALIDATION {
  VAL-01: $has_lines == false => "Add at least one product"
  VAL-02: !$all_swaps_valid => "Select returned vendor for each product line"
  VAL-03: !$cash_matches_total => copy.walk_in.error.cash_mismatch
}

BUSINESS_RULES {
  BR-01: Outlet must be ACTIVE — show banner and disable submit if not.
  BR-02: Only ACTIVE products selectable.
  BR-03: Swap required per product line: returned_quantity must equal issued (quantity).
  BR-04: Cash received must equal server-computed total (client displays running total for guidance).
  BR-05: Server derives final total — client display is estimation only.
  BR-06: Idempotency-Key required.
  BR-07: INVENTORY_INSUFFICIENT (422) → show per-affected-line error.
  BR-08: No offline mutations.
  BR-09: WalkInSale receipt is automatically WALKIN_CASH_IN — no separate cash report needed.
}

ACTIONS {
  loadCatalog() {
    set @loading
    response = await CatalogAPI.listProducts({ limit: 100 })
    if response.status == 200: $products := response.body.data.items; set @loaded
    else: $error_msg := copy.common.error.generic; set @error
  }

  loadVendors() {
    response = await CatalogAPI.listVendors({ limit: 100 })
    if response.status == 200: $vendors := response.body.data.items
  }

  showProductSelector() {
    // Navigate to CatalogProductList in walkin_sale context
    nav CatalogProductList { context: "walkin_sale" }
  }

  addProduct(product: Product, quantity: Integer) {
    $sale_lines := $sale_lines.concat([{
      product_id: product.id,
      product_name: product.name,
      vendor_name: product.vendor_name,
      size_code: product.size_code,
      unit_price_minor: product.active_price.amount_minor,
      currency: product.active_price.currency,
      quantity: quantity,
      returned_vendor_id: null,
      returned_quantity: quantity
    }])
  }

  removeLine(line: SaleLine) {
    $sale_lines := $sale_lines.filter(l => l.product_id != line.product_id)
  }

  updateLineQty(line: SaleLine) {
    // update quantity and returned_quantity in-place
    line.returned_quantity := line.quantity
  }

  submitSale() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("walkin_sale_" + $outlet_id + "_" + timestamp())
    $is_submitting := true
    $error_msg := null
    set @submitting

    emit walkin_sale_submitted { outlet_id: $outlet_id, line_count: $sale_lines.count }

    response = await WalkInSalesAPI.createSale($outlet_id, {
      items: $sale_lines.map(l => ({ product_id: l.product_id, quantity: l.quantity })),
      cash_received_minor: $cash_received_minor,
      swaps: $sale_lines.map(l => ({
        product_id: l.product_id,
        issued_quantity: l.quantity,
        returned_vendor_id: l.returned_vendor_id,
        returned_quantity: l.returned_quantity
      })),
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit walkin_sale_completed { sale_id: response.body.data.id, sale_no: response.body.data.sale_no }
        set @success
        nav WalkInSaleConfirmation { sale: response.body.data, replace_stack: true }
      }
      409 CATALOG_NOT_SELLABLE => { $error_msg := copy.walk_in.error.catalog_not_sellable }
      409 OUTLET_NOT_ACTIVE => { $outlet_status := "SUSPENDED" }
      422 INVENTORY_INSUFFICIENT => { $error_msg := copy.walk_in.error.insufficient_stock }
      422 INVALID_SWAP_SIZE => { $error_msg := copy.walk_in.error.swap_size }
      422 BUSINESS_RULE_VIOLATION => { $error_msg := copy.common.error.generic }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do { loadCatalog(); loadVendors() }
  on tap #add_product_btn when $outlet_is_active do showProductSelector()
  on tap #submit_btn when $can_submit do submitSale()
}

API {
  WalkInSalesAPI.createSale {
    request: POST /v1/outlets/:outlet_id/walk-in-sales
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {
      items: [{ product_id: ID, quantity: Integer }],
      cash_received_minor: Integer,
      swaps: [{ product_id: ID, issued_quantity: Integer, returned_vendor_id: ID, returned_quantity: Integer }]
    }
    success 200: { data: WalkInSale }
    errors: {
      401: session_expired          // handled: globally
      409: catalog_not_sellable     // handled: ERR-409
      409: outlet_not_active        // handled: ERR-409-outlet
      422: inventory_insufficient   // handled: ERR-422
      422: invalid_swap_size        // handled: ERR-422-swap
      422: business_rule_violation  // handled: ERR-422
      500: server_error             // handled: ERR-500
    }
    timeout_ms: 20000
    retry: none
  }
}

NAVIGATION {
  on sale.success -> WalkInSaleConfirmation {
    params: { sale: $created_sale }
    replace_stack: true
  }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  walk_in_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  walkin_sale_submitted { trigger: tap #submit_btn; props: { line_count: $sale_lines.count } }
  walkin_sale_completed { trigger: createSale.success; props: { sale_id: String } }
  walkin_sale_failed { trigger: createSale.failure; props: { error_code: Integer } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "New Walk-In Sale"
  focus_order: [#outlet_banner, #items_section, #swap_section, #cash_input, #submit_btn]
  screen_reader {
    #submit_btn: "Record sale"
    #error_section: announce_when_visible
    #outlet_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: CATALOG_NOT_SELLABLE; ui: show product unavailable error; recovery: remove item }
  ERR-409-outlet { when: OUTLET_NOT_ACTIVE; ui: show outlet banner; recovery: contact admin }
  ERR-422 { when: INVENTORY_INSUFFICIENT; ui: show stock error; recovery: adjust quantities }
  ERR-422-swap { when: INVALID_SWAP_SIZE; ui: show swap error; recovery: verify cylinder sizes }
  ERR-OFFLINE { when: $is_offline; ui: disable submit; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry with same idempotency key }
}

ACCEPTANCE {
  AC-01:
    Given outlet is ACTIVE and products loaded
    Then add product button is enabled

  AC-02:
    Given products added with swap and cash equals total
    Then Submit is enabled

  AC-03:
    Given cash_received ≠ total
    Then Submit is disabled and cash mismatch error shown

  AC-04:
    Given valid submission
    Then POST .../walk-in-sales called with all required fields and Idempotency-Key

  AC-05:
    Given sale recorded successfully
    Then navigate to WalkInSaleConfirmation with replace_stack

  AC-06:
    Given INVENTORY_INSUFFICIENT (422)
    Then stock error shown per affected line

  AC-07:
    Given outlet is SUSPENDED
    Then banner shown and Submit disabled
