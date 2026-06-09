// @import shared.layout.ssdl.md#DefaultShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN OutletDetail v1

META {
  feature: Admin / Outlets
  owner: Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet admin views full outlet details and can transition status:
  DRAFT/SUSPENDED → ACTIVE (activate), ACTIVE → SUSPENDED (suspend),
  DRAFT/ACTIVE/SUSPENDED → CLOSED (close — blocked if blockers remain).
}

SCOPE {
  in:
    - Full outlet detail (all fields including address)
    - Status transition buttons (activate, suspend, close) with appropriate guards
    - Close-readiness blocker display
    - Navigate to OutletEdit

  out:
    - Outlet code change (immutable)
    - Inventory/order management (handled by outlet screens)
}

ROUTE {
  path: /admin/outlets/:outlet_id
  type: screen
  auth: required
  params: { outlet_id!: ID }
}

ACTORS {
  primary: Outlet Admin
  systems: [OutletsAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $outlet?: Outlet
  $error_msg?: String
  $is_loading: Boolean := false
  $is_transitioning: Boolean := false
  $action_confirm_open: Boolean := false
  $pending_action?: Enum(activate, suspend, close)
  $idempotency_key?: String

  $can_activate ==> $outlet.status in ["DRAFT", "SUSPENDED"]
  $can_suspend ==> $outlet.status == "ACTIVE"
  $can_close ==> $outlet.status in ["DRAFT", "ACTIVE", "SUSPENDED"]
  $is_closed ==> $outlet.status == "CLOSED"
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id
        cache: none
  write:
    - analytics: outlet status events
}

COPY {
  outlet_detail.title: "Outlet"
  outlet_detail.code: "Code"
  outlet_detail.name: "Name"
  outlet_detail.status: "Status"
  outlet_detail.phone: "Phone"
  outlet_detail.address: "Address"
  outlet_detail.edit: "Edit Outlet"
  outlet_detail.activate: "Activate"
  outlet_detail.suspend: "Suspend"
  outlet_detail.close: "Close Outlet"
  outlet_detail.close_confirm: "Close this outlet permanently? This cannot be undone."
  outlet_detail.close_blocked: "Cannot close: outstanding obligations remain. Clear all active claims, reservations, tasks, custody, COD cash, and submitted reports first."
  outlet_detail.version: "Version"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#content, #footer, #confirm_dialog, #overlay] }

  #content: Scroll { in: #screen size: w:fill h:fill pad: lg children: [#outlet_header, #outlet_body, #error_section] }

  #outlet_header: HStack { in: #content align: main:space_between children: [#outlet_name_txt, #status_badge] }
  #outlet_name_txt: Txt { in: #outlet_header text: $outlet.name style: heading_md }
  #status_badge: Badge { in: #outlet_header text: localizeStatus($outlet.status) style: label_md }

  #outlet_body: VStack { in: #content pos: below(#outlet_header, lg) gap: md }

  // Detail rows
  #code_row: HStack { in: #outlet_body align: main:space_between children: [#code_label, #code_value] }
  #code_label: Txt { in: #code_row text: copy.outlet_detail.code style: label_md }
  #code_value: Txt { in: #code_row text: $outlet.code style: body_md }

  #phone_row: HStack { in: #outlet_body align: main:space_between visible_when: $outlet.phone_e164.exists children: [#phone_label, #phone_value] }
  #phone_label: Txt { in: #phone_row text: copy.outlet_detail.phone style: label_md }
  #phone_value: Txt { in: #phone_row text: $outlet.phone_e164 style: body_md }

  #address_section: VStack { in: #outlet_body gap: xs visible_when: $outlet.address_line1.exists }

  #error_section: Banner { in: #content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md gap: sm children: [#edit_btn, #activate_btn, #suspend_btn, #close_btn] }

  #edit_btn: Btn {
    in: #footer text: copy.outlet_detail.edit size: w:fill h:lg style: label_lg
    visible_when: !$is_closed
    on_tap: nav OutletEdit { outlet_id: $outlet_id }
  }

  #activate_btn: Btn {
    in: #footer text: copy.outlet_detail.activate size: w:fill h:md style: label_md
    visible_when: $can_activate
    loading_when: $is_transitioning
    on_tap: { $pending_action := "activate"; $action_confirm_open := true }
  }

  #suspend_btn: Btn {
    in: #footer text: copy.outlet_detail.suspend size: w:fill h:md style: label_md
    visible_when: $can_suspend
    loading_when: $is_transitioning
    on_tap: { $pending_action := "suspend"; $action_confirm_open := true }
  }

  #close_btn: Btn {
    in: #footer text: copy.outlet_detail.close size: w:fill h:md style: label_md
    visible_when: $can_close
    loading_when: $is_transitioning
    on_tap: { $pending_action := "close"; $action_confirm_open := true }
  }

  #confirm_dialog: Modal {
    in: #screen layer: z:modal visible_when: $action_confirm_open
    children: [#cd_title, #cd_body, #cd_actions]
  }
  #cd_title: Txt { in: #confirm_dialog text: $pending_action == "close" ? copy.outlet_detail.close_confirm : copy.common.confirm.are_you_sure style: heading_md }
  #cd_body: Txt { in: #confirm_dialog text: copy.outlet_detail.close_confirm visible_when: $pending_action == "close" style: body_md }
  #cd_actions: HStack { in: #confirm_dialog gap: md children: [#cd_cancel, #cd_confirm] }
  #cd_cancel: Btn { in: #cd_actions text: copy.common.action.cancel style: label_md on_tap: { $action_confirm_open := false } }
  #cd_confirm: Btn { in: #cd_actions text: copy.common.action.confirm style: label_md loading_when: $is_transitioning on_tap: executeAction() }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadOutlet.succeeded }
  @transitioning { trigger: executeAction.started }
  @error { trigger: loadOutlet.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + executeAction.success -> @loaded  // status updates in-place
}

