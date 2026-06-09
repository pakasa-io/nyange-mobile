# screen.cash.reports-list.ssdl.md — Cash Reports List Screen
#
# Paginated list of cash reports. Agent sees own reports; supervisor sees all for outlet.
# Server filters by actor identity. Re-uses status badge and copy keys.

SCREEN CashReportsList v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display a paginated list of cash reports. The server filters results based on the actor: delivery agents see only their own reports; supervisors see all reports for their outlet. Each card shows report_no, agent_name, status badge, total, and date. Tapping navigates to detail. Supervisors can accept reports from detail.
}

SCOPE {
  in:
    - Paginated list via cursor (newest-first)
    - Server filters by actor: agents see own, supervisors see outlet-wide
    - Each card: report_no, agent_name, status badge (SUBMITTED/ACCEPTED), total, date
    - Empty state when no reports
    - Tap: agent sees report detail, supervisor sees report detail with accept action

  out:
    - Creating reports (new report screen)
    - Accepting reports directly from list (navigate to detail)
    - Searching/filtering reports
}

ROUTE {
  path: /cash/reports
  type: screen
  auth: required
  params: {
    outlet_id?: ID
  }
}

uses: shared.cash-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.empty-state.ssdl.md
uses: layout.default

MODEL {
  $reports: Array(CashReport) := []
  $cursor?: String
  $has_next_page: Boolean := false
  $is_loading_more: Boolean := false
  $error_msg?: String
  $current_user_role: Enum(AGENT, SUPERVISOR, ADMIN) := AGENT

  $report_status_label(status): String ==> match status:
    SUBMITTED => "Submitted"
    ACCEPTED => "Accepted"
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
        text: copy.cash.report.list.title
        size: lg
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

      #reports_list: List {
        in: #body
        data: $reports
        behavior: preserve_scroll_position
        on_scroll_end: loadNextPage() when $has_next_page && !$is_loading_more

        item: #report_card
      }

      #empty_state: EmptyState {
        in: #body
        visible_when: $reports.empty && !@loading
        $empty_title: copy.cash.report.list.empty
      }

      #loading_more: Spinner {
        in: #body
        size: sm
        align: center
        visible_when: $is_loading_more
      }
    }
  }

  #loading_skeleton: Skeleton {
    in: #screen
    layer: z:overlay
    visible_when: @loading && !$is_loading_more
  }
}

# Report card — defined at screen level so List can repeat it

#report_card: Card {
  margin: top:sm bottom:sm
  pad: md
  on_tap: navToReportDetail($report.report_id)

  children: [#report_card_content]
}

