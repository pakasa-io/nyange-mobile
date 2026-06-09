# screen.admin.grant-permission.ssdl.md — Grant Permission
#
# Permission admin: grant a Cedar permission to a user or service principal.
# Principal type: User or Service. Service principals are config-seeded only.

SCREEN GrantPermission v1

META {
  feature: Admin / Users & Permissions
  owner: Permission Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow permission administrators to grant a Cedar permission policy document
  to a user or service principal. User targets require ACTIVE status. Service
  principals must allow the action being granted.
}

SCOPE {
  in:
    - Form: principal_type (User/Service), principal_user_id, action_id, resource_type, resource_id
    - "Grant" button -> POST /authorization/grants
    - User targets require ACTIVE principal_user_id
    - Service targets require service_principal_allowed action
    - Error: DUPLICATE_POLICY_GRANT (409), BUSINESS_RULE_VIOLATION (422)
    - Idempotency-Key on POST

  out:
    - Listing available actions/resources (entered as free text / IDs)
    - Bulk grants
    - Revoking grants (handled on Permission Grants screen)
}

ROUTE {
  path: /admin/permissions/grant
  type: screen
  auth: required
  params: {
    principal_user_id?: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: PermissionAdmin (with identity.permission.write Cedar permission)
  secondary: AuthorizationService
  systems: [AnalyticsService]
}

ENTRY {
  - from: UserDetail
    when: tap "Grant Permission"
    params: { principal_user_id: $user_id }

  - from: PermissionGrants
    when: tap grant entry point
}

EXIT {
  - to: PermissionGrants
    when: grant succeeds or user taps back
}

MODEL {
  $principal_user_id!: String := ""
  $principal_type: Enum(User, Service) := User
  $action_id!: String := ""
  $resource_type!: String := ""
  $resource_id!: String := ""

  $is_granting: Boolean := false
  $error_msg?: String

  $principal_id_valid ==> length(trim($principal_user_id)) >= 1
  $action_id_valid ==> length(trim($action_id)) >= 1
  $resource_type_valid ==> length(trim($resource_type)) >= 1
  $resource_id_valid ==> length(trim($resource_id)) >= 1
  $form_valid ==> $principal_id_valid && $action_id_valid && $resource_type_valid && $resource_id_valid
  $can_submit ==> $form_valid && !$is_granting
}

DATA {
  source: mixed
  read:
    - route_param: principal_user_id?
  write:
    - remote: POST /authorization/grants
    - analytics: grant_permission events
}

COPY {
  perm.grant.title: copy.admin.perm.grant.title
  perm.grant.principal: copy.admin.perm.grant.principal
  perm.grant.principal_type: "Principal Type"
  perm.grant.action: copy.admin.perm.grant.action
  perm.grant.resource_type: copy.admin.perm.grant.resource_type
  perm.grant.resource_id: copy.admin.perm.grant.resource_id
  perm.grant.submit: copy.admin.perm.grant.submit
  perm.grant.duplicate: copy.admin.perm.grant.duplicate
  perm.grant.user: "User"
  perm.grant.service: "Service"
  perm.grant.granting: "Granting permission…"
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
    text: copy.admin.perm.grant.title
    size: xl
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md
    children: [
      #error_banner, #principal_type_picker, #principal_id_input,
      #action_id_input, #resource_type_input, #resource_id_input, #submit_btn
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

  #principal_type_picker: Select {
    in: #body
    label: copy.perm.grant.principal_type
    bind: $principal_type
    size: w:fill h:lg
    options: [
      { value: User, label: copy.perm.grant.user },
      { value: Service, label: copy.perm.grant.service }
    ]
    on_change: $error_msg := null
  }

  #principal_id_input: Input {
    in: #body
    label: copy.perm.grant.principal
    bind: $principal_user_id
    size: w:fill h:lg
    autocapitalize: none
    autocomplete: off
    placeholder: $principal_type == User ? "User ID (ULID)" : "Service principal ID"
    on_change: $error_msg := null
  }

  #action_id_input: Input {
    in: #body
    label: copy.perm.grant.action + " *"
    bind: $action_id
    size: w:fill h:lg
    autocapitalize: none
    placeholder: "E.g. outlet.read"
    on_change: $error_msg := null
  }

  #resource_type_input: Input {
    in: #body
    label: copy.perm.grant.resource_type + " *"
    bind: $resource_type
    size: w:fill h:lg
    autocapitalize: none
    placeholder: "E.g. Outlet"
    on_change: $error_msg := null
  }

  #resource_id_input: Input {
    in: #body
    label: copy.perm.grant.resource_id + " *"
    bind: $resource_id
    size: w:fill h:lg
    autocapitalize: none
    placeholder: "E.g. outlet_abc123"
    on_change: $error_msg := null
  }

  #submit_btn: Btn {
    in: #body
    text: copy.admin.perm.grant.submit
    size: w:fill h:lg
    align: center
    enabled_when: $can_submit
    loading_when: $is_granting
    on_tap: grantPermission()
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_granting
    children {
      #granting_spinner: Spinner { pos: parent.center; size: md }
    }
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show form, disable #submit_btn
    allowed_actions: [editFields]
  }

  @valid {
    trigger: $form_valid == true
    ui: enable #submit_btn
    allowed_actions: [editFields, submit]
  }

  @granting {
    trigger: grantPermission.started
    ui: disable all inputs, show spinner in #submit_btn, show #overlay
    allowed_actions: []
  }

  @error {
    trigger: grantPermission.failed
    ui: show #error_banner, enable form
    allowed_actions: [editFields, retry]
  }

  @success {
    trigger: grantPermission.succeeded
    ui: show brief toast "Permission granted"
    allowed_actions: [navigateBack]
  }
}

