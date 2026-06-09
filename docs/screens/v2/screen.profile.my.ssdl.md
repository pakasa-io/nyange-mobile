// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN MyProfile v1

META {
  feature: Profile
  owner: Platform Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Authenticated user views and edits their own profile (display_name and
  primary_phone_e164). Uses GET /v1/me and PATCH /v1/users/:id.
  Entry point for sign-out.
}

SCOPE {
  in:
    - Display user profile (display_name, phone, verified status, account status)
    - Inline edit mode for display_name and primary_phone_e164
    - Sign out

  out:
    - Changing user status (not API-changeable in MVP)
    - Deleting account (no MVP endpoint)
    - Profile photo (post-MVP)
}

ROUTE {
  path: /profile
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Any authenticated user
  systems: [IdentityAPI, NotificationsAPI, AnalyticsService]
}

MODEL {
  $user?: User
  $display_name: String := ""
  $primary_phone: String := ""
  $is_editing: Boolean := false
  $error_msg?: String
  $is_saving: Boolean := false
  $idempotency_key?: String

  $name_valid ==> $display_name.length <= 160
  $phone_valid ==> $primary_phone.empty || $primary_phone.matches(e164_regex)
  $form_valid ==> $name_valid && $phone_valid
  $can_save ==> $form_valid && !$is_saving && $is_editing
}

DATA {
  source: remote
  read:
    - remote: GET /v1/me
        cache: stale_while_revalidate ttl:300
  write:
    - analytics: profile events
}

COPY {
  profile.title: "My Profile"
  profile.display_name: "Display Name"
  profile.phone: "Phone"
  profile.phone_verified: "Verified"
  profile.phone_unverified: "Unverified"
  profile.status: "Status"
  profile.edit: "Edit Profile"
  profile.save: "Save"
  profile.cancel: "Cancel"
  profile.sign_out: "Sign Out"
  profile.sign_out_confirm: "Sign out of your account?"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#content, #footer, #sign_out_dialog, #overlay] }

  #content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: scroll_when_keyboard_open children: [#profile_header, #profile_body, #error_section] }

  #profile_header: VStack { in: #content align: center gap: sm pad: top:xl bottom:lg children: [#avatar_placeholder, #status_badge] }
  #avatar_placeholder: Icon { in: #profile_header size: xxl }
  #status_badge: Badge { in: #profile_header text: $user.status style: label_md }

  #profile_body: VStack { in: #content pos: below(#profile_header, md) gap: md }

  // View mode
  #name_row: HStack { in: #profile_body align: main:space_between visible_when: !$is_editing children: [#name_label, #name_value] }
  #name_label: Txt { in: #name_row text: copy.profile.display_name style: label_md }
  #name_value: Txt { in: #name_row text: $user.display_name ?? "—" style: body_lg }

  #phone_row: HStack { in: #profile_body align: main:space_between visible_when: !$is_editing children: [#phone_label, #phone_value] }
  #phone_label: Txt { in: #phone_row text: copy.profile.phone style: label_md }
  #phone_value: Txt { in: #phone_row text: $user.primary_phone_e164 ?? "—" style: body_lg }

  // Edit mode
  #name_input: Input { in: #profile_body label: copy.profile.display_name bind: $display_name keyboard: text size: w:fill h:lg visible_when: $is_editing maxlength: 160 on_blur: validate $display_name }
  #phone_input: Input { in: #profile_body label: copy.profile.phone bind: $primary_phone keyboard: phone size: w:fill h:lg visible_when: $is_editing on_blur: validate $primary_phone validation: none }

  #edit_btn: Btn {
    in: #profile_body
    text: copy.profile.edit
    size: w:fill h:lg style: label_lg
    visible_when: !$is_editing
    on_tap: enterEditMode()
  }

  #save_cancel_row: HStack {
    in: #profile_body
    gap: md
    visible_when: $is_editing
    children: [#cancel_btn, #save_btn]
  }
  #cancel_btn: Btn { in: #save_cancel_row text: copy.profile.cancel size: w:fill h:lg style: label_md on_tap: cancelEdit() }
  #save_btn: Btn {
    in: #save_cancel_row
    text: copy.profile.save
    size: w:fill h:lg style: label_lg
    enabled_when: $can_save
    loading_when: $is_saving
    on_tap: saveProfile()
  }

  #error_section: Banner { in: #content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#sign_out_btn] }
  #sign_out_btn: Btn {
    in: #footer
    text: copy.profile.sign_out
    size: w:fill h:md style: label_md
    on_tap: { $sign_out_confirm := true }
  }

  #sign_out_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $sign_out_confirm
    children: [#sod_title, #sod_actions]
  }
  #sod_title: Txt { in: #sign_out_dialog text: copy.profile.sign_out_confirm style: heading_md }
  #sod_actions: HStack { in: #sign_out_dialog gap: md children: [#sod_cancel, #sod_confirm] }
  #sod_cancel: Btn { in: #sod_actions text: copy.common.action.cancel on_tap: { $sign_out_confirm := false } style: label_md }
  #sod_confirm: Btn { in: #sod_actions text: copy.profile.sign_out style: label_md on_tap: signOut() }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadProfile.succeeded }
  @editing { trigger: enterEditMode.started }
  @saving { trigger: saveProfile.started }
  @error { trigger: loadProfile.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + tap #edit_btn -> @editing
  @editing + tap #cancel_btn -> @loaded
  @editing + tap #save_btn when $can_save -> @saving
  @saving + api.success -> @loaded
  @saving + api.failure -> @editing
}

