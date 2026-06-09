// @import shared.layout.ssdl.md#AuthShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.copy-keys.ssdl.md

SCREEN OTPVerify v1

META {
  feature: Authentication
  owner: Platform/Auth Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Allow the user to complete Cognito SMS OTP verification by entering the 6-digit code
  sent to their phone. On success, exchanges the Cognito session for an access token,
  stores it securely, and registers the FCM device token.
}

SCOPE {
  in:
    - 6-digit OTP entry
    - Resend code
    - Verify via Cognito
    - Store access token securely (iOS Keychain / Android Keystore)
    - Register FCM device token (POST /notifications/device-tokens)
    - Navigate to Home/Dashboard with replace_stack

  out:
    - Biometric fallback
    - Magic links
    - TOTP/authenticator app
}

ROUTE {
  path: /auth/otp
  type: screen
  auth: not_required
  params: {
    phone!: String       // E.164 phone number from PhoneEntry
    redirect_to?: String
  }
}

ACTORS {
  primary: Any visitor (pending auth)
  systems: [CognitoAPI, NotificationsAPI, FCMService, SecureStorage, AnalyticsService]
}

ENTRY {
  - from: PhoneEntry
    when: OTP sent successfully
}

EXIT {
  - to: Home
    when: auth succeeded && $redirect_to.empty
    note: replace_stack — user cannot back into auth

  - to: $redirect_to
    when: auth succeeded && $redirect_to.exists
    note: replace_stack
}

MODEL {
  $phone!: String        // from route param
  $redirect_to?: String
  $otp!: String := ""
  $error_msg?: String
  $is_loading: Boolean := false
  $is_resending: Boolean := false
  $submit_attempted: Boolean := false
  $resend_cooldown_secs: Integer := 0  // countdown before resend is allowed

  $otp_valid ==> length($otp) == 6 && $otp.matches("[0-9]{6}")
  $can_submit ==> $otp_valid && !$is_loading
  $can_resend ==> !$is_resending && $resend_cooldown_secs == 0
}

DATA {
  source: local
  read:
    - route_param: phone
    - route_param: redirect_to?
  write:
    - secure_storage: cognito_access_token
    - local: fcm_token (via FCMService)
    - analytics: auth events
}

COPY {
  otp_verify.title: "Enter the code"
  otp_verify.subtitle: "We sent a 6-digit code to {phone}"
  otp_verify.code_label: "Verification Code"
  otp_verify.submit: "Verify"
  otp_verify.resend: "Resend Code"
  otp_verify.resend_cooldown: "Resend in {secs}s"
  otp_verify.error.invalid_code: "Incorrect code. Please try again."
  otp_verify.error.expired: "Code expired. Please request a new one."
  otp_verify.error.user_not_active: "Your account is unavailable. Contact support."
  otp_verify.error.alias_conflict: "Phone number is already linked to another account."
}

UI {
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
    gap: sm
    pad: top:xl bottom:lg
    children: [#auth_title, #auth_subtitle]
  }

  #auth_title: Txt {
    in: #auth_header
    text: copy.otp_verify.title
    style: heading_xl
    align: center
  }

  #auth_subtitle: Txt {
    in: #auth_header
    text: copy.otp_verify.subtitle { phone: $phone }
    style: body_md
    align: center
  }

  #auth_form: VStack {
    in: #auth_content
    pos: below(#auth_header, lg)
    align: stretch
    gap: md
    size: w:fill h:hug
    children: [#otp_input, #error_banner, #verify_btn, #resend_row]
  }

  #otp_input: Input {
    in: #auth_form
    label: copy.otp_verify.code_label
    bind: $otp
    keyboard: number
    autocomplete: one_time_code
    size: w:fill h:lg
    style: heading_lg
    align: center
    maxlength: 6
    enabled_when: !$is_loading
    on_change: { if length($otp) == 6: verifyOtp() }
    on_submit: verifyOtp() when $can_submit
    a11y: "6-digit verification code, required"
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

  #verify_btn: Btn {
    in: #auth_form
    text: copy.otp_verify.submit
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_loading
    on_tap: verifyOtp()
    a11y: "Verify code button"
  }

  #resend_row: HStack {
    in: #auth_form
    pos: below(#verify_btn, md)
    align: main:center cross:center
    gap: xs
    children: [#resend_link, #resend_cooldown_label]
  }

  #resend_link: Link {
    in: #resend_row
    text: copy.otp_verify.resend
    visible_when: $can_resend
    loading_when: $is_resending
    on_tap: resendOtp()
    a11y: "Resend verification code"
  }

  #resend_cooldown_label: Txt {
    in: #resend_row
    text: copy.otp_verify.resend_cooldown { secs: $resend_cooldown_secs }
    style: body_sm
    visible_when: $resend_cooldown_secs > 0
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
    ui: show form, enable #otp_input
    allowed_actions: [enterOtp, resendOtp]
  }

  @loading {
    trigger: verifyOtp.started
    ui: disable #otp_input, show spinner in #verify_btn
    allowed_actions: []
  }

  @error {
    trigger: verifyOtp.failed
    ui: show #error_banner, enable #otp_input, clear $otp
    allowed_actions: [enterOtp, resendOtp]
  }

  @success {
    trigger: verifyOtp.succeeded
    ui: none
    allowed_actions: [navigate]
  }
}

