# screen.cash.report-new.ssdl.md — New Cash Report Screen
#
# Delivery agent creates a new cash report by selecting ONLINE_COD receipts.
# Only RECORDED ONLINE_COD receipts are reportable. WALKIN_SALE receipts are excluded.
# Re-uses shared cash model and copy keys.

SCREEN CashReportNew v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow a delivery agent to select RECORDED ONLINE_COD cash receipts and submit them as a cash report. The server derives the total from selected receipt IDs. WALKIN_SALE receipts are never reportable and must not appear.
}

SCOPE {
  in:
    - List agent's RECORDED ONLINE_COD receipts with per-item checkboxes
    - Each row: receipt_no, amount, order_no, date
    - Selected count and server-derived total in sticky footer
    - "Submit Report" button disabled until at least 1 receipt selected
    - Empty state when no receipts available for reporting
    - Error handling for already-reported receipts (RESOURCE_VERSION_CONFLICT)
    - Idempotency-Key on submission to prevent duplicates

  out:
    - WALKIN_SALE receipts (not reportable)
    - REPORTED or ACCEPTED receipts (already processed)
    - Editing receipt data
    - Accepting reports (supervisor action)
}

ROUTE {
  path: /cash/reports/new
  type: screen
  auth: required
  params: {
    agent_user_id?: ID
  }
}

uses: shared.cash-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: components.empty-state.ssdl.md
uses: layout.default

MODEL {
  $reportable_receipts: Array(CashReceipt) := []
  $selected_ids: Array(ID) := []
  $reported_total_minor: Integer := 0
  $is_submitting: Boolean := false
  $error_msg?: String
  $conflict_receipt_ids: Array(ID) := []

  $num_selected: Integer ==> count($selected_ids)
  $can_submit ==> $num_selected >= 1 && !$is_submitting
  $is_selected(id): Boolean ==> id in $selected_ids
  $reported_total_display ==> formatMoney($reported_total_minor, $currency)
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: xs
    children {
      #title: Txt {
        text: copy.cash.report.new.title
        size: lg
        align: center
      }
      #subtitle: Txt {
        text: copy.cash.report.new.select
        size: sm
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: none

    children {
      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #receipt_list: List {
        in: #body
        data: $reportable_receipts
        behavior: preserve_scroll_position

        item: #receipt_row
      }

      #empty_state: EmptyState {
        in: #body
        visible_when: $reportable_receipts.empty && !@loading
        $empty_title: copy.cash.report.new.empty
      }
    }
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    visible_when: !$reportable_receipts.empty

    children: [#footer_stack]
  }

  #footer_stack: VStack {
    in: #footer
    gap: sm
    align: stretch

    children {
      #footer_info: HStack {
        align: main:space_between cross:center
        children {
          #selected_count: Txt {
            text: copy.cash.report.new.selected_count { count: $num_selected }
            size: sm
          }
          #total_display: Txt {
            text: "{copy.cash.report.new.total}: {reported_total_display}"
            size: sm
            visible_when: $num_selected >= 1
          }
        }
      }

      #submit_report_btn: Btn {
        text: copy.cash.report.new.submit
        size: w:fill h:lg
        enabled_when: $can_submit
        loading_when: $is_submitting
        on_tap: submitReport()
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_submitting
  }
}

# Receipt row — defined at screen level so List can repeat it

#receipt_row: ListItem {
  pad: top:sm bottom:sm left:none right:none
  children: [#receipt_row_content]
}

