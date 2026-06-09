# screen.cash.report-submitted.ssdl.md — Submitted Cash Report Screen
#
# Agent view of a submitted cash report — read-after-submit confirmation.
# Re-uses shared cash model, status badge component, and copy keys.

SCREEN CashReportSubmitted v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display a submitted cash report to the delivery agent after submission. Serves as a read-after-submit confirmation showing the report details, receipt list with amounts, and server-derived total. Delivery agents hand over physical cash to their supervisor who then accepts the report.
}

SCOPE {
  in:
    - Display report_no, status badge (SUBMITTED)
    - Display agent name
    - List all receipt items with receipt_no, order_no, amount
    - Display server-derived total
    - Display created_at timestamp
    - Read-only confirmation view

  out:
    - Editing receipt selection
    - Accepting the report (supervisor action, separate screen)
    - Variance display (appears only after acceptance)
}

ROUTE {
  path: /cash/reports/:report_id
  type: screen
  auth: required
  params: {
    report_id!: ID
    from_new_submission?: Boolean := false
  }
}

uses: shared.cash-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: layout.default

MODEL {
  $report!: CashReport
  $report_status_label: String ==> match $report.report_status:
    SUBMITTED => "Submitted"
    ACCEPTED => "Accepted"

  $confirmation_shown: Boolean := $from_new_submission
  $confirmation_dismissed: Boolean := false
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: sm
    children {
      #title: Txt {
        text: copy.cash.report.submitted.title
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
      #confirmation_banner: Banner {
        in: #body
        visible_when: $from_new_submission && !$confirmation_dismissed
        pos: top
        size: w:fill h:hug
        children: [#confirmation_stack]
      }

      #confirmation_stack: VStack {
        in: #confirmation_banner
        gap: sm
        align: center
        children {
          #confirmation_text: Txt {
            text: copy.cash.report.submitted.message { report_no: $report.report_no }
            size: sm
            align: center
          }
          #dismiss_confirmation: Btn {
            text: copy.common.ok
            size: w:hug h:sm
            on_tap: dismissConfirmationBanner()
          }
        }
      }

      #report_card: Card {
        in: #body
        pad: lg
        children: [#report_stack]
      }

      #report_stack: VStack {
        in: #report_card
        gap: md
        align: stretch

        children {
          #report_header_row: HStack {
            align: main:space_between cross:center
            children {
              #report_no_label: Txt {
                text: "Report #{report.report_no}"
                size: sm
              }
              #status_badge: StatusBadge {
                $status_value: $report.report_status
                $status_label: $report_status_label
              }
            }
          }

          #agent_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #agent_label: Txt {
                text: "Submitted by"
                size: sm
              }
              #agent_name: Txt {
                text: $report.report_agent_name?
                size: sm
              }
            }
          }

          #created_at_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #created_at_label: Txt {
                text: "Date"
                size: sm
              }
              #created_at_value: Txt {
                text: formatDateTime($report.created_at)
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
            gap: sm
            data: $report.report_receipts
            repeat_for: $report.report_receipts as $receipt
            item: #receipt_line
          }

          #receipt_line: HStack {
            gap: sm
            align: main:space_between cross:center
            pad: top:xs bottom:xs
            children {
              #receipt_info: VStack {
                gap: xxs
                align: start
                children {
                  #receipt_no_line: Txt {
                    text: $receipt.receipt_no
                    size: sm
                  }
                  #order_no_line: Txt {
                    text: $receipt.order_no?
                    size: xs
                    visible_when: $receipt.order_no.exists
                  }
                }
              }
              #spacer: Spacer
              #receipt_amount_line: Txt {
                text: $receipt.receipt_amount_display
                size: sm
              }
            }
          }

          #divider_2: Divider

          #total_row: HStack {
            align: main:space_between cross:center
            children {
              #total_label: Txt {
                text: "Report Total"
                size: sm
              }
              #total_value: Txt {
                text: formatMoney($report.report_reported_total_minor, $report.report_currency)
                size: sm
              }
            }
          }
        }
      }

      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }
    }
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
    trigger: api.success
    ui: show #report_card, show #confirmation_banner if from_new_submission, hide #loading_skeleton
    allowed_actions: [dismissConfirmation, navigateBack]
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load report from GET /delivery/cash-reports/:report_id
  BR-02: when $from_new_submission => show confirmation banner with "Report {report_no} submitted"
  BR-03: when user dismisses confirmation => hide banner, do not show again
  BR-04: when report.status is ACCEPTED => show accepted status instead (reused for both agent and supervisor)
}

ACTIONS {
  loadReport(report_id) {
    set @loading

    response = await CashAPI.getCashReport({
      report_id: report_id
    })

    match response.status:
      200 => handleLoadSuccess(response)
      else => handleLoadError(response)
  }

  handleLoadSuccess(response) {
    $report := response.body
    set @populated

    emit cash_report_submitted_viewed {
      report_id: $report.report_id
      status: $report.report_status
    }
  }

  dismissConfirmationBanner() {
    $confirmation_dismissed := true
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }
}

FLOW {
  on screen.view do loadReport($report_id)
  on tap #dismiss_confirmation do dismissConfirmationBanner()
  on api.success do set @populated
  on api.failure do {
    $error_msg := copy.common.error.generic
    set @error
  }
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
      counted_cash_minor?: Integer
      variance_reason_code?: Enum(CASH_OVER, CASH_SHORT)
      accepted_by_user_id?: ID
      receipts: [
        {
          id: ID
          receipt_no: String
          source_type: Enum(WALKIN_SALE, ONLINE_COD)
          order_no?: String
          currency: String
          amount_minor: Integer
          status: Enum(RECORDED, REPORTED, ACCEPTED)
          created_at: DateTime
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
}

NAVIGATION {
  back_behavior {
    when from_new_submission: previous_screen (skip confirmation)
    default: previous_screen
  }
}

ANALYTICS {
  cash_report_submitted_viewed {
    trigger: @populated
    props: {
      report_id: $report.report_id
      status: $report.report_status
      from_new_submission: $from_new_submission
      receipt_count: count($report.report_receipts)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [receipt_ids, order_no]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Submitted Cash Report"

  focus_order: [
    #confirmation_banner,
    #report_card,
    #receipt_list
  ]

  screen_reader {
    #title: "Cash Report Submitted"
    #confirmation_text: "Report {report_no} submitted. Hand over cash to your supervisor."
    #dismiss_confirmation: "Dismiss confirmation"
    #status_badge: "Status: {report_status_label}"
    #receipt_list: "Receipts list"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-NOT-FOUND {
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
    when: CashAPI.getCashReport returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /cash/reports/:report_id
    Then loading skeleton is visible

  AC-02:
    Given CashAPI.getCashReport returns 200
    Then report_no, status badge (SUBMITTED), agent name, receipt list, total, and created_at are visible

  AC-03:
    Given $from_new_submission is true
    Then confirmation banner "Report {report_no} submitted" is shown

  AC-04:
    Given confirmation banner visible
    When user taps "OK"
    Then confirmation banner is dismissed

  AC-05:
    Given all receipts are listed
    Then server-derived total matches sum of receipt amounts

  AC-06:
    Given CashAPI.getCashReport returns 404
    Then user sees "Report not found." error
}
