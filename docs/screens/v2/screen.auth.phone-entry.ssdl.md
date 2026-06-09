// @import shared.layout.ssdl.md#AuthShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.copy-keys.ssdl.md

SCREEN PhoneEntry v1

META {
  feature: Authentication
  owner: Platform/Auth Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

FEATURE_FLAGS {
  // No flags for MVP auth
}

PURPOSE {
  Allow any visitor to initiate SMS OTP authentication by entering their phone number.
  Entry point for first-time users (auto-provisions account on first authenticated API call)
  and returning users.
}

SCOPE {
  in:
    - Phone number entry with E.164 formatting
    - Trigger Cognito SMS OTP flow
    - Navigation to OTPVerify

  out:
    - Social login
    - Password login
    - Biometrics
    - Self-service registration (auto-provisioned on first API call)
}

ROUTE {
  path: /auth/phone
  type: screen
  auth: not_required
  params: {
    redirect_to?: String   // preserved through auth flow
  }
  deep_links: []
}

ACTORS {
  primary: Any visitor (unauthenticated)
  systems: [CognitoAPI, AnalyticsService]
}

ENTRY {
  - from: AppLaunch
    when: user.authenticated == false

  - from: SessionExpired or USER_NOT_ACTIVE
    when: session cleared
}

EXIT {
  - to: OTPVerify
    when: OTP successfully sent
}

MODEL {
  $phone!: String := ""
  $redirect_to?: String
  $error_msg?: String
  $is_loading: Boolean := false
  $submit_attempted: Boolean := false

  $phone_valid ==> $phone.matches(e164_regex)  // +[1-9][0-9]{1,14}
  $can_submit ==> $phone_valid && !$is_loading
}

DATA {
  source: local
  read:
    - route_param: redirect_to?
  write:
    - local: $phone (persisted for OTPVerify screen)
    - analytics: auth events
}

COPY {
  phone_entry.title: "Welcome"
  phone_entry.subtitle: "Enter your phone number to continue"
  phone_entry.phone_label: "Phone Number"
  phone_entry.phone_placeholder: "+254 700 000000"
  phone_entry.submit: "Send Code"
  phone_entry.error.invalid_phone: "Enter a valid phone number including country code."
  phone_entry.error.cognito_failure: "Failed to send OTP. Please try again."
}

UI {
  // extends AuthShell
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#auth_content, #auth_overlay]
  }

  #auth_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: xl
    behavior: scroll_when_keyboard_open
    children: [#auth_header, #auth_form]
  }

  #auth_header: VStack {
    in: #auth_content
    pos: top.center
    align: center
    gap: md
    pad: top:xxl bottom:xl
    children: [#brand_logo, #auth_title, #auth_subtitle]
  }

  #brand_logo: Img {
    in: #auth_header
    size: w:xl h:hug
  }

  #auth_title: Txt {
    in: #auth_header
    text: copy.phone_entry.title
    style: heading_xl
    align: center
  }

  #auth_subtitle: Txt {
    in: #auth_header
    text: copy.phone_entry.subtitle
    style: body_md
    align: center
  }

  #auth_form: VStack {
    in: #auth_content
    pos: below(#auth_header, lg)
    align: stretch
    gap: md
    size: w:fill h:hug
    children: [#phone_input, #error_banner, #send_btn]
  }

  #phone_input: Input {
    in: #auth_form
    label: copy.phone_entry.phone_label
    placeholder: copy.phone_entry.phone_placeholder
    bind: $phone
    keyboard: phone
    autocomplete: tel
    size: w:fill h:lg
    enabled_when: !$is_loading
    on_blur: validate $phone
    on_submit: sendOtp() when $can_submit
    a11y: "Phone number input, required, include country code"
  }

  #error_banner: Banner {
    in: #auth_form
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    animate: slide_down(sm)
    reduced_motion: instant
    a11y: announce_when_visible
  }

  #send_btn: Btn {
    in: #auth_form
    text: copy.phone_entry.submit
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_loading
    on_tap: sendOtp()
    a11y: "Send Code button"
  }

  #auth_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_loading
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show form, enable #phone_input
    allowed_actions: [editPhone, sendOtp]
  }

  @loading {
    trigger: sendOtp.started
    ui: disable #phone_input, show loading in #send_btn
    allowed_actions: []
  }

  @error {
    trigger: sendOtp.failed
    ui: show #error_banner, enable form
    allowed_actions: [editPhone, sendOtp]
  }
}

STATE_TRANSITIONS {
  @idle + input.changed when $phone_valid -> @idle
  @idle + tap #send_btn when $can_submit -> @loading
  @loading + api.success -> exit  // nav to OTPVerify
  @loading + api.failure -> @error
  @error + input.changed -> @idle
}

LIFECYCLE {
  on screen.appear do set @idle
}

