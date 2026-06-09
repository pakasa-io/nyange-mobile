// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN WalkInSaleHistory v1

META {
  feature: Sales
  owner: Commerce Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator views the paginated history of walk-in sales for their outlet.
  Uses GET /v1/outlets/:id/walk-in-sales (newest-first).
}

SCOPE {
  in:
    - Paginated walk-in sale list
    - Sale number, total, date per row
    - Navigate to receipt detail (CashReceiptDetail via sale.receipt_id)

  out:
    - Sale editing (immutable)
    - Voiding (post-MVP)
}

ROUTE {
  path: /sales/walk-in/history
  type: screen
  auth: required
  params: { outlet_id!: ID }
}

ACTORS {
  primary: Outlet Operator
  systems: [WalkInSalesAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $sales: Array(WalkInSale) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id/walk-in-sales
        cache: none
  write:
    - analytics: history viewed
}

COPY {
  walkin_history.title: "Walk-In Sales"
  walkin_history.empty: "No walk-in sales recorded yet."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #sales_list, #overlay]
  }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.walkin_history.title style: heading_lg }

  #sales_list: List {
    in: #screen
    pos: below(#list_header, none)
    size: w:fill h:fill
    data: $sales
    item: #sale_row
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshList()
  }

  #sale_row: ListItem {
    repeat_for: $sales as $sale
    children: [#row_no, #row_total, #row_date]
    on_tap: nav CashReceiptDetail { receipt_id: $sale.receipt_id }
  }

  #row_no: Txt { in: #sale_row text: $sale.sale_no style: body_lg }
  #row_total: Txt { in: #sale_row text: formatMoney($sale.total_minor, $sale.currency) style: label_md }
  #row_date: Txt { in: #sale_row text: formatDate($sale.created_at) style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.walkin_history.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $sales.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $sales.not_empty }
  @empty { trigger: refreshList.succeeded when $sales.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $sales.not_empty -> @loaded
  @loading + api.success when $sales.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: GET /v1/outlets/:id/walk-in-sales requires cash.walkin_sale.read grant.
  BR-02: Sorted newest-first.
  BR-03: Walk-in sale receipts are WALKIN_SALE source_type; not included in cash reports.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await WalkInSalesAPI.listSales({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $sales := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $sales.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await WalkInSalesAPI.listSales({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $sales := $sales.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #sale_row do nav CashReceiptDetail { receipt_id: $sale.receipt_id }
}

API {
  WalkInSalesAPI.listSales {
    request: GET /v1/outlets/:outlet_id/walk-in-sales
    auth: bearer
    params: { outlet_id: ID, limit: Integer, cursor?: String }
    success 200: { data: { items: [WalkInSale], next_cursor: String|null } }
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
  on sale_row.tap -> CashReceiptDetail { route: /cash/receipts/:receipt_id }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  walkin_history_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  sale_row_tapped { trigger: tap #sale_row; props: { sale_id: $sale.id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Walk-In Sale History"
  focus_order: [#sales_list]
  screen_reader { #sale_row: "Sale {sale_no}, {total_display}, {date}" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-500 { when: 5xx; ui: show error; recovery: pull to refresh }
}

ACCEPTANCE {
  AC-01:
    Given walk-in sales exist
    Then listed newest-first with sale_no, total, and date

  AC-02:
    Given no sales
    Then empty state shown

  AC-03:
    Given user taps sale row
    Then CashReceiptDetail opens for that sale's receipt
