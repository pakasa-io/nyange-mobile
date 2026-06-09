# screen.sales.walk-in.ssdl.md — Walk-In Sale Form
#
# Walk-in sale form for outlet operators. Select products, enter
# quantities, enter swap (empty cylinder return) per product line,
# enter cash received (must equal computed total).

SCREEN WalkInSale v1

META {
  feature: Sales / Walk-In
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet operators to record an in-store walk-in sale. Every sale
  line requires a corresponding empty cylinder return (swap). Cash
  received must match the server-computed total.
}

SCOPE {
  in:
    - ACTIVE product selector
    - Quantity per product line
    - Swap line per product: returned vendor, returned quantity (must equal issued)
    - Cash received input (must equal computed total)
    - Running total display
    - Validation: cash matches total, all swaps complete, non-zero quantities
    - Loading, submitting, error states

  out:
    - Online orders
    - Delivery task creation
    - Payment methods other than cash
    - Discounts or promotions
}

ROUTE {
  path: /sales/walk-in/new
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: OutletOperator (active outlet only)
  secondary: CatalogService, SalesService, InventoryService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (inventory tab -> "New Sale" action)
  - from: WalkInSaleConfirmation (after successful sale -> "New Sale")
  - from: WalkInSaleHistory (tap on sale row)
}

EXIT {
  - to: WalkInSaleConfirmation
    when: POST /outlets/:id/walk-in-sales returns success

  - to: TabShell
    when: cancel or back
}

MODEL {
  $outlet_id!: ID
  $sale_currency: String := "KES"

  $sale_lines: Array(SaleLine) := []
  $available_products: Array(ProductOption) := []

  $cash_received_minor?: Integer

  $server_total_minor: Integer ==> sum($sale_lines, line_total_minor)
  $total_display ==> formatMoney($server_total_minor, $sale_currency)
  $cash_received_display ==> formatMoney($cash_received_minor, $sale_currency)

  $cash_matches_total ==> $cash_received_minor.exists && $cash_received_minor == $server_total_minor
  $has_sale_lines ==> count($sale_lines) >= 1
  $all_swaps_complete ==> all($sale_lines, swap_line_is_complete)
  $all_quantities_positive ==> all($sale_lines, quantity > 0)
  $form_valid ==> $has_sale_lines && $all_swaps_complete && $cash_matches_total && $all_quantities_positive

  $is_loading: Boolean := true
  $is_submitting: Boolean := false
  $error_msg?: String
}

STRUCT SaleLine {
  $line_index: Integer
  $product_id?: ID
  $product_name: String
  $vendor_name: String
  $size_code: String
  $unit_price_minor: Integer
  $quantity: Integer := 1
  $line_total_minor ==> $unit_price_minor * $quantity
  $returned_vendor_id?: ID
  $returned_quantity: Integer := 0
  $swap_complete ==> $returned_vendor_id.exists && $returned_quantity == $quantity
}

STRUCT ProductOption {
  $product_id: ID
  $product_name: String
  $vendor_id: ID
  $vendor_name: String
  $size_code: String
  $unit_price_minor: Integer
  $unit_price_display ==> formatMoney($unit_price_minor, $sale_currency)
}

