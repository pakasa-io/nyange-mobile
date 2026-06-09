# screen.orders.pending-pool.ssdl.md — Pending Order Pool
#
# Outlet operator's pool of unclaimed orders. Orders show redacted PII
# (delivery_area only: locality + city). Full address becomes visible
# only after claiming.

SCREEN PendingOrderPool v1

META {
  feature: Orders / Outlet Operations
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet operators to view unclaimed orders in their delivery region.
  Operators can claim entire orders atomically, which reserves the stock
  for that outlet and reveals the full delivery address.
}

SCOPE {
  in:
    - Cursor-paginated list of PENDING orders, newest first
    - Delivery area redacted (locality + city only, no PII)
    - Claim action per order card
    - Pull-to-refresh and infinite scroll
    - Skeleton loading, empty, error states
    - OUTLET_NOT_ACTIVE banner when outlet is SUSPENDED or CLOSED

  out:
    - Full delivery address (available after claim)
    - Order modification or cancellation (handled in claimed screens)
    - Filter or search
    - Direct assignment to delivery agents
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
  primary: OutletOperator (active outlet only)
  secondary: OrdersService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (tab_pool)
    when: user is OutletOperator

  - from: ClaimedOrderDetail
    when: claim cancelled, order returns to pool
}

EXIT {
  - to: PendingOrderPreview
    when: tap claim on an order card

  - to: TabShell
    when: back navigation
}

MODEL {
  $outlet_id!: ID
  $orders: Array(PendingOrder) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($orders) == 0 && !$is_loading
  $outlet_status?: Enum(ACTIVE, SUSPENDED, CLOSED)
  $outlet_is_active: Boolean ==> $outlet_status == ACTIVE
  $show_not_active_banner: Boolean ==> $outlet_status in [SUSPENDED, CLOSED]
}

STRUCT PendingOrder {
  $pool_order_id: ID
  $pool_order_no: String
  $pool_order_total_minor: Integer
  $pool_order_currency: String
  $pool_delivery_locality: String
  $pool_delivery_city: String
  $pool_delivery_country_code: String
  $pool_created_at: DateTime
  $pool_total_display ==> formatMoney($pool_order_total_minor, $pool_order_currency)
}

COPY {
  pool.title: copy.orders.pending_pool.title
  pool.empty: copy.orders.pending_pool.empty
  pool.claim: copy.orders.pending_pool.claim
  pool.delivery_area_fmt: copy.orders.pending_pool.delivery_area
  pool.not_active_banner: copy.outlet.error.not_active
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
    pad: md
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshPool()
    children: [#not_active_banner, #header, #skeleton_list, #pool_list, #empty_state]
  }

  #not_active_banner: Banner {
    in: #content
    pos: top
    size: w:fill h:hug
    visible_when: $show_not_active_banner
    text: copy.outlet.error.not_active
  }

  #header: VStack {
    in: #content
    pos: below(#not_active_banner, md)
    gap: xs
    visible_when: !$is_loading
    children: [#title]
  }

  #title: Txt {
    in: #header
    text: copy.orders.pending_pool.title
    size: xl
  }

  #skeleton_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: $is_loading
    gap: md
    children: [#skeleton_card_1, #skeleton_card_2, #skeleton_card_3, #skeleton_card_4, #skeleton_card_5]
  }

  #skeleton_card_1: Skeleton { size: w:fill h:lg }
  #skeleton_card_2: Skeleton { size: w:fill h:lg }
  #skeleton_card_3: Skeleton { size: w:fill h:lg }
  #skeleton_card_4: Skeleton { size: w:fill h:lg }
  #skeleton_card_5: Skeleton { size: w:fill h:lg }

  #pool_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: !$is_empty && !$is_loading
    gap: sm
    data: $orders
    item: #order_card
  }

  #order_card: Card {
    repeat_for: $orders as $order
    size: w:fill h:hug
    pad: md
    gap: sm
    on_tap: nav PendingOrderPreview { order_id: $order.pool_order_id, outlet_id: $outlet_id }
    children {
      #card_header: HStack {
        align: main:space_between cross:center
        children {
          #order_no_text: Txt {
            text: $order.pool_order_no
            size: md
          }
          #total_text: Txt {
            text: $order.pool_total_display
            size: md
          }
        }
      }

      #card_body: HStack {
        align: main:space_between cross:center
        children {
          #delivery_area_text: Txt {
            text: format(copy.orders.pending_pool.delivery_area, $order.pool_delivery_locality, $order.pool_delivery_city)
            size: sm
          }
          #claim_btn: Btn {
            text: copy.orders.pending_pool.claim
            size: w:hug h:sm
            on_tap: nav PendingOrderPreview { order_id: $order.pool_order_id, outlet_id: $outlet_id }
          }
        }
      }

      #timestamp_text: Txt {
        text: relativeTime($order.pool_created_at)
        size: xxs
      }
    }
  }

  #empty_state: VStack {
    in: #content
    pos: parent.center
    visible_when: $is_empty
    align: center
    gap: md
    pad: xl
    children {
      #empty_illustration: Img {
        size: w:xl h:xl
        source: "empty_pending_pool"
      }
      #empty_text: Txt {
        text: copy.orders.pending_pool.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#pool_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #skeleton_list, hide #pool_list and #empty_state
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetPendingOrders
    ui: hide #skeleton_list, show #pool_list
    allowed_actions: [tapClaim, pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: hide #pool_list, show #empty_state
    allowed_actions: [pull_to_refresh]
  }

  @refreshing {
    trigger: on_refresh
    ui: pull-to-refresh indicator visible
    allowed_actions: []
  }

  @loading_next {
    trigger: scroll.near_end && $has_next_page
    ui: show spinner at list bottom
    allowed_actions: [pull_to_refresh]
  }

  @error {
    trigger: api.failure GetPendingOrders
    ui: show #error_banner
    allowed_actions: [retry, pull_to_refresh]
  }

  @outlet_not_active {
    trigger: $outlet_status in [SUSPENDED, CLOSED]
    ui: show #not_active_banner, disable #claim_btn
    allowed_actions: [view_only]
  }
}