#receipt_row_content: HStack {
  align: main:start cross:center
  gap: md
  pad: sm

  children {
    #receipt_checkbox: Chk {
      bind: selected($receipt.id)
      on_change: toggleReceiptSelection($receipt)
    }

    #receipt_info: VStack {
      gap: xxs
      align: start

      children {
        #receipt_no_text: Txt {
          text: $receipt.receipt_no
          size: sm
        }
        #order_no_text: Txt {
          text: "Order: " + $receipt.order_no?
          size: xs
        }
        #receipt_date_text: Txt {
          text: formatDate($receipt.created_at)
          size: xs
        }
      }
    }

    #spacer: Spacer

    #receipt_amount: Txt {
      text: $receipt.receipt_amount_display
      size: sm
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show skeleton, hide #receipt_list, hide #empty_state
    allowed_actions: []
  }

  @populated {
    trigger: api.success with receipts
    ui: show #receipt_list, show #footer, hide skeleton, hide #empty_state
    allowed_actions: [toggleSelection, submitReport]
  }

  @empty {
    trigger: api.success with no receipts
    ui: show #empty_state, hide #receipt_list, hide #footer
    allowed_actions: [navigateBack]
  }

  @submitting {
    trigger: submitReport.started
    ui: disable all inputs, show spinner in #submit_report_btn, show #overlay
    allowed_actions: []
  }

  @error {
    trigger: api.failure on load
    ui: show #error_banner, hide #receipt_list
    allowed_actions: [retry, navigateBack]
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load only RECORDED ONLINE_COD receipts for the agent
  BR-02: WALKIN_SALE receipts must NEVER appear in this list
  BR-03: REPORTED or ACCEPTED receipts must NEVER appear in this list
  BR-04: when $num_selected < 1 => disable #submit_report_btn
  BR-05: when receipt is selected/unselected => recompute $reported_total_minor from server
  BR-06: on RESOURCE_VERSION_CONFLICT => mark conflicting receipts, show error, refresh list
  BR-07: submission MUST include Idempotency-Key to prevent duplicate reports
}

ACTIONS {
  loadReportableReceipts() {
    set @loading

    response = await CashAPI.getReportableReceipts({
      agent_user_id: $agent_user_id || $current_user_id
    })

    match response.status:
      200 => handleLoadSuccess(response)
      else => handleLoadError(response)
  }

  handleLoadSuccess(response) {
    $reportable_receipts := response.body.receipts
    $selected_ids := []
    $reported_total_minor := 0

    if $reportable_receipts.empty:
      set @empty
    else:
      set @populated
  }

  toggleReceiptSelection(receipt) {
    if $is_selected(receipt.id):
      remove receipt.id from $selected_ids
    else:
      add receipt.id to $selected_ids

    recompute $num_selected
    recompute $can_submit
  }

  submitReport() {
    if !$can_submit:
      return

    set @submitting
    $is_submitting := true
    $error_msg := null

    emit cash_report_submit_initiated {
      receipt_count: $num_selected
    }

    response = await CashAPI.createCashReport({
      receipt_ids: $selected_ids,
      idempotency_key: generateIdempotencyKey()
    })

    $is_submitting := false

    match response.status:
      201 => handleSubmitSuccess(response)
      409 => handleConflict(response)
      else => handleSubmitError(response)
  }

  handleSubmitSuccess(response) {
    set @populated
    nav CashReportSubmitted {
      route: /cash/reports/:report_id
      params: { report_id: response.body.report_id }
    }
  }

  handleConflict(response) {
    $error_msg := copy.cash.report.new.already_reported
    $conflict_receipt_ids := response.body.conflict_receipt_ids

    remove $conflict_receipt_ids items from $selected_ids
    refreshReportableReceipts()

    set @populated
  }

  refreshReportableReceipts() {
    response = await CashAPI.getReportableReceipts({
      agent_user_id: $agent_user_id || $current_user_id
    })

    if response.status == 200:
      $reportable_receipts := response.body.receipts
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }

  handleSubmitError(response) {
    $error_msg := copy.common.error.generic
    set @populated
  }
}

FLOW {
  on screen.view do loadReportableReceipts()
  on change #receipt_checkbox do toggleReceiptSelection($receipt)
  on tap #submit_report_btn when $can_submit do submitReport()
  on api.success GET /delivery/agent-receipts with entries do set @populated
  on api.success GET /delivery/agent-receipts with no entries do set @empty
}

