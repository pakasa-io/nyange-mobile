// @import shared.copy-keys.ssdl.md

SCREEN CashReportSubmitted v1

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
  Post-submission confirmation screen for a cash report. Shows report_no and derived total.
  Uses replace_stack — cannot back to submission form. Agent awaits supervisor acceptance.
}

ROUTE {
  path: /cash/reports/submitted
  type: screen
  auth: required
  params: { report!: CashReport }
  restore_behavior: redirect
}

ACTORS {
  primary: Delivery Agent
  systems: [AnalyticsService]
}

MODEL {
  $report!: CashReport
  $report_no ==> $report.report_no
  $total_display ==> formatMoney($report.reported_total_minor, $report.currency)
}

DATA {
  source: local
  read:
    - route_param: report
  write:
    - analytics: report submitted confirmed
}

COPY {
  report_submitted.title: "Report Submitted!"
  report_submitted.subtitle: "Awaiting supervisor acceptance."
  report_submitted.report_no: "Report #"
  report_submitted.total: "Reported Total"
  report_submitted.view_reports: "View My Reports"
  report_submitted.back_home: "Back to Home"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#content, #footer] }

  #content: Scroll { in: #screen size: w:fill h:fill pad: lg align: center children: [#success_icon, #title, #subtitle, #report_card] }

  #success_icon: Icon { in: #content pos: top.center size: xxl pad: top:xl animate: scale_in(sm) reduced_motion: fade_in(xs) }
  #title: Txt { in: #content text: copy.report_submitted.title style: heading_xl align: center }
  #subtitle: Txt { in: #content text: copy.report_submitted.subtitle style: body_md align: center }

  #report_card: Card { in: #content pos: below(#subtitle, lg) pad: md gap: md size: w:fill h:hug children: [#no_row, #total_row] }
  #no_row: HStack { in: #report_card align: main:space_between children: [#no_label, #no_value] }
  #no_label: Txt { in: #no_row text: copy.report_submitted.report_no style: label_md }
  #no_value: Txt { in: #no_row text: $report_no style: body_lg }

  #total_row: HStack { in: #report_card align: main:space_between children: [#total_label, #total_value] }
  #total_label: Txt { in: #total_row text: copy.report_submitted.total style: label_md }
  #total_value: Txt { in: #total_row text: $total_display style: heading_sm }

  #footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md gap: sm children: [#reports_btn, #home_btn] }
  #reports_btn: Btn { in: #footer text: copy.report_submitted.view_reports size: w:fill h:lg style: label_lg on_tap: nav CashReportsList }
  #home_btn: Btn { in: #footer text: copy.report_submitted.back_home size: w:fill h:md style: label_md on_tap: nav HomeDashboard }
}

STATES {
  @success { trigger: screen.view }
}

LIFECYCLE {
  on screen.first_appear do emit report_submitted_confirmed { report_id: $report.id }
}

ANIMATION {
  screen { enter: fade_in(md) reduced_motion: instant }
  #success_icon { enter: scale_in(sm) reduced_motion: fade_in(xs) }
}

BUSINESS_RULES {
  BR-01: replace_stack — user cannot back to CashReportNew.
  BR-02: Report status is SUBMITTED; supervisor must accept.
  BR-03: Selected receipts are now REPORTED and unavailable for new reports.
}

ACTIONS { /* display only */ }

FLOW {
  on screen.first_appear do emit report_submitted_confirmed
  on tap #reports_btn do nav CashReportsList
  on tap #home_btn do nav HomeDashboard
}

API { /* no API calls */ }

NAVIGATION {
  on reports_btn.tap -> CashReportsList { route: /cash/reports }
  on home_btn.tap -> HomeDashboard { route: /home }
  back_behavior { default: disabled }
}

ANALYTICS {
  report_submitted_confirmed { trigger: screen.first_appear; props: { report_id: $report.id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Report Submitted"
  focus_order: [#report_card, #reports_btn, #home_btn]
  screen_reader { #success_icon: "Cash report submitted successfully" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS { /* no errors — display only */ }

ACCEPTANCE {
  AC-01:
    Given CashReportSubmitted opened
    Then report_no and total are displayed

  AC-02:
    Given user presses back
    Then back is disabled (replace_stack)
