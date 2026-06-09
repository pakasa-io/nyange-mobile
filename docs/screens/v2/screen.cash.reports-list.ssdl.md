// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN CashReportsList v1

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
  Delivery agent sees their submitted cash reports. Cash supervisor sees all outlet reports.
  Server filters by agent scope automatically based on grants.
  Entry point for supervisor to accept reports and agent to track status.
}

ROUTE {
  path: /cash/reports
  type: screen
  auth: required
  params: { outlet_id!: ID }
}

ACTORS {
  primary: Delivery Agent, Cash Supervisor
  systems: [CashAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $reports: Array(CashReport) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/delivery/cash-reports?outlet_id=$outlet_id
        cache: none
  write:
    - analytics: reports list viewed
}

COPY {
  reports_list.title: "Cash Reports"
  reports_list.empty: "No reports yet."
  reports_list.new_report: "New Report"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #reports_list, #overlay, #fab_new] }

  #list_header: HStack { in: #screen pos: safe.top size: w:fill h:hug pad: md align: main:space_between children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.reports_list.title style: heading_lg }

  #reports_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $reports item: #report_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #report_row: ListItem {
    repeat_for: $reports as $r
    children: [#r_no, #r_total, #r_status, #r_date]
    on_tap: nav CashReportAccept { report_id: $r.id }  // supervisor; agent sees detail
  }
  #r_no: Txt { in: #report_row text: $r.report_no style: body_lg }
  #r_total: Txt { in: #report_row text: formatMoney($r.reported_total_minor, $r.currency) style: label_md }
  #r_status: Badge { in: #report_row text: localizeStatus($r.status) style: label_sm }
  #r_date: Txt { in: #report_row text: formatDate($r.created_at) style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.reports_list.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $reports.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }

  // Agent FAB to create new report
  #fab_new: FAB {
    in: #screen
    text: "+"
    pos: floating(bottom.right)
    size: lg
    on_tap: nav CashReportNew { outlet_id: $outlet_id }
    a11y: copy.reports_list.new_report
  }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $reports.not_empty }
  @empty { trigger: refreshList.succeeded when $reports.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $reports.not_empty -> @loaded
  @loading + api.success when $reports.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Server returns agent's own reports if actor has cash.report.submit only.
  BR-02: Server returns all outlet reports if actor has cash.report.accept grant.
  BR-03: Sorted newest-first.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await CashAPI.listReports({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $reports := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $reports.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await CashAPI.listReports({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $reports := $reports.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #report_row do nav CashReportAccept { report_id: $r.id }
  on tap #fab_new do nav CashReportNew { outlet_id: $outlet_id }
}

API {
  CashAPI.listReports {
    request: GET /v1/delivery/cash-reports
    auth: bearer
    params: { outlet_id: ID, limit: Integer, cursor?: String }
    success 200: { data: { items: [CashReport], next_cursor: String|null } }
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
  on report_row.tap -> CashReportAccept { route: /cash/reports/:report_id }
  on fab_new.tap -> CashReportNew { route: /cash/reports/new }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  reports_list_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  report_row_tapped { trigger: tap #report_row; props: { report_id: $r.id, status: $r.status } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Cash Reports"
  focus_order: [#reports_list, #fab_new]
  screen_reader { #report_row: "Report {report_no}, {total_display}, {status}, {date}" }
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
    Given agent has submitted reports
    Then reports listed with report_no, total, status, date

  AC-02:
    Given supervisor context
    Then all outlet reports shown (not just agent's)

  AC-03:
    Given user taps New Report FAB (agent)
    Then CashReportNew opens

  AC-04:
    Given user taps report row
    Then CashReportAccept opens
