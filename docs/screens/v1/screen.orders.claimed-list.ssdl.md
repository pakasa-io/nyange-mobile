# screen.orders.claimed-list.ssdl.md — Claimed Orders List
#
# Outlet operator's list of claimed orders. Shows both CLAIMED and
# READY_FOR_PICKUP statuses. Filtered from local state (no dedicated
# API endpoint). Tap navigates to full claimed order detail.

SCREEN ClaimedOrdersList v1

META {
  feature: Orders / Outlet Operations
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Provide outlet operators a view of all orders they have claimed,
  including those ready for pickup. Operators monitor order status
  and navigate to detail to take further actions.
}

SCOPE {
  in:
    - List of claimed orders (CLAIMED + READY_FOR_PICKUP statuses)
    - Each card: order_no, status badge, total, delivery area, timestamp
    - Tap to navigate to Claimed Order Detail
    - Empty state when no claimed orders
    - Pull-to-refresh

  out:
    - Orders in PENDING, OUT_FOR_DELIVERY, DELIVERED, FAILED, CANCELLED statuses
    - Mark ready or cancel claim actions (handled in detail screen)
    - New order claims (handled in pool screen)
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
  primary: OutletOperator (active outlet only)
  secondary: OrdersService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (tab_claimed)
    when: user is OutletOperator

  - from: ClaimedOrderDetail
    when: claim cancelled (order removed from claimed list)
}

EXIT {
  - to: ClaimedOrderDetail
    when: tap order card

  - to: TabShell
    when: back navigation
}

MODEL {
  $outlet_id!: ID
  $orders: Array(ClaimedOrder) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($orders) == 0 && !$is_loading
}

STRUCT ClaimedOrder {
  $order_id: ID
  $order_no: String
  $order_status: Enum(CLAIMED, READY_FOR_PICKUP)
  $order_total_minor: Integer
  $order_currency: String
  $delivery_area_summary: String
  $order_created_at: DateTime
  $total_display ==> formatMoney($order_total_minor, $order_currency)
}

COPY {
  claimed.title: copy.orders.claimed.title
  claimed.empty: copy.orders.claimed.empty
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
    on_refresh: refreshClaimedOrders()
    children: [#header, #skeleton_list, #order_list, #empty_state]
  }

  #header: VStack {
    in: #content
    pos: top
    gap: xs
    visible_when: !$is_loading
    children: [#title]
  }

  #title: Txt {
    in: #header
    text: copy.orders.claimed.title
    size: xl
  }

  #skeleton_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: $is_loading
    gap: md
    children: [#skel_1, #skel_2, #skel_3, #skel_4, #skel_5]
  }

  #skel_1: Skeleton { size: w:fill h:lg }
  #skel_2: Skeleton { size: w:fill h:lg }
  #skel_3: Skeleton { size: w:fill h:lg }
  #skel_4: Skeleton { size: w:fill h:lg }
  #skel_5: Skeleton { size: w:fill h:lg }

  #order_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: !$is_empty && !$is_loading
    gap: sm
    data: $orders
    item: #claimed_card
  }

  #claimed_card: Card {
    repeat_for: $orders as $order
    size: w:fill h:hug
    pad: md
    gap: sm
    on_tap: nav ClaimedOrderDetail { order_id: $order.order_id }
    children {
      #card_header: HStack {
        align: main:space_between cross:center
        children {
          #card_order_no: Txt {
            text: $order.order_no
            size: md
          }
          #card_status_badge: Badge {
            text: $order.order_status
            size: xxs
            pad: xxs
            color: mapStatusColor($order.order_status)
          }
        }
      }

      #card_body: HStack {
        align: main:space_between cross:center
        children {
          #card_delivery_area: Txt {
            text: $order.delivery_area_summary
            size: sm
          }
          #card_total: Txt {
            text: $order.total_display
            size: md
          }
        }
      }

      #card_footer: Txt {
        text: relativeTime($order.order_created_at)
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
        source: "empty_claimed_orders"
      }
      #empty_text: Txt {
        text: copy.orders.claimed.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#order_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show skeleton cards
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetClaimedOrders
    ui: show order list
    allowed_actions: [tapCard, pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: show empty illustration and text
    allowed_actions: [pull_to_refresh]
  }

  @refreshing {
    trigger: on_refresh
    ui: pull-to-refresh indicator
    allowed_actions: []
  }

  @loading_next {
    trigger: scroll.near_end && $has_next_page
    ui: show spinner at bottom
    allowed_actions: [pull_to_refresh]
  }

  @error {
    trigger: api.failure GetClaimedOrders
    ui: show error banner with retry
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-CLAIMED-01: Only orders with status CLAIMED or READY_FOR_PICKUP appear in this list.
  BR-CLAIMED-02: Orders are scoped to the outlet that claimed them.
  BR-CLAIMED-03: Full delivery address is visible in detail (navigate to see it).
  BR-CLAIMED-04: Outlet must be ACTIVE for operational actions; SUSPENDED allows viewing only.
  BR-CLAIMED-05: Cursor pagination, newest orders first.
}

