// @import shared.layout.ssdl.md#ListShell
// @import shared.components.ssdl.md#OutletNotActiveBanner
// @import shared.models.ssdl.md#pagination
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN PendingOrderPool v1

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
  Outlet operator sees all PENDING orders available to claim for their outlet.
  Shows only non-PII summary data (order_no, delivery_area, total). Full address
  is revealed only after claiming. Outlet must be ACTIVE.
}

SCOPE {
  in:
    - Paginated pending order pool (GET /v1/orders/pending?outlet_id=)
    - Non-PII summary only (delivery_area, not full address)
    - Tap row to preview order (PendingOrderPreview)
    - Outlet status guard

  out:
    - Claiming (happens in PendingOrderPreview)
    - Full address (only after claim)
    - Filter by area or product (post-MVP)
}

ROUTE {
  path: /orders/pending
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: Outlet Operator
  systems: [OrdersAPI, OutletsAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard (Pending Orders tile or tab)
}

EXIT {
  - to: PendingOrderPreview when order row tapped
}

MODEL {
  $outlet_id!: ID
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"
  $orders: Array(PendingOrderSummary) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/orders/pending?outlet_id=$outlet_id
        cache: none  // high-frequency polling; no cache
  write:
    - analytics: pool viewed
}

COPY {
  pending_pool.title: "Pending Orders"
  pending_pool.empty: "No pending orders right now. Check back soon."
  pending_pool.outlet_not_active: "Your outlet is not active. You cannot view pending orders."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #outlet_banner, #orders_list, #overlay]
  }

  #list_header: HStack {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: md
    children: [#screen_title]
  }
  #screen_title: Txt { in: #list_header text: copy.pending_pool.title style: heading_lg }

  #outlet_banner: Banner {
    in: #screen
    pos: below(#list_header, none)
    type: warning
    text: copy.common.outlet_not_active
    visible_when: !$outlet_is_active
    size: w:fill h:hug
  }

  #orders_list: List {
    in: #screen
    pos: below(#outlet_banner, none)
    size: w:fill h:fill
    data: $orders
    item: #order_row
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshList()
    enabled_when: $outlet_is_active
  }

  #order_row: ListItem {
    repeat_for: $orders as $order
    children: [#row_no, #row_area, #row_total]
    on_tap: nav PendingOrderPreview { order_id: $order.id, outlet_id: $outlet_id }
  }

  #row_no: Txt { in: #order_row text: $order.order_no style: body_lg }
  #row_area: Txt { in: #order_row text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_sm }
  #row_total: Txt { in: #order_row text: formatMoney($order.total_minor, $order.currency) style: label_md pos: right_of(#row_no, sm) }

  #empty_state: VStack { pos: parent.center align: center pad: xl children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.pending_pool.empty style: body_md align: center }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading && $orders.empty
    children: [#skeleton_list]
  }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $orders.not_empty }
  @empty { trigger: refreshList.succeeded when $orders.empty }
  @error { trigger: refreshList.failed }
  @outlet_inactive { trigger: $outlet_is_active == false }
}

STATE_TRANSITIONS {
  @loading + api.success when $orders.not_empty -> @loaded
  @loading + api.success when $orders.empty -> @empty
  @loading + api.failure when OUTLET_NOT_ACTIVE -> @outlet_inactive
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
  BR-01: Outlet must be ACTIVE. OUTLET_NOT_ACTIVE (409) → show banner, block list.
  BR-02: No PII in pool. delivery_address is NOT shown — only delivery_area (locality, city, country_code).
  BR-03: Pool is not filtered by available stock. Stock check happens at claim time.
  BR-04: List sorted newest-first per API.
  BR-05: High-frequency screen — use pull-to-refresh; do not cache.
}

ACTIONS {
  refreshList() {
    if !$outlet_is_active: return  // outlet banner shown
    set @loading
    $error_msg := null
    response = await OrdersAPI.listPendingOrders({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $orders := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $orders.empty ? @empty : @loaded
        emit pending_pool_viewed { count: $orders.count }
      }
      409 OUTLET_NOT_ACTIVE => {
        $outlet_status := "SUSPENDED"
        set @outlet_inactive
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await OrdersAPI.listPendingOrders({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $orders := $orders.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
  on pull_to_refresh #orders_list do refreshList()
  on scroll.near_end #orders_list when $has_next_page do loadNextPage()
  on tap #order_row do nav PendingOrderPreview { order_id: $order.id, outlet_id: $outlet_id }
}

API {
  OrdersAPI.listPendingOrders {
    request: GET /v1/orders/pending
    auth: bearer
    params: { outlet_id: ID, limit: Integer, cursor?: String }
    success 200: {
      data: {
        items: [{ id: ID, order_no: String, status: "PENDING", currency: String,
                  total_minor: Integer,
                  delivery_area: { locality: String, city: String, administrative_area: String|null, country_code: String } }],
        next_cursor: String|null
      }
    }
    errors: {
      401: session_expired      // handled: globally
      403: access_denied        // handled: globally
      409: outlet_not_active    // handled: ERR-409
      500: server_error         // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  on order_row.tap -> PendingOrderPreview {
    route: /orders/pending/:order_id
    params: { order_id: $order.id, outlet_id: $outlet_id }
  }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  pending_pool_viewed { trigger: screen.view; props: { outlet_id: $outlet_id, count: $orders.count } }
  order_preview_opened { trigger: tap #order_row; props: { order_id: $order.id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Pending Orders"
  focus_order: [#outlet_banner, #orders_list]
  screen_reader {
    #order_row: "Order {order_no}, {locality}, {total_display}"
    #outlet_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 {
    when: OUTLET_NOT_ACTIVE
    ui: show #outlet_banner with copy.common.outlet_not_active; hide list
    recovery: contact administrator
  }

  ERR-500 {
    when: 5xx
    ui: show error banner with retry
    recovery: pull to refresh
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet is ACTIVE and orders exist
    Then orders are listed with order_no, delivery area, and total
    And NO full delivery address is shown

  AC-02:
    Given outlet is SUSPENDED
    Then outlet inactive banner is shown and list is not loaded

  AC-03:
    Given no pending orders
    Then empty state is shown

  AC-04:
    Given user scrolls to end
    Then next page loads automatically

  AC-05:
    Given user taps an order row
    Then PendingOrderPreview is opened

  AC-06:
    Given user pulls to refresh
    Then list reloads