VALIDATION {
  VAL-GP-01: $principal_user_id.empty => "Principal ID is required"
  VAL-GP-02: $action_id.empty => "Action is required"
  VAL-GP-03: $resource_type.empty => "Resource type is required"
  VAL-GP-04: $resource_id.empty => "Resource ID is required"
}

BUSINESS_RULES {
  BR-GP-01: User targets require the principal_user_id to reference an ACTIVE user.
  BR-GP-02: Service targets require the action to be allowed for service principals (service_principal_allowed).
  BR-GP-03: Service principals are config-seeded only; not created via standard user flows.
  BR-GP-04: DUPLICATE_POLICY_GRANT (409): cannot grant an identical ACTIVE policy.
  BR-GP-05: BUSINESS_RULE_VIOLATION (422): invalid action/resource combination.
  BR-GP-06: ACTIVE -> REVOKED on existing grant, no reactivation. Re-grant creates new document.
  BR-GP-07: Idempotency-Key required on POST.
}

FLOW {
  on screen.view do set @idle

  on input.change #principal_id_input do {
    $error_msg := null
    validate $principal_user_id
    recompute $form_valid
  }

  on input.change #action_id_input do {
    $error_msg := null
    validate $action_id
    recompute $form_valid
  }

  on input.change #resource_type_input do {
    $error_msg := null
    validate $resource_type
    recompute $form_valid
  }

  on input.change #resource_id_input do {
    $error_msg := null
    validate $resource_id
    recompute $form_valid
  }

  on tap #submit_btn when $can_submit do grantPermission()

  on keyboard.submit #resource_id_input when $can_submit do grantPermission()
}

ACTIONS {
  grantPermission() {
    validate $principal_user_id
    validate $action_id
    validate $resource_type
    validate $resource_id

    if !$form_valid: return

    set @granting
    $is_granting := true
    $error_msg := null

    emit grant_permission_submitted {
      principal_type: $principal_type,
      action_id: $action_id
    }

    response = await POST /authorization/grants {
      headers: { Idempotency-Key: generateIdempotencyKey() },
      body: {
        principal_type: $principal_type,
        principal_user_id: trim($principal_user_id),
        action_id: trim($action_id),
        resource_type: trim($resource_type),
        resource_id: trim($resource_id)
      }
    }

    $is_granting := false

    match response.status:
      201 => {
        emit grant_permission_success {
          policy_id: response.data.policy_id,
          principal_type: $principal_type
        }
        set @success
        nav PermissionGrants
      }
      409 when response.error_code == DUPLICATE_POLICY_GRANT => {
        $error_msg := copy.admin.perm.grant.duplicate
        emit grant_permission_failed { error_code: "DUPLICATE_POLICY_GRANT" }
        set @error
      }
      422 when response.error_code == BUSINESS_RULE_VIOLATION => {
        $error_msg := response.data.message || "Invalid action/resource combination."
        emit grant_permission_failed { error_code: "BUSINESS_RULE_VIOLATION" }
        set @error
      }
      else => {
        $error_msg := copy.common.error.generic
        emit grant_permission_failed { error_code: response.status }
        set @error
      }
  }
}