COPY {
  sale.title: copy.sale.title
  sale.product_select: copy.sale.product_select
  sale.quantity: copy.sale.quantity
  sale.cash_received: copy.sale.cash_received
  sale.cash_must_match: copy.sale.cash_must_match
  sale.swap_title: copy.sale.swap_title
  sale.submit: copy.sale.submit
  sale.submitting: "Recording sale…"
  sale.add_line: "Add Product"
  sale.remove_line: "Remove"
  sale.swap_vendor_label: "Returned Brand"
  sale.swap_quantity_label: "Returned"
  sale.swap_incomplete: "Complete swap details"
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
    children: [#header, #error_banner, #body, #footer]
  }

  #header: VStack {
    in: #content
    gap: xs
    children {
      #title: Txt {
        text: copy.sale.title
        size: xl
      }
    }
  }

  #error_banner: Banner {
    in: #content
    pos: below(#header, md)
    text: $error_msg?
    visible_when: $error_msg.exists
    size: w:fill h:hug
    pad: sm
  }

  #body: VStack {
    in: #content
    pos: below(#error_banner, md)
    gap: md
    align: stretch
    children: [#sale_lines_container, #add_line_btn, #swap_section, #cash_section, #total_section]
  }

  #sale_lines_container: VStack {
    in: #body
    gap: sm
    data: $sale_lines
    item: #sale_line_card
  }

  #sale_line_card: Card {
    repeat_for: $sale_lines as $line, $line.line_index as $idx
    size: w:fill h:hug
    pad: md
    gap: sm
    children {
      #line_header: HStack {
        align: main:space_between cross:center
        children {
          #line_title: Txt {
            text: "Line {idx + 1}"
            size: sm
          }
          #remove_line_btn: IconBtn {
            icon: "close"
            size: sm
            on_tap: removeSaleLine($idx)
          }
        }
      }

      #line_product_row: HStack {
        gap: sm
        align: main:start cross:center
        children {
          #product_select: Select {
            label: copy.sale.product_select
            bind: $line.product_id
            options: $available_products
            option_label: "{product_name} ({vendor_name} {size_code}) — {unit_price_display}"
            on_change: onProductSelected($idx, selected)
            size: w:fill h:lg
          }
        }
      }

      #line_qty_row: HStack {
        gap: sm
        align: main:start cross:center
        children {
          #quantity_label: Txt {
            text: copy.sale.quantity
            size: sm
          }
          #quantity_stepper: Stepper {
            bind: $line.quantity
            min: 1
            max: 999
            on_change: recompute $line.line_total_minor; recompute $server_total_minor
          }
          #line_total_display: Txt {
            text: formatMoney($line.line_total_minor, $sale_currency)
            size: md
            pos: parent.right
          }
        }
      }

      #line_swap_row: HStack {
        gap: sm
        align: main:start cross:center
        children {
          #swap_vendor_select: Select {
            label: copy.sale.swap_vendor_label
            bind: $line.returned_vendor_id
            options: $available_vendors
            option_label: "{vendor_name}"
            size: w:fill h:hug
            visible_when: $line.quantity > 0
          }
          #swap_quantity_txt: Txt {
            text: "x{line.quantity}"
            size: sm
            visible_when: $line.quantity > 0
          }
        }
      }

      #swap_incomplete_hint: Txt {
        text: copy.sale.swap_incomplete
        size: xxs
        visible_when: !$line.swap_complete
      }
    }
  }

  #add_line_btn: Btn {
    in: #body
    text: copy.sale.add_line
    size: w:fill h:md
    enabled_when: !$is_submitting
    on_tap: addSaleLine()
  }

  #swap_section: VStack {
    in: #body
    visible_when: $has_sale_lines
    gap: xs
    children {
      #swap_section_header: Txt {
        text: copy.sale.swap_title
        size: md
      }
      #swap_summary_text: Txt {
        text: format("Issue: {available_products_summary}")
        size: sm
      }
    }
  }

  #cash_section: VStack {
    in: #body
    visible_when: $has_sale_lines
    gap: xs
    children {
      #cash_header: Txt {
        text: copy.sale.cash_received
        size: md
      }
      #cash_input: Input {
        bind: $cash_received_minor
        label: copy.sale.cash_received
        keyboard: number_pad
        size: w:fill h:lg
        on_change: recompute $cash_matches_total
      }
      #cash_hint: Txt {
        text: copy.sale.cash_must_match
        size: xxs
      }
      #cash_mismatch_warning: Txt {
        text: "Cash received ({cash_received_display}) does not match total ({total_display})"
        size: xs
        visible_when: $cash_received_minor.exists && !$cash_matches_total
      }
    }
  }

  #total_section: VStack {
    in: #body
    pos: below(#cash_section, md)
    gap: xs
    align: end
    visible_when: $has_sale_lines
    children {
      #total_label: Txt {
        text: copy.orders.detail.total
        size: sm
      }
      #running_total: Txt {
        text: $total_display
        size: xl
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
    text: copy.sale.submit
    size: w:fill h:lg
    enabled_when: $form_valid && !$is_submitting
    loading_when: $is_submitting
    on_tap: submitWalkInSale()
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show spinner or skeleton, hide form
    allowed_actions: []
  }

  @loaded {
    trigger: api.success GetActiveProducts
    ui: show form with add line button, hide loading
    allowed_actions: [addLine, editLines, submit]
  }

  @submitting {
    trigger: tap #submit_btn
    ui: disable all inputs, show spinner in submit button
    allowed_actions: []
  }

  @error {
    trigger: api.failure any
    ui: show #error_banner, re-enable form
    allowed_actions: [edit, retry]
  }

  @load_error {
    trigger: api.failure GetActiveProducts
    ui: show error with retry, hide form
    allowed_actions: [retry]
  }
}

VALIDATION {
  VAL-WS-01: count($sale_lines) == 0 && $submit_attempted => "Add at least one product line"
  VAL-WS-02: $line.product_id == null => "Select a product for each line"
  VAL-WS-03: $line.quantity <= 0 => "Quantity must be positive"
  VAL-WS-04: !$line.swap_complete && $submit_attempted => "Complete swap (returned brand) for each line"
  VAL-WS-05: !$cash_matches_total && $submit_attempted => format("Cash received must equal {total_display}")
}

