# shared.auth-model.ssdl.md — Shared Auth Model Fields
#
# Common model fields and types reused across authentication and profile screens.

SHARED_MODEL Auth v1

META {
  feature: Authentication
  owner: Growth/Auth Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

MODEL {
  $phone_number!: Phone := ""
  $phone_valid ==> matchesPhoneE164($phone_number)
  $otp_code!: String(6) := ""
  $otp_valid ==> length($otp_code) == 6
  $can_send_otp ==> $phone_valid && !$is_sending
  $can_verify ==> $otp_valid && !$is_verifying
  $is_sending: Boolean := false
  $is_verifying: Boolean := false
  $auth_error_msg?: String
  $resend_cooldown: Integer := 0
  $can_resend ==> $resend_cooldown == 0 && !$is_sending

  $show_resend: Boolean := false
  $attempts_remaining: Integer := 3
}

VALIDATION {
  VAL-01: $phone_number.empty => "Phone number is required"
  VAL-02: !$phone_valid => "Enter a valid phone number (e.g. +254 712 345 678)"
  VAL-03: $otp_code.empty => "Verification code is required"
  VAL-04: length($otp_code) != 6 => "Code must be 6 digits"
}
