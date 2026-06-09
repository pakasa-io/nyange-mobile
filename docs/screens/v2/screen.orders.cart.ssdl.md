// @import shared.layout.ssdl.md#FormShell
// @import shared.copy-keys.ssdl.md

SCREEN OrderCart v1

META {
  feature: Orders
  owner: Commerce Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Customer builds their online order by adding/removing products. Shows line items with
  quantities, prices (from catalog active_price), and computed display total. No client-side
  total is submitted — server is authoritative.
}

SCOPE {
  in:
    - View cart items with quantity and price
    - Increment/decrement/remove items
    - Navigate to Checkout (delivery address) when cart non-empty
    - Clear cart

  out:
    - Delivery address entry (Checkout)
    - Payment (COD only, no UI needed)
    - Promo codes, discounts, fees (not in MVP)
}

ROUTE {
  path: /orders/cart
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Customer
  systems: [CatalogAPI, AnalyticsService]
}

ENTRY {
  - from: CatalogProductDetail (add to cart)
  - from: CatalogProductList (add to cart)
}

EXIT {
  - to: Checkout when "Place Order" tapped and cart non-empty
  - to: CatalogProductList to add more items
}

MODEL {
  $cart_items: Array(CartItem) := []  // { product_id, product_name, vendor_name, size_code, unit_price_minor, currency, quantity }
  $error_msg?: String

  $total_minor ==> sum($cart_items.map(i => i.unit_price_minor * i.quantity))
  $total_display ==> formatMoney($total_minor, $cart_items[0].currency)
  $can_checkout ==> $cart_items.count > 0
  $is_empty ==> $cart_items.count == 0
}

DATA {
  source: local
  read:
    - local: cart_items (client-side cart state)
  write:
    - local: cart_items
    - analytics: cart events
}

COPY {
  cart.title: "Your Cart"
  cart.empty: "Your cart is empty."
  cart.browse: "Browse Products"
  cart.item_count: "{count, plural, one {# item} other {# items}}"
  cart.total: "Total"
  cart.checkout: "Proceed to Checkout"
  cart.clear: "Clear Cart"
  cart.remove_item: "Remove"
  cart.note: "Total is computed by the server at checkout. Prices may change if catalog updates before order placement."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    children: [#cart_header, #cart_list, #cart_total_row, #empty_state]
  }

  #cart_header: HStack {
    in: #content
    align: main:space_between cross:center
    children: [#cart_title, #clear_btn]
  }

  #cart_title: Txt {
    in: #cart_header
    text: copy.cart.title
    style: heading_lg
  }

  #clear_btn: Btn {
    in: #cart_header
    text: copy.cart.clear
    size: w:hug h:sm
    style: label_sm
    visible_when: !$is_empty
    on_tap: clearCart()
  }

  #cart_list: VStack {
    in: #content
    pos: below(#cart_header, lg)
    gap: md
    visible_when: !$is_empty
  }

  #cart_item: Card {
    repeat_for: $cart_items as $item
    in: #cart_list
    pad: md
    children: [#item_name, #item_meta, #item_price, #qty_row]
  }

  #item_name: Txt { in: #cart_item text: $item.product_name style: body_lg }
  #item_meta: Txt { in: #cart_item text: $item.vendor_name + " · " + $item.size_code style: body_sm }
  #item_price: Txt { in: #cart_item text: formatMoney($item.unit_price_minor * $item.quantity, $item.currency) style: label_md }

  #qty_row: HStack {
    in: #cart_item
    align: main:space_between cross:center
    children: [#qty_stepper, #remove_btn]
  }

  #qty_stepper: Stepper {
    in: #qty_row
    bind: $item.quantity
    min: 1
    max: 99
    on_change: updateQuantity($item, $item.quantity)
    a11y: "Quantity for {item.product_name}"
  }

  #remove_btn: Btn {
    in: #qty_row
    text: copy.cart.remove_item
    size: w:hug h:sm
    style: label_sm
    on_tap: removeItem($item)
  }

  #cart_total_row: HStack {
    in: #content
    pos: below(#cart_list, lg)
    align: main:space_between
    visible_when: !$is_empty
    children: [#total_label, #total_value]
  }
  #total_label: Txt { in: #cart_total_row text: copy.cart.total style: heading_sm }
  #total_value: Txt { in: #cart_total_row text: $total_display style: heading_sm }

  #empty_state: VStack {
    in: #content
    pos: parent.center
    align: center
    gap: lg
    visible_when: $is_empty
    children: [#empty_txt, #browse_btn]
  }
  #empty_txt: Txt { in: #empty_state text: copy.cart.empty style: body_md align: center }
  #browse_btn: Btn { in: #empty_state text: copy.cart.browse on_tap: nav CatalogProductList size: w:hug h:md style: label_md }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    visible_when: !$is_empty
    children: [#checkout_btn]
  }

  #checkout_btn: Btn {
    in: #footer
    text: copy.cart.checkout
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_checkout
    on_tap: nav Checkout
    a11y: "Proceed to Checkout"
  }
}

