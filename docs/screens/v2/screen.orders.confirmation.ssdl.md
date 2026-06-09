// @import shared.copy-keys.ssdl.md

SCREEN OrderConfirmation v1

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
  Post-order placement success screen. Shows the order number, total, and delivery area.
  Uses replace_stack — user cannot back to Checkout. Entry point to order history tracking.
}

SCOPE {
  in:
    - Display order_no, total, items summary, and delivery area
    - Navigate to MyOrders (customer)
    - Share order (post-MVP; out of scope)

  out:
    - Editing the order (immutable after creation)
    - Payment (COD — no further action)
}

ROUTE {
  path: /orders/confirmation
  type: screen
  auth: required
  params: {
    order!: OnlineOrder  // full order object from POST /v1/orders response
  }
  restore_behavior: redirect  // if app killed/restored here, redirect to MyOrders
}

ACTORS {
  primary: Customer
  systems: [AnalyticsService]
}

ENTRY {
  - from: Checkout on successful order placement (replace_stack)
}

EXIT {
  - to: MyOrders when "View My Orders" tapped
  - to: HomeDashboard when "Back to Home" tapped
}

MODEL {
  $order!: OnlineOrder
  $order_no ==> $order.order_no
  $total_display ==> formatMoney($order.total_minor, $order.currency)
}

DATA {
  source: local
  read:
    - route_param: order (passed from Checkout)
  write:
    - analytics: order confirmed event
}

COPY {
  order_confirmation.title: "Order Placed!"
  order_confirmation.subtitle: "Your order is now pending pickup by a nearby outlet."
  order_confirmation.order_no_label: "Order Number"
  order_confirmation.total_label: "Total"
  order_confirmation.delivery_area_label: "Delivery Area"
  order_confirmation.items_label: "Items"
  order_confirmation.view_orders: "View My Orders"
  order_confirmation.back_home: "Back to Home"
  order_confirmation.payment: "Cash on Delivery"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    align: center
    children: [#success_icon, #conf_title, #conf_subtitle, #order_card]
  }

  #success_icon: Icon {
    in: #content
    pos: top.center
    size: xxl
    pad: top:xl bottom:md
    animate: scale_in(sm) then bounce(xs)
    reduced_motion: fade_in(xs)
    a11y: "Order placed successfully"
  }

  #conf_title: Txt {
    in: #content
    text: copy.order_confirmation.title
    style: heading_xl
    align: center
  }

  #conf_subtitle: Txt {
    in: #content
    text: copy.order_confirmation.subtitle
    style: body_md
    align: center
  }

  #order_card: Card {
    in: #content
    pos: below(#conf_subtitle, lg)
    pad: md
    gap: md
    size: w:fill h:hug
    children: [#order_no_row, #total_row, #area_row, #items_section]
  }

  #order_no_row: HStack { in: #order_card align: main:space_between children: [#order_no_label, #order_no_value] }
  #order_no_label: Txt { in: #order_no_row text: copy.order_confirmation.order_no_label style: label_md }
  #order_no_value: Txt { in: #order_no_row text: $order_no style: body_lg }

  #total_row: HStack { in: #order_card align: main:space_between children: [#total_label, #total_value] }
  #total_label: Txt { in: #total_row text: copy.order_confirmation.total_label style: label_md }
  #total_value: Txt { in: #total_row text: $total_display style: heading_sm }

  #area_row: HStack { in: #order_card align: main:space_between children: [#area_label, #area_value] }
  #area_label: Txt { in: #area_row text: copy.order_confirmation.delivery_area_label style: label_md }
  #area_value: Txt { in: #area_row text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_md }

  #items_section: VStack { in: #order_card gap: xs }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    gap: sm
    children: [#view_orders_btn, #back_home_btn]
  }

  #view_orders_btn: Btn {
    in: #footer
    text: copy.order_confirmation.view_orders
    size: w:fill h:lg
    style: label_lg
    on_tap: nav MyOrders
  }

  #back_home_btn: Btn {
    in: #footer
    text: copy.order_confirmation.back_home
    size: w:fill h:md
    style: label_md
    on_tap: nav HomeDashboard
  }
}

STATES {
  @success { trigger: screen.view }
}

STATE_TRANSITIONS {
  // Terminal — no transitions out except navigation
}

LIFECYCLE {
  on screen.first_appear do {
    emit order_confirmed { order_id: $order.id, order_no: $order_no }
  }
}

ANIMATION {
  screen { enter: fade_in(md) reduced_motion: instant }
  #success_icon { enter: scale_in(sm) then bounce(xs) reduced_motion: fade_in(xs) }
}

BUSINESS_RULES {
  BR-01: This screen uses replace_stack — user cannot back to Checkout.
  BR-02: Order data is immutable from this point; display only.
  BR-03: Full delivery address is intentionally NOT shown here (PII reduction); only delivery_area.
  BR-04: If app is killed/restored here, redirect to MyOrders instead of re-rendering stale order.
}

ACTIONS {
  // No actions — display-only screen
}

FLOW {
  on screen.first_appear do emit order_confirmed
  on tap #view_orders_btn do nav MyOrders
  on tap #back_home_btn do nav HomeDashboard
}

API {
  // No API calls on this screen — order data passed via route param
}

NAVIGATION {
  on view_orders.tap -> MyOrders { route: /orders/my; replace_stack: false }
  on back_home.tap -> HomeDashboard { route: /home; replace_stack: false }
  back_behavior { default: disabled }  // replace_stack — no back nav
}

ANALYTICS {
  order_confirmed {
    trigger: screen.first_appear
    props: { order_id: $order.id, order_no: $order_no, item_count: $order.items.count }
  }

  view_orders_tapped { trigger: tap #view_orders_btn; props: {} }
  back_home_tapped   { trigger: tap #back_home_btn; props: {} }

  privacy {
    never_send: [$order.delivery_address]
    order_id: allowed_after_auth
  }
}

A11Y {
  screen_title: "Order Confirmed"
  focus_order: [#conf_title, #order_card, #view_orders_btn, #back_home_btn]
  screen_reader {
    #success_icon: "Order placed successfully"
    #order_no_value: "Order number: {order_no}"
    #total_value: "Total: {total_display}"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  // No API errors. If order param is missing (app restore), redirect to MyOrders.
}

ACCEPTANCE {
  AC-01:
    Given OrderConfirmation opened post-order placement
    Then order number, total, and delivery area are displayed

  AC-02:
    Given user taps View My Orders
    Then user navigates to MyOrders

  AC-03:
    Given user attempts to press back
    Then back is disabled (replace_stack in effect)

  AC-04:
    Given success icon appears
    Then bounce animation plays (or fade_in for reduced motion)

  AC-05:
    Given app killed/restored on this screen
    Then user is redirected to MyOrders
