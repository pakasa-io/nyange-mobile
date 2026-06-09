// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN CashReportNew v1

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
  Delivery agent selects their RECORDED ONLINE_COD receipts to submit in a cash report
  to the supervisor for reconciliation. Calls POST /v1/delivery/cash-reports.
  On success, navigates to CashReportSubmitted (replace_stack).
}

SCOPE {
  in:
    - List of RECORDED ONLINE_COD receipts for the agent
    - Multi-select checkboxes
    - Display derived total from selected receipts
    - Submit cash report

  out:
    - WALKIN_SALE receipts (not eligible for cash reports)
    - Already REPORTED/ACCEPTED receipts
    - Partial report editing (submit is all-or-none)
}

ROUTE {
  path: /cash/reports/new
  type: screen
  auth: required
  params: { outlet_id!: ID }
}

ACTORS {
  primary: Delivery Agent
  systems: [CashAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $receipts: Array(CashReceipt) := []
  $selected_receipt_ids: Array(ID) := []
  $error_msg?: String
  $is_loading: Boolean := false
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $eligible_receipts ==> $receipts.filter(r => r.status == "RECORDED" && r.source_type == "ONLINE_COD")
  $selected_receipts ==> $eligible_receipts.filter(r => r.id in $selected_receipt_ids)
  $derived_total ==> sum($selected_receipts.map(r => r.amount_minor))
  $derived_total_display ==> formatMoney($derived_total, $eligible_receipts[0].currency ?? "")
  $has_selection ==> $selected_receipt_ids.count > 0
  $can_submit ==> $has_selection && !$is_submitting && !$is_offline
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: Derive receipts from delivery task completions (ONLINE_COD)
        cache: none
  write:
    - analytics: report submission events
}

COPY {
  report_new.title: "New Cash Report"
  report_new.select_all: "Select All"
  report_new.deselect_all: "Deselect All"
  report_new.total: "Total"
  report_new.empty: "No receipts available for reporting."
  report_new.submit: "Submit Report"
  report_new.error.conflict: "One or more receipts already reported. Please refresh."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll {
    in: #screen size: w:fill h:fill pad: lg
    children: [#report_title, #select_bar, #receipts_list, #total_row, #error_section]
  }

  #report_title: Txt { in: #form_content text: copy.report_new.title style: heading_lg }

  #select_bar: HStack {
    in: #form_content pos: below(#report_title, md)
    align: main:space_between
    visible_when: $eligible_receipts.count > 0
    children: [#select_all_btn, #deselect_all_btn]
  }
  #select_all_btn: Btn { in: #select_bar text: copy.report_new.select_all size: w:hug h:sm style: label_sm on_tap: selectAll() }
  #deselect_all_btn: Btn { in: #select_bar text: copy.report_new.deselect_all size: w:hug h:sm style: label_sm on_tap: deselectAll() }

  #receipts_list: VStack { in: #form_content pos: below(#select_bar, md) gap: md }

  #receipt_item: Card {
    repeat_for: $eligible_receipts as $r
    in: #receipts_list
    pad: md
    gap: sm
    children: [#r_checkbox, #r_info]
  }
  #r_checkbox: Chk { in: #receipt_item bind: $selected_receipt_ids.includes($r.id) on_change: toggleSelection($r.id) a11y: "Select receipt " + $r.receipt_no }
  #r_info: VStack { in: #receipt_item children: [#r_no_txt, #r_amount_txt, #r_date_txt] }
  #r_no_txt: Txt { in: #r_info text: $r.receipt_no style: body_lg }
  #r_amount_txt: Txt { in: #r_info text: formatMoney($r.amount_minor, $r.currency) style: label_md }
  #r_date_txt: Txt { in: #r_info text: formatDate($r.created_at) style: body_sm }

  #total_row: HStack {
    in: #form_content
    align: main:space_between
    visible_when: $has_selection
    children: [#total_label, #total_value]
  }
  #total_label: Txt { in: #total_row text: copy.report_new.total style: label_md }
  #total_value: Txt { in: #total_row text: $derived_total_display style: heading_sm }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists animate: slide_down(sm) a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#submit_btn] }

  #submit_btn: Btn {
    in: #form_footer
    text: copy.report_new.submit
    size: w:fill h:lg style: label_lg
    enabled_when: $can_submit
    loading_when: $is_submitting
    on_tap: submitReport()
    a11y: "Submit cash report"
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadReceipts.succeeded }
  @empty { trigger: $eligible_receipts.empty after load }
  @submitting { trigger: submitReport.started }
  @success { trigger: submitReport.succeeded }
  @error { trigger: submitReport.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $eligible_receipts.not_empty -> @loaded
  @loading + api.success when $eligible_receipts.empty -> @empty
  @loaded + tap #submit_btn when $can_submit -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @loaded
}

LIFECYCLE { on screen.appear do loadReceipts() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Only RECORDED ONLINE_COD receipts shown (not WALKIN_SALE, not REPORTED/ACCEPTED).
  BR-02: Server derives total from selected receipt_ids. Client displays estimation only.
  BR-03: RESOURCE_VERSION_CONFLICT (409) means a receipt was already reported; refresh list.
  BR-04: Idempotency-Key required.
  BR-05: No offline submission.
  BR-06: At least one receipt must be selected.
}

ACTIONS {
  loadReceipts() {
    set @loading
    // Load receipts via GET /v1/delivery/cash-reports filtered by status and outlet
    // MVP workaround: fetch from ledger or stored delivery receipt IDs
    response = await CashAPI.listReports({ outlet_id: $outlet_id, limit: 100 })
    // In MVP: receipts accessed via previous deliveries / ledger
    // Store RECORDED receipt IDs at delivery completion time
    $receipts := localLoad("agent_recorded_receipts_" + $outlet_id) ?? []
    set $eligible_receipts.empty ? @empty : @loaded
  }

  toggleSelection(receipt_id: ID) {
    if $selected_receipt_ids.includes(receipt_id):
      $selected_receipt_ids := $selected_receipt_ids.filter(id => id != receipt_id)
    else:
      $selected_receipt_ids := $selected_receipt_ids.concat([receipt_id])
  }

  selectAll() { $selected_receipt_ids := $eligible_receipts.map(r => r.id) }
  deselectAll() { $selected_receipt_ids := [] }

  submitReport() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("cash_report_" + $outlet_id + "_" + timestamp())
    $is_submitting := true
    $error_msg := null
    set @submitting

    emit cash_report_submitted { receipt_count: $selected_receipt_ids.count }

    response = await CashAPI.createReport({
      outlet_id: $outlet_id,
      receipt_ids: $selected_receipt_ids,
      reported_total_minor: $derived_total,
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit cash_report_created { report_id: response.body.data.id }
        set @success
        nav CashReportSubmitted { report: response.body.data, replace_stack: true }
      }
      409 RESOURCE_VERSION_CONFLICT => {
        $error_msg := copy.report_new.error.conflict
        loadReceipts()  // refresh to remove already-reported receipts
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadReceipts()
  on tap #submit_btn when $can_submit do submitReport()
  on tap #select_all_btn do selectAll()
  on tap #deselect_all_btn do deselectAll()
  on chk.change #r_checkbox do toggleSelection($r.id)
}

API {
  CashAPI.createReport {
    request: POST /v1/delivery/cash-reports
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {
      outlet_id: ID,
      receipt_ids: [ID],
      reported_total_minor: Integer|null
    }
    success 200: { data: CashReport }
    errors: {
      401: session_expired          // handled: globally
      400: validation_failed        // handled: ERR-400
      404: receipt_not_found        // handled: ERR-404
      409: receipt_already_reported // handled: ERR-409
      409: outlet_not_active        // handled: ERR-409
      500: server_error             // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on submit.success -> CashReportSubmitted { params: { report: $created_report }; replace_stack: true }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  report_new_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  cash_report_submitted { trigger: tap #submit_btn; props: { receipt_count: $selected_receipt_ids.count } }
  cash_report_created { trigger: createReport.success; props: { report_id: String } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "New Cash Report"
  focus_order: [#select_bar, #receipts_list, #total_row, #submit_btn]
  screen_reader {
    #r_checkbox: "Select receipt {receipt_no}, {amount}"
    #submit_btn: "Submit cash report with {count} receipts"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-400 { when: 400; ui: show validation error; recovery: fix and resubmit }
  ERR-404 { when: receipt not found; ui: show error; recovery: refresh list }
  ERR-409 { when: RESOURCE_VERSION_CONFLICT; ui: show conflict message; refresh receipts }
  ERR-OFFLINE { when: $is_offline; ui: disable submit; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given agent has RECORDED ONLINE_COD receipts
    Then receipts listed with checkbox

  AC-02:
    Given no eligible receipts
    Then empty state shown

  AC-03:
    Given some receipts selected
    Then derived total updates and Submit enables

  AC-04:
    Given valid submission
    Then POST /v1/delivery/cash-reports called with Idempotency-Key
    And user navigated to CashReportSubmitted with replace_stack

  AC-05:
    Given RESOURCE_VERSION_CONFLICT (409)
    Then conflict error shown and list refreshes
