// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN CashReportAccept v1

META {
  feature: Cash
  owner: Finance Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Cash supervisor reviews a SUBMITTED cash report, physically counts the cash,
  enters counted_cash_minor, and accepts. Server transitions report to ACCEPTED,
  marks receipts ACCEPTED, and creates ledger entries (agent debit, outlet credit,
  optional CASH_OVER_SHORT variance entry).
}

SCOPE {
  in:
    - Report detail (agent, receipts, reported total)
    - Counted cash input field
    - Accept button (POST .../accept)
    - Display variance after acceptance

  out:
    - Report rejection (not in MVP — acceptance is unconditional)
    - Report editing
}

ROUTE {
  path: /cash/reports/:report_id
  type: screen
  auth: required
  params: { report_id!: ID }
}

ACTORS {
  primary: Cash Supervisor
  systems: [CashAPI, AnalyticsService]
}

ENTRY {
  - from: CashReportsList when report row tapped
}

EXIT {
  - to: CashReportsList on success (pop)
}

MODEL {
  $report_id!: ID
  $report?: CashReport
  $counted_cash_minor: Integer := 0
  $error_msg?: String
  $is_loading: Boolean := false
  $is_accepting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $reported_total_display ==> formatMoney($report.reported_total_minor, $report.currency)
  $counted_display ==> formatMoney($counted_cash_minor, $report.currency)
  $variance_minor ==> $counted_cash_minor - $report.reported_total_minor
  $has_variance ==> $variance_minor != 0
  $variance_display ==> ($variance_minor > 0 ? "+" : "") + formatMoney($variance_minor, $report.currency)
  $can_accept ==> $report.status == "SUBMITTED" && $counted_cash_minor >= 0 && !$is_accepting && !$is_offline
}

DATA {
  source: remote
  read:
    - route_param: report_id
    - remote: GET /v1/delivery/cash-reports/:report_id (via list)
        cache: none
  write:
    - analytics: acceptance events
}

COPY {
  report_accept.title: "Accept Cash Report"
  report_accept.section_details: "Report Details"
  report_accept.agent_label: "Agent"
  report_accept.reported_total: "Reported Total"
  report_accept.counted_label: "Counted Cash"
  report_accept.counted_hint: "Enter physical cash count"
  report_accept.variance_label: "Variance"
  report_accept.variance_over: "Cash Over (+{amount})"
  report_accept.variance_short: "Cash Short ({amount})"
  report_accept.accept: "Accept Report"
  report_accept.accepted_notice: "This report has already been accepted."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll {
    in: #screen size: w:fill h:fill pad: lg behavior: scroll_when_keyboard_open
    children: [#accept_title, #details_section, #receipts_section, #count_section, #variance_section, #error_section, #accepted_banner]
  }

  #accept_title: Txt { in: #form_content text: copy.report_accept.title style: heading_lg }

  #details_section: VStack { in: #form_content pos: below(#accept_title, lg) gap: md children: [#agent_row, #total_row] }
  #agent_row: HStack { in: #details_section align: main:space_between children: [#agent_label, #agent_value] }
  #agent_label: Txt { in: #agent_row text: copy.report_accept.agent_label style: label_md }
  #agent_value: Txt { in: #agent_row text: $report.agent_user_id style: body_md }
  #total_row: HStack { in: #details_section align: main:space_between children: [#total_label, #total_value] }
  #total_label: Txt { in: #total_row text: copy.report_accept.reported_total style: label_md }
  #total_value: Txt { in: #total_row text: $reported_total_display style: heading_sm }

  #receipts_section: VStack { in: #form_content pos: below(#details_section, lg) gap: sm children: [#receipts_label, #receipts_list] }
  #receipts_label: Txt { in: #receipts_section text: "Receipts" style: heading_sm }
  #receipts_list: VStack { in: #receipts_section gap: xs }

  #count_section: VStack {
    in: #form_content pos: below(#receipts_section, lg) gap: sm
    visible_when: $report.status == "SUBMITTED"
    children: [#count_label, #count_input]
  }
  #count_label: Txt { in: #count_section text: copy.report_accept.counted_label style: heading_sm }
  #count_input: Input {
    in: #count_section
    placeholder: copy.report_accept.counted_hint
    bind: $counted_cash_minor
    keyboard: number
    size: w:fill h:lg
    on_blur: recompute $variance_minor
    a11y: "Counted cash amount"
  }

  #variance_section: HStack {
    in: #form_content
    align: main:space_between
    visible_when: $has_variance && $counted_cash_minor > 0
    children: [#var_label, #var_value]
  }
  #var_label: Txt { in: #variance_section text: copy.report_accept.variance_label style: label_md }
  #var_value: Txt { in: #variance_section text: $variance_display style: label_md }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #accepted_banner: Banner {
    in: #form_content
    type: success
    text: copy.report_accept.accepted_notice
    visible_when: $report.status == "ACCEPTED"
  }

  #form_footer: Footer {
    in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md
    visible_when: $report.status == "SUBMITTED"
    children: [#accept_btn]
  }

  #accept_btn: Btn {
    in: #form_footer
    text: copy.report_accept.accept
    size: w:fill h:lg style: label_lg
    enabled_when: $can_accept
    loading_when: $is_accepting
    on_tap: acceptReport()
    a11y: "Accept cash report"
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadReport.succeeded }
  @accepting { trigger: acceptReport.started }
  @accepted { trigger: acceptReport.succeeded }
  @error { trigger: loadReport.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + tap #accept_btn when $can_accept -> @accepting
  @accepting + api.success -> @accepted
  @accepting + api.failure -> @loaded
}

