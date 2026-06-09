# screen.auth.otp-verify.ssdl.md — OTP Verification Screen
#
# 6-digit OTP code verification following phone entry.
# Re-uses shared auth model fields and copy keys.

SCREEN OTPVerification v1

META {
  feature: Authentication
  owner: Growth/Auth Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Verify the 6-digit SMS OTP code sent by Cognito. On successful verification, store session tokens and navigate to Home. Supports resend with cooldown timer.
}

SCOPE {
  in:
    - 6-digit OTP code input
    - Verify button with loading state
    - Resend code link with configurable cooldown (30s default)
    - Display verified phone number
    - Error handling for wrong code, expired code, USER_NOT_ACTIVE
    - Session token storage on success

  out:
    - Email OTP
    - TOTP / authenticator apps
    - Password fallback
}

ROUTE {
  path: /verify-otp
  type: fullscreen
  auth: not_required
  params: {
    phone!: Phone
  }
}

uses: shared.auth-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: layout.default

MODEL {
  $phone: Phone
  $otp_code!: String(6) := ""
  $otp_valid ==> length($otp_code) == 6
  $is_verifying: Boolean := false
  $can_verify ==> $otp_valid && !$is_verifying
  $auth_error_msg?: String
  $resend_cooldown: Integer := 0
  $can_resend ==> $resend_cooldown == 0 && !$is_verifying
  $show_resend: Boolean := true
  $attempts_remaining: Integer := 3
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top.center
    align: center
    gap: sm

    children {
      #back_btn: IconBtn {
        pos: parent.left
        size: sm
        icon: "arrow_back"
        on_tap: nav.back()
        a11y: "Back to phone entry"
      }

      #title: Txt {
        text: copy.auth.otp.title
        size: lg
        align: center
      }

      #subtitle: Txt {
        text: copy.auth.otp.subtitle
        size: sm
        align: center
      }

      #phone_display: Txt {
        text: $phone
        size: md
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, xl)
    align: stretch
    gap: md

    children {
      #error_banner: Banner {
        in: #body
        pos: top
        size: w:fill h:hug
        visible_when: $auth_error_msg.exists
        text: $auth_error_msg
        a11y: announce_when_visible
      }

      #otp_input: Input {
        in: #body
        label: copy.auth.otp.label
        bind: $otp_code
        keyboard: number
        size: w:fill h:lg
        max_length: 6
        autocomplete: one_time_code
        text_align: center
      }

      #verify_btn: Btn {
        in: #body
        text: copy.auth.otp.verify
        size: w:fill h:lg
        align: center
        enabled_when: $can_verify
        loading_when: $is_verifying
        on_tap: verifyOtp()
      }

      #resend_section: HStack {
        in: #body
        align: main:center cross:center
        gap: xs

        children {
          #resend_prompt: Txt {
            text: "Didn't receive a code?"
            size: sm
          }

          #resend_link: Link {
            text: copy.auth.otp.resend
            size: sm
            visible_when: $can_resend && $show_resend
            on_tap: resendOtp()
          }

          #resend_cooldown_txt: Txt {
            text: "Resend in { $resend_cooldown }s"
            size: sm
            visible_when: !$can_resend && $show_resend
          }
        }
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_verifying
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show #otp_input, show #verify_btn, hide error
    allowed_actions: [enterCode, tapResend]
  }

  @loading {
    trigger: verifyOtp.started
    ui: disable #otp_input, show spinner in #verify_btn, show #overlay
    allowed_actions: []
  }

  @cooldown {
    trigger: resendOtp.success
    ui: disable #resend_link, show #resend_cooldown_txt
    allowed_actions: [enterCode]
    on: cooldown expires => set @idle_partial
  }

  @error {
    trigger: verifyOtp.failed or resendOtp.failed
    ui: show #error_banner, enable #otp_input, enable #verify_btn
    allowed_actions: [enterCode, tapResend, retry]
  }
}