BUSINESS_RULES {
  BR-POOL-01: Only orders with status PENDING appear in the pool.
  BR-POOL-02: Full delivery address (line1, line2, recipient_name, phone) is NEVER included in pool response.
  BR-POOL-03: Only delivery_area (locality, city, country_code) is exposed in pool cards.
  BR-POOL-04: Outlet must be ACTIVE to claim orders.
  BR-POOL-05: SUSPENDED outlets see pool content but cannot claim (operate in drain-only mode).
  BR-POOL-06: CLOSED outlets cannot access the pool at all.
  BR-POOL-07: Claiming an order is atomic — either the full order is claimed or nothing.
  BR-POOL-08: Cursor pagination, newest orders first.
}

FLOW {
  on screen.view do loadPool()

  on pull_to_refresh #content do refreshPool()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #order_card do nav PendingOrderPreview { order_id: $order.pool_order_id, outlet_id: $outlet_id }

  on tap #claim_btn do nav PendingOrderPreview { order_id: $order.pool_order_id, outlet_id: $outlet_id }
}

ACTIONS {
  loadPool() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /orders/pending {
      params: {
        outlet_id: $outlet_id,
        limit: 20
      }
    }

    $is_loading := false

    match response.status:
      200 => {
        $orders := response.data.orders
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        $outlet_status := response.data.outlet_status
        emit pending_pool_viewed { order_count: count($orders) }
        if count($orders) == 0: set @empty else: set @loaded
      }
      403 => {
        $error_msg := "Access denied"
        set @outlet_not_active
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshPool() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /orders/pending {
      params: { outlet_id: $outlet_id, limit: 20 }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $orders := response.data.orders
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        $outlet_status := response.data.outlet_status
        if count($orders) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /orders/pending {
      params: { outlet_id: $outlet_id, limit: 20, cursor: $next_cursor }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $orders := append($orders, response.data.orders)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

API {
  GetPendingOrders {
    request: GET /orders/pending
    params: {
      outlet_id!: ID
      limit: Integer := 20
      cursor?: String
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        orders: Array({
          order_id: ID
          order_no: String
          total_minor: Integer
          currency: String
          delivery_localities: [{
            locality: String
            city: String
            country_code: String
          }]
          created_at: DateTime
        })
        next_cursor?: String
        outlet_status: Enum(ACTIVE, SUSPENDED, CLOSED)
      }
    }

    errors: {
      401: unauthorized
      403: outlet_not_active_or_closed
      500: server_error
    }

    timeout_ms: 15000
    retry: exponential_backoff(3)
    cache: no_store
  }
}

NAVIGATION {
  on tap #order_card -> PendingOrderPreview {
    route: /orders/:order_id/preview
    params: { order_id: $order.pool_order_id, outlet_id: $outlet_id }
    presentation: push
  }

  on tap #claim_btn -> PendingOrderPreview {
    route: /orders/:order_id/preview
    params: { order_id: $order.pool_order_id, outlet_id: $outlet_id }
    presentation: push
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  pending_pool_viewed {
    trigger: screen.view
    props: {
      order_count: count($orders)
      outlet_status: $outlet_status
    }
  }

  pending_pool_pulled_to_refresh {
    trigger: on_refresh
    props: {
      previous_count: count($orders)
    }
  }

  pending_pool_next_page_loaded {
    trigger: loadNextPage.success
    props: {
      new_count: count(response.data.orders)
    }
  }
}

A11Y {
  screen_title: copy.orders.pending_pool.title

  focus_order: [
    #title,
    #order_card (repeated)
  ]

  screen_reader {
    #not_active_banner: announce_when_visible
    #empty_state: announce_when_visible
    #order_card: "Order {order_no}, delivery to {locality} {city}, total {total_display}"
    #claim_btn: "View and claim order {order_no}"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-POOL-NETWORK {
    when: network unavailable
    ui: show implicit offline banner
    recovery: pull_to_refresh after network returns
  }

  ERR-POOL-403 {
    when: GetPendingOrders returns 403
    ui: show #not_active_banner, hide #pool_list
    recovery: outlet administrator activates outlet
  }

  ERR-POOL-SERVER {
    when: GetPendingOrders returns 500
    ui: show #error_banner
    recovery: pull_to_refresh retries
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator navigates to Pending tab
    Then skeleton loading cards are shown while data loads

  AC-02:
    Given pending orders exist
    When pool loads successfully
    Then order cards show order_no, delivery_area (locality + city only), total, and relative timestamp

  AC-03:
    Given pool loaded
    Then no full address lines, recipient name, or phone number are visible in any card

  AC-04:
    Given no pending orders
    When pool loads
    Then empty state illustration with message "No pending orders right now. Check back soon." is shown

  AC-05:
    Given pool is populated
    When user pulls down
    Then refresh fetches new data and replaces list

  AC-06:
    Given more items exist
    When user scrolls near bottom
    Then next page appends to list

  AC-07:
    Given outlet is SUSPENDED or CLOSED
    When pool loads
    Then OUTLET_NOT_ACTIVE banner is shown and claim buttons are disabled

  AC-08:
    Given pool card
    When user taps card or claim button
    Then navigates to PendingOrderPreview screen

  AC-09:
    Given pool loaded
    When user taps back
    Then returns to TabShell
}