ANIMATION {
  screen {
    enter: fade_in(sm)
    exit: fade_out(xs)
    reduced_motion: instant
  }

  #error_banner {
    enter: slide_down(sm)
    reduced_motion: instant
  }
}

VALIDATION {
  VAL-01: $phone.empty => copy.phone_entry.phone_label + " is required"
  VAL-02: !$phone.matches(e164_regex) => copy.phone_entry.error.invalid_phone
}

VALIDATION_UI {
  show field error after: [field.blur, submit attempted]
  clear field error when: user edits field
}

BUSINESS_RULES {
  BR-01: $phone must be a valid E.164 format before submit is enabled.
  BR-02: No roles or groups are inferred at this point — auth only provisions identity.
  BR-03: First-login auto-provisioning happens server-side on first authenticated API call.
  BR-04: USER_ALIAS_CONFLICT (409) means phone already linked to another account.
  BR-05: No offline submission — disable #send_btn when $is_offline.
}

ACTIONS {
  sendOtp() {
    $submit_attempted := true
    if !$phone_valid:
      set @error
      return

    if $is_offline:
      $error_msg := copy.common.error.offline
      return

    set @loading
    $is_loading := true
    $error_msg := null

    emit phone_entry_submitted { phone_present: true }

    response = await CognitoAPI.initiateOTP({ phone: $phone })
    $is_loading := false

    match response.status:
      200 => {
        emit otp_sent
        nav OTPVerify { phone: $phone, redirect_to: $redirect_to }
      }
      400 => {
        $error_msg := copy.phone_entry.error.invalid_phone
        set @error
      }
      else => {
        $error_msg := copy.phone_entry.error.cognito_failure
        set @error
      }
  }
}

FLOW {
  on screen.appear do set @idle
  on input.change #phone_input do { $error_msg := null; validate $phone }
  on tap #send_btn when $can_submit do sendOtp()
  on keyboard.submit #phone_input when $can_submit do sendOtp()
}

API {
  CognitoAPI.initiateOTP {
    request: POST <Cognito SMS OTP endpoint>
    auth: none
    cache: none
    body: { phone: String }
    success 200: { session: String }
    errors: {
      400: invalid_phone      // handled: ERR-400
      429: rate_limited       // handled: ERR-429
      500: cognito_error      // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on sendOtp.success -> OTPVerify {
    route: /auth/otp
    params: { phone: $phone, redirect_to: $redirect_to }
    presentation: push
  }

  back_behavior {
    default: exit_app  // PhoneEntry is the root screen
  }
}

ANALYTICS {
  phone_entry_viewed {
    trigger: screen.view
    props: {}
  }

  phone_entry_submitted {
    trigger: tap #send_btn
    props: { phone_present: true }
  }

  otp_sent {
    trigger: CognitoAPI.initiateOTP.success
    props: {}
  }

  phone_entry_failed {
    trigger: CognitoAPI.initiateOTP.failure
    props: { error_code: response.status }
  }

  privacy {
    never_send: [$phone]
    phone: hash_only
  }
}

A11Y {
  screen_title: "Sign In"
  focus_order: [#phone_input, #send_btn]
  screen_reader {
    #phone_input: "Phone number, required, include country code"
    #send_btn: "Send verification code"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
  keyboard {
    phone_return: sendOtp when $can_submit
  }
}

ERRORS {
  ERR-400 {
    when: CognitoAPI.initiateOTP returns 400
    ui: show #error_banner with copy.phone_entry.error.invalid_phone
    recovery: user corrects phone format
  }

  ERR-429 {
    when: CognitoAPI.initiateOTP returns 429
    ui: show #error_banner with copy.common.error.rate_limited
    recovery: user waits before retrying
  }

  ERR-OFFLINE {
    when: $is_offline
    ui: show #error_banner with copy.common.error.offline
    recovery: user connects to network
  }

  ERR-500 {
    when: CognitoAPI.initiateOTP returns 5xx
    ui: show #error_banner with copy.phone_entry.error.cognito_failure
    recovery: user retries
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens PhoneEntry
    Then #phone_input and #send_btn are visible
    And #send_btn is disabled

  AC-02:
    Given $phone is empty
    Then #send_btn is disabled

  AC-03:
    Given $phone is "badformat"
    When user leaves #phone_input
    Then user sees invalid phone error

  AC-04:
    Given valid E.164 phone entered
    Then #send_btn is enabled

  AC-05:
    Given valid phone
    When user taps #send_btn
    Then CognitoAPI.initiateOTP is called
    And screen enters @loading and #send_btn shows spinner

  AC-06:
    Given OTP sent successfully
    Then user is navigated to OTPVerify with phone param

  AC-07:
    Given OTP send fails with 429
    Then user sees rate-limited error and remains on PhoneEntry

  AC-08:
    Given $is_offline == true
    Then #send_btn is disabled and error is shown on tap

  AC-09:
    Given screen reader enabled
    Then phone input is announced as required with country code guidance
}
