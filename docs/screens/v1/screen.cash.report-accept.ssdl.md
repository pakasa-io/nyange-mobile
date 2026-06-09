# screen.cash.report-accept.ssdl.md — Accept Cash Report Screen
#
# Supervisor accepts a cash report by counting physical cash and entering the amount.
# Variance (CASH_OVER/CASH_SHORT) is computed server-side and displayed.
# Re-uses shared cash model and copy keys.

SCREEN CashReportAccept v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow a supervisor to accept a submitted cash report by physically counting the cash handed over by the delivery agent. The supervisor enters the counted amount in integer minor units. On acceptance, the server computes variance (CASH_OVER, CASH_SHORT, or no variance) and shows the result. The cash ledger is updated append-only with the variance if any.
}

SCOPE {
  in:
    - Display report details: report_no, agent name, receipt list with amounts, reported total
    - "Counted Cash" input field (integer minor units)
    - "Accept Report" button (disabled if no counted cash entered or report is not SUBMITTED)
    - On success: accepted confirmation with variance display
    - Variance: CASH_OVER (counted > reported), CASH_SHORT (counted < reported), or no variance
    - Idempotency-Key to prevent duplicate acceptance

  out:
    - Editing receipt selection (already submitted)
    - Partial acceptance or split reports
    - Cash ledger viewing (separate screen)
}

ROUTE {
  path: /cash/reports/:report_id/accept
  type: screen
  auth: required
  params: {
    report_id!: ID
  }
}

uses: shared.cash-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: layout.default

MODEL {
  $report!: CashReport
  $counted_cash_minor: Integer := 0
  $counted_cash_input_text: String := ""
  $counted_cash_valid ==> $counted_cash_minor >= 0
  $is_accepting: Boolean := false
  $can_accept ==> $report.report_status == SUBMITTED && $counted_cash_valid && !$is_accepting
  $error_msg?: String

  $acceptance_result?: {
    $variance_minor: Integer
    $variance_reason_code?: Enum(CASH_OVER, CASH_SHORT)
    $has_variance: Boolean
  }

  $variance_label: String ==> match $variance_reason_code:
    CASH_OVER => "Cash Over"
    CASH_SHORT => "Cash Short"
    else => copy.cash.report.accept.no_variance

  $variance_display ==> formatMoney($variance_minor, $report.report_currency)
  $variance_sign ==> if $variance_reason_code == CASH_OVER: "+" else if $variance_reason_code == CASH_SHORT: "-" else: ""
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
        text: copy.cash.report.accept.title
        size: lg
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md

    children {
      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #accepted_banner: Banner {
        in: #body
        visible_when: @accepted
        pos: top
        size: w:fill h:hug
        children: [#accepted_stack]
      }

      #accepted_stack: VStack {
        in: #accepted_banner
        gap: sm
        align: center
        children {
          #accepted_title: Txt {
            text: copy.cash.report.accept.success
            size: sm
            align: center
          }

          #variance_row: HStack {
            gap: xs
            align: center
            visible_when: $acceptance_result.has_variance
            children {
              #variance_label_text: Txt {
                text: "{copy.cash.report.accept.variance}: {variance_sign}{variance_display}"
                size: sm
                color: mapVarianceColor($variance_reason_code)
              }
            }
          }

          #no_variance_text: Txt {
            text: copy.cash.report.accept.no_variance
            size: sm
            visible_when: !$acceptance_result.has_variance
          }
        }
      }

      #report_summary_card: Card {
        in: #body
        pad: lg
        visible_when: !@accepted
        children: [#report_summary_stack]
      }

      #report_summary_stack: VStack {
        in: #report_summary_card
        gap: md
        align: stretch

        children {
          #summary_header: HStack {
            align: main:space_between cross:center
            children {
              #report_no_text: Txt {
                text: "Report #{report.report_no}"
                size: sm
              }
              #summary_status_badge: StatusBadge {
                $status_value: $report.report_status
                $status_label: "Submitted"
              }
            }
          }

          #agent_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #agent_label: Txt {
                text: "Agent"
                size: sm
              }
              #agent_name_value: Txt {
                text: $report.report_agent_name?
                size: sm
              }
            }
          }

          #divider_1: Divider

          #receipt_section_header: Txt {
            text: "Receipts ({count})" { count: count($report.report_receipts) }
            size: sm
          }

          #receipt_list: VStack {
            gap: xs
            data: $report.report_receipts
            repeat_for: $report.report_receipts as $receipt
            item: #receipt_line
          }

          #receipt_line: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #receipt_no_line: Txt {
                text: $receipt.receipt_no
                size: sm
              }
              #spacer_line: Spacer
              #receipt_amount_line: Txt {
                text: $receipt.receipt_amount_display
                size: sm
              }
            }
          }

          #divider_2: Divider

          #reported_total_row: HStack {
            align: main:space_between cross:center
            children {
              #reported_total_label: Txt {
                text: "Reported Total"
                size: sm
              }
              #reported_total_value: Txt {
                text: formatMoney($report.report_reported_total_minor, $report.report_currency)
                size: sm
              }
            }
          }
        }
      }

      #counted_cash_card: Card {
        in: #body
        pad: lg
        visible_when: !@accepted
        children: [#counted_cash_stack]
      }

      #counted_cash_stack: VStack {
        in: #counted_cash_card
        gap: sm
        align: stretch

        children {
          #counted_cash_label: Txt {
            text: copy.cash.report.accept.counted
            size: sm
          }

          #counted_cash_input: Input {
            label: copy.cash.report.accept.counted
            bind: $counted_cash_input_text
            keyboard: number
            size: w:fill h:lg
            on_change: validateCountedCash()
          }
        }
      }
    }
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    visible_when: !@accepted

    children {
      #accept_report_btn: Btn {
        text: copy.cash.report.accept.submit
        size: w:fill h:lg
        enabled_when: $can_accept
        loading_when: $is_accepting
        on_tap: acceptReport()
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_accepting
  }

  #loading_skeleton: Skeleton {
    in: #screen
    layer: z:overlay
    visible_when: @loading
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton
    allowed_actions: []
  }

  @populated {
    trigger: api.success load report
    ui: show #report_summary_card, show #counted_cash_card, show #footer, hide #loading_skeleton
    allowed_actions: [enterCountedCash, acceptReport]
  }

  @accepting {
    trigger: acceptReport.started
    ui: disable all inputs, show spinner in #accept_report_btn, show #overlay
    allowed_actions: []
  }

  @accepted {
    trigger: api.success accept report
    ui: show #accepted_banner with variance, hide #footer, show #report_summary_card (read-only), disable #counted_cash_card
    allowed_actions: [navigateBack, viewLedger]
  }

  @error {
    trigger: api.failure
    ui: show #error_banner
    allowed_actions: [retry, navigateBack]
  }
}