STATE_TRANSITIONS {
  @idle + $otp reaches length 6 -> @loading  // auto-submit
  @idle + tap #verify_btn when $can_submit -> @loading
  @loading + api.success -> @success
  @loading + api.failure -> @error
  @error + input.changed -> @idle
  @success + navigate -> exit
}

LIFECYCLE {
  on screen.first_appear do {
    startResendCooldown(30)  // 30s initial cooldown
    focusInput(#otp_input)
  }

  on app.foreground do {
    // Check if OS auto-fill populated the OTP
    if $otp_valid: verifyOtp()
  }
}

ANIMATION {
  screen {
    enter: slide_from_right(md)
    exit: slide_to_left(md)
    reduced_motion: instant
  }

  #error_banner {
    enter: slide_down(sm)
    reduced_motion: instant
  }
}

VALIDATION {
  VAL-01: $otp.empty => "Verification code is required"
  VAL-02: length($otp) != 6 => "Enter the 6-digit code"
  VAL-03: !$otp.matches("[0-9]{6}") => "Code must be 6 digits"
}

BUSINESS_RULES {
  BR-01: Access token stored in iOS Keychain / Android Keystore — never in AsyncStorage.
  BR-02: USER_NOT_ACTIVE (403) after token exchange → clear session, show account unavailable.
  BR-03: USER_ALIAS_CONFLICT (409) → phone already linked to another account; do not create session.
  BR-04: On success, immediately call POST /notifications/device-tokens with FCM token.
  BR-05: Success navigation uses replace_stack — user cannot back to OTPVerify or PhoneEntry.
  BR-06: Resend is subject to a 30-second cooldown after each attempt.
}

