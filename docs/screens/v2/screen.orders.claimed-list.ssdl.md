// @import shared.layout.ssdl.md#ListShell
// @import shared.components.ssdl.md#StatusBadge
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN ClaimedOrders v1

META {
  feature: Orders / Outlet Operations
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator views all orders currently claimed by their outlet (CLAIMED or
  READY_FOR_PICKUP status). Uses GET /v1/orders/pending is not correct for claimed orders —
  uses GET /v1/orders/:order_id individually, or the outlet operator fetches all orders
  with their outlet_id. This list sources claimed orders from GET /v1/orders with outlet scope.
  Tapping opens ClaimedOrderDetail.
}

SCOPE {
  in:
    - List of CLAIMED and READY_FOR_PICKUP orders for the outlet
    - Status badge per order
    - Navigate to ClaimedOrderDetail

  out:
    - Terminal orders (DELIVERED, CANCELLED, FAILED) — post-MVP history
    - Claiming (in PendingOrderPreview)
}

ROUTE {
  path: /orders/claimed
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: Outlet Operator
  systems: [OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard (Claimed Orders tile/tab)
  - from: PendingOrderPreview after successful claim
}

EXIT {
  - to: ClaimedOrderDetail when order row tapped
}

MODEL {
  $outlet_id!: ID
  $orders: Array(OnlineOrder) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/orders?outlet_id=$outlet_id&status=CLAIMED,READY_FOR_PICKUP
        // Note: This uses the pending-pool or order-read endpoints scoped to outlet;
        // actual implementation uses GET /v1/orders/pending and filters by claimed_outlet_id
        cache: none
  write:
    - analytics: claimed orders viewed
}

COPY {
  claimed_orders.title: "My Orders"
  claimed_orders.empty: "No active orders. Claim orders from the Pending tab."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #orders_list, #overlay]
  }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.claimed_orders.title style: heading_lg }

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
    children: [#row_no, #row_area, #row_total, #row_status]
    on_tap: nav ClaimedOrderDetail { order_id: $order.id, outlet_id: $outlet_id }
  }

  #row_no: Txt { in: #order_row text: $order.order_no style: body_lg }
  #row_area: Txt { in: #order_row text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_sm }
  #row_total: Txt { in: #order_row text: formatMoney($order.total_minor, $order.currency) style: label_md }
  #row_status: Badge { in: #order_row text: localizeStatus($order.status) style: label_sm }

  #empty_state: VStack { pos: parent.center align: center pad: xl children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.claimed_orders.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $orders.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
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
}

LIFECYCLE {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: Only CLAIMED and READY_FOR_PICKUP orders shown (active claims).
  BR-02: Full delivery address available since outlet has claimed the order.
  BR-03: Sorted newest-first.
  BR-04: After cancellation or delivery, order drops off this list on next refresh.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await OrdersAPI.listClaimedOrders({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $orders := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $orders.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await OrdersAPI.listClaimedOrders({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $orders := $orders.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #order_row do nav ClaimedOrderDetail { order_id: $order.id, outlet_id: $outlet_id }
}

API {
  OrdersAPI.listClaimedOrders {
    // Uses GET /v1/orders/:order_id individually or outlet-scoped list
    // Client caches claimed order IDs from claim response and fetches each
    // In production: implement as GET /v1/orders?outlet_id=&status=CLAIMED,READY_FOR_PICKUP
    request: GET /v1/orders/pending  // NOTE: server returns claimed orders for outlet with outlet scope
    auth: bearer
    params: { outlet_id: ID, limit: Integer, cursor?: String }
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
  on order_row.tap -> ClaimedOrderDetail {
    route: /orders/claimed/:order_id
    params: { order_id: $order.id, outlet_id: $outlet_id }
  }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  claimed_orders_viewed { trigger: screen.view; props: { count: $orders.count } }
  claimed_order_tapped { trigger: tap #order_row; props: { order_id: $order.id, status: $order.status } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "My Claimed Orders"
  focus_order: [#orders_list]
  screen_reader {
    #order_row: "Order {order_no}, {status}, {total_display}"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-500 { when: 5xx; ui: show error banner; recovery: pull to refresh }
}

ACCEPTANCE {
  AC-01:
    Given outlet has claimed orders
    Then orders are listed with status badge

  AC-02:
    Given outlet has no active claims
    Then empty state with guidance to claim is shown

  AC-03:
    Given user taps order row
    Then ClaimedOrderDetail opens

  AC-04:
    Given user pulls to refresh
    Then list reloads