FLOW {
  on screen.view do loadClaimedOrders()

  on pull_to_refresh #content do refreshClaimedOrders()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #claimed_card do nav ClaimedOrderDetail { order_id: $order.order_id }
}

ACTIONS {
  loadClaimedOrders() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/orders/claimed {
      params: {
        limit: 20,
        status: "CLAIMED,READY_FOR_PICKUP"
      }
    }

    $is_loading := false

    match response.status:
      200 => {
        $orders := response.data.orders
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit claimed_orders_viewed { order_count: count($orders) }
        if count($orders) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshClaimedOrders() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/orders/claimed {
      params: {
        limit: 20,
        status: "CLAIMED,READY_FOR_PICKUP"
      }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $orders := response.data.orders
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($orders) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /outlets/{outlet_id}/orders/claimed {
      params: {
        limit: 20,
        cursor: $next_cursor,
        status: "CLAIMED,READY_FOR_PICKUP"
      }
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
  GetClaimedOrders {
    request: GET /outlets/:outlet_id/orders/claimed
    params: {
      outlet_id!: ID
      limit: Integer := 20
      cursor?: String
      status?: String
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        orders: Array({
          order_id: ID
          order_no: String
          status: Enum(CLAIMED, READY_FOR_PICKUP)
          total_minor: Integer
          currency: String
          delivery_area_summary: String
          created_at: DateTime
        })
        next_cursor?: String
      }
    }
    errors: {
      401: unauthorized
      403: outlet_not_active
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: no_store
  }
}

NAVIGATION {
  on tap #claimed_card -> ClaimedOrderDetail {
    route: /orders/:order_id
    params: { order_id: $order.order_id }
    presentation: push
  }

  back_behavior {
    default: previous_screen (TabShell)
  }
}

ANALYTICS {
  claimed_orders_viewed {
    trigger: screen.view
    props: {
      order_count: count($orders)
    }
  }

  claimed_order_tapped {
    trigger: tap #claimed_card
    props: {
      order_id: $order.order_id,
      status: $order.order_status
    }
  }
}

A11Y {
  screen_title: copy.orders.claimed.title

  focus_order: [
    #title,
    #claimed_card (repeated)
  ]

  screen_reader {
    #claimed_card: "Order {order_no}, status {order_status}, {delivery_area_summary}, total {total_display}"
    #empty_state: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-CLAIMED-NETWORK {
    when: network unavailable
    ui: show offline indicator
    recovery: pull_to_refresh after network returns
  }

  ERR-CLAIMED-SERVER {
    when: GetClaimedOrders returns 500
    ui: show error banner with retry
    recovery: retry or pull_to_refresh
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator navigates to Claimed tab
    Then skeleton loading cards are shown while data loads

  AC-02:
    Given claimed orders exist
    When list loads successfully
    Then cards show order_no, status badge, total, delivery area summary, and timestamp

  AC-03:
    Given data loads
    Then only orders with CLAIMED and READY_FOR_PICKUP statuses appear

  AC-04:
    Given no claimed orders
    When list loads
    Then empty state with "No claimed orders." is shown

  AC-05:
    Given claimed list populated
    When user taps an order card
    Then navigates to ClaimedOrderDetail screen

  AC-06:
    Given claimed list populated
    When user pulls down to refresh
    Then list refreshes with latest data

  AC-07:
    Given more pages exist
    When user scrolls near bottom
    Then next page appends to list
}