VALIDATION {
  VAL-01: $counted_cash_input_text.empty => "Enter the counted cash amount"
  VAL-02: $counted_cash_minor < 0 => "Amount cannot be negative"
}

BUSINESS_RULES {
  BR-01: when screen.view => load report details and receipt list
  BR-02: only reports with status SUBMITTED can be accepted
  BR-03: when $counted_cash_minor is empty => disable #accept_report_btn
  BR-04: on accept success => server computes variance (CASH_OVER, CASH_SHORT, or none)
  BR-05: variance is recorded automatically in cash ledger as CASH_OVER_SHORT entry
  BR-06: counted cash is entered in integer minor units (no decimal)
  BR-07: acceptance MUST include Idempotency-Key to prevent duplicate acceptance
}

ACTIONS {
  loadReportForAccept(report_id) {
    set @loading

    response = await CashAPI.getCashReport({
      report_id: report_id
    })

    match response.status:
      200 => handleLoadSuccess(response)
      404 => handleNotFound()
      else => handleLoadError(response)
  }

  handleLoadSuccess(response) {
    $report := response.body

    if $report.report_status != SUBMITTED:
      $error_msg := "This report has already been accepted."
      set @error
      return

    set @populated
  }

  validateCountedCash() {
    $counted_cash_minor := parseInt($counted_cash_input_text) || 0
    recompute $counted_cash_valid
    recompute $can_accept
  }

  acceptReport() {
    if !$can_accept:
      return

    set @accepting
    $is_accepting := true
    $error_msg := null

    emit cash_report_accept_initiated {
      report_id: $report.report_id
      reported_minor: $report.report_reported_total_minor
      counted_minor: $counted_cash_minor
    }

    response = await CashAPI.acceptCashReport({
      report_id: $report.report_id,
      counted_cash_minor: $counted_cash_minor,
      idempotency_key: generateIdempotencyKey()
    })

    $is_accepting := false

    match response.status:
      200 => handleAcceptSuccess(response)
      409 => handleConflict(response)
      else => handleAcceptError(response)
  }

  handleAcceptSuccess(response) {
    $acceptance_result := {
      variance_minor: response.body.variance_minor,
      variance_reason_code: response.body.variance_reason_code?,
      has_variance: response.body.variance_reason_code.exists
    }

    $report.report_status := ACCEPTED

    emit cash_report_accepted {
      report_id: $report.report_id
      variance_reason_code: $variance_reason_code?
    }

    set @accepted
  }

  handleConflict(response) {
    $error_msg := "This report has already been accepted."
    set @error
  }

  handleAcceptError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }

  handleNotFound() {
    $error_msg := "Report not found."
    set @error
  }
}