STATES {
  @idle { trigger: screen.view }
  @empty { trigger: $is_empty }
}

STATE_TRANSITIONS {
  @idle + cart.cleared -> @empty
  @empty + cart.item_added -> @idle
}

LIFECYCLE {
  on screen.appear do set @idle
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

VALIDATION {
  VAL-01: $cart_items.empty => disable #checkout_btn
}

BUSINESS_RULES {
  BR-01: Display total is computed client-side for display only. Server derives authoritative total at POST /v1/orders.
  BR-02: No fees, taxes, or discounts. Total = sum(unit_price_minor × quantity) per item.
  BR-03: Only ACTIVE products should be in cart. If a product became INACTIVE, CATALOG_NOT_SELLABLE (409) will fire at checkout; handle in Checkout screen.
  BR-04: Cart is client-side state only — not persisted across sessions in MVP.
}

ACTIONS {
  updateQuantity($item: CartItem, qty: Integer) {
    if qty < 1: removeItem($item); return
    cart.updateQuantity($item.product_id, qty)
    emit cart_quantity_updated { product_id: $item.product_id, quantity: qty }
  }

  removeItem($item: CartItem) {
    cart.removeItem($item.product_id)
    emit cart_item_removed { product_id: $item.product_id }
  }

  clearCart() {
    cart.clear()
    emit cart_cleared
  }
}

FLOW {
  on screen.appear do set @idle
  on tap #clear_btn do clearCart()
  on tap #browse_btn do nav CatalogProductList
  on tap #checkout_btn do nav Checkout
}

API {
  // No API calls on this screen — cart is client-side state
  // Note: catalog products are pre-loaded from cache
}

NAVIGATION {
  on checkout.tap -> Checkout { route: /orders/checkout }
  on browse.tap -> CatalogProductList { route: /catalog/products }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  cart_viewed { trigger: screen.view; props: { item_count: $cart_items.count } }
  cart_item_removed { trigger: removeItem; props: { product_id: $item.product_id } }
  cart_cleared { trigger: clearCart; props: {} }
  checkout_started { trigger: tap #checkout_btn; props: { item_count: $cart_items.count, total_minor: $total_minor } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Shopping Cart"
  focus_order: [#cart_list, #cart_total_row, #checkout_btn]
  screen_reader {
    #total_value: "Total: {total_display}"
    #checkout_btn: "Proceed to Checkout, {item_count} items"
    #qty_stepper: "Quantity for {product_name}"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  // No API errors on this screen. CATALOG_NOT_SELLABLE is handled at Checkout.
}

ACCEPTANCE {
  AC-01:
    Given cart is empty
    Then empty state is shown and Checkout button is hidden

  AC-02:
    Given cart has items
    Then items are listed with quantity, price, and total

  AC-03:
    Given user decrements quantity to 0
    Then item is removed from cart

  AC-04:
    Given user taps Checkout
    Then user navigates to Checkout screen

  AC-05:
    Given user taps Clear Cart
    Then cart is emptied and empty state shown
