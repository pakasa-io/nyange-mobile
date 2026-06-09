// @import shared.layout.ssdl.md#DefaultShell
// @import shared.copy-keys.ssdl.md

SCREEN CatalogProductDetail v1

META {
  feature: Catalog
  owner: Commerce Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Show full details for a single product: name, vendor, size category, current price, SKU,
  and status. Allows the customer to add to cart. Catalog admins can navigate to edit.
}

SCOPE {
  in:
    - Product details (name, SKU, vendor, size, status, current price)
    - Add to cart (customer/order context)
    - Navigate to product edit (admin context)

  out:
    - Price history
    - Stock levels (inventory screen responsibility)
}

ROUTE {
  path: /catalog/products/:product_id
  type: screen
  auth: required
  params: {
    product_id!: ID
    context?: Enum(order, walkin_sale, admin) := order
  }
}

ACTORS {
  primary: Customer, Outlet Operator, Catalog Admin
  systems: [CatalogAPI, AnalyticsService]
}

ENTRY {
  - from: CatalogProductList when product row tapped
}

EXIT {
  - to: Cart when add-to-cart tapped (customer)
  - to: CatalogProductEdit when edit tapped (admin)
}

MODEL {
  $product_id!: ID
  $context: Enum(order, walkin_sale, admin) := order
  $product?: Product
  $error_msg?: String
  $quantity: Integer := 1

  $is_admin ==> $context == "admin"
  $can_add_to_cart ==> $product.status == "ACTIVE" && $context == "order"
  $can_select_for_sale ==> $product.status == "ACTIVE" && $context == "walkin_sale"
  $price_display ==> formatMoney($product.active_price.amount_minor, $product.active_price.currency)
}

DATA {
  source: remote
  read:
    - route_param: product_id
    - remote: GET /v1/catalog/products  // via list cache; product is found by id
        cache: stale_while_revalidate ttl:600
  write:
    - local: cart
    - analytics: product detail events
}

COPY {
  product_detail.title: "Product Details"
  product_detail.sku: "SKU"
  product_detail.vendor: "Vendor"
  product_detail.size: "Size"
  product_detail.price: "Price"
  product_detail.status: "Status"
  product_detail.add_to_cart: "Add to Cart"
  product_detail.select_for_sale: "Select for Sale"
  product_detail.edit: "Edit Product"
  product_detail.quantity: "Quantity"
  product_detail.inactive_warning: "This product is not currently available."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    children: [#product_header, #product_body]
  }

  #product_header: VStack {
    in: #content
    gap: sm
    children: [#product_name, #status_badge, #inactive_warning]
  }

  #product_name: Txt {
    in: #product_header
    text: $product.name
    style: heading_lg
  }

  #status_badge: Badge {
    in: #product_header
    text: $product.status
    visible_when: $product.status == "INACTIVE"
    style: label_sm
  }

  #inactive_warning: Banner {
    in: #product_header
    type: warning
    text: copy.product_detail.inactive_warning
    visible_when: $product.status == "INACTIVE"
  }

  #product_body: VStack {
    in: #content
    pos: below(#product_header, lg)
    gap: md
    children: [#sku_row, #vendor_row, #size_row, #price_row, #quantity_row]
  }

  #sku_row: HStack {
    in: #product_body
    align: main:space_between
    children: [#sku_label, #sku_value]
  }
  #sku_label: Txt { in: #sku_row text: copy.product_detail.sku style: label_md }
  #sku_value: Txt { in: #sku_row text: $product.sku style: body_md }

  #vendor_row: HStack {
    in: #product_body
    align: main:space_between
    children: [#vendor_label, #vendor_value]
  }
  #vendor_label: Txt { in: #vendor_row text: copy.product_detail.vendor style: label_md }
  #vendor_value: Txt { in: #vendor_row text: $product.vendor_name style: body_md }

  #size_row: HStack {
    in: #product_body
    align: main:space_between
    children: [#size_label, #size_value]
  }
  #size_label: Txt { in: #size_row text: copy.product_detail.size style: label_md }
  #size_value: Txt { in: #size_row text: $product.size_code style: body_md }

  #price_row: HStack {
    in: #product_body
    align: main:space_between
    children: [#price_label, #price_value]
  }
  #price_label: Txt { in: #price_row text: copy.product_detail.price style: label_md }
  #price_value: Txt { in: #price_row text: $price_display style: heading_sm }

  #quantity_row: HStack {
    in: #product_body
    align: main:space_between cross:center
    visible_when: $can_add_to_cart || $can_select_for_sale
    children: [#qty_label, #qty_stepper]
  }
  #qty_label: Txt { in: #quantity_row text: copy.product_detail.quantity style: label_md }
  #qty_stepper: Stepper {
    in: #quantity_row
    bind: $quantity
    min: 1
    max: 99
    a11y: "Quantity stepper"
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    children: [#add_to_cart_btn, #select_sale_btn, #edit_btn]
  }

  #add_to_cart_btn: Btn {
    in: #footer
    text: copy.product_detail.add_to_cart
    size: w:fill h:lg
    style: label_lg
    visible_when: $can_add_to_cart
    on_tap: addToCart()
    a11y: "Add {name} to cart"
  }

  #select_sale_btn: Btn {
    in: #footer
    text: copy.product_detail.select_for_sale
    size: w:fill h:lg
    style: label_lg
    visible_when: $can_select_for_sale
    on_tap: selectForSale()
  }

  #edit_btn: Btn {
    in: #footer
    text: copy.product_detail.edit
    size: w:fill h:lg
    style: label_lg
    visible_when: $is_admin
    on_tap: nav CatalogProductEdit { product_id: $product_id }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
    children: [#spinner]
  }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadProduct.succeeded }
  @error { trigger: loadProduct.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
}