STATE_TRANSITIONS {
  @idle + otp.6digits when $can_verify -> @loading
  @idle + tap #resend_link -> @cooldown
  @loading + api.success -> Home
  @loading + api.failure -> @error
  @error + input.changed -> @idle
}

VALIDATION {
  VAL-01: $otp_code.empty => "Verification code is required"
  VAL-02: length($otp_code) != 6 => "Code must be 6 digits"
}

BUSINESS_RULES {
  BR-01: when $can_verify == false => disable #verify_btn
  BR-02: when $resend_cooldown > 0 => disable #resend_link, show cooldown timer
  BR-03: when verifyOtp returns 200 => store tokens, nav Home
  BR-04: when verifyOtp returns 400 (invalid code) => decrement $attempts_remaining
  BR-05: when $attempts_remaining == 0 => disable #otp_input, show "Too many attempts" error
  BR-06: when verifyOtp returns 423 (USER_NOT_ACTIVE) => show account unavailable error, block progression
  BR-07: resendOtp resets $otp_code to ""
}

ACTIONS {
  verifyOtp() {
    $auth_error_msg := null

    if !$otp_valid:
      set @error
      return

    set @loading
    $is_verifying := true

    emit otp_verify_initiated

    response = await CognitoAuthAPI.verifyOtp({
      phone: $phone,
      code: $otp_code
    })

    $is_verifying := false

    match response.status:
      200 => handleVerifySuccess(response)
      400 => handleWrongCode()
      410 => handleExpiredCode()
      423 => handleNotActive()
      429 => handleRateLimited()
      else => handleVerifyError(response)
  }

  handleVerifySuccess(response) {
    secure_storage.set("auth_token", response.token)
    secure_storage.set("refresh_token", response.refresh_token)

    emit otp_verified {
      user_id: response.user_id
    }

    nav Home {
      route: /home
      replace_stack: true
    }
  }

  handleWrongCode() {
    $attempts_remaining := $attempts_remaining - 1

    if $attempts_remaining <= 0:
      $auth_error_msg := copy.auth.error.too_many_attempts
      disable #otp_input
    else:
      $auth_error_msg := copy.auth.error.invalid_code

    set @error
    $otp_code := ""
  }

  handleExpiredCode() {
    $auth_error_msg := copy.auth.error.expired_code
    set @error
    $otp_code := ""
  }

  handleNotActive() {
    $auth_error_msg := copy.auth.error.user_not_active
    set @error
    disable #otp_input
    disable #verify_btn
  }

  handleRateLimited() {
    $auth_error_msg := copy.auth.error.too_many_attempts
    set @error
  }

  handleVerifyError(response) {
    $auth_error_msg := copy.common.error.generic
    set @error
  }

  resendOtp() {
    $auth_error_msg := null
    $otp_code := ""

    emit otp_resend_initiated

    response = await CognitoAuthAPI.sendOtp({
      phone: $phone
    })

    match response.status:
      200 => startCooldown()
      else => {
        $auth_error_msg := copy.common.error.generic
        set @error
      }
  }

  startCooldown() {
    $resend_cooldown := 30
    $show_resend := true

    loop every 1s:
      if $resend_cooldown > 0:
        $resend_cooldown := $resend_cooldown - 1
      else:
        stop loop
        $can_resend ==> true
  }
}

FLOW {
  on screen.view do emit otp_verify_viewed { phone_present: true }
  on tap #verify_btn when $can_verify do verifyOtp()
  on tap #resend_link when $can_resend do resendOtp()
  on tap #back_btn do nav.back()
  on change #otp_input do {
    $auth_error_msg := null
    validate $otp_code
    recompute $otp_valid
    recompute $can_verify
  }
}

