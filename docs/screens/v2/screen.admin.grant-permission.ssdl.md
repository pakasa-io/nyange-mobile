// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN GrantPermission v1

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
  Permission admin grants a Cedar permission to a user or service principal.
  Calls POST /v1/authorization/grants.
}

ROUTE {
  path: /admin/grants/new
  type: screen
  auth: required
  params: {
    user_id?: ID   // pre-filled from UserDetail
  }
}

ACTORS {
  primary: Permission Admin
  systems: [AuthorizationAPI, AnalyticsService]
}

MODEL {
  $principal_type: Enum(User, Service) := "User"
  $principal_user_id: String := ""
  $action_id: String := ""
  $resource_type: String := ""
  $resource_id: String := ""
  $error_msg?: String
  $is_submitting: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $form_valid ==> $action_id.length > 0 && $resource_type.length > 0 && $resource_id.length > 0 &&
                  ($principal_type == "User" ? $principal_user_id.length > 0 : true)
  $can_submit ==> $form_valid && !$is_submitting && !$is_offline
}

DATA {
  source: local
  read:
    - route_param: user_id? (pre-fill principal_user_id)
  write:
    - analytics: grant created
}

COPY {
  grant_permission.title: "Grant Permission"
  grant_permission.principal_type: "Principal Type"
  grant_permission.principal_user: "User"
  grant_permission.principal_service: "Service Principal"
  grant_permission.user_id_label: "Principal User ID"
  grant_permission.action_label: "Action ID"
  grant_permission.resource_type_label: "Resource Type"
  grant_permission.resource_id_label: "Resource ID"
  grant_permission.submit: "Grant Permission"
  grant_permission.error.duplicate: "This permission grant already exists."
  grant_permission.error.invalid: "Invalid action or resource combination."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll] children: [#grant_title, #principal_type_toggle, #user_id_input, #action_input, #resource_type_input, #resource_id_input, #error_section] }

  #grant_title: Txt { in: #form_content text: copy.grant_permission.title style: heading_lg }

  #principal_type_toggle: HStack { in: #form_content gap: md children: [#type_user_btn, #type_service_btn] }
  #type_user_btn: Btn { in: #principal_type_toggle text: copy.grant_permission.principal_user size: w:fill h:md on_tap: { $principal_type := "User" } }
  #type_service_btn: Btn { in: #principal_type_toggle text: copy.grant_permission.principal_service size: w:fill h:md on_tap: { $principal_type := "Service" } }

  #user_id_input: Input { in: #form_content label: copy.grant_permission.user_id_label bind: $principal_user_id keyboard: ascii autocapitalize: none size: w:fill h:lg visible_when: $principal_type == "User" on_blur: validate $principal_user_id a11y: "Principal user ID, required for User type" }

  #action_input: Input { in: #form_content label: copy.grant_permission.action_label bind: $action_id keyboard: ascii autocapitalize: none size: w:fill h:lg on_blur: validate $action_id a11y: "Action ID" }
  #resource_type_input: Input { in: #form_content label: copy.grant_permission.resource_type_label bind: $resource_type keyboard: ascii autocapitalize: none size: w:fill h:lg on_blur: validate $resource_type a11y: "Resource type" }
  #resource_id_input: Input { in: #form_content label: copy.grant_permission.resource_id_label bind: $resource_id keyboard: ascii autocapitalize: none size: w:fill h:lg on_blur: validate $resource_id a11y: "Resource ID" }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists animate: slide_down(sm) a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#submit_btn] }
  #submit_btn: Btn { in: #form_footer text: copy.grant_permission.submit size: w:fill h:lg style: label_lg enabled_when: $can_submit loading_when: $is_submitting on_tap: grantPermission() }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: $is_submitting children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @idle { trigger: screen.view }
  @submitting { trigger: grantPermission.started }
  @success { trigger: grantPermission.succeeded }
  @error { trigger: grantPermission.failed }
}

STATE_TRANSITIONS {
  @idle + tap #submit_btn when $can_submit -> @submitting
  @submitting + api.success -> @success
  @submitting + api.failure -> @idle
}

LIFECYCLE {
  on screen.appear do {
    if $user_id.exists: $principal_user_id := $user_id
  }
}

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

VALIDATION {
  VAL-01: $action_id.empty => "Action ID is required"
  VAL-02: $resource_type.empty => "Resource type is required"
  VAL-03: $resource_id.empty => "Resource ID is required"
  VAL-04: $principal_type == "User" && $principal_user_id.empty => "User ID is required"
}

BUSINESS_RULES {
  BR-01: DUPLICATE_POLICY_GRANT (409) → same action/resource/principal already active.
  BR-02: BUSINESS_RULE_VIOLATION (422) → invalid action/resource combination.
  BR-03: Idempotency-Key required.
  BR-04: Target user must be ACTIVE (server enforces).
}

ACTIONS {
  grantPermission() {
    if !$can_submit: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("grant_" + $action_id + "_" + $resource_id + "_" + ($principal_user_id ?? "svc"))
    $is_submitting := true
    $error_msg := null

    response = await AuthorizationAPI.grantPermission({
      principal_type: $principal_type,
      principal_user_id: $principal_type == "User" ? $principal_user_id : null,
      action_id: $action_id,
      resource_type: $resource_type,
      resource_id: $resource_id,
      idempotency_key: $idempotency_key
    })

    $is_submitting := false

    match response.status:
      200 => {
        emit permission_granted { action_id: $action_id, user_id: $principal_user_id }
        nav_back()
      }
      409 DUPLICATE_POLICY_GRANT => { $error_msg := copy.grant_permission.error.duplicate }
      422 BUSINESS_RULE_VIOLATION => { $error_msg := copy.grant_permission.error.invalid }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do { if $user_id.exists: $principal_user_id := $user_id }
  on tap #submit_btn when $can_submit do grantPermission()
}

API {
  AuthorizationAPI.grantPermission {
    request: POST /v1/authorization/grants
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {
      principal_type: "User"|"Service",
      principal_user_id: ID|null,
      principal_service_principal_id: ID|null,
      action_id: String,
      resource_type: String,
      resource_id: String
    }
    success 200: { data: PermissionGrant }
    errors: {
      401: session_expired            // handled: globally
      409: duplicate_policy_grant     // handled: ERR-409
      422: business_rule_violation    // handled: ERR-422
      500: server_error               // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on grant.success -> UserDetail { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  grant_form_viewed { trigger: screen.view; props: { prefilled_user_id: $user_id.exists } }
  permission_granted { trigger: grantPermission.success; props: { action_id: $action_id } }
  privacy { never_send: [$principal_user_id] }
}

A11Y {
  screen_title: "Grant Permission"
  focus_order: [#principal_type_toggle, #user_id_input, #action_input, #resource_type_input, #resource_id_input, #submit_btn]
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: DUPLICATE_POLICY_GRANT; ui: show duplicate error; recovery: no action needed (already granted) }
  ERR-422 { when: BUSINESS_RULE_VIOLATION; ui: show invalid combination error; recovery: check action/resource }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given GrantPermission opened from UserDetail
    Then principal_user_id is pre-filled

  AC-02:
    Given all fields filled
    Then Submit is enabled

  AC-03:
    Given valid grant submitted
    Then POST /authorization/grants called with Idempotency-Key
    And user returned to UserDetail

  AC-04:
    Given DUPLICATE_POLICY_GRANT (409)
    Then duplicate error shown
