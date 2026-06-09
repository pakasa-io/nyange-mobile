# screen.admin.outlet-create.ssdl.md — Create New Outlet
#
# Outlet admin: create a new outlet (starts as DRAFT).
# Code is immutable after creation.

SCREEN OutletCreate v1

META {
  feature: Admin / Outlets
  owner: Outlet Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet administrators to create a new outlet. New outlets start
  with DRAFT status and must be activated from the Outlet Detail screen.
  The outlet code is immutable after creation.
}

SCOPE {
  in:
    - Form: code (required, 2-32 chars, [A-Z0-9_-]), name (required, 1-160 chars)
    - Optional fields: phone (E.164), address_line1, address_line2, city, region, country_code
    - Client-side validation on code format and required fields
    - Error: OUTLET_CODE_EXISTS (409)
    - Success -> navigate to Outlet Detail
    - Idempotency-Key on POST

  out:
    - Setting initial outlet status (always DRAFT)
    - Activating outlet during creation
    - Bulk outlet creation
}

ROUTE {
  path: /admin/outlets/new
  type: screen
  auth: required
  params: {}
}

uses: shared.copy-keys.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: OutletAdmin (with outlet.create Cedar permission)
  secondary: OutletService
  systems: [AnalyticsService]
}

ENTRY {
  - from: OutletsList
    when: tap "Create Outlet" button
}

EXIT {
  - to: OutletDetail
    when: outlet created successfully
    params: { outlet_id: response.data.outlet_id }
  - to: OutletsList
    when: user taps back
}

MODEL {
  $outlet_code!: String := ""
  $outlet_name!: String := ""
  $outlet_phone?: String
  $outlet_address_line1?: String
  $outlet_address_line2?: String
  $outlet_city?: String
  $outlet_region?: String
  $outlet_country_code: String := "TZ"

  $is_creating: Boolean := false
  $error_msg?: String

  $code_valid ==> matchesRegex($outlet_code, "^[A-Z0-9_-]{2,32}$")
  $name_valid ==> length(trim($outlet_name)) >= 1 && length(trim($outlet_name)) <= 160
  $phone_valid ==> !$outlet_phone.exists || matchesPhoneE164($outlet_phone)
  $form_valid ==> $code_valid && $name_valid && $phone_valid
  $can_submit ==> $form_valid && !$is_creating
}

DATA {
  source: mixed
  read:
    - local: default country_code ("TZ")
  write:
    - remote: POST /outlets
    - analytics: outlet_create events
}

