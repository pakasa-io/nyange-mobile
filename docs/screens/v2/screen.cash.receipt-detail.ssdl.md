// @import shared.layout.ssdl.md#DefaultShell
// @import shared.copy-keys.ssdl.md

SCREEN CashReceiptDetail v1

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
  Show full details of a single cash receipt (WALKIN_SALE or ONLINE_COD).
  Immutable — no editing. Useful for audit trail and agent cash report context.
}

ROUTE {
  path: /cash/receipts/:receipt_id
  type: screen
  auth: required
  params: { receipt_id!: ID }
}

ACTORS {
  primary: Outlet Operator, Delivery Agent, Cash Supervisor
  systems: [CashAPI, AnalyticsService]
}

MODEL {
  $receipt_id!: ID
  $receipt?: CashReceipt
  $error_msg?: String
  $amount_display ==> formatMoney($receipt.amount_minor, $receipt.currency)
}

DATA {
  source: remote
  read:
    - route_param: receipt_id
    - remote: GET /v1/cash/receipts/:receipt_id
        cache: stale_while_revalidate ttl:60
  write:
    - analytics: receipt viewed
}

COPY {
  receipt_detail.title: "Receipt"
  receipt_detail.receipt_no: "Receipt #"
  receipt_detail.source: "Source"
  receipt_detail.amount: "Amount"
  receipt_detail.status: "Status"
  receipt_detail.collected_by: "Collected By"
  receipt_detail.date: "Date"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#content, #overlay] }

  #content: Scroll {
    in: #screen size: w:fill h:fill pad: lg
    children: [#receipt_header, #receipt_body, #error_banner]
  }

  #receipt_header: HStack { in: #content align: main:space_between children: [#receipt_no, #status_badge] }
  #receipt_no: Txt { in: #receipt_header text: copy.receipt_detail.receipt_no + $receipt.receipt_no style: heading_md }
  #status_badge: Badge { in: #receipt_header text: localizeStatus($receipt.status) style: label_md }

  #receipt_body: VStack { in: #content pos: below(#receipt_header, lg) gap: md }

  // Detail rows
  #amount_row: HStack { in: #receipt_body align: main:space_between children: [#amount_label, #amount_value] }
  #amount_label: Txt { in: #amount_row text: copy.receipt_detail.amount style: label_md }
  #amount_value: Txt { in: #amount_row text: $amount_display style: heading_sm }

  #source_row: HStack { in: #receipt_body align: main:space_between children: [#source_label, #source_value] }
  #source_label: Txt { in: #source_row text: copy.receipt_detail.source style: label_md }
  #source_value: Txt { in: #source_row text: $receipt.source_type style: body_md }

  #date_row: HStack { in: #receipt_body align: main:space_between children: [#date_label, #date_value] }
  #date_label: Txt { in: #date_row text: copy.receipt_detail.date style: label_md }
  #date_value: Txt { in: #date_row text: formatDate($receipt.created_at) style: body_md }

  #error_banner: Banner { in: #content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadReceipt.succeeded }
  @error { trigger: loadReceipt.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
}

LIFECYCLE { on screen.appear do loadReceipt() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Receipts are immutable (no editing, no voiding in MVP).
  BR-02: Amount is always server-authoritative integer minor units.
  BR-03: WALKIN_SALE receipts cannot be added to cash reports.
}

ACTIONS {
  loadReceipt() {
    set @loading
    response = await CashAPI.getReceipt($receipt_id)
    match response.status:
      200 => { $receipt := response.body.data; set @loaded; emit receipt_viewed { receipt_id: $receipt_id } }
      404 => { $error_msg := copy.common.error.not_found; set @error }
      else => { $error_msg := copy.common.error.generic; set @error }
  }
}

FLOW {
  on screen.appear do loadReceipt()
}

API {
  CashAPI.getReceipt {
    request: GET /v1/cash/receipts/:receipt_id
    auth: bearer
    success 200: { data: CashReceipt }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: ERR-403
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: stale_while_revalidate ttl:60
  }
}

NAVIGATION { back_behavior { default: previous_screen } }

ANALYTICS {
  receipt_viewed { trigger: screen.view; props: { receipt_id: $receipt_id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Cash Receipt"
  focus_order: [#receipt_header, #receipt_body]
  screen_reader { #amount_value: "Amount: {amount_display}" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-403 { when: 403; ui: show access denied; recovery: go back }
  ERR-404 { when: 404; ui: show not found; recovery: go back }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given receipt detail opened
    Then receipt_no, amount, source, status, and date are displayed

  AC-02:
    Given receipt not found
    Then not found error shown