LIFECYCLE { on screen.appear do loadProfile() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

VALIDATION {
  VAL-01: $display_name.length > 160 => "Display name must be 160 characters or fewer"
  VAL-02: $primary_phone.not_empty && !$primary_phone.matches(e164_regex) => "Enter a valid phone with country code"
}

BUSINESS_RULES {
  BR-01: User status cannot be changed via API in MVP — display only.
  BR-02: primary_phone_e164 returned only to self (GET /me) or authorized admin.
  BR-03: RESOURCE_VERSION_CONFLICT (409) — another session updated the profile; refresh.
  BR-04: Idempotency-Key required on PATCH /users/:id.
  BR-05: Sign out: call DELETE /notifications/device-tokens before clearing session.
}

ACTIONS {
  loadProfile() {
    set @loading
    response = await IdentityAPI.getMe()
    match response.status:
      200 => {
        $user := response.body.data
        $display_name := $user.display_name ?? ""
        $primary_phone := $user.primary_phone_e164 ?? ""
        set @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  enterEditMode() {
    $is_editing := true
    set @editing
  }

  cancelEdit() {
    $display_name := $user.display_name ?? ""
    $primary_phone := $user.primary_phone_e164 ?? ""
    $is_editing := false
    $error_msg := null
    set @loaded
  }

  saveProfile() {
    resolveIdempotencyKey("update_profile_" + $user.id)
    $is_saving := true
    $error_msg := null
    set @saving

    body = {}
    if $display_name != $user.display_name: body.display_name := $display_name
    if $primary_phone != $user.primary_phone_e164: body.primary_phone_e164 := $primary_phone

    response = await IdentityAPI.updateUser($user.id, body, { idempotency_key: $idempotency_key })
    $is_saving := false

    match response.status:
      200 => {
        $user := response.body.data
        $is_editing := false
        emit profile_updated
        set @loaded
      }
      409 RESOURCE_VERSION_CONFLICT => {
        $error_msg := copy.common.error.version_conflict
        loadProfile()
      }
      else => { $error_msg := copy.common.error.generic }
  }

  signOut() {
    // Unregister FCM token before clearing session
    await NotificationsAPI.unregisterDeviceToken({ platform: device.platform })
    secureStorage.clearAll()
    emit signed_out
    nav PhoneEntry { replace_stack: true }
  }
}

FLOW {
  on screen.appear do loadProfile()
  on tap #edit_btn do enterEditMode()
  on tap #cancel_btn do cancelEdit()
  on tap #save_btn when $can_save do saveProfile()
  on tap #sign_out_btn do { $sign_out_confirm := true }
  on tap #sod_confirm do signOut()
  on tap #sod_cancel do { $sign_out_confirm := false }
}

API {
  IdentityAPI.getMe {
    request: GET /v1/me
    auth: bearer
    success 200: { data: User }
    errors: {
      401: session_expired  // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: stale_while_revalidate ttl:300
  }

  IdentityAPI.updateUser {
    request: PATCH /v1/users/:user_id
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { display_name?: String|null, primary_phone_e164?: String|null }
    success 200: { data: User }
    errors: {
      401: session_expired             // handled: globally
      400: validation_failed           // handled: ERR-400
      409: resource_version_conflict   // handled: ERR-409
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }

  NotificationsAPI.unregisterDeviceToken {
    request: DELETE /v1/notifications/device-tokens
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { platform: "android"|"ios" }
    success 200: {}
    errors: {
      401: session_expired  // handled: silently (already signing out)
      500: server_error     // handled: silently
    }
    timeout_ms: 5000
    retry: once
  }
}

NAVIGATION {
  on signOut.success -> PhoneEntry { route: /auth/phone; replace_stack: true }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  profile_viewed { trigger: screen.view; props: {} }
  profile_updated { trigger: saveProfile.success; props: {} }
  signed_out { trigger: signOut; props: {} }
  privacy {
    never_send: [$display_name, $primary_phone]
    user_id: allowed_after_auth
  }
}

A11Y {
  screen_title: "My Profile"
  focus_order: [#profile_body, #sign_out_btn]
  screen_reader {
    #name_input: "Display name, optional, max 160 characters"
    #phone_input: "Phone number, optional, include country code"
    #save_btn: "Save profile"
    #sign_out_btn: "Sign out"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-400 { when: 400; ui: highlight invalid fields; recovery: fix and retry }
  ERR-409 { when: RESOURCE_VERSION_CONFLICT; ui: show conflict error; refresh }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given profile loaded
    Then display_name, phone, verified status, and account status shown

  AC-02:
    Given user taps Edit Profile
    Then form fields enabled and Save/Cancel shown

  AC-03:
    Given user taps Save with valid data
    Then PATCH /v1/users/:id called with Idempotency-Key

  AC-04:
    Given user taps Sign Out and confirms
    Then DELETE /notifications/device-tokens called
    And session cleared, user navigated to PhoneEntry

  AC-05:
    Given RESOURCE_VERSION_CONFLICT (409)
    Then conflict error shown and profile refreshed