ACTIONS {
  verifyOtp() {
    if !$otp_valid: return
    if $is_offline:
      $error_msg := copy.common.error.offline
      return

    set @loading
    $is_loading := true
    $error_msg := null

    emit otp_verify_submitted

    response = await CognitoAPI.respondToOTPChallenge({
      phone: $phone,
      otp: $otp,
      session: $cognito_session
    })

    $is_loading := false

    match response.status:
      200 => {
        securelyStore("cognito_access_token", response.body.access_token)
        emit auth_success { method: "sms_otp" }
        registerFCMToken()  // fire-and-forget; do not block navigation
        set @success
        if $redirect_to.exists:
          nav $redirect_to { replace_stack: true }
        else:
          nav Home { replace_stack: true }
      }
      400 => {
        $otp := ""
        $error_msg := copy.otp_verify.error.invalid_code
        set @error
      }
      401 => {
        $otp := ""
        $error_msg := copy.otp_verify.error.expired
        set @error
      }
      403 USER_NOT_ACTIVE => {
        clearSession()
        $error_msg := copy.otp_verify.error.user_not_active
        set @error
        emit auth_failed { reason: "user_not_active" }
      }
      409 USER_ALIAS_CONFLICT => {
        $error_msg := copy.common.permission.alias_conflict
        set @error
      }
      else => {
        $otp := ""
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  registerFCMToken() {
    token = FCMService.getCurrentToken()
    if token.empty: return
    resolveIdempotencyKey("fcm_register_" + $user_id)
    await NotificationsAPI.registerDeviceToken({
      token: token,
      platform: device.platform,
      idempotency_key: $idempotency_key
    })
    // Failure is silent — server will also detect stale tokens
  }

  resendOtp() {
    if !$can_resend: return
    $is_resending := true
    $error_msg := null
    response = await CognitoAPI.initiateOTP({ phone: $phone })
    $is_resending := false
    match response.status:
      200 => {
        startResendCooldown(60)
        emit otp_resent
      }
      429 => {
        $error_msg := copy.common.error.rate_limited
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  startResendCooldown(secs: Integer) {
    $resend_cooldown_secs := secs
    // decrement every second via timer; stop at 0
  }
}

FLOW {
  on screen.first_appear do focusInput(#otp_input)
  on input.change #otp_input do {
    $error_msg := null
    if length($otp) == 6: verifyOtp()
  }
  on tap #verify_btn when $can_submit do verifyOtp()
  on keyboard.submit #otp_input when $can_submit do verifyOtp()
  on tap #resend_link when $can_resend do resendOtp()
}

API {
  CognitoAPI.respondToOTPChallenge {
    request: POST <Cognito OTP Challenge endpoint>
    auth: none
    cache: none
    body: { phone: String, otp: String, session: String }
    success 200: {
      access_token: Token
      user_id: ID
    }
    errors: {
      400: invalid_code        // handled: ERR-400
      401: code_expired        // handled: ERR-401
      403: user_not_active     // handled: ERR-403
      409: user_alias_conflict // handled: ERR-409
      429: rate_limited        // handled: globally
      500: cognito_error       // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }

  NotificationsAPI.registerDeviceToken {
    request: POST /v1/notifications/device-tokens
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { token: String, platform: "android"|"ios" }
    success 200: {}
    errors: {
      400: invalid_token  // handled: silently — log only
      401: auth_required  // handled: globally
    }
    timeout_ms: 5000
    retry: once
  }
}

NAVIGATION {
  on auth.success when $redirect_to.empty -> Home {
    route: /home
    replace_stack: true
  }

  on auth.success when $redirect_to.exists -> $redirect_to {
    replace_stack: true
  }

  back_behavior {
    default: pop_to PhoneEntry
    when session_expired_entry: disabled
  }
}

ANALYTICS {
  otp_verify_viewed {
    trigger: screen.view
    props: { phone_present: true }
  }

  otp_verify_submitted {
    trigger: tap #verify_btn
    props: {}
  }

  auth_success {
    trigger: CognitoAPI.respondToOTPChallenge.success
    props: { method: "sms_otp" }
  }

  auth_failed {
    trigger: CognitoAPI.respondToOTPChallenge.failure
    props: { error_code: response.status }
  }

  otp_resent {
    trigger: resendOtp.success
    props: {}
  }

  privacy {
    never_send: [$otp, $phone, cognito_access_token]
    phone: hash_only
    user_id: allowed_after_auth
  }
}

A11Y {
  screen_title: "Verify your phone"
  focus_order: [#otp_input, #verify_btn, #resend_link]
  screen_reader {
    #otp_input: "6-digit verification code, required, one-time password"
    #verify_btn: "Verify code"
    #resend_link: "Resend verification code"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
  keyboard {
    otp_return: verifyOtp when $can_submit
  }
}

ERRORS {
  ERR-400 {
    when: CognitoAPI returns 400
    ui: clear $otp; show #error_banner with copy.otp_verify.error.invalid_code
    recovery: user re-enters code
  }

  ERR-401 {
    when: CognitoAPI returns 401 (expired)
    ui: clear $otp; show #error_banner with copy.otp_verify.error.expired
    recovery: user taps Resend Code
  }

  ERR-403 {
    when: USER_NOT_ACTIVE
    ui: show #error_banner with copy.otp_verify.error.user_not_active; clear session
    recovery: user contacts support
  }

  ERR-409 {
    when: USER_ALIAS_CONFLICT
    ui: show #error_banner with copy.common.permission.alias_conflict
    recovery: user contacts support
  }

  ERR-OFFLINE {
    when: $is_offline
    ui: show #error_banner with copy.common.error.offline
    recovery: user connects to network
  }

  ERR-500 {
    when: CognitoAPI returns 5xx
    ui: show #error_banner with copy.common.error.generic
    recovery: user retries
  }
}

ACCEPTANCE {
  AC-01:
    Given OTPVerify opened with valid phone param
    Then #otp_input is focused and #verify_btn is disabled

  AC-02:
    Given user enters 6-digit code
    Then auto-verify is triggered

  AC-03:
    Given code is shorter than 6 digits
    Then #verify_btn is disabled

  AC-04:
    Given valid 6-digit OTP
    When verify succeeds
    Then access token stored in secure storage
    And user navigated to Home with replace_stack (cannot back)

  AC-05:
    Given OTP returns 400 (wrong code)
    Then #otp_input is cleared and error is shown

  AC-06:
    Given OTP returns 403 USER_NOT_ACTIVE
    Then session is cleared, error shown, navigation to Home is NOT performed

  AC-07:
    Given verify success
    Then FCM token registration is called (fire-and-forget)

  AC-08:
    Given user taps Resend Code
    Then resend cooldown starts (cannot resend again for 60s)

  AC-09:
    Given $is_offline
    Then #verify_btn shows offline error, no API call made
}