API {
  GrantPermission {
    request: POST /authorization/grants

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }

    body: {
      principal_type: Enum(User, Service)
      principal_user_id: String
      action_id: String
      resource_type: String
      resource_id: String
    }

    success 201: {
      policy_id: ID
      principal_type: Enum(User, Service)
      principal_user_id: String
      action_id: String
      resource_type: String
      resource_id: String
      status: ACTIVE
      created_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      409(DUPLICATE_POLICY_GRANT): identical_active_grant_exists
      422(BUSINESS_RULE_VIOLATION): invalid_action_resource_combo_or_target_not_active_or_service_principal_not_allowed
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on grant.success -> PermissionGrants {
    route: /admin/permissions
    presentation: pop
  }

  back_behavior { default: pop_to_previous }
}

ANALYTICS {
  grant_permission_viewed {
    trigger: screen.view
    props: { principal_user_id_prefilled: $principal_user_id.exists }
  }
  grant_permission_submitted {
    trigger: tap #submit_btn
    props: { principal_type: $principal_type; action_id: $action_id }
  }
  grant_permission_success {
    trigger: POST 201
    props: { policy_id: response.data.policy_id; principal_type: $principal_type }
  }
  grant_permission_failed {
    trigger: POST error
    props: { error_code: response.error_code; principal_type: $principal_type }
  }
}

A11Y {
  screen_title: copy.admin.perm.grant.title

  focus_order: [
    #principal_type_picker, #principal_id_input,
    #action_id_input, #resource_type_input, #resource_id_input,
    #submit_btn
  ]

  screen_reader {
    #principal_type_picker: "Select principal type: User or Service"
    #principal_id_input: "Principal ID, required"
    #action_id_input: "Action ID, required"
    #resource_type_input: "Resource type, required"
    #resource_id_input: "Resource ID, required"
    #submit_btn: "Grant permission button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    principal_id_return: next #action_id_input
    action_id_return: next #resource_type_input
    resource_type_return: next #resource_id_input
    resource_id_return: submitForm when $can_submit
  }
}

ERRORS {
  ERR-GP-409-DUPLICATE {
    when: GrantPermission returns 409 (DUPLICATE_POLICY_GRANT)
    ui: show #error_banner with copy.admin.perm.grant.duplicate
    recovery: user modifies action, resource type, or resource ID
  }

  ERR-GP-422-VIOLATION {
    when: GrantPermission returns 422 (BUSINESS_RULE_VIOLATION)
    ui: show #error_banner with server-provided message
    recovery: user corrects invalid action/resource combination or ensures target is ACTIVE
  }

  ERR-GP-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given permission admin opens Grant Permission screen
    Then form fields are shown: principal type, principal ID, action, resource type, resource ID
    And #submit_btn is disabled

  AC-02:
    Given all required fields are filled
    Then #submit_btn is enabled

  AC-03:
    Given user selected "User" type
    When user fills all required fields and taps Grant
    Then POST /authorization/grants is called with Idempotency-Key

  AC-04:
    Given POST returns 201
    Then navigates back to Permission Grants screen

  AC-05:
    Given POST returns 409 (DUPLICATE_POLICY_GRANT)
    Then error banner shows "This permission is already granted"

  AC-06:
    Given POST returns 422 (BUSINESS_RULE_VIOLATION)
    Then error banner shows server-provided violation message

  AC-07:
    Given principal_user_id param is prefilled from UserDetail
    Then principal ID input is pre-populated

  AC-08:
    Given grant is in progress (POST in flight)
    Then all inputs are disabled and spinner is shown in #submit_btn
}