LIFECYCLE { on screen.appear do loadOutlet() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: outlet.code is immutable — display read-only.
  BR-02: CLOSED is terminal — all mutation buttons hidden.
  BR-03: OUTLET_CLOSURE_BLOCKED (409) → show detailed blocker list.
  BR-04: OUTLET_INVALID_STATUS_TRANSITION (409) → refresh and show error.
  BR-05: Idempotency-Key required on all status transitions.
  BR-06: SUSPENDED outlets allow drain workflows but no new operations.
}

ACTIONS {
  loadOutlet() {
    set @loading
    response = await OutletsAPI.getOutlet($outlet_id)
    match response.status:
      200 => { $outlet := response.body.data; set @loaded }
      404 => { $error_msg := copy.common.error.not_found; set @error }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  executeAction() {
    resolveIdempotencyKey($pending_action + "_outlet_" + $outlet_id)
    $is_transitioning := true
    $action_confirm_open := false
    $error_msg := null

    response = await OutletsAPI.transitionOutlet($outlet_id, $pending_action, { idempotency_key: $idempotency_key })
    $is_transitioning := false

    match response.status:
      200 => {
        emit outlet_status_changed { outlet_id: $outlet_id, action: $pending_action }
        loadOutlet()
      }
      409 OUTLET_CLOSURE_BLOCKED => {
        $error_msg := copy.outlet_detail.close_blocked
      }
      409 OUTLET_INVALID_STATUS_TRANSITION => {
        $error_msg := copy.common.error.version_conflict
        loadOutlet()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadOutlet()
  on tap #activate_btn do { $pending_action := "activate"; $action_confirm_open := true }
  on tap #suspend_btn do { $pending_action := "suspend"; $action_confirm_open := true }
  on tap #close_btn do { $pending_action := "close"; $action_confirm_open := true }
  on tap #cd_cancel do { $action_confirm_open := false }
  on tap #cd_confirm do executeAction()
  on tap #edit_btn do nav OutletEdit { outlet_id: $outlet_id }
}

API {
  OutletsAPI.getOutlet {
    request: GET /v1/outlets/:outlet_id
    auth: bearer
    success 200: { data: Outlet }
    errors: {
      401: session_expired  // handled: globally
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  OutletsAPI.transitionOutlet {
    // Dispatches to /activate, /suspend, or /close based on $pending_action
    request: POST /v1/outlets/:outlet_id/{activate|suspend|close}
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired                    // handled: globally
      409: outlet_closure_blocked             // handled: ERR-409-close
      409: outlet_invalid_status_transition   // handled: ERR-409-transition
      500: server_error                       // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on edit_btn.tap -> OutletEdit { route: /admin/outlets/:outlet_id/edit }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  outlet_detail_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  outlet_status_changed { trigger: executeAction.success; props: { outlet_id: $outlet_id, action: $pending_action } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Outlet Detail"
  focus_order: [#outlet_header, #outlet_body, #edit_btn, #activate_btn, #suspend_btn, #close_btn]
  screen_reader {
    #status_badge: "Status: {status}"
    #close_btn: "Close outlet permanently"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: 404; ui: show not found; recovery: go back }
  ERR-409-close { when: OUTLET_CLOSURE_BLOCKED; ui: show copy.outlet_detail.close_blocked; recovery: clear blockers }
  ERR-409-transition { when: OUTLET_INVALID_STATUS_TRANSITION; ui: show version conflict; refresh }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given DRAFT outlet
    Then Activate button visible, Suspend hidden

  AC-02:
    Given ACTIVE outlet
    Then Suspend button visible, Activate hidden

  AC-03:
    Given CLOSED outlet
    Then all action buttons hidden

  AC-04:
    Given close attempted with blockers
    Then OUTLET_CLOSURE_BLOCKED error shown

  AC-05:
    Given outlet code displayed
    Then it is read-only (not editable here)
