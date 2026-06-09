# screen.auth.phone-entry.ssdl.md — Phone Number Entry Screen
#
# Entry point for Cognito SMS OTP authentication flow.
# Re-uses shared auth model fields and copy keys.

SCREEN PhoneEntry v1

META {
  feature: Authentication
  owner: Growth/Auth Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow users to enter their phone number in E.164 format to initiate the Cognito SMS OTP authentication flow. On success, navigate to OTP verification.
}

SCOPE {
  in:
    - Phone number input in E.164 format
    - Send Code CTA with loading and disabled states
    - Validation for empty/invalid phone numbers
    - Error handling for invalid phone and network failures

  out:
    - Email/password login
    - Social login
    - Passwordless email login
    - Registration / sign-up
}

ROUTE {
  path: /login
  type: fullscreen
  auth: not_required
  params: {
    entry_source?: String
    redirect_to?: String
  }
}

uses: shared.auth-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: layout.default

MODEL {
  $phone_number!: Phone := ""
  $phone_valid ==> matchesPhoneE164($phone_number)
  $is_sending: Boolean := false
  $can_send_otp ==> $phone_valid && !$is_sending
  $auth_error_msg?: String
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top.center
    align: center
    gap: sm

    children {
      #app_logo: Img {
        size: w:xl h:xl
        source: "nyange_logo"
      }

      #title: Txt {
        text: copy.auth.phone.title
        size: lg
        align: center
      }

      #subtitle: Txt {
        text: copy.auth.phone.subtitle
        size: sm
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

      #phone_input: Input {
        in: #body
        label: copy.auth.phone.label
        placeholder: copy.auth.phone.placeholder
        bind: $phone_number
        keyboard: phone
        size: w:fill h:lg
        autocomplete: tel
      }

      #send_code_btn: Btn {
        in: #body
        text: copy.auth.phone.send_otp
        size: w:fill h:lg
        align: center
        enabled_when: $can_send_otp
        loading_when: $is_sending
        on_tap: sendOtp()
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_sending
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show #phone_input, show #send_code_btn, hide error
    allowed_actions: [editPhone]
  }

  @loading {
    trigger: sendOtp.started
    ui: disable #phone_input, show spinner in #send_code_btn, show #overlay
    allowed_actions: []
  }

  @error {
    trigger: sendOtp.failed
    ui: show #error_banner, enable #phone_input, enable #send_code_btn
    allowed_actions: [editPhone, retry]
  }
}

VALIDATION {
  VAL-01: $phone_number.empty => "Phone number is required"
  VAL-02: !$phone_valid => "Enter a valid phone number (e.g. +254 712 345 678)"
}

BUSINESS_RULES {
  BR-01: when $can_send_otp == false => disable #send_code_btn
  BR-02: when sendOtp succeeds => nav OTPVerification with $phone_number
  BR-03: when $auth_error_msg.exists => show #error_banner
}

ACTIONS {
  sendOtp() {
    $auth_error_msg := null

    validate $phone_number
    if !$phone_valid:
      set @error
      return

    set @loading
    $is_sending := true

    emit otp_send_initiated {
      phone_present: $phone_number.exists
      entry_source: $entry_source
    }

    response = await CognitoAuthAPI.sendOtp({
      phone: trim($phone_number)
    })

    $is_sending := false

    match response.status:
      200 => handleSendSuccess()
      else => handleSendError(response)
  }

  handleSendSuccess() {
    set @idle
    nav OTPVerification {
      params: { phone: $phone_number }
    }
  }

  handleSendError(response) {
    set @error
    match response.status:
      400 => $auth_error_msg := "Invalid phone number format."
      429 => $auth_error_msg := "Too many attempts. Please wait and try again."
      else => $auth_error_msg := copy.common.error.generic
  }
}

FLOW {
  on screen.view do emit phone_entry_viewed { source: $entry_source }
  on tap #send_code_btn when $can_send_otp do sendOtp()
  on change #phone_input do {
    $auth_error_msg := null
    validate $phone_number
    recompute $phone_valid
    recompute $can_send_otp
  }
  on keyboard.submit #phone_input when $can_send_otp do sendOtp()
}

API {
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
  on sendOtp.success -> OTPVerification {
    route: /verify-otp
    params: { phone: $phone_number }
    presentation: push
  }
}

ANALYTICS {
  phone_entry_viewed {
    trigger: screen.view
    props: {
      source: $entry_source
    }
  }

  otp_send_initiated {
    trigger: tap #send_code_btn
    props: {
      entry_source: $entry_source
    }
  }

  otp_send_failed {
    trigger: sendOtp.failure
    props: {
      error_code: response.status
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [$phone_number]
  phone: hash_only
}

A11Y {
  screen_title: "Phone Number Entry"

  focus_order: [
    #phone_input,
    #send_code_btn
  ]

  screen_reader {
    #phone_input: "Phone number input, required, E.164 format"
    #send_code_btn: "Send verification code button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    phone_input_return: submit sendOtp when $can_send_otp
  }
}

ERRORS {
  ERR-400 {
    when: CognitoAuthAPI.sendOtp returns 400
    ui: show #error_banner with "Invalid phone number format."
    recovery: user corrects phone number and retries
  }

  ERR-429 {
    when: CognitoAuthAPI.sendOtp returns 429
    ui: show #error_banner with "Too many attempts. Please wait and try again."
    recovery: user waits and retries
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: CognitoAuthAPI.sendOtp returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens PhoneEntry screen
    Then #phone_input and #send_code_btn are visible
    And #send_code_btn is disabled

  AC-02:
    Given $phone_number is empty
    Then #send_code_btn is disabled

  AC-03:
    Given user has entered an invalid phone number
    Then #send_code_btn is disabled

  AC-04:
    Given user has entered a valid E.164 phone number
    Then #send_code_btn is enabled

  AC-05:
    Given valid phone number
    When user taps #send_code_btn
    Then CognitoAuthAPI.sendOtp is called
    And screen enters @loading
    And #send_code_btn shows spinner

  AC-06:
    Given CognitoAuthAPI.sendOtp returns 200
    Then user navigates to OTPVerification with phone param

  AC-07:
    Given CognitoAuthAPI.sendOtp returns 400
    Then user sees error message
    And user remains on PhoneEntry

  AC-08:
    Given network unavailable
    When user taps #send_code_btn
    Then user sees network error message
}