#report_card_content: VStack {
  gap: sm
  align: stretch

  children {
    #card_top_row: HStack {
      align: main:space_between cross:center
      children {
        #report_no_text: Txt {
          text: "Report #{report.report_no}"
          size: sm
        }

        #card_status_badge: StatusBadge {
          $status_value: $report.report_status
          $status_label: $report_status_label($report.report_status)
        }
      }
    }

    #card_middle_row: HStack {
      align: main:space_between cross:center
      children {
        #agent_name_text: Txt {
          text: $report.report_agent_name?
          size: sm
          visible_when: $current_user_role != AGENT
        }

        #spacer: Spacer

        #report_total_text: Txt {
          text: formatMoney($report.report_reported_total_minor, $report.report_currency)
          size: sm
        }
      }
    }

    #card_bottom_row: HStack {
      align: main:space_between cross:center
      children {
        #report_date_text: Txt {
          text: formatDate($report.created_at)
          size: xs
        }

        #chevron_icon: Icon {
          icon: "chevron_right"
          size: xs
        }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton, hide #reports_list, hide #empty_state
    allowed_actions: []
  }

  @populated {
    trigger: api.success with reports
    ui: show #reports_list, hide #loading_skeleton, hide #empty_state
    allowed_actions: [tapCard, scroll, loadNextPage]
  }

  @empty {
    trigger: api.success with no reports
    ui: show #empty_state, hide #reports_list, hide #loading_skeleton
    allowed_actions: [navigateBack]
  }

  @error {
    trigger: api.failure on first page
    ui: show #error_banner, hide #reports_list, hide #loading_skeleton
    allowed_actions: [retry, navigateBack]
  }

  @loading_more {
    trigger: loadNextPage.started
    ui: show #loading_more spinner
    allowed_actions: []
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load first page via GET /delivery/cash-reports?outlet_id=:id
  BR-02: server filters by actor: agents get own reports only, supervisors get all outlet reports
  BR-03: when user is agent => hide agent_name on cards (it's always themselves)
  BR-04: when user is supervisor => show agent_name on each card
  BR-05: when scroll near end && $has_next_page => load next page via cursor
  BR-06: when tap card && user is agent => nav to CashReportSubmitted (read-only detail)
  BR-07: when tap card && user is supervisor => nav to CashReportSubmitted with accept action available
}

ACTIONS {
  loadReports() {
    set @loading

    response = await CashAPI.listCashReports({
      outlet_id: $outlet_id,
      limit: 20
    })

    match response.status:
      200 => handleFirstPage(response)
      else => handleLoadError(response)
  }

  handleFirstPage(response) {
    $reports := response.body.reports
    $cursor := response.body.next_cursor?
    $has_next_page := response.body.has_next_page

    if $reports.empty:
      set @empty
    else:
      set @populated
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_more:
      return

    $is_loading_more := true
    set @loading_more

    response = await CashAPI.listCashReports({
      outlet_id: $outlet_id,
      cursor: $cursor,
      limit: 20
    })

    $is_loading_more := false

    match response.status:
      200 => {
        append response.body.reports into $reports
        $cursor := response.body.next_cursor?
        $has_next_page := response.body.has_next_page
        set @populated
      }
      else => handleLoadMoreError()
  }

  navToReportDetail(report_id) {
    emit cash_report_list_tap {
      report_id: report_id
    }

    nav CashReportSubmitted {
      route: /cash/reports/:report_id
      params: { report_id: report_id }
    }
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }

  handleLoadMoreError() {
    show Toast "Failed to load more reports." duration: 3s
    set @populated
  }
}

FLOW {
  on screen.view do loadReports()
  on scroll.near_end #reports_list when $has_next_page && !$is_loading_more do loadNextPage()
  on tap #report_card do navToReportDetail($report.report_id)
  on api.success first_page with reports do set @populated
  on api.success first_page with no reports do set @empty
  on api.failure first_page do set @error
}

API {
  CashAPI.listCashReports {
    request: GET /delivery/cash-reports

    params: {
      outlet_id?: ID
      cursor?: String
      limit: Integer
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      reports: [
        {
          report_id: ID
          report_no: String
          agent_user_id: ID
          agent_name: String
          status: Enum(SUBMITTED, ACCEPTED)
          currency: String
          reported_total_minor: Integer
          counted_cash_minor?: Integer
          created_at: DateTime
        }
      ]
      next_cursor?: String
      has_next_page: Boolean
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
}

NAVIGATION {
  back_behavior: previous_screen

  on tap #report_card -> CashReportSubmitted {
    route: /cash/reports/:report_id
    params: { report_id: $report.report_id }
    presentation: push
  }
}

ANALYTICS {
  cash_reports_list_viewed {
    trigger: screen.view
    props: {
      outlet_id: $outlet_id
      user_role: $current_user_role
    }
  }

  cash_report_list_tap {
    trigger: tap #report_card
    props: {
      report_id: report_id
      status: report.report_status
    }
  }

  cash_reports_page_loaded {
    trigger: loadNextPage
    props: {
      report_count: count($reports)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [receipt_ids]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Cash Reports"

  focus_order: [
    #reports_list
  ]

  screen_reader {
    #title: "Cash Reports"
    #report_card: "Report {report_no}, {agent_name}, Status: {status_label}, Total: {total}"
    #empty_state: "No cash reports"
    #loading_more: "Loading more reports"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-NETWORK {
    when: network unavailable on first page
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: CashAPI.listCashReports returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /cash/reports
    Then loading skeleton is visible

  AC-02:
    Given CashAPI.listCashReports returns reports
    Then each card shows report_no, status badge, total, date

  AC-03:
    Given user is supervisor
    Then agent_name is shown on each report card

  AC-04:
    Given user is delivery agent
    Then agent_name is NOT shown on cards

  AC-05:
    Given CashAPI.listCashReports returns empty
    Then empty state with copy.cash.report.list.empty is shown

  AC-06:
    Given $has_next_page is true
    When user scrolls to end of list
    Then next page is loaded and appended

  AC-07:
    Given user taps a report card
    Then user navigates to CashReportSubmitted for that report_id
}