BUSINESS_RULES {
  BR-WS-01: Every sale line must have a corresponding swap line (empty cylinder return).
  BR-WS-02: Swap returned quantity MUST equal issued quantity per line.
  BR-WS-03: Cash received must exactly equal the server-computed total (no over/under allowed).
  BR-WS-04: Total is computed server-side from product prices; client display is informative only.
  BR-WS-05: Only ACTIVE products can be sold (CATALOG_NOT_SELLABLE otherwise).
  BR-WS-06: Outlet must be ACTIVE.
  BR-WS-07: Sale requires idempotency key to prevent double recording.
  BR-WS-08: Money in integer minor units, single currency per sale.
}

FLOW {
  on screen.view do loadProducts()

  on tap #add_line_btn when @loaded do addSaleLine()

  on tap #remove_line_btn do removeSaleLine($idx)

  on tap #submit_btn when $form_valid do submitWalkInSale()
}

ACTIONS {
  loadProducts() {
    set @loading
    $is_loading := true
    $error_msg := null

    response = await GET /catalog/products {
      params: { status: "ACTIVE" }
    }

    $is_loading := false

    match response.status:
      200 => {
        $available_products := response.data.products
        set @loaded
        emit walk_in_sale_viewed { outlet_id: $outlet_id }
      }
      else => {
        $error_msg := copy.common.error.generic
        set @load_error
      }
  }

  addSaleLine() {
    $new_line := new SaleLine {
      line_index: count($sale_lines)
      quantity: 1
      returned_quantity: 0
    }
    $sale_lines := append($sale_lines, $new_line)
    recompute $has_sale_lines
    recompute $server_total_minor
  }

  removeSaleLine($idx: Integer) {
    $sale_lines := removeAt($sale_lines, $idx)
    recompute $has_sale_lines
    recompute $server_total_minor
    recompute $form_valid
  }

  onProductSelected($idx: Integer, $product: ProductOption) {
    $sale_lines[$idx].product_id := $product.product_id
    $sale_lines[$idx].product_name := $product.product_name
    $sale_lines[$idx].vendor_name := $product.vendor_name
    $sale_lines[$idx].size_code := $product.size_code
    $sale_lines[$idx].unit_price_minor := $product.unit_price_minor
    $sale_lines[$idx].quantity := 1
    $sale_lines[$idx].returned_quantity := 1
    recompute $sale_lines[$idx].line_total_minor
    recompute $server_total_minor
    recompute $form_valid
  }

  submitWalkInSale() {
    if !$form_valid: return

    set @submitting
    $is_submitting := true
    $error_msg := null

    $idempotency_key := generateIdempotencyKey($outlet_id, now())

    $payload := {
      outlet_id: $outlet_id,
      items: map($sale_lines, line => {
        product_id: line.product_id,
        quantity: line.quantity
      }),
      swaps: map($sale_lines, line => {
        product_id: line.product_id,
        issued_quantity: line.quantity,
        returned_vendor_id: line.returned_vendor_id,
        returned_quantity: line.returned_quantity
      }),
      cash_received_minor: $cash_received_minor
    }

    response = await POST /outlets/{outlet_id}/walk-in-sales {
      body: $payload
      headers: {
        Idempotency-Key: $idempotency_key
      }
    }

    $is_submitting := false

    match response.status:
      201 => {
        emit walk_in_sale_submitted {
          sale_id: response.data.sale_id,
          total_minor: response.data.total_minor,
          line_count: count($sale_lines)
        }
        nav WalkInSaleConfirmation {
          route: /sales/{response.data.sale_id}/confirmed
          params: {
            sale_id: response.data.sale_id,
            sale_no: response.data.sale_no,
            total_minor: response.data.total_minor,
            created_at: response.data.created_at
          }
          replace_stack: true
        }
      }
      409 when response.code == INVENTORY_INSUFFICIENT => {
        $error_msg := "Not enough inventory to complete this sale. Check stock levels."
        set @error
      }
      409 when response.code == CATALOG_NOT_SELLABLE => {
        $error_msg := "One or more products are no longer available for sale."
        set @error
      }
      403 => {
        $error_msg := "Your outlet is not active."
        set @error
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }
}

API {
  GetActiveProducts {
    request: GET /catalog/products
    params: {
      status: "ACTIVE"
      limit: 100
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        products: Array({
          product_id: ID
          product_name: String
          vendor_id: ID
          vendor_name: String
          size_code: String
          unit_price_minor: Integer
        })
      }
    }
    errors: {
      401: unauthorized
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: timed(300)
  }

  SubmitWalkInSale {
    request: POST /outlets/:outlet_id/walk-in-sales
    body: {
      outlet_id: ID
      items: Array({
        product_id: ID
        quantity: Integer
      })
      swaps: Array({
        product_id: ID
        issued_quantity: Integer
        returned_vendor_id: ID
        returned_quantity: Integer
      })
      cash_received_minor: Integer
    }
    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }
    success 201: {
      data: {
        sale_id: ID
        sale_no: String
        total_minor: Integer
        cash_received_minor: Integer
        created_at: DateTime
      }
    }
    errors: {
      400: invalid_request
      403: outlet_not_active
      409: [INVENTORY_INSUFFICIENT, CATALOG_NOT_SELLABLE]
      500: server_error
    }
    timeout_ms: 15000
    retry: none
    cache: no_store
  }
}

