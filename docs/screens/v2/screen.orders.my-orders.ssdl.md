// @import shared.layout.ssdl.md#ListShell
// @import shared.components.ssdl.md#SkeletonList
// @import shared.components.ssdl.md#StatusBadge
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN MyOrders v1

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
  Customer sees their paginated order history via GET /v1/orders/my (newest-first).
  Full delivery address is available since the customer is the order owner.
  Tapping an order opens OrderDetailCustomer.
}

SCOPE {
  in:
    - Paginated order list (GET /v1/orders/my)
    - Status badge per order
    - Navigate to OrderDetailCustomer

  out:
    - Order management (Cancel is in OrderDetailCustomer)
    - Reorder (post-MVP)
}

ROUTE {
  path: /orders/my
  type: screen
  auth: required
  params: {}
  deep_links: ["/orders/my"]
}

ACTORS {
  primary: Customer
  systems: [OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard (My Orders tile)
  - from: OrderConfirmation (View My Orders)
  - from: NotificationDetail (deep link)
}

EXIT {
  - to: OrderDetailCustomer when order row tapped
}

MODEL {
  $orders: Array(OnlineOrder) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - remote: GET /v1/orders/my
        cache: none  // always fresh for order status accuracy
  write:
    - analytics: my orders viewed
}

COPY {
  my_orders.title: "My Orders"
  my_orders.empty: "You haven't placed any orders yet."
  my_orders.browse: "Browse Products"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #orders_list, #overlay]
  }

  #list_header: VStack {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: md
    children: [#screen_title]
  }

  #screen_title: Txt { in: #list_header text: copy.my_orders.title style: heading_lg }

  #orders_list: List {
    in: #screen
    pos: below(#list_header, none)
    size: w:fill h:fill
    data: $orders
    item: #order_row
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshList()
  }

  #order_row: ListItem {
    repeat_for: $orders as $order
    children: [#row_order_no, #row_area, #row_total, #row_date, #row_status]
    on_tap: nav OrderDetailCustomer { order_id: $order.id }
  }

  #row_order_no: Txt { in: #order_row text: $order.order_no style: body_lg }
  #row_area: Txt { in: #order_row text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_sm }
  #row_total: Txt { in: #order_row text: formatMoney($order.total_minor, $order.currency) style: label_md }
  #row_date: Txt { in: #order_row text: formatDate($order.created_at) style: body_sm }
  #row_status: Badge { in: #order_row text: localizeStatus($order.status) style: label_sm }

  #empty_state: VStack {
    pos: parent.center
    align: center
    gap: lg
    children: [#empty_txt, #browse_btn]
  }
  #empty_txt: Txt { in: #empty_state text: copy.my_orders.empty style: body_md align: center }
  #browse_btn: Btn { in: #empty_state text: copy.my_orders.browse on_tap: nav CatalogProductList size: w:hug h:md style: label_md }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading && $orders.empty
    children: [#skeleton_list]
  }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.first_appear }
  @loaded { trigger: refreshList.succeeded when $orders.not_empty }
  @empty { trigger: refreshList.succeeded when $orders.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $orders.not_empty -> @loaded
  @loading + api.success when $orders.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
  @empty + pull_to_refresh -> @loading
  @error + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: GET /v1/orders/my returns full delivery_address since actor is the order customer.
  BR-02: Orders sorted newest-first per API default.
  BR-03: All statuses visible in history including DELIVERED, CANCELLED, DELIVERY_FAILED.
  BR-04: No pagination offset — cursor-based only.
}

ACTIONS {
  refreshList() {
    set @loading
    $error_msg := null
    response = await OrdersAPI.listMyOrders({ limit: 50 })
    match response.status:
      200 => {
        $orders := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $orders.empty ? @empty : @loaded
        emit my_orders_viewed { count: $orders.count }
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await OrdersAPI.listMyOrders({ limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $orders := $orders.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
  on scroll.near_end #orders_list when $has_next_page do loadNextPage()
  on pull_to_refresh #orders_list do refreshList()
  on tap #order_row do nav OrderDetailCustomer { order_id: $order.id }
  on tap #browse_btn do nav CatalogProductList
}

API {
  OrdersAPI.listMyOrders {
    request: GET /v1/orders/my
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [OnlineOrder], next_cursor: String|null } }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  on order_row.tap -> OrderDetailCustomer {
    route: /orders/:order_id
    params: { order_id: $order.id }
  }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  my_orders_viewed { trigger: screen.view; props: { count: $orders.count } }
  order_row_tapped { trigger: tap #order_row; props: { order_id: $order.id, status: $order.status } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "My Orders"
  focus_order: [#orders_list]
  screen_reader {
    #order_row: "Order {order_no}, {status}, {total_display}, {locality}"
    #row_status: "Status: {status}"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-500 {
    when: GET /v1/orders/my returns 5xx
    ui: show error banner with retry
    recovery: pull to refresh
  }
}

ACCEPTANCE {
  AC-01:
    Given customer has orders
    Then orders are listed newest-first with status badge

  AC-02:
    Given customer has no orders
    Then empty state with Browse Products button is shown

  AC-03:
    Given user scrolls to end with more pages
    Then next page loads automatically

  AC-04:
    Given user taps an order row
    Then OrderDetailCustomer is opened

  AC-05:
    Given user pulls to refresh
    Then list reloads from beginning
