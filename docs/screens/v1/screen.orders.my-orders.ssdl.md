# screen.orders.my-orders.ssdl.md — My Orders Screen
#
# Customer order history. Paginated list (newest-first, cursor-based)
# with optional status filter and pull-to-refresh.

SCREEN MyOrders v1

META {
  feature: Orders
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display the customer's order history in a paginated, newest-first list. Support optional status filtering and pull-to-refresh. Each card shows order_no, status badge, total, item count, and creation date.
}

SCOPE {
  in:
    - Paginated list (cursor-based, 20 items/page) of customer orders
    - Optional status filter (PENDING, CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED)
    - Each card: order_no, status badge, formatted total, item count, created_at
    - Tap navigates to Order Detail (customer view)
    - Empty state
    - Pull-to-refresh

  out:
    - Order actions (cancel, etc.) — in Order Detail
    - Bulk actions
    - Outlet-side order views
}

ROUTE {
  path: /orders/my
  type: screen
  auth: required
}

uses: shared.copy-keys.ssdl.md
uses: shared.order-model.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.skeleton-loader.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

MODEL {
  $orders: Array(OrderCard)
  $orders_loading: Boolean := true
  $orders_loading_more: Boolean := false
  $has_error: Boolean := false
  $error_msg?: String

  $next_cursor?: String
  $has_next_page: Boolean := false

  $selected_status?: String

  $is_empty ==> count($orders) == 0 && !$orders_loading
  $has_active_filter ==> $selected_status.exists
}

STRUCT OrderCard {
  $order_id: ID
  $order_no: String
  $order_status: String
  $status_label: String
  $total_minor: Integer
  $currency: String
  $item_count: Integer
  $created_at: DateTime
  $created_at_display: String
  $total_display ==> formatMoney($total_minor, $currency)
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#orders_content]
  }

  #orders_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [pull_to_refresh, preserve_scroll_position]

    children {
      #header: VStack {
        pos: top
        gap: sm

        children {
          #title: Txt {
            text: copy.orders.my.title
            size: xl
            align: start
          }
        }
      }

      #status_filter: Select {
        pos: below(#header, md)
        size: w:fill h:lg
        bind: $selected_status
        placeholder: "Filter by Status"
        options: [
          { label: "All", value: null },
          { label: "Pending", value: "PENDING" },
          { label: "Claimed", value: "CLAIMED" },
          { label: "Ready for Pickup", value: "READY_FOR_PICKUP" },
          { label: "Out for Delivery", value: "OUT_FOR_DELIVERY" },
          { label: "Delivered", value: "DELIVERED" },
          { label: "Cancelled", value: "CUSTOMER_CANCELLED" },
          { label: "Delivery Failed", value: "DELIVERY_FAILED" }
        ]
        on_change: applyStatusFilter()
      }

      #error_banner: Banner {
        pos: below(#status_filter, md)
        size: w:fill h:hug
        visible_when: $has_error
        text: $error_msg?
        retry_action: retry: loadOrders()
        retry_label: copy.common.retry
      }

      #loading_skeletons: VStack {
        pos: below(#status_filter, md)
        gap: md
        visible_when: $orders_loading

        repeat_for: range(1, 5)

        children {
          #skeleton_item: Skeleton {
            size: w:fill h:xl
            type: card
          }
        }
      }

      #orders_list: VStack {
        pos: below(#status_filter, md)
        gap: md
        visible_when: !$orders_loading && !$has_error && !$is_empty

        repeat_for: $orders as $order

        children {
          #order_card: Card {
            size: w:fill h:hug
            pad: md
            gap: sm
            on_tap: nav OrderDetailCustomer { params: { order_id: $order.order_id } }

            children {
              #card_header: HStack {
                align: main:space_between cross:center

                children {
                  #order_no: Txt {
                    text: $order.order_no
                    size: md
                    align: start
                  }

                  #status_badge: Badge {
                    text: $order.status_label
                    size: xxs
                    uses: components.status-badge
                  }
                }
              }

              #card_body: HStack {
                align: main:space_between cross:end

                children {
                  #card_meta: VStack {
                    gap: xxs

                    children {
                      #item_count: Txt {
                        text: string($order.item_count) + " items"
                        size: sm
                      }

                      #created_at: Txt {
                        text: $order.created_at_display
                        size: xs
                      }
                    }
                  }

                  #order_total: Txt {
                    text: $order.total_display
                    size: md
                    align: end
                  }
                }
              }
            }
          }
        }
      }

      #load_more_loader: Spinner {
        pos: below(#orders_list, md)
        size: md
        align: center
        visible_when: $orders_loading_more
      }

      #empty_state: Container {
        pos: below(#status_filter, xl)
        visible_when: $is_empty && !$orders_loading
        uses: components.empty-state

        children {
          #empty_title_text: Txt {
            text: $has_active_filter ? "No orders matching this filter" : copy.orders.my.empty
          }

          #empty_subtitle_text: Txt {
            text: $has_active_filter ? "Try selecting a different status." : ""
            visible_when: $has_active_filter
          }

          #empty_action_btn: Btn {
            text: $has_active_filter ? "Show All" : copy.home.tile.catalog
            size: w:hug h:lg
            on_tap: $has_active_filter ? clearFilter() : nav Catalog
          }
        }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeletons, hide #orders_list
    allowed_actions: []
  }

  @loaded {
    trigger: loadOrders.success when count($orders) > 0
    ui: hide #loading_skeletons, show #orders_list
    allowed_actions: [tapOrder, filter, pullToRefresh]
  }

  @loading_more {
    trigger: loadNextPage.started
    ui: show #load_more_loader
    allowed_actions: [tapOrder]
  }

  @refreshing {
    trigger: pull_to_refresh
    ui: show pull-to-refresh indicator
    allowed_actions: []
  }

  @empty {
    trigger: loadOrders.success when count($orders) == 0
    ui: hide #loading_skeletons, show #empty_state
    allowed_actions: [tapEmptyAction, pullToRefresh]
  }

  @error {
    trigger: loadOrders.failed
    ui: hide #loading_skeletons, show #error_banner
    allowed_actions: [retry]
  }
}