COPY {
  outlet.create.title: copy.outlet.create.title
  outlet.create.code: copy.outlet.create.code
  outlet.create.name: copy.outlet.create.name
  outlet.create.phone: copy.outlet.detail.phone
  outlet.create.address: copy.outlet.detail.address
  outlet.create.address2: "Address (optional)"
  outlet.create.city: copy.outlet.detail.city
  outlet.create.region: copy.outlet.detail.region
  outlet.create.country: copy.outlet.detail.country
  outlet.create.submit: copy.common.save
  outlet.create.success: copy.outlet.create.success
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#header, #body]
  }

  #header: VStack {
    in: #content
    pos: top
    align: start
    gap: xs
    children: [#title]
  }

  #title: Txt {
    in: #header
    text: copy.outlet.create.title
    size: xl
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md
    children: [
      #error_banner, #code_input, #name_input, #phone_input,
      #address_line1_input, #address_line2_input, #city_input,
      #region_input, #country_input, #submit_btn
    ]
  }

  #error_banner: Banner {
    in: #body
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #code_input: Input {
    in: #body
    label: copy.outlet.create.code + " *"
    bind: $outlet_code
    size: w:fill h:lg
    autocapitalize: characters
    placeholder: "E.g. DAR-001"
    helper: "2-32 characters: A-Z, 0-9, underscore, hyphen. Immutable after creation."
    error: errorFor($outlet_code)
    on_blur: validate $outlet_code
    on_change: $error_msg := null
  }

  #name_input: Input {
    in: #body
    label: copy.outlet.create.name + " *"
    bind: $outlet_name
    size: w:fill h:lg
    autocapitalize: words
    error: errorFor($outlet_name)
    on_blur: validate $outlet_name
    on_change: $error_msg := null
  }

  #phone_input: Input {
    in: #body
    label: copy.outlet.create.phone + " (optional)"
    bind: $outlet_phone?
    keyboard: phone
    size: w:fill h:lg
    placeholder: "+255 712 345 678"
    error: errorFor($outlet_phone)
    on_blur: validate $outlet_phone
    on_change: $error_msg := null
  }

  #address_line1_input: Input {
    in: #body
    label: copy.outlet.create.address + " (optional)"
    bind: $outlet_address_line1?
    size: w:fill h:lg
    on_change: $error_msg := null
  }

  #address_line2_input: Input {
    in: #body
    label: copy.outlet.create.address2
    bind: $outlet_address_line2?
    size: w:fill h:lg
    on_change: $error_msg := null
  }

  #city_input: Input {
    in: #body
    label: copy.outlet.create.city + " (optional)"
    bind: $outlet_city?
    size: w:fill h:lg
    on_change: $error_msg := null
  }

  #region_input: Input {
    in: #body
    label: copy.outlet.create.region + " (optional)"
    bind: $outlet_region?
    size: w:fill h:lg
    on_change: $error_msg := null
  }

  #country_input: Input {
    in: #body
    label: copy.outlet.create.country
    bind: $outlet_country_code
    size: w:fill h:lg
    placeholder: "TZ"
    on_change: $error_msg := null
  }

  #submit_btn: Btn {
    in: #body
    text: copy.outlet.create.submit
    size: w:fill h:lg
    align: center
    enabled_when: $can_submit
    loading_when: $is_creating
    on_tap: createOutlet()
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_creating
    children {
      #creating_spinner: Spinner { pos: parent.center; size: md }
    }
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show empty form, disable #submit_btn
    allowed_actions: [editFields]
  }

  @valid {
    trigger: $form_valid == true
    ui: enable #submit_btn
    allowed_actions: [editFields, submit]
  }

  @creating {
    trigger: createOutlet.started
    ui: disable all inputs, show spinner in #submit_btn, show #overlay
    allowed_actions: []
  }

  @error {
    trigger: createOutlet.failed
    ui: show #error_banner, enable form
    allowed_actions: [editFields, retry]
  }

  @success {
    trigger: createOutlet.succeeded
    ui: show brief toast "Outlet created (DRAFT)"
    allowed_actions: [navigate]
  }
}

VALIDATION {
  VAL-OC-01: $outlet_code.empty => "Outlet code is required"
  VAL-OC-02: !matchesRegex($outlet_code, "^[A-Z0-9_-]{2,32}$") => "Code must be 2-32 characters: A-Z, 0-9, underscore, or hyphen"
  VAL-OC-03: $outlet_name.empty => "Outlet name is required"
  VAL-OC-04: length(trim($outlet_name)) < 1 => "Outlet name must be at least 1 character"
  VAL-OC-05: length(trim($outlet_name)) > 160 => "Outlet name must be 160 characters or fewer"
  VAL-OC-06: $outlet_phone.exists && !matchesPhoneE164($outlet_phone) => "Enter a valid phone number in E.164 format"
}

VALIDATION_UI {
  show field error after:
    - field.blur
    - submit attempted

  clear field error when:
    - user edits field

  form_submit:
    - set $submit_attempted := true
    - show all field errors
}

BUSINESS_RULES {
  BR-OC-01: Outlet code is immutable after creation. Choose carefully.
  BR-OC-02: New outlets always start in DRAFT status. Activation happens on Outlet Detail screen.
  BR-OC-03: Code format enforced: [A-Z0-9_-]{2,32}.
  BR-OC-04: OUTLET_CODE_EXISTS (409): code must be unique across all outlets.
  BR-OC-05: Idempotency-Key required on POST.
}

FLOW {
  on screen.view do set @idle

  on input.change #code_input do {
    $error_msg := null
    validate $outlet_code
    recompute $form_valid
  }

  on input.change #name_input do {
    $error_msg := null
    validate $outlet_name
    recompute $form_valid
  }

  on input.change #phone_input do {
    $error_msg := null
    validate $outlet_phone
    recompute $form_valid
  }

  on tap #submit_btn when $can_submit do createOutlet()

  on keyboard.submit #country_input when $can_submit do createOutlet()
}

