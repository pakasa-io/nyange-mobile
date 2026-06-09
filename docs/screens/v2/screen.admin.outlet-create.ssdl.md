// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN OutletCreate v1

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
  Outlet admin creates a new outlet. New outlets start in DRAFT status.
  Calls POST /v1/outlets. Requires outlets.create on System:outlets-admin.
}

ROUTE {
  path: /admin/outlets/new
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Outlet Admin
  systems: [OutletsAPI, AnalyticsService]
}

MODEL {
  $code!: String := ""
  $name!: String := ""
  $phone?: String := ""
  $address_line1?: String := ""
  $address_line2?: String := ""
  $city?: String := ""
  $region?: String := ""
  $country_code?: String := ""
  $error_msg?: String
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $code_valid ==> $code.matches("[A-Z0-9_-]{2,32}")
  $name_valid ==> $name.length > 0 && $name.length <= 160
  $form_valid ==> $code_valid && $name_valid
  $can_submit ==> $form_valid && !$is_submitting && !$is_offline
}

DATA {
  source: local
  read: []
  write:
    - analytics: outlet creation
}

COPY {
  outlet_create.title: "New Outlet"
  outlet_create.code_label: "Outlet Code"
  outlet_create.code_hint: "2-32 uppercase letters, numbers, dashes (e.g. NAIROBI-01)"
  outlet_create.name_label: "Outlet Name"
  outlet_create.phone_label: "Phone (optional)"
  outlet_create.address_label: "Address (optional)"
  outlet_create.city_label: "City (optional)"
  outlet_create.region_label: "Region (optional)"
  outlet_create.country_label: "Country Code (optional, 2 letters)"
  outlet_create.submit: "Create Outlet"
  outlet_create.error.code_exists: "This outlet code is already taken."
  outlet_create.draft_notice: "New outlets are created in DRAFT status. Activate them to enable operations."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll] children: [#create_title, #draft_banner, #code_input, #name_input, #phone_input, #addr1_input, #addr2_input, #city_input, #region_input, #country_input, #error_section] }

  #create_title: Txt { in: #form_content text: copy.outlet_create.title style: heading_lg }

  #draft_banner: Banner { in: #form_content type: info text: copy.outlet_create.draft_notice size: w:fill h:wrap }

  #code_input: Input { in: #form_content label: copy.outlet_create.code_label placeholder: copy.outlet_create.code_hint bind: $code keyboard: ascii autocapitalize: characters size: w:fill h:lg on_blur: validate $code a11y: "Outlet code, required, 2 to 32 uppercase characters" }
  #name_input: Input { in: #form_content label: copy.outlet_create.name_label bind: $name keyboard: text size: w:fill h:lg on_blur: validate $name a11y: "Outlet name, required" }
  #phone_input: Input { in: #form_content label: copy.outlet_create.phone_label bind: $phone keyboard: phone size: w:fill h:lg validation: none }
  #addr1_input: Input { in: #form_content label: copy.outlet_create.address_label bind: $address_line1 keyboard: text size: w:fill h:lg validation: none }
  #addr2_input: Input { in: #form_content bind: $address_line2 keyboard: text size: w:fill h:lg validation: none }
  #city_input: Input { in: #form_content label: copy.outlet_create.city_label bind: $city keyboard: text size: w:fill h:lg validation: none }
  #region_input: Input { in: #form_content label: copy.outlet_create.region_label bind: $region keyboard: text size: w:fill h:lg validation: none }
  #country_input: Input { in: #form_content label: copy.outlet_create.country_label bind: $country_code keyboard: ascii autocapitalize: characters maxlength: 2 size: w:fill h:lg validation: none }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists animate: slide_down(sm) a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#submit_btn] }
  #submit_btn: Btn { in: #form_footer text: copy.outlet_create.submit size: w:fill h:lg style: label_lg enabled_when: $can_submit loading_when: $is_submitting on_tap: createOutlet() a11y: "Create outlet" }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: $is_submitting children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @idle { trigger: screen.view }
  @submitting { trigger: createOutlet.started }
  @success { trigger: createOutlet.succeeded }
  @error { trigger: createOutlet.failed }
}

STATE_TRANSITIONS {
  @idle + tap #submit_btn when $can_submit -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @idle
}

LIFECYCLE { on screen.appear do set @idle }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

VALIDATION {
  VAL-01: $code.empty => "Outlet code is required"
  VAL-02: !$code.matches("[A-Z0-9_-]{2,32}") => "Code must be 2-32 uppercase letters, numbers, or dashes"
  VAL-03: $name.empty => "Outlet name is required"
}

VALIDATION_UI {
  show field error after: [field.blur, submit attempted]
}

BUSINESS_RULES {
  BR-01: code is immutable after creation — entered once here.
  BR-02: New outlet starts as DRAFT — no business operations until activated.
  BR-03: OUTLET_CODE_EXISTS (409) → show code conflict error.
  BR-04: Idempotency-Key required.
  BR-05: No offline mutations.
}

ACTIONS {
  createOutlet() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("create_outlet_" + $code)
    $is_submitting := true
    $error_msg := null

    response = await OutletsAPI.createOutlet({
      code: $code.toUpperCase(),
      name: $name,
      phone_e164: $phone,
      address_line1: $address_line1,
      city: $city,
      region: $region,
      country_code: $country_code,
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit outlet_created { outlet_id: response.body.data.id }
        nav OutletDetail { outlet_id: response.body.data.id }
      }
      409 OUTLET_CODE_EXISTS => { $error_msg := copy.outlet_create.error.code_exists }
      400 => { $error_msg := copy.common.error.generic }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do set @idle
  on tap #submit_btn when $can_submit do createOutlet()
}

API {
  OutletsAPI.createOutlet {
    request: POST /v1/outlets
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { code: String, name: String, phone_e164?: String, address_line1?: String, address_line2?: String, city?: String, region?: String, country_code?: String }
    success 200: { data: Outlet }
    errors: {
      401: session_expired      // handled: globally
      409: outlet_code_exists   // handled: ERR-409
      400: validation_failed    // handled: ERR-400
      500: server_error         // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on create.success -> OutletDetail { route: /admin/outlets/:outlet_id }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  outlet_create_viewed { trigger: screen.view; props: {} }
  outlet_created { trigger: createOutlet.success; props: { outlet_id: String } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "New Outlet"
  focus_order: [#code_input, #name_input, #phone_input, #addr1_input, #city_input, #submit_btn]
  screen_reader { #submit_btn: "Create outlet" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: OUTLET_CODE_EXISTS; ui: show code conflict error; recovery: choose different code }
  ERR-400 { when: 400; ui: show validation error; recovery: fix fields }
  ERR-OFFLINE { when: $is_offline; ui: disable submit }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given valid code and name
    Then Create button enabled

  AC-02:
    Given code with lowercase letters
    Then autocapitalize handles it or validation error shown

  AC-03:
    Given outlet created
    Then user navigated to OutletDetail showing DRAFT status

  AC-04:
    Given OUTLET_CODE_EXISTS (409)
    Then code conflict error shown