STATE_TRANSITIONS {
  @loading + loadOrders.success when count($orders) > 0 -> @loaded
  @loading + loadOrders.success when count($orders) == 0 -> @empty
  @loading + loadOrders.failure -> @error
  @loaded + scroll.near_end -> @loading_more
  @loading_more + loadNextPage.success -> @loaded
  @loaded + status_filter.changed -> @loading
  @empty + clearFilter -> @loading
  @error + tap #retry_btn -> @loading
  @loaded + pull_to_refresh -> @refreshing
  @refreshing + loadOrders.success -> @loaded
}

BUSINESS_RULES {
  BR-01: Orders are listed newest-first by created_at
  BR-02: Cursor-based pagination, 20 items per page
  BR-03: Status filter resets pagination and reloads from first page
  BR-04: Total is shown in formatted minor units
  BR-05: Status badge colors follow the standard convention (see components.status-badge)
}

ACTIONS {
  loadOrders() {
    set @loading
    $orders_loading := true
    $has_error := false
    $error_msg := null
    $orders := []
    $next_cursor := null

    fetchOrders(null)

    emit my_orders_viewed {
      status_filter: $selected_status
    }
  }

  fetchOrders(cursor?) {
    $orders_loading_more := cursor.exists

    response = await OrdersAPI.getMyOrders({
      cursor: cursor?,
      limit: 20,
      status: $selected_status?
    })

    match response.status:
      200 => {
        if cursor.exists:
          $orders.append(response.data.items)
        else:
          $orders := response.data.items

        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists

        $orders_loading := false
        $orders_loading_more := false

        if count($orders) == 0:
          set @empty
        else:
          set @loaded
      }
      else => {
        $orders_loading := false
        $orders_loading_more := false
        $has_error := true
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page or $orders_loading_more:
      return

    fetchOrders($next_cursor)
  }

  applyStatusFilter() {
    loadOrders()
    emit order_status_filtered {
      status: $selected_status
    }
  }

  clearFilter() {
    $selected_status := null
    loadOrders()
  }
}

FLOW {
  on screen.view do loadOrders()
  on pull_to_refresh #orders_content do loadOrders()
  on scroll.near_end #orders_content when $has_next_page do loadNextPage()
  on change #status_filter do applyStatusFilter()
  on tap #order_card do nav OrderDetailCustomer { params: { order_id: $order.order_id } }
}

API {
  OrdersAPI.getMyOrders {
    request: GET /orders/my

    params: {
      cursor?: String
      limit: Integer := 20
      status?: String
    }

    success 200: {
      items: Array(OrderCard)
      next_cursor?: String
      total_count: Integer
    }

    errors: {
      401: unauthorized
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: required
  }
}

NAVIGATION {
  on tap #order_card -> OrderDetailCustomer {
    route: /orders/:order_id
    params: { order_id: $order.order_id }
    presentation: push
  }

  on tap #empty_action_btn when !$has_active_filter -> Catalog {
    route: /catalog
  }
}

ANALYTICS {
  my_orders_viewed {
    trigger: screen.view
    props: {
      status_filter: $selected_status
    }
  }

  order_status_filtered {
    trigger: change #status_filter
    props: {
      status: $selected_status
    }
  }

  my_orders_order_tapped {
    trigger: tap #order_card
    props: {
      order_id: $order.order_id
      order_status: $order.order_status
    }
  }

  my_orders_load_more {
    trigger: loadNextPage
    props: {
      current_count: count($orders)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "My Orders"

  focus_order: [
    #status_filter,
    #order_card items in list order
  ]

  screen_reader {
    #order_card: "Order $order.order_no, status $order.status_label, $order.item_count items, total $order.total_display, $order.created_at_display"
    #empty_state: announce $has_active_filter ? "No orders with this status" : "No orders yet"
    #status_filter: "Filter orders by status"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-EMPTY {
    when: count($orders) == 0
    ui: show #empty_state
    recovery: user adjusts filter or browses catalog
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: pull-to-refresh or tap retry
  }

  ERR-SERVER {
    when: OrdersAPI.getMyOrders returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: tap retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens MyOrders
    Then GET /orders/my is called
    And loading skeletons are shown

  AC-02:
    Given orders exist
    When data loads
    Then order cards show order_no, status badge, total, item count, and date

  AC-03:
    Given user selects a status filter
    Then orders reload filtered by selected status

  AC-04:
    Given no orders match filter
    Then empty state shows "No orders matching this filter" with "Show All" action

  AC-05:
    Given no orders at all
    Then empty state shows "No orders yet" with "Browse Products" action

  AC-06:
    Given $has_next_page is true
    When user scrolls near bottom
    Then next page is loaded and appended

  AC-07:
    Given user taps an order card
    Then navigation to OrderDetailCustomer occurs with order_id param

  AC-08:
    Given user pull-to-refreshes
    Then orders reload from first page preserving filter
}
