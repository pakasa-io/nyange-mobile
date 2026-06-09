// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN OutletEdit v1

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
  Outlet admin updates mutable outlet fields: name, phone, and address.
  Code and status are not patchable here. CLOSED outlets reject all edits.
  Calls PATCH /v1/outlets/:id.
}

ROUTE {
  path: /admin/outlets/:outlet_id/edit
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
  $name: String := ""
  $phone: String := ""
  $address_line1: String := ""
  $address_line2: String := ""
  $city: String := ""
  $region: String := ""
  $country_code: String := ""
  $error_msg?: String
  $is_loading: Boolean := false
  $is_saving: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $name_valid ==> $name.length > 0 && $name.length <= 160
  $can_save ==> $name_valid && !$is_saving && !$is_offline
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id
        cache: none
  write:
    - analytics: outlet edit events
}

COPY {
  outlet_edit.title: "Edit Outlet"
  outlet_edit.code_label: "Outlet Code (immutable)"
  outlet_edit.name_label: "Outlet Name"
  outlet_edit.save: "Save Changes"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll] children: [#edit_title, #code_row, #name_input, #phone_input, #addr1_input, #addr2_input, #city_input, #region_input, #country_input, #error_section] }

  #edit_title: Txt { in: #form_content text: copy.outlet_edit.title style: heading_lg }

  // Code is read-only
  #code_row: HStack { in: #form_content align: main:space_between children: [#code_label, #code_value] }
  #code_label: Txt { in: #code_row text: copy.outlet_edit.code_label style: label_md }
  #code_value: Txt { in: #code_row text: $outlet.code style: body_md }

  #name_input: Input { in: #form_content label: copy.outlet_edit.name_label bind: $name keyboard: text size: w:fill h:lg on_blur: validate $name a11y: "Outlet name, required" }
  #phone_input: Input { in: #form_content label: "Phone (optional)" bind: $phone keyboard: phone size: w:fill h:lg validation: none }
  #addr1_input: Input { in: #form_content label: "Address Line 1 (optional)" bind: $address_line1 keyboard: text size: w:fill h:lg validation: none }
  #addr2_input: Input { in: #form_content label: "Address Line 2 (optional)" bind: $address_line2 keyboard: text size: w:fill h:lg validation: none }
  #city_input: Input { in: #form_content label: "City (optional)" bind: $city keyboard: text size: w:fill h:lg validation: none }
  #region_input: Input { in: #form_content label: "Region (optional)" bind: $region keyboard: text size: w:fill h:lg validation: none }
  #country_input: Input { in: #form_content label: "Country Code (optional)" bind: $country_code keyboard: ascii autocapitalize: characters maxlength: 2 size: w:fill h:lg validation: none }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists animate: slide_down(sm) a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#save_btn] }
  #save_btn: Btn { in: #form_footer text: copy.outlet_edit.save size: w:fill h:lg style: label_lg enabled_when: $can_save loading_when: $is_saving on_tap: saveChanges() }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadOutlet.succeeded }
  @saving { trigger: saveChanges.started }
  @success { trigger: saveChanges.succeeded }
  @error { trigger: loadOutlet.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loaded + tap #save_btn when $can_save -> @saving
  @saving + api.success -> @success
  @saving + api.failure -> @loaded
}

LIFECYCLE { on screen.appear do loadOutlet() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

VALIDATION {
  VAL-01: $name.empty => "Outlet name is required"
  VAL-02: $name.length > 160 => "Name must be 160 characters or fewer"
}

BUSINESS_RULES {
  BR-01: code is immutable — displayed read-only.
  BR-02: status is not patchable here — handled by OutletDetail actions.
  BR-03: CLOSED outlets → OUTLET_INVALID_STATUS_TRANSITION (409).
  BR-04: Idempotency-Key required.
  BR-05: No offline mutations.
}

ACTIONS {
  loadOutlet() {
    set @loading
    response = await OutletsAPI.getOutlet($outlet_id)
    if response.status == 200:
      $outlet := response.body.data
      $name := $outlet.name
      $phone := $outlet.phone_e164 ?? ""
      $address_line1 := $outlet.address_line1 ?? ""
      $city := $outlet.city ?? ""
      $region := $outlet.region ?? ""
      $country_code := $outlet.country_code ?? ""
      set @loaded
    else: set @error
  }

  saveChanges() {
    resolveIdempotencyKey("edit_outlet_" + $outlet_id)
    $is_saving := true
    $error_msg := null

    response = await OutletsAPI.updateOutlet($outlet_id, {
      name: $name, phone_e164: $phone,
      address_line1: $address_line1, city: $city, region: $region, country_code: $country_code,
      idempotency_key: $idempotency_key
    })

    $is_saving := false

    match response.status:
      200 => {
        emit outlet_updated { outlet_id: $outlet_id }
        nav_back()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadOutlet()
  on tap #save_btn when $can_save do saveChanges()
}

API {
  OutletsAPI.getOutlet {
    request: GET /v1/outlets/:outlet_id
    auth: bearer
    success 200: { data: Outlet }
    errors: { 401: // globally  404: // ERR-404  500: // ERR-500 }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  OutletsAPI.updateOutlet {
    request: PATCH /v1/outlets/:outlet_id
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { name?: String, phone_e164?: String, address_line1?: String, address_line2?: String, city?: String, region?: String, country_code?: String }
    success 200: { data: Outlet }
    errors: {
      401: session_expired                    // handled: globally
      409: outlet_invalid_status_transition   // handled: ERR-409
      400: validation_failed                  // handled: ERR-400
      500: server_error                       // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on save.success -> OutletDetail { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  outlet_edit_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  outlet_updated { trigger: saveChanges.success; props: { outlet_id: $outlet_id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Edit Outlet"
  focus_order: [#name_input, #phone_input, #addr1_input, #city_input, #save_btn]
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: 404; ui: show not found; recovery: go back }
  ERR-409 { when: CLOSED outlet; ui: show invalid transition error; recovery: go back }
  ERR-400 { when: 400; ui: show validation error; recovery: fix fields }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given outlet loaded
    Then code displayed read-only, all other fields editable

  AC-02:
    Given name cleared
    Then Save is disabled

  AC-03:
    Given valid edits saved
    Then PATCH called with Idempotency-Key and user returns to OutletDetail