API {
  CognitoAuthAPI.verifyOtp {
    request: POST /auth/verify-otp

    body: {
      phone: Phone
      code: String(6)
    }

    success 200: {
      token: Token
      refresh_token: Token
      user_id: ID
      expires_at: DateTime
    }

    errors: {
      400: invalid_code
      410: expired_code
      423: user_not_active
      429: rate_limited
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }

  CognitoAuthAPI.sendOtp {
    request: POST /auth/send-otp

    body: {
      phone: Phone
    }

    success 200: {
      session_id: ID
      expires_at: DateTime
    }

    errors: {
      400: invalid_phone
      429: rate_limited
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on verifyOtp.success -> Home {
    route: /home
    replace_stack: true
  }

  back_behavior {
    default: previous_screen
    when verifyOtp.success: disabled
  }
}

ANALYTICS {
  otp_verify_viewed {
    trigger: screen.view
    props: {
      phone_present: true
    }
  }

  otp_verify_initiated {
    trigger: tap #verify_btn
  }

  otp_verified {
    trigger: verifyOtp.success
    props: {
      user_id: response.user_id
    }
  }

  otp_verify_failed {
    trigger: verifyOtp.failure
    props: {
      error_code: response.status
      attempts_remaining: $attempts_remaining
    }
  }

  otp_resend_initiated {
    trigger: tap #resend_link
  }
}

ANALYTICS_PRIVACY {
  never_send: [$phone, auth_token, refresh_token, $otp_code]
  phone: hash_only
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Verify Phone Number"

  focus_order: [
    #otp_input,
    #verify_btn,
    #resend_link
  ]

  screen_reader {
    #otp_input: "6-digit verification code input"
    #verify_btn: "Verify code button"
    #resend_link: "Resend verification code"
    #resend_cooldown_txt: "Resend available in $resend_cooldown seconds"
    #phone_display: "Code sent to $phone"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    otp_input_return: submit verifyOtp when $can_verify
  }
}

ERRORS {
  ERR-400 {
    when: CognitoAuthAPI.verifyOtp returns 400
    ui: show #error_banner with copy.auth.error.invalid_code
    recovery: user re-enters correct code
  }

  ERR-410 {
    when: CognitoAuthAPI.verifyOtp returns 410
    ui: show #error_banner with copy.auth.error.expired_code
    recovery: user taps resend to get a new code
  }

  ERR-423 {
    when: CognitoAuthAPI.verifyOtp returns 423
    ui: show #error_banner with copy.auth.error.user_not_active
    recovery: user contacts support; inputs disabled
  }

  ERR-429 {
    when: CognitoAuthAPI.verifyOtp returns 429
    ui: show #error_banner with copy.auth.error.too_many_attempts
    recovery: user waits before retrying
  }

  ERR-ATTEMPTS_EXHAUSTED {
    when: $attempts_remaining == 0
    ui: show #error_banner with copy.auth.error.too_many_attempts
    recovery: user waits for cooldown, may need to resend code
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens OTPVerification screen
    Then #otp_input, #verify_btn, and #phone_display are visible
    And #verify_btn is disabled

  AC-02:
    Given $otp_code is empty or fewer than 6 digits
    Then #verify_btn is disabled

  AC-03:
    Given 6-digit code entered
    When user taps #verify_btn
    Then CognitoAuthAPI.verifyOtp is called
    And screen enters @loading

  AC-04:
    Given CognitoAuthAPI.verifyOtp returns 200
    Then tokens are stored securely
    And user navigates to Home replacing the auth stack

  AC-05:
    Given CognitoAuthAPI.verifyOtp returns 400
    Then user sees "Incorrect code" error
    And $attempts_remaining decrements
    And code input is cleared

  AC-06:
    Given CognitoAuthAPI.verifyOtp returns 410
    Then user sees "Code expired" error
    And user can resend code

  AC-07:
    Given CognitoAuthAPI.verifyOtp returns 423
    Then user sees account unavailable error
    And #otp_input and #verify_btn are disabled

  AC-08:
    Given user taps #resend_link when cooldown is 0
    Then CognitoAuthAPI.sendOtp is called
    And cooldown timer starts at 30s

  AC-09:
    Given cooldown is active
    Then #resend_link is hidden
    And #resend_cooldown_txt shows remaining seconds
}
