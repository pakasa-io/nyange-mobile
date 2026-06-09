// @import shared.layout.ssdl.md#DefaultShell
// @import shared.copy-keys.ssdl.md

SCREEN UserDetail v1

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
  Permission admin views a user's profile and their effective permissions.
  Entry point to grant new permissions (GrantPermission) or view full grants list.
}

ROUTE {
  path: /admin/users/:user_id
  type: screen
  auth: required
  params: { user_id!: ID }
}

ACTORS {
  primary: Permission Admin
  systems: [IdentityAPI, AnalyticsService]
}

MODEL {
  $user_id!: ID
  $user?: User
  $permissions: Array(EffectivePermission) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $error_msg?: String
  $is_loading: Boolean := false
}

DATA {
  source: remote
  read:
    - route_param: user_id
    - remote: GET /v1/users/:user_id
    - remote: GET /v1/authorization/effective-permissions?principal_user_id=$user_id
  write:
    - analytics: user detail viewed
}

COPY {
  user_detail.title: "User Detail"
  user_detail.permissions_label: "Effective Permissions"
  user_detail.grant: "Grant Permission"
  user_detail.no_permissions: "No permissions granted."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#content, #footer, #overlay] }

  #content: Scroll { in: #screen size: w:fill h:fill pad: lg children: [#user_header, #user_body, #permissions_section, #error_section] }

  #user_header: HStack { in: #content align: main:space_between children: [#user_name, #user_status_badge] }
  #user_name: Txt { in: #user_header text: $user.display_name ?? "User" style: heading_md }
  #user_status_badge: Badge { in: #user_header text: $user.status style: label_md }

  #user_body: VStack { in: #content pos: below(#user_header, md) gap: sm }
  // ID, phone rows

  #permissions_section: VStack { in: #content pos: below(#user_body, lg) gap: sm children: [#perm_label, #perm_list, #empty_perm] }
  #perm_label: Txt { in: #permissions_section text: copy.user_detail.permissions_label style: heading_sm }

  #perm_list: VStack { in: #permissions_section gap: xs }
  #perm_row: Card {
    repeat_for: $permissions as $p
    in: #perm_list pad: sm
    children: [#perm_action, #perm_resource]
  }
  #perm_action: Txt { in: #perm_row text: $p.action_id style: label_sm }
  #perm_resource: Txt { in: #perm_row text: $p.resource_type + "::" + $p.resource_id style: body_sm }

  #empty_perm: Txt { in: #permissions_section text: copy.user_detail.no_permissions style: body_sm visible_when: $permissions.empty }

  #error_section: Banner { in: #content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#grant_btn] }
  #grant_btn: Btn { in: #footer text: copy.user_detail.grant size: w:fill h:lg style: label_lg on_tap: nav GrantPermission { user_id: $user_id } }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadAll.succeeded }
  @error { trigger: loadAll.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
}

LIFECYCLE { on screen.appear do loadAll() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: User status cannot be changed via API in MVP — display only.
  BR-02: effective-permissions returns empty for non-ACTIVE users.
}

ACTIONS {
  loadAll() {
    set @loading
    userResp = await IdentityAPI.getUser($user_id)
    permResp = await IdentityAPI.getEffectivePermissions({ principal_user_id: $user_id, limit: 100 })
    if userResp.status == 200 && permResp.status == 200:
      $user := userResp.body.data
      $permissions := permResp.body.data.items
      set @loaded
    else: set @error
  }
}

FLOW {
  on screen.appear do loadAll()
  on tap #grant_btn do nav GrantPermission { user_id: $user_id }
}

API {
  IdentityAPI.getUser {
    request: GET /v1/users/:user_id
    auth: bearer
    success 200: { data: User }
    errors: { 401: // globally  404: // ERR-404  500: // ERR-500 }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  IdentityAPI.getEffectivePermissions {
    request: GET /v1/authorization/effective-permissions
    auth: bearer
    params: { principal_user_id: ID, limit: Integer }
    success 200: { data: { items: [EffectivePermission], next_cursor: String|null } }
    errors: { 401: // globally  403: // globally  500: // ERR-500 }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  on grant_btn.tap -> GrantPermission { route: /admin/grants/new, params: { user_id: $user_id } }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  user_detail_viewed { trigger: screen.view; props: { user_id: $user_id } }
  privacy { never_send: [$user.primary_phone_e164] }
}

A11Y {
  screen_title: "User Detail"
  focus_order: [#user_header, #permissions_section, #grant_btn]
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: 404; ui: show not found; recovery: go back }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given UserDetail opened
    Then user profile and effective permissions listed

  AC-02:
    Given user has no permissions
    Then "no permissions" message shown

  AC-03:
    Given Grant Permission tapped
    Then GrantPermission screen opens pre-filled with user_id
