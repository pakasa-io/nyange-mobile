# screen.profile.my.ssdl.md — My Profile Screen
#
# User's own profile screen with view mode and inline edit mode.
# Display name and phone are editable. Status is server-managed.
# Re-uses status-badge component and copy keys.

SCREEN MyProfile v1

META {
  feature: Profile
  owner: Platform Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display and allow editing of the authenticated user's profile. Shows display_name, primary_phone_e164 with verification badge, and account status badge. Supports inline editing of display_name and phone. Provides sign-out action that clears session, unregisters FCM token, and returns to login.
}

SCOPE {
  in:
    - View mode: display_name, primary_phone_e164, phone_verified badge, account status badge
    - Edit mode (inline toggle): form for display_name and phone number
    - "Save Changes" button to PATCH /users/:id
    - "Sign Out" button: clear session, unregister FCM token, navigate to login
    - Error handling for RESOURCE_VERSION_CONFLICT

  out:
    - Changing account status (server-managed)
    - Changing password or security settings
    - Managing permissions (admin-only action)
    - Profile photo / avatar upload
    - Viewing other users' profiles
}

ROUTE {
  path: /profile
  type: screen
  auth: required
  params: {}
}

uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: layout.default

MODEL {
  $user_id: ID
  $display_name!: String := ""
  $primary_phone_e164!: Phone := ""
  $phone_verified: Boolean := false
  $account_status: Enum(ACTIVE, SUSPENDED, DELETED) := ACTIVE
  $status_label: String ==> match $account_status:
    ACTIVE => "Active"
    SUSPENDED => "Suspended"
    DELETED => "Deleted"

  $is_editing: Boolean := false
  $is_saving: Boolean := false
  $is_signing_out: Boolean := false
  $error_msg?: String
  $user_version: Integer := 0

  $display_name_valid ==> !empty(trim($display_name)) && length(trim($display_name)) >= 1
  $phone_valid ==> matchesPhoneE164($primary_phone_e164)
  $form_valid ==> $display_name_valid && $phone_valid
  $has_changes ==> $display_name != $original_display_name || $primary_phone_e164 != $original_phone_e164
  $can_save ==> $form_valid && $has_changes && !$is_saving

  $original_display_name: String := ""
  $original_phone_e164: Phone := ""
}

UI {
  in: #screen (from layout.default)

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md

    children {
      #title_row: HStack {
        align: main:space_between cross:center
        children {
          #title: Txt {
            text: copy.profile.title
            size: lg
          }
          #edit_toggle_btn: Btn {
            text: !$is_editing ? copy.profile.edit : copy.common.cancel
            size: w:hug h:sm
            on_tap: toggleEditMode()
            visible_when: !$is_saving
          }
        }
      }

      #error_banner: Banner {
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #profile_card: Card {
        pad: lg
        children: [#profile_stack]
      }

      #profile_stack: VStack {
        in: #profile_card
        gap: md
        align: stretch

        children {
          #display_name_section: VStack {
            gap: xs
            children {
              #display_name_label: Txt {
                text: copy.profile.display_name
                size: xs
              }
              #display_name_view: Txt {
                text: $display_name
                size: sm
                visible_when: !$is_editing
              }
              #display_name_input: Input {
                label: copy.profile.display_name
                bind: $display_name
                size: w:fill h:lg
                visible_when: $is_editing
              }
            }
          }

          #divider_name: Divider

          #phone_section: VStack {
            gap: xs
            children {
              #phone_label: Txt {
                text: copy.profile.phone
                size: xs
              }
              #phone_view_row: HStack {
                gap: sm
                align: main:space_between cross:center
                visible_when: !$is_editing
                children {
                  #phone_value: Txt {
                    text: $primary_phone_e164
                    size: sm
                  }
                  #phone_verified_badge: Badge {
                    text: copy.profile.phone_verified
                    size: xxs
                    pad: xxs
                    color: green
                    visible_when: $phone_verified
                  }
                }
              }
              #phone_input: Input {
                label: copy.profile.phone
                bind: $primary_phone_e164
                keyboard: phone
                size: w:fill h:lg
                visible_when: $is_editing
                autocomplete: tel
              }
            }
          }

          #divider_phone: Divider

          #status_section: VStack {
            gap: xs
            children {
              #status_label: Txt {
                text: copy.profile.status
                size: xs
              }
              #account_status_badge: StatusBadge {
                $status_value: $account_status
                $status_label: $status_label
              }
            }
          }
        }
      }

      #save_btn: Btn {
        text: copy.profile.save
        size: w:fill h:lg
        enabled_when: $can_save
        loading_when: $is_saving
        visible_when: $is_editing
        on_tap: saveProfile()
      }

      #sign_out_btn: Btn {
        text: copy.profile.sign_out
        size: w:fill h:lg
        loading_when: $is_signing_out
        visible_when: !$is_editing && !$is_saving
        on_tap: signOut()
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_saving || $is_signing_out
  }

  #loading_skeleton: Skeleton {
    in: #screen
    layer: z:overlay
    visible_when: @loading
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton
    allowed_actions: []
  }

  @populated {
    trigger: api.success profile load
    ui: show #profile_card, show #sign_out_btn, hide #loading_skeleton
    allowed_actions: [toggleEdit, signOut]
  }

  @editing {
    trigger: enterEditMode
    ui: show inline inputs, show #save_btn, toggle #edit_toggle_btn to Cancel
    allowed_actions: [editFields, saveChanges, cancelEdit]
  }

  @saving {
    trigger: saveProfile.started
    ui: disable inputs, show spinner in #save_btn, show #overlay
    allowed_actions: []
  }

  @error {
    trigger: api.failure
    ui: show #error_banner
    allowed_actions: [retry, navigateBack]
  }

  @signing_out {
    trigger: signOut.started
    ui: show spinner in #sign_out_btn, show #overlay
    allowed_actions: []
  }
}