API {
  CashAPI.getReportableReceipts {
    request: GET /delivery/agent-receipts

    params: {
      agent_user_id: ID
      status: RECORDED
      source_type: ONLINE_COD
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      receipts: [
        {
          id: ID
          receipt_no: String
          source_type: ONLINE_COD
          source_id: ID
          outlet_id: ID
          currency: String
          amount_minor: Integer
          status: RECORDED
          order_no: String
          created_at: DateTime
        }
      ]
    }

    errors: {
      401: unauthorized
      403: forbidden
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }

  CashAPI.createCashReport {
    request: POST /delivery/cash-reports

    headers: {
      Authorization: Bearer <token>
      Idempotency-Key: <uuid>
    }

    body: {
      receipt_ids: Array(ID)
    }

    success 201: {
      report_id: ID
      report_no: String
      status: SUBMITTED
      reported_total_minor: Integer
      currency: String
      created_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: forbidden
      409: RESOURCE_VERSION_CONFLICT { conflict_receipt_ids: Array(ID) }
      500: server_error
    }

    timeout_ms: 15000
    retry: none
    auth: Bearer
  }
}

NAVIGATION {
  back_behavior: previous_screen

  on submitReport.success -> CashReportSubmitted {
    route: /cash/reports/:report_id
    params: { report_id: response.body.report_id }
    presentation: push
  }
}

ANALYTICS {
  cash_report_new_viewed {
    trigger: screen.view
    props: {
      agent_user_id: $agent_user_id
    }
  }

  cash_report_submit_initiated {
    trigger: tap #submit_report_btn
    props: {
      receipt_count: $num_selected
    }
  }

  cash_report_submit_failed {
    trigger: submitReport.failure
    props: {
      error_code: response.status
      receipt_count: $num_selected
    }
  }

  cash_report_conflict {
    trigger: 409 response
    props: {
      conflict_count: count($conflict_receipt_ids)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [receipt_ids, order_no]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "New Cash Report"

  focus_order: [
    #receipt_list,
    #submit_report_btn
  ]

  screen_reader {
    #title: "New Cash Report"
    #subtitle: "Select receipts to include"
    #receipt_checkbox: "Select receipt {receipt_no}, amount {receipt_amount_display}"
    #submit_report_btn: "Submit report button, {num_selected} receipts selected"
    #selected_count: "{num_selected} receipts selected"
    #empty_state: "No receipts available for reporting"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-CONFLICT {
    when: CashAPI.createCashReport returns 409
    ui: show #error_banner with copy.cash.report.new.already_reported
    recovery: conflicting receipts removed from selection, list refreshed
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: CashAPI.createCashReport returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry submission
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /cash/reports/new
    Then loading skeleton is visible

  AC-02:
    Given agent has RECORDED ONLINE_COD receipts
    Then receipt list shows each with receipt_no, amount, order_no, date, and checkbox

  AC-03:
    Given agent has no RECORDED ONLINE_COD receipts
    Then empty state "No receipts available for reporting" is shown

  AC-04:
    Given no receipts selected
    Then #submit_report_btn is disabled

  AC-05:
    Given 1 or more receipts selected
    Then #submit_report_btn is enabled
    And footer shows selected count

  AC-06:
    Given valid selection
    When user taps #submit_report_btn
    Then POST /delivery/cash-reports is called with Idempotency-Key
    And screen enters @submitting

  AC-07:
    Given POST returns 201
    Then user navigates to CashReportSubmitted

  AC-08:
    Given POST returns 409 (RESOURCE_VERSION_CONFLICT)
    Then error banner shows and conflicting receipts are removed
    And list refreshes

  AC-09:
    Given receipt source_type is WALKIN_SALE
    Then receipt does NOT appear in the list
}
