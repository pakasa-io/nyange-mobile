// @import shared.copy-keys.ssdl.md

SCREEN WalkInSaleConfirmation v1

META {
  feature: Sales
  owner: Commerce Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Post-walk-in sale success screen. Shows sale_no, items, total, and cash received.
  Uses replace_stack — cannot back to WalkInSale form.
}

ROUTE {
  path: /sales/walk-in/confirmation
  type: screen
  auth: required
  params: { sale!: WalkInSale }
  restore_behavior: redirect  // redirect to WalkInSaleHistory on restore
}

ACTORS {
  primary: Outlet Operator
  systems: [AnalyticsService]
}

ENTRY {
  - from: WalkInSale on successful sale creation (replace_stack)
}

EXIT {
  - to: WalkInSaleHistory or HomeDashboard
}

MODEL {
  $sale!: WalkInSale
  $sale_no ==> $sale.sale_no
  $total_display ==> formatMoney($sale.total_minor, $sale.currency)
  $cash_display ==> formatMoney($sale.cash_received_minor, $sale.currency)
}

DATA {
  source: local
  read:
    - route_param: sale
  write:
    - analytics: sale confirmed
}

COPY {
  walkin_confirm.title: "Sale Recorded!"
  walkin_confirm.sale_no: "Sale #"
  walkin_confirm.total: "Total"
  walkin_confirm.cash: "Cash Received"
  walkin_confirm.view_history: "View Sale History"
  walkin_confirm.back_home: "Back to Home"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    align: center
    children: [#success_icon, #conf_title, #sale_card]
  }

  #success_icon: Icon { in: #content pos: top.center size: xxl pad: top:xl animate: scale_in(sm) then bounce(xs) reduced_motion: fade_in(xs) }
  #conf_title: Txt { in: #content text: copy.walkin_confirm.title style: heading_xl align: center }

  #sale_card: Card {
    in: #content
    pos: below(#conf_title, lg)
    pad: md
    gap: md
    size: w:fill h:hug
    children: [#sale_no_row, #total_row, #cash_row]
  }

  #sale_no_row: HStack { in: #sale_card align: main:space_between children: [#sale_no_label, #sale_no_value] }
  #sale_no_label: Txt { in: #sale_no_row text: copy.walkin_confirm.sale_no style: label_md }
  #sale_no_value: Txt { in: #sale_no_row text: $sale_no style: body_lg }

  #total_row: HStack { in: #sale_card align: main:space_between children: [#total_label, #total_value] }
  #total_label: Txt { in: #total_row text: copy.walkin_confirm.total style: label_md }
  #total_value: Txt { in: #total_row text: $total_display style: heading_sm }

  #cash_row: HStack { in: #sale_card align: main:space_between children: [#cash_label, #cash_value] }
  #cash_label: Txt { in: #cash_row text: copy.walkin_confirm.cash style: label_md }
  #cash_value: Txt { in: #cash_row text: $cash_display style: body_lg }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    gap: sm
    children: [#history_btn, #home_btn]
  }

  #history_btn: Btn { in: #footer text: copy.walkin_confirm.view_history size: w:fill h:lg style: label_lg on_tap: nav WalkInSaleHistory }
  #home_btn: Btn { in: #footer text: copy.walkin_confirm.back_home size: w:fill h:md style: label_md on_tap: nav HomeDashboard }
}

STATES {
  @success { trigger: screen.view }
}

STATE_TRANSITIONS {
  // Terminal — display only
}

LIFECYCLE {
  on screen.first_appear do emit walkin_confirmed { sale_id: $sale.id, sale_no: $sale_no }
}

ANIMATION {
  screen { enter: fade_in(md) reduced_motion: instant }
  #success_icon { enter: scale_in(sm) then bounce(xs) reduced_motion: fade_in(xs) }
}

BUSINESS_RULES {
  BR-01: replace_stack — user cannot back to WalkInSale form.
  BR-02: WalkInSale receipt is automatically a WALKIN_CASH_IN ledger entry — no cash report needed.
}

ACTIONS { /* display only */ }

FLOW {
  on screen.first_appear do emit walkin_confirmed
  on tap #history_btn do nav WalkInSaleHistory
  on tap #home_btn do nav HomeDashboard
}

API { /* no API calls */ }

NAVIGATION {
  on history_btn.tap -> WalkInSaleHistory { route: /sales/walk-in/history }
  on home_btn.tap -> HomeDashboard { route: /home }
  back_behavior { default: disabled }
}

ANALYTICS {
  walkin_confirmed { trigger: screen.first_appear; props: { sale_id: $sale.id, total_minor: $sale.total_minor } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Sale Recorded"
  focus_order: [#sale_card, #history_btn, #home_btn]
  screen_reader { #success_icon: "Sale recorded successfully" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS { /* no errors — display only */ }

ACCEPTANCE {
  AC-01:
    Given WalkInSaleConfirmation opened
    Then sale_no, total, and cash received are shown

  AC-02:
    Given user presses back
    Then back is disabled (replace_stack)

  AC-03:
    Given user taps View Sale History
    Then WalkInSaleHistory opens