VALIDATION {
  VAL-01: $display_name.empty => "Display name is required"
  VAL-02: !$phone_valid => "Enter a valid phone number (e.g. +254 712 345 678)"
}

VALIDATION_UI {
  show field error after:
    - submit attempted
    - field.blur

  clear field error when:
    - user edits field
}

BUSINESS_RULES {
  BR-01: when screen.view => load user profile from GET /me
  BR-02: account status (ACTIVE, SUSPENDED, DELETED) is server-managed — not editable by user
  BR-03: when $is_editing => hide view text, show input fields
  BR-04: when $has_changes == false && $is_editing => disable #save_btn
  BR-05: on save => PATCH /users/:id with Idempotency-Key and user_version for optimistic concurrency
  BR-06: on RESOURCE_VERSION_CONFLICT => show error, prompt user to refresh
  BR-07: on sign out => clear session token, unregister FCM token, navigate to login
  BR-08: sign out is not available during edit mode
}

ACTIONS {
  loadProfile() {
    set @loading
    response = await ProfileAPI.getMe()
    match response.status:
      200 => {
        $user_id := response.body.user_id
        $display_name := response.body.display_name
        $primary_phone_e164 := response.body.primary_phone_e164
        $phone_verified := response.body.phone_verified
        $account_status := response.body.account_status
        $user_version := response.body.version
        $original_display_name := $display_name
        $original_phone_e164 := $primary_phone_e164
        set @populated
        emit profile_viewed
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  toggleEditMode() {
    if $is_editing: cancelEdit()
    else: enterEditMode()
  }

  enterEditMode() {
    $is_editing := true
    $error_msg := null
    emit profile_edit_started
  }

  cancelEdit() {
    $display_name := $original_display_name
    $primary_phone_e164 := $original_phone_e164
    $is_editing := false
    $error_msg := null
  }

  saveProfile() {
    if !$can_save: return
    $error_msg := null
    validate $display_name
    validate $primary_phone_e164
    if !$form_valid: return
    set @saving
    $is_saving := true
    emit profile_save_initiated {
      display_name_changed: $display_name != $original_display_name
      phone_changed: $primary_phone_e164 != $original_phone_e164
    }
    response = await ProfileAPI.patchUser({
      user_id: $user_id,
      display_name: trim($display_name),
      primary_phone_e164: $primary_phone_e164,
      version: $user_version,
      idempotency_key: generateIdempotencyKey()
    })
    $is_saving := false
    match response.status:
      200 => handleSaveSuccess(response)
      409 => handleSaveConflict(response)
      else => handleSaveError(response)
  }

  handleSaveSuccess(response) {
    $user_version := response.body.version
    $original_display_name := $display_name
    $original_phone_e164 := $primary_phone_e164
    $phone_verified := response.body.phone_verified
    $is_editing := false
    set @populated
    emit profile_save_success
  }

  handleSaveConflict(response) {
    $error_msg := copy.profile.version_conflict
    set @error
  }

  handleSaveError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }

  signOut() {
    set @signing_out
    $is_signing_out := true
    emit sign_out_initiated
    await FCMAPI.unregisterToken()
    await SessionAPI.clearSession()
    $is_signing_out := false
    nav Login {
      route: /login
      replace_stack: true
    }
  }
}

FLOW {
  on screen.view do loadProfile()
  on tap #edit_toggle_btn when !$is_editing do enterEditMode()
  on tap #edit_toggle_btn when $is_editing do cancelEdit()
  on tap #save_btn when $can_save do saveProfile()
  on tap #sign_out_btn when !$is_signing_out do signOut()
  on api.success load do set @populated
  on api.success save do set @populated
  on api.failure load do set @error
}

API {
  ProfileAPI.getMe {
    request: GET /me
    headers: { Authorization: Bearer <token> }
    success 200: {
      user_id: ID
      display_name: String
      primary_phone_e164: Phone
      phone_verified: Boolean
      account_status: Enum(ACTIVE, SUSPENDED, DELETED)
      version: Integer
    }
    errors: {
      401: unauthorized
      500: server_error
    }
    timeout_ms: 10000
    retry: none
    auth: Bearer
  }

  ProfileAPI.patchUser {
    request: PATCH /users/:user_id
    headers: {
      Authorization: Bearer <token>
      Idempotency-Key: <uuid>
    }
    body: {
      display_name: String
      primary_phone_e164?: Phone
      version: Integer
    }
    success 200: {
      user_id: ID
      display_name: String
      primary_phone_e164: Phone
      phone_verified: Boolean
      version: Integer
    }
    errors: {
      400: invalid_request
      401: unauthorized
      403: forbidden
      409: RESOURCE_VERSION_CONFLICT
      500: server_error
    }
    timeout_ms: 10000
    retry: none
    auth: Bearer
  }

  FCMAPI.unregisterToken {
    request: DELETE /fcm/token
    headers: { Authorization: Bearer <token> }
    success 200: {}
    retry: none
    auth: Bearer
  }

  SessionAPI.clearSession {
    effect: clear local auth_token, refresh_token, secure storage
  }
}

NAVIGATION {
  on signOut -> Login {
    route: /login
    presentation: replace
    replace_stack: true
  }
  back_behavior: previous_screen
}

ANALYTICS {
  profile_viewed {
    trigger: @populated
    props: { has_display_name: $display_name.exists }
  }
  profile_edit_started {
    trigger: enterEditMode
  }
  profile_save_initiated {
    trigger: tap #save_btn
    props: {
      display_name_changed: $display_name != $original_display_name
      phone_changed: $primary_phone_e164 != $original_phone_e164
    }
  }
  profile_save_success {
    trigger: api.success save
  }
  profile_save_failed {
    trigger: api.failure save
    props: { error_code: response.status }
  }
  sign_out_initiated {
    trigger: tap #sign_out_btn
  }
}

ANALYTICS_PRIVACY {
  never_send: [primary_phone_e164, display_name]
  phone: hash_only
}

A11Y {
  screen_title: "My Profile"

  focus_order: [
    #edit_toggle_btn,
    #display_name_input,
    #phone_input,
    #save_btn,
    #sign_out_btn
  ]

  screen_reader {
    #title: "My Profile"
    #display_name_value: "Display name: {display_name}"
    #phone_value: "Phone: {primary_phone_e164}"
    #phone_verified_badge: "Phone verified"
    #account_status_badge: "Account status: {status_label}"
    #display_name_input: "Display name, required"
    #phone_input: "Phone number, E.164 format"
    #save_btn: "Save profile changes"
    #sign_out_btn: "Sign out"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    display_name_return: next #phone_input
    phone_input_return: dismiss keyboard
  }
}

ERRORS {
  ERR-CONFLICT {
    when: ProfileAPI.patchUser returns 409
    ui: show #error_banner with copy.profile.version_conflict
    recovery: user navigates back and re-enters profile to get latest version
  }
  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
  ERR-SERVER {
    when: API returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
  ERR-UNAUTHORIZED {
    when: API returns 401
    ui: show #error_banner with copy.common.error.unauthorized
    recovery: sign out and re-authenticate
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /profile
    Then loading skeleton is visible

  AC-02:
    Given ProfileAPI.getMe returns 200
    Then display_name, primary_phone_e164, phone_verified badge, and account status badge are visible in view mode

  AC-03:
    Given user taps "Edit Profile"
    Then inline inputs for display_name and phone replace view text
    And "Save Changes" button appears
    And "Edit Profile" toggles to "Cancel"

  AC-04:
    Given user has no changes in edit mode
    Then "Save Changes" button is disabled

  AC-05:
    Given user has valid changes
    When user taps "Save Changes"
    Then PATCH /users/:id is called with Idempotency-Key and version

  AC-06:
    Given PATCH returns 200
    Then profile updates are displayed
    And edit mode exits

  AC-07:
    Given PATCH returns 409
    Then "Profile updated by another session. Please refresh." is shown

  AC-08:
    Given view mode
    When user taps "Sign Out"
    Then FCM token is unregistered
    And session is cleared
    And user navigates to Login

  AC-09:
    Given edit mode
    Then "Sign Out" button is hidden
}