NAVIGATION {
  on submitWalkInSale.success -> WalkInSaleConfirmation {
    route: /sales/:sale_id/confirmed
    params: {
      sale_id: response.data.sale_id,
      sale_no: response.data.sale_no,
      total_minor: response.data.total_minor,
      created_at: response.data.created_at
    }
    replace_stack: true
  }

  back_behavior {
    default: previous_screen
    when form_dirty: show discard confirmation dialog
  }
}

ANALYTICS {
  walk_in_sale_viewed {
    trigger: screen.view
    props: { outlet_id: $outlet_id }
  }

  walk_in_sale_line_added {
    trigger: addSaleLine()
    props: { total_lines: count($sale_lines) }
  }

  walk_in_sale_line_removed {
    trigger: removeSaleLine()
    props: { total_lines: count($sale_lines) }
  }

  walk_in_sale_submitted {
    trigger: SubmitWalkInSale returns 201
    props: {
      sale_id: response.data.sale_id,
      total_minor: response.data.total_minor,
      line_count: count($sale_lines)
    }
  }

  walk_in_sale_failed {
    trigger: SubmitWalkInSale returns error
    props: { error_code: response.code }
  }
}

A11Y {
  screen_title: copy.sale.title

  focus_order: [
    #title,
    #sale_line_card (repeated),
    #product_select (repeated),
    #quantity_stepper (repeated),
    #add_line_btn,
    #cash_input,
    #submit_btn
  ]

  screen_reader {
    #sale_line_card: "Sale line {idx + 1}"
    #product_select: "Select product, currently {selected product name or none}"
    #quantity_stepper: "Quantity {quantity}"
    #cash_input: "Cash received in shillings, must equal {total_display}"
    #cash_mismatch_warning: announce_when_visible
    #submit_btn: "Record Sale button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    cash_input_return: dismiss_keyboard
  }
}

ERRORS {
  ERR-WS-INVENTORY {
    when: SubmitWalkInSale returns INVENTORY_INSUFFICIENT
    ui: show #error_banner with stock guidance
    recovery: adjust inventory or remove lines
  }

  ERR-WS-CATALOG {
    when: SubmitWalkInSale returns CATALOG_NOT_SELLABLE
    ui: show #error_banner with product availability note
    recovery: refresh product list, remove unavailable lines
  }

  ERR-WS-403 {
    when: SubmitWalkInSale or GetActiveProducts returns 403
    ui: show outlet not active error
    recovery: navigate to outlet detail
  }

  ERR-WS-NETWORK {
    when: network unavailable during submit
    ui: show connectivity error
    recovery: resubmit with same idempotency key
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator opens Walk-In Sale screen
    Then ACTIVE product list loads, "Add Product" button visible, empty form

  AC-02:
    Given empty form
    When user taps "Add Product"
    Then a new sale line card appears with product selector, quantity stepper, and swap fields

  AC-03:
    Given sale line with product selected
    When user changes quantity
    Then line total updates and running total recalculates

  AC-04:
    Given each sale line
    Then a swap row (returned vendor, returned quantity showing issued qty) must be completed

  AC-05:
    Given all lines have swaps completed
    When cash received input equals running total
    Then "Record Sale" button is enabled

  AC-06:
    Given cash received does not match total
    Then warning text is shown and submit button remains disabled

  AC-07:
    Given valid form
    When user taps "Record Sale"
    Then POST /outlets/:id/walk-in-sales is called with Idempotency-Key
    And button shows loading state

  AC-08:
    Given sale succeeds (201)
    Then user navigates to WalkInSaleConfirmation

  AC-09:
    Given sale fails with INVENTORY_INSUFFICIENT
    Then error banner shows inventory message

  AC-10:
    Given sale fails with CATALOG_NOT_SELLABLE
    Then error banner shows product unavailable message
}
