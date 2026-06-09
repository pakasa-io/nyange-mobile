# screen.sales.walk-in-history.ssdl.md — Walk-In Sale History
#
# Paginated list of past walk-in sales for an outlet. Each card
# shows sale_no, total, and timestamp. Tap navigates to sale detail.

SCREEN WalkInSaleHistory v1

META {
  feature: Sales / Walk-In
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet operators to review past walk-in sales. Provides a
  chronological, paginated list with the ability to drill into
  individual sale details.
}

SCOPE {
  in:
    - Cursor-paginated list of past walk-in sales, newest first
    - Each card: sale_no, total, timestamp
    - Tap to view sale detail
    - Pull-to-refresh, infinite scroll
    - Empty state

  out:
    - Editing past sales
    - Online orders
    - Reporting / analytics (separate screens)
}

ROUTE {
  path: /sales/history
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: OutletOperator
  secondary: SalesService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (inventory/cash tab -> "Sale History")
  - from: WalkInSaleConfirmation
}

EXIT {
  - to: WalkInSaleConfirmation
    when: tap sale card (view-only reprint view)

  - to: TabShell
    when: back navigation
}

MODEL {
  $outlet_id!: ID
  $sales: Array(SaleSummary) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($sales) == 0 && !$is_loading
}

STRUCT SaleSummary {
  $sale_id: ID
  $sale_no: String
  $sale_total_minor: Integer
  $sale_currency: String
  $sale_created_at: DateTime
  $total_display ==> formatMoney($sale_total_minor, $sale_currency)
}

COPY {
  history.title: copy.sale.history.title
  history.empty: copy.sale.history.empty
  history.sale_no: "Sale"
  history.total: copy.orders.detail.total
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
    on_refresh: refreshSales()
    children: [#header, #skeleton_list, #sales_list, #empty_state]
  }

  #header: VStack {
    in: #content
    pos: top
    gap: xs
    visible_when: !$is_loading
    children {
      #title: Txt {
        text: copy.sale.history.title
        size: xl
      }
      #count_hint: Txt {
        text: format("{count} sales", count($sales))
        size: xxs
      }
    }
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

  #sales_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: !$is_empty && !$is_loading
    gap: sm
    data: $sales
    item: #sale_card
  }

  #sale_card: Card {
    repeat_for: $sales as $sale
    size: w:fill h:hug
    pad: md
    gap: sm
    on_tap: nav WalkInSaleConfirmation {
      route: /sales/{sale.sale_id}/confirmed
      params: {
        sale_id: $sale.sale_id,
        sale_no: $sale.sale_no,
        total_minor: $sale.sale_total_minor,
        created_at: $sale.sale_created_at
      }
    }
    children {
      #sale_card_header: HStack {
        align: main:space_between cross:center
        children {
          #sale_no_text: Txt {
            text: format("{label} {no}", copy.sale.confirmation.sale_no, $sale.sale_no)
            size: md
          }
          #sale_total: Txt {
            text: $sale.total_display
            size: md
          }
        }
      }

      #sale_card_footer: Txt {
        text: formatDateTime($sale.sale_created_at)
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
        source: "empty_sales"
      }
      #empty_text: Txt {
        text: copy.sale.history.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#sales_list, md)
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
    trigger: api.success GetWalkInSales
    ui: show sale cards
    allowed_actions: [tapCard, scroll_next, pull_to_refresh]
  }

  @empty {
    trigger: $is_empty == true
    ui: show "No sales recorded yet."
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
    trigger: api.failure GetWalkInSales
    ui: show error banner with retry
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-WSH-01: Sale history is scoped to a single outlet.
  BR-WSH-02: Sales are immutable after creation — no editing of historical sales.
  BR-WSH-03: Cursor pagination, newest sales first.
  BR-WSH-04: Each sale card navigates to the confirmation view (view-only reprint).
}

FLOW {
  on screen.view do loadSales()

  on pull_to_refresh #content do refreshSales()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #sale_card do nav WalkInSaleConfirmation {
    route: /sales/{sale.sale_id}/confirmed
    params: {
      sale_id: $sale.sale_id,
      sale_no: $sale.sale_no,
      total_minor: $sale.sale_total_minor,
      created_at: $sale.sale_created_at
    }
  }
}

ACTIONS {
  loadSales() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/walk-in-sales {
      params: { limit: 20 }
    }

    $is_loading := false

    match response.status:
      200 => {
        $sales := response.data.sales
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit walk_in_sale_history_viewed { outlet_id: $outlet_id, sale_count: count($sales) }
        if count($sales) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshSales() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/walk-in-sales {
      params: { limit: 20 }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $sales := response.data.sales
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($sales) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /outlets/{outlet_id}/walk-in-sales {
      params: { limit: 20, cursor: $next_cursor }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $sales := append($sales, response.data.sales)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

API {
  GetWalkInSales {
    request: GET /outlets/:outlet_id/walk-in-sales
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
        sales: Array({
          sale_id: ID
          sale_no: String
          total_minor: Integer
          currency: String
          created_at: DateTime
        })
        next_cursor?: String
      }
    }
    errors: {
      401: unauthorized
      403: outlet_not_accessible
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: no_store
  }
}

NAVIGATION {
  on tap #sale_card -> WalkInSaleConfirmation {
    route: /sales/:sale_id/confirmed
    params: {
      sale_id: $sale.sale_id,
      sale_no: $sale.sale_no,
      total_minor: $sale.sale_total_minor,
      created_at: $sale.sale_created_at
    }
    presentation: push
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  walk_in_sale_history_viewed {
    trigger: screen.view
    props: { outlet_id: $outlet_id, sale_count: count($sales) }
  }

  walk_in_sale_history_card_tapped {
    trigger: tap #sale_card
    props: { sale_id: $sale.sale_id }
  }
}

A11Y {
  screen_title: copy.sale.history.title

  focus_order: [
    #title,
    #sale_card (repeated)
  ]

  screen_reader {
    #sale_card: "Sale {sale_no}, total {total_display}, {formatDateTime(sale_created_at)}"
    #empty_state: announce_when_visible - copy.sale.history.empty
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-WSH-NETWORK {
    when: network unavailable
    ui: offline indicator
    recovery: pull_to_refresh
  }

  ERR-WSH-SERVER {
    when: GetWalkInSales returns 500
    ui: error banner with retry
    recovery: pull_to_refresh
  }

  ERR-WSH-403 {
    when: GetWalkInSales returns 403
    ui: "Access denied" message
    recovery: navigate back
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator navigates to sale history
    Then skeleton loading cards are shown

  AC-02:
    Given past sales exist
    When history loads
    Then each card shows sale_no, total, and timestamp

  AC-03:
    Given no past sales
    When history loads
    Then "No sales recorded yet." empty state is shown

  AC-04:
    Given sale history populated
    When user pulls down to refresh
    Then list refreshes with latest sales

  AC-05:
    Given more pages exist
    When user scrolls near bottom
    Then next page appends to list

  AC-06:
    Given a sale card is tapped
    When user navigates
    Then WalkInSaleConfirmation view is shown with that sale's data

  AC-07:
    Given sale cards
    Then no edit buttons or controls exist — sales are read-only
}