ACTIONS {
  createOutlet() {
    $submit_attempted := true

    validate $outlet_code
    validate $outlet_name
    validate $outlet_phone

    if !$form_valid:
      return

    set @creating
    $is_creating := true
    $error_msg := null

    emit outlet_create_submitted { }

    response = await POST /outlets {
      headers: { Idempotency-Key: generateIdempotencyKey() },
      body: {
        code: trim($outlet_code),
        name: trim($outlet_name),
        phone: $outlet_phone,
        address_line1: $outlet_address_line1,
        address_line2: $outlet_address_line2,
        city: $outlet_city,
        region: $outlet_region,
        country_code: $outlet_country_code
      }
    }

    $is_creating := false

    match response.status:
      201 => {
        emit outlet_create_success { outlet_id: response.data.outlet_id }
        set @success
        nav OutletDetail { outlet_id: response.data.outlet_id }
      }
      409 when response.error_code == OUTLET_CODE_EXISTS => {
        $error_msg := copy.outlet.error.code_exists
        emit outlet_create_failed { error_code: "OUTLET_CODE_EXISTS" }
        set @error
      }
      else => {
        $error_msg := copy.common.error.generic
        emit outlet_create_failed { error_code: response.status }
        set @error
      }
  }
}

API {
  CreateOutlet {
    request: POST /outlets

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }

    body: {
      code: String
      name: String
      phone?: String
      address_line1?: String
      address_line2?: String
      city?: String
      region?: String
      country_code: String
    }

    success 201: {
      outlet_id: ID
      code: String
      name: String
      status: DRAFT
      created_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      409(OUTLET_CODE_EXISTS): code_already_exists
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on create.success -> OutletDetail {
    route: /admin/outlets/:outlet_id
    params: { outlet_id: response.data.outlet_id }
    presentation: push_replace
  }

  back_behavior {
    default: pop_to_previous
  }
}

ANALYTICS {
  outlet_create_viewed { trigger: screen.view }
  outlet_create_submitted { trigger: form submit }
  outlet_create_success { trigger: POST 201; props: { outlet_id: response.data.outlet_id } }
  outlet_create_failed { trigger: POST error; props: { error_code: response.error_code } }
}

A11Y {
  screen_title: copy.outlet.create.title

  focus_order: [
    #code_input, #name_input, #phone_input,
    #address_line1_input, #address_line2_input,
    #city_input, #region_input, #country_input,
    #submit_btn
  ]

  screen_reader {
    #code_input: "Outlet code, required, 2 to 32 characters. Only A to Z, 0 to 9, underscore, or hyphen. Immutable after creation."
    #name_input: "Outlet name, required"
    #phone_input: "Phone number, optional, E.164 format"
    #submit_btn: "Create outlet button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    code_return: next #name_input
    name_return: next #phone_input
    phone_return: next #address_line1_input
    country_return: submitForm when $can_submit
  }
}

ERRORS {
  ERR-OC-409-CODE-EXISTS {
    when: CreateOutlet returns 409 (OUTLET_CODE_EXISTS)
    ui: show #error_banner with copy.outlet.error.code_exists
    recovery: user changes code and retries
  }

  ERR-OC-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-OC-SERVER {
    when: CreateOutlet returns 500
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet admin taps "Create Outlet"
    Then empty form is shown with code, name, phone, and address fields
    And #submit_btn is disabled

  AC-02:
    Given code field is empty
    When user leaves code field
    Then "Outlet code is required" error is shown

  AC-03:
    Given code contains lowercase or special characters
    When user leaves code field
    Then format validation error is shown

  AC-04:
    Given all required fields are valid
    Then #submit_btn is enabled

  AC-05:
    Given valid form
    When user taps #submit_btn
    Then POST /outlets is called with Idempotency-Key

  AC-06:
    Given POST returns 201
    Then navigates to Outlet Detail with new outlet_id

  AC-07:
    Given POST returns 409 (OUTLET_CODE_EXISTS)
    Then error banner "This outlet code already exists" is shown

  AC-08:
    Given form submitted and POST is in flight
    Then all inputs are disabled and spinner is shown in #submit_btn

  AC-09:
    Given user enters invalid phone format
    Then phone validation error is shown on blur
}