LIFECYCLE {
  on screen.appear do loadProduct()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

VALIDATION {
  VAL-01: $quantity < 1 => "Quantity must be at least 1"
  VAL-02: $quantity > 99 => "Maximum quantity is 99"
}

BUSINESS_RULES {
  BR-01: Only ACTIVE products can be added to cart or selected for walk-in sale.
  BR-02: SKU, vendor, and size category are immutable — display read-only.
  BR-03: Price displayed is the active_price snapshot; historical prices not shown in MVP.
  BR-04: Admin can always see product regardless of status.
  BR-05: Amounts displayed in minor units converted via currency formatter.
}

ACTIONS {
  loadProduct() {
    set @loading
    response = await CatalogAPI.getProduct($product_id)
    match response.status:
      200 => { $product := response.body.data; set @loaded }
      404 => { $error_msg := copy.common.error.not_found; set @error }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  addToCart() {
    if !$can_add_to_cart: return
    cart.addItem($product, $quantity)
    emit add_to_cart { product_id: $product_id, quantity: $quantity }
    nav Cart
  }

  selectForSale() {
    // Returns selection to WalkInSale screen
    emit product_selected_for_sale { product_id: $product_id, quantity: $quantity }
    nav_back { product: $product, quantity: $quantity }
  }
}

FLOW {
  on screen.appear do loadProduct()
  on tap #add_to_cart_btn do addToCart()
  on tap #select_sale_btn do selectForSale()
  on tap #edit_btn do nav CatalogProductEdit { product_id: $product_id }
}

API {
  CatalogAPI.getProduct {
    request: GET /v1/catalog/products
    auth: bearer
    params: { limit: 50 }
    // Note: No single-product GET endpoint; resolved from list cache by product_id
    success 200: { data: { items: [Product], next_cursor: String|null } }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: ERR-403
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: stale_while_revalidate ttl:600
  }
}

NAVIGATION {
  on add_to_cart.success -> Cart { route: /orders/cart }
  on edit.tap -> CatalogProductEdit { route: /admin/catalog/products/:id/edit, params: { product_id: $product_id } }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  product_detail_viewed {
    trigger: screen.view
    props: { product_id: $product_id, context: $context }
  }

  add_to_cart {
    trigger: tap #add_to_cart_btn
    props: { product_id: $product_id, quantity: $quantity }
  }

  privacy { never_send: [] }
}

A11Y {
  screen_title: "Product Details"
  focus_order: [#product_name, #sku_row, #vendor_row, #size_row, #price_row, #quantity_row, #add_to_cart_btn]
  screen_reader {
    #price_value: "Price: {price_display}"
    #add_to_cart_btn: "Add {product_name} to cart, quantity {quantity}"
    #inactive_warning: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-403 { when: API returns 403; ui: show error banner; recovery: return to list }
  ERR-404 { when: API returns 404; ui: show error banner with not_found; recovery: return to list }
  ERR-500 { when: API returns 5xx; ui: show error banner; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given product detail opened
    Then name, vendor, size, SKU, and price are displayed

  AC-02:
    Given product is INACTIVE
    Then inactive warning is shown and Add to Cart is hidden

  AC-03:
    Given customer context and ACTIVE product
    Then Add to Cart is visible and quantity stepper is shown

  AC-04:
    Given user taps Add to Cart
    Then product is added to cart and Cart screen is shown

  AC-05:
    Given admin context
    Then Edit Product button is visible