FLOW {
  on screen.view do loadReportForAccept($report_id)
  on change #counted_cash_input do validateCountedCash()
  on tap #accept_report_btn when $can_accept do acceptReport()
  on api.success load report do set @populated
  on api.success accept report do set @accepted
  on api.failure load report do set @error
}

API {
  CashAPI.getCashReport {
    request: GET /delivery/cash-reports/:report_id

    params: {
      report_id: ID
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      report_id: ID
      report_no: String
      agent_user_id: ID
      agent_name: String
      status: Enum(SUBMITTED, ACCEPTED)
      currency: String
      reported_total_minor: Integer
      receipts: [
        {
          id: ID
          receipt_no: String
          amount_minor: Integer
          order_no?: String
        }
      ]
      created_at: DateTime
    }

    errors: {
      401: unauthorized
      403: forbidden
      404: RESOURCE_NOT_FOUND
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }

  CashAPI.acceptCashReport {
    request: POST /delivery/cash-reports/:report_id/accept

    headers: {
      Authorization: Bearer <token>
      Idempotency-Key: <uuid>
    }

    body: {
      counted_cash_minor: Integer
    }

    success 200: {
      report_id: ID
      report_no: String
      status: ACCEPTED
      currency: String
      reported_total_minor: Integer
      counted_cash_minor: Integer
      variance_minor: Integer
      variance_reason_code?: Enum(CASH_OVER, CASH_SHORT)
      accepted_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: forbidden
      404: not_found
      409: already_accepted
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }
}

NAVIGATION {
  back_behavior {
    when @accepted: navigate to CashReportsList
    default: previous_screen
  }

  on acceptReport.success -> CashReportAccepted {
    route: /cash/reports
    presentation: replace
  }
}

ANALYTICS {
  cash_report_accept_screen_viewed {
    trigger: screen.view
    props: {
      report_id: $report_id
    }
  }

  cash_report_accept_initiated {
    trigger: tap #accept_report_btn
    props: {
      report_id: $report.report_id
      reported_minor: $report.report_reported_total_minor
      counted_minor: $counted_cash_minor
    }
  }

  cash_report_accepted {
    trigger: api.success accept
    props: {
      report_id: $report.report_id
      variance_reason_code: $variance_reason_code?
      variance_minor: $variance_minor
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [counted_cash_minor]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Accept Cash Report"

  focus_order: [
    #counted_cash_input,
    #accept_report_btn
  ]

  screen_reader {
    #title: "Accept Cash Report"
    #counted_cash_input: "Counted cash amount, enter in whole {currency} units"
    #accept_report_btn: "Accept Report button"
    #accepted_title: "Report accepted"
    #variance_row: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    counted_cash_input_return: dismiss keyboard
  }
}

ERRORS {
  ERR-ALREADY-ACCEPTED {
    when: CashAPI.acceptCashReport returns 409
    ui: show "This report has already been accepted."
    recovery: navigate back to reports list
  }

  ERR-REPORT-NOT-FOUND {
    when: CashAPI.getCashReport returns 404
    ui: show "Report not found."
    recovery: navigate back
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: API returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /cash/reports/:report_id/accept
    Then loading skeleton is visible

  AC-02:
    Given report loaded with status SUBMITTED
    Then report_no, agent name, receipt list, reported total, and counted cash input are visible

  AC-03:
    Given report already ACCEPTED
    Then error "This report has already been accepted" is shown

  AC-04:
    Given counted cash input is empty
    Then #accept_report_btn is disabled

  AC-05:
    Given counted cash entered
    When user taps #accept_report_btn
    Then POST /delivery/cash-reports/:id/accept is called with Idempotency-Key

  AC-06:
    Given counted cash > reported total
    When accept succeeds
    Then result shows "Cash Over" with variance amount

  AC-07:
    Given counted cash < reported total
    When accept succeeds
    Then result shows "Cash Short" with variance amount

  AC-08:
    Given counted cash == reported total
    When accept succeeds
    Then result shows "No variance"

  AC-09:
    Given acceptance succeeds
    Then variance is recorded automatically in cash ledger
}
