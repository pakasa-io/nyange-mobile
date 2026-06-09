// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN CashReceiptsList v1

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
  Outlet operator or cash supervisor views cash receipts for an outlet.
  Delivery agents view their own ONLINE_COD receipts (basis for cash reports).
  Uses GET /v1/cash/receipts/{id} for individual reads; list is accessed via cash ledger
  or delivery task context. This screen aggregates receipt references for display.
}

SCOPE {
  in:
    - List of cash receipts scoped to outlet (operator/supervisor) or agent (delivery agent)
    - Status badge (RECORDED/REPORTED/ACCEPTED)
    - Navigate to CashReceiptDetail

  out:
    - Receipt editing (immutable)
    - Voiding (post-MVP)
    - Filter by source_type (post-MVP)
}

ROUTE {
  path: /cash/receipts
  type: screen
  auth: required
  params: {
    outlet_id!: ID
    source_filter?: Enum(WALKIN_SALE, ONLINE_COD)
  }
}

ACTORS {
  primary: Outlet Operator, Delivery Agent, Cash Supervisor
  systems: [CashAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $source_filter?: Enum(WALKIN_SALE, ONLINE_COD)
  $receipts: Array(CashReceipt) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id/cash-ledger (to derive receipt IDs)
        // Note: No dedicated receipt list endpoint. Receipts accessed via ledger entries
        // or delivery task cash receipt references in MVP.
        cache: none
  write:
    - analytics: receipts viewed
}

COPY {
  receipts_list.title: "Cash Receipts"
  receipts_list.empty: "No receipts yet."
  receipts_list.source_cod: "COD"
  receipts_list.source_walkin: "Walk-In"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #receipts_list, #overlay] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.receipts_list.title style: heading_lg }

  #receipts_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $receipts item: #receipt_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #receipt_row: ListItem {
    repeat_for: $receipts as $r
    children: [#r_no, #r_amount, #r_type, #r_status]
    on_tap: nav CashReceiptDetail { receipt_id: $r.id }
  }
  #r_no: Txt { in: #receipt_row text: $r.receipt_no style: body_lg }
  #r_amount: Txt { in: #receipt_row text: formatMoney($r.amount_minor, $r.currency) style: label_md }
  #r_type: Badge { in: #receipt_row text: $r.source_type == "WALKIN_SALE" ? copy.receipts_list.source_walkin : copy.receipts_list.source_cod style: label_sm }
  #r_status: Badge { in: #receipt_row text: localizeStatus($r.status) style: label_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.receipts_list.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $receipts.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $receipts.not_empty }
  @empty { trigger: refreshList.succeeded when $receipts.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $receipts.not_empty -> @loaded
  @loading + api.success when $receipts.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
}

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: RECORDED receipts are eligible for cash report submission (ONLINE_COD only).
  BR-02: REPORTED receipts cannot be added to a new cash report.
  BR-03: Walk-in receipts (WALKIN_SALE source_type) do not appear in cash reports.
  BR-04: Delivery agents see only their own COD receipts; supervisors/operators see all.
}

ACTIONS {
  refreshList() {
    set @loading
    // NOTE: Use ledger entries to discover receipts, or store receipt IDs from delivery completions.
    // In MVP, receipts are accessed individually. This list is a best-effort aggregation.
    response = await CashAPI.getLedger({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        // Extract unique receipt_ids from ledger entries
        receiptIds = response.body.data.items.filter(e => e.cash_receipt_id.exists).map(e => e.cash_receipt_id).unique()
        $receipts := await Promise.all(receiptIds.map(id => CashAPI.getReceipt(id))).filter(r => r.status == 200).map(r => r.body.data)
        set $receipts.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on tap #receipt_row do nav CashReceiptDetail { receipt_id: $r.id }
}

API {
  CashAPI.getLedger {
    request: GET /v1/outlets/:outlet_id/cash-ledger
    auth: bearer
    params: { limit: Integer }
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

  CashAPI.getReceipt {
    request: GET /v1/cash/receipts/:receipt_id
    auth: bearer
    success 200: { data: CashReceipt }
    errors: {
      401: session_expired  // handled: globally
      404: not_found        // handled: silently
      500: server_error     // handled: silently
    }
    timeout_ms: 5000
    retry: none
    cache: stale_while_revalidate ttl:60
  }
}

NAVIGATION {
  on receipt_row.tap -> CashReceiptDetail { route: /cash/receipts/:receipt_id }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  receipts_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  receipt_tapped { trigger: tap #receipt_row; props: { receipt_id: $r.id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Cash Receipts"
  focus_order: [#receipts_list]
  screen_reader { #receipt_row: "Receipt {receipt_no}, {amount}, {type}, {status}" }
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
    Given receipts exist
    Then listed with receipt_no, amount, type badge, and status badge

  AC-02:
    Given user taps receipt row
    Then CashReceiptDetail opens

  AC-03:
    Given no receipts
    Then empty state shown