LIFECYCLE { on screen.appear do loadReport() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Report must be SUBMITTED to show Accept button.
  BR-02: counted_cash_minor is entered by supervisor; server computes variance.
  BR-03: Variance (CASH_OVER or CASH_SHORT) generates CASH_OVER_SHORT ledger entry; no approval needed.
  BR-04: Idempotency-Key required.
  BR-05: No offline mutations.
  BR-06: Server transitions receipts to ACCEPTED atomically.
}

ACTIONS {
  loadReport() {
    set @loading
    // Load from list (no single report GET in MVP — access via list)
    response = await CashAPI.listReports({ outlet_id: $report.outlet_id, limit: 100 })
    $report := response.body.data.items.find(r => r.id == $report_id)
    if $report.exists: set @loaded
    else: set @error
  }

  acceptReport() {
    if !$can_accept: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("accept_report_" + $report_id)
    $is_accepting := true
    $error_msg := null
    set @accepting

    emit report_acceptance_submitted { report_id: $report_id, counted: $counted_cash_minor }

    response = await CashAPI.acceptReport($report_id, {
      counted_cash_minor: $counted_cash_minor,
      idempotency_key: $idempotency_key
    })

    $is_accepting := false

    match response.status:
      200 => {
        emit report_accepted { report_id: $report_id, variance: $variance_minor }
        set @accepted
        nav_back()
      }
      409 RESOURCE_VERSION_CONFLICT => {
        // Idempotency replay — already accepted
        set @accepted
        nav_back()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadReport()
  on tap #accept_btn when $can_accept do acceptReport()
  on input.change #count_input do recompute $variance_minor
}

API {
  CashAPI.acceptReport {
    request: POST /v1/delivery/cash-reports/:report_id/accept
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { counted_cash_minor: Integer }
    success 200: {}
    errors: {
      401: session_expired             // handled: globally
      404: not_found                   // handled: ERR-404
      409: outlet_not_active           // handled: ERR-409
      409: resource_version_conflict   // handled: ERR-409-vc
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on accept.success -> CashReportsList { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  report_accept_viewed { trigger: screen.view; props: { report_id: $report_id } }
  report_acceptance_submitted { trigger: tap #accept_btn; props: { report_id: $report_id } }
  report_accepted { trigger: acceptReport.success; props: { report_id: $report_id, variance_minor: $variance_minor } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Accept Cash Report"
  focus_order: [#details_section, #receipts_section, #count_input, #accept_btn]
  screen_reader {
    #total_value: "Reported total: {total_display}"
    #var_value: "Variance: {variance_display}"
    #accept_btn: "Accept cash report"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: 404; ui: show error; recovery: go back }
  ERR-409 { when: OUTLET_NOT_ACTIVE; ui: show error; recovery: contact admin }
  ERR-409-vc { when: RESOURCE_VERSION_CONFLICT; treat as success; pop back }
  ERR-OFFLINE { when: $is_offline; ui: disable accept; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given SUBMITTED report opened
    Then agent, receipts, reported total displayed
    And counted cash input shown

  AC-02:
    Given supervisor enters counted amount equal to reported total
    Then variance shows zero

  AC-03:
    Given supervisor enters higher count
    Then positive variance shown

  AC-04:
    Given valid counted amount
    When Accept tapped
    Then POST .../accept called with Idempotency-Key

  AC-05:
    Given report already ACCEPTED
    Then accepted banner shown and Accept button hidden

  AC-06:
    Given $is_offline
    Then Accept is disabled
