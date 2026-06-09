// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN CashLedger v1

META {
  feature: Cash
  owner: Finance Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator or cash supervisor views the append-only cash ledger for an outlet.
  Entries are created automatically by the server (walk-in sales, COD deliveries, cash reports).
  No editing or deletion possible.
}

ROUTE {
  path: /cash/ledger
  type: screen
  auth: required
  params: { outlet_id!: ID }
}

ACTORS {
  primary: Outlet Operator, Cash Supervisor
  systems: [CashAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $entries: Array(CashLedgerEntry) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id/cash-ledger
        cache: none
  write:
    - analytics: ledger viewed
}

COPY {
  ledger.title: "Cash Ledger"
  ledger.empty: "No cash ledger entries yet."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #entries_list, #overlay] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.ledger.title style: heading_lg }

  #entries_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $entries item: #entry_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #entry_row: ListItem {
    repeat_for: $entries as $e
    children: [#e_type, #e_delta, #e_owner, #e_date]
  }
  #e_type: Txt { in: #entry_row text: localizeEntryType($e.entry_type) style: body_lg }
  #e_delta: Txt { in: #entry_row text: ($e.amount_delta_minor > 0 ? "+" : "") + formatMoney($e.amount_delta_minor, $e.currency) style: label_md }
  #e_owner: Txt { in: #entry_row text: $e.owner_type style: body_sm }
  #e_date: Txt { in: #entry_row text: formatDate($e.created_at) style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.ledger.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $entries.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $entries.not_empty }
  @empty { trigger: refreshList.succeeded when $entries.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $entries.not_empty -> @loaded
  @loading + api.success when $entries.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Cash ledger entries are append-only and cannot be edited or deleted.
  BR-02: Sorted by created_at desc, id desc (newest first).
  BR-03: amount_delta_minor: positive = cash entering custody; negative = cash leaving.
  BR-04: LEDGER_IMMUTABLE (422) if any edit is attempted — show error.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await CashAPI.getLedger({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $entries := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $entries.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await CashAPI.getLedger({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $entries := $entries.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
}

API {
  CashAPI.getLedger {
    request: GET /v1/outlets/:outlet_id/cash-ledger
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [CashLedgerEntry], next_cursor: String|null } }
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

NAVIGATION { back_behavior { default: previous_screen } }

ANALYTICS {
  ledger_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Cash Ledger"
  focus_order: [#entries_list]
  screen_reader { #entry_row: "{entry_type}, delta {amount_delta}, {owner_type}, {date}" }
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
    Given ledger entries exist
    Then listed newest-first with type, delta, owner, date

  AC-02:
    Given positive delta
    Then shown as "+{amount}"

  AC-03:
    Given no entries
    Then empty state shown
