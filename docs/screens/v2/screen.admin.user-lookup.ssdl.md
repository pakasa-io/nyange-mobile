// @import shared.layout.ssdl.md#FormShell
// @import shared.copy-keys.ssdl.md

SCREEN UserLookup v1

META {
  feature: Admin / Permissions
  owner: Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Permission admin looks up a user by their app user_id or Cognito sub.
  Calls GET /v1/users/lookup?user_id= or ?cognito_sub=.
  On success, navigates to UserDetail.
}

ROUTE {
  path: /admin/users/lookup
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Permission Admin
  systems: [IdentityAPI, AnalyticsService]
}

MODEL {
  $lookup_value: String := ""
  $lookup_type: Enum(user_id, cognito_sub) := "user_id"
  $result?: User
  $error_msg?: String
  $is_loading: Boolean := false
  $is_offline: Boolean := false

  $can_lookup ==> $lookup_value.length > 0 && !$is_loading && !$is_offline
}

DATA {
  source: remote
  read:
    - remote: GET /v1/users/lookup
        cache: none
  write:
    - analytics: user lookup
}

COPY {
  user_lookup.title: "User Lookup"
  user_lookup.type_user_id: "App User ID"
  user_lookup.type_cognito_sub: "Cognito Sub"
  user_lookup.input_label: "User ID or Cognito Sub"
  user_lookup.lookup: "Look Up"
  user_lookup.error.not_found: "No user found with that identifier."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: scroll_when_keyboard_open children: [#lookup_title, #type_toggle, #lookup_input, #result_section, #error_section] }

  #lookup_title: Txt { in: #form_content text: copy.user_lookup.title style: heading_lg }

  #type_toggle: HStack { in: #form_content gap: md children: [#type_user_id_btn, #type_cognito_btn] }
  #type_user_id_btn: Btn { in: #type_toggle text: copy.user_lookup.type_user_id size: w:fill h:md on_tap: { $lookup_type := "user_id" } }
  #type_cognito_btn: Btn { in: #type_toggle text: copy.user_lookup.type_cognito_sub size: w:fill h:md on_tap: { $lookup_type := "cognito_sub" } }

  #lookup_input: Input {
    in: #form_content
    label: copy.user_lookup.input_label
    bind: $lookup_value
    keyboard: ascii
    autocapitalize: none
    size: w:fill h:lg
    on_submit: lookupUser() when $can_lookup
    a11y: "User ID or Cognito sub input"
  }

  #result_section: Card {
    in: #form_content
    visible_when: $result.exists
    pad: md gap: sm
    children: [#result_name, #result_phone, #result_status]
  }
  #result_name: Txt { in: #result_section text: $result.display_name ?? "No display name" style: body_lg }
  #result_phone: Txt { in: #result_section text: $result.primary_phone_e164 ?? "—" style: body_sm }
  #result_status: Badge { in: #result_section text: $result.status style: label_sm }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md gap: sm children: [#lookup_btn, #view_detail_btn] }
  #lookup_btn: Btn { in: #form_footer text: copy.user_lookup.lookup size: w:fill h:lg style: label_lg enabled_when: $can_lookup loading_when: $is_loading on_tap: lookupUser() }
  #view_detail_btn: Btn {
    in: #form_footer
    text: "View User Detail"
    size: w:fill h:md style: label_md
    visible_when: $result.exists
    on_tap: nav UserDetail { user_id: $result.id }
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: $is_loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @idle { trigger: screen.view }
  @loading { trigger: lookupUser.started }
  @found { trigger: lookupUser.succeeded }
  @not_found { trigger: lookupUser returns 404 }
}

STATE_TRANSITIONS {
  @idle + tap #lookup_btn when $can_lookup -> @loading
  @loading + api.success -> @found
  @loading + api.failure when 404 -> @not_found
  @loading + api.failure -> @idle
  @found + input.changed -> @idle
  @not_found + input.changed -> @idle
}

LIFECYCLE { on screen.appear do set @idle }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Exactly one of user_id or cognito_sub must be provided.
  BR-02: Does not provision missing users — lookup only.
  BR-03: 404 means no user found; do not leak existence.
}

ACTIONS {
  lookupUser() {
    if !$can_lookup: return
    if $is_offline: $error_msg := copy.common.error.offline; return
    $is_loading := true
    $result := null
    $error_msg := null

    params = $lookup_type == "user_id" ? { user_id: $lookup_value } : { cognito_sub: $lookup_value }
    response = await IdentityAPI.lookupUser(params)
    $is_loading := false

    match response.status:
      200 => { $result := response.body.data; emit user_found { user_id: $result.id } }
      404 => { $error_msg := copy.user_lookup.error.not_found }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do set @idle
  on tap #lookup_btn when $can_lookup do lookupUser()
  on keyboard.submit #lookup_input when $can_lookup do lookupUser()
  on tap #view_detail_btn do nav UserDetail { user_id: $result.id }
}

API {
  IdentityAPI.lookupUser {
    request: GET /v1/users/lookup
    auth: bearer
    params: { user_id?: ID, cognito_sub?: String }
    success 200: { data: User }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
    cache: none
  }
}

NAVIGATION {
  on view_detail_btn.tap -> UserDetail { route: /admin/users/:user_id }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  user_lookup_viewed { trigger: screen.view; props: {} }
  user_found { trigger: lookupUser.success; props: { user_id: String } }
  privacy { never_send: [$lookup_value, $result.primary_phone_e164] }
}

A11Y {
  screen_title: "User Lookup"
  focus_order: [#type_toggle, #lookup_input, #lookup_btn]
  screen_reader { #lookup_input: "User ID or Cognito sub, required" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: 404; ui: show copy.user_lookup.error.not_found; recovery: check identifier }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given valid user_id entered
    Then user profile shown and View User Detail button enabled

  AC-02:
    Given user not found (404)
    Then "not found" message shown, no result

  AC-03:
    Given result shown
    When View User Detail tapped
    Then UserDetail opens
