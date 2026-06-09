# screen.admin.effective-permissions.ssdl.md — Effective Permissions
#
# Permission admin: flat list of a user's effective permissions from Cedar.
# Self-view: identity.permission.read on User:self. Admin view: on System:authorization.

SCREEN EffectivePermissions v1

META {
  feature: Admin / Users & Permissions
  owner: Permission Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display the effective Cedar permissions for a given user, as resolved
  by the authorization service. Shows a flat list of action_id, resource_type,
  resource_id tuples. Supports self-view (own permissions) and admin view
  (any user's permissions).
}

SCOPE {
  in:
    - Cursor-paginated flat list of effective permissions for a user
    - Each row: action_id, resource_type, resource_id
    - Loading, populated, empty, error states
    - Pull-to-refresh and infinite scroll
    - Self-view via identity.permission.read on User:self
    - Admin view via identity.permission.read on System:authorization

  out:
    - Grant creation (handled on Grant Permission screen)
    - Revoking permissions (handled on Permission Grants screen)
    - Viewing permission hierarchy or policy details
    - Summarizing by resource
}

ROUTE {
  path: /admin/users/:user_id/permissions
  type: screen
  auth: required
  params: {
    user_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: PermissionAdmin OR Self (with identity.permission.read on System:authorization or User:self)
  secondary: AuthorizationService
  systems: [AnalyticsService]
}

ENTRY {
  - from: UserDetail
    when: tap "View Effective Permissions"
    params: { user_id: $user_id }
}

EXIT {
  - to: UserDetail
    when: back navigation
}

MODEL {
  $user_id!: ID
  $display_name?: String

  $permissions: Array(EffectivePerm) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($permissions) == 0 && !$is_loading

  # Self-view detection
  $is_self_view: Boolean := false
}

STRUCT EffectivePerm {
  $action_id: String
  $resource_type: String
  $resource_id: String
}

DATA {
  source: remote
  read:
    - route_param: user_id!
    - remote: GET /authorization/effective-permissions?principal_user_id=:user_id
    - remote: GET /users/:user_id (for display_name only, admin view)
  write:
    - analytics: effective_permissions events
}

COPY {
  perm.effective.title: copy.admin.perm.effective.title
  perm.effective.empty: copy.admin.perm.effective.empty
  perm.effective.for_user: "Permissions for {display_name}"
  perm.effective.count: "{count} permissions"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshPermissions()
    children: [#loading_indicator, #loaded_content]
  }

  #loading_indicator: Spinner {
    in: #content
    pos: parent.center
    size: lg
    visible_when: $is_loading
  }

  #loaded_content: VStack {
    in: #content
    visible_when: !$is_loading
    gap: md
    children: [#header, #error_banner, #perm_list, #empty_state, #load_more_spinner]
  }

  #header: VStack {
    in: #loaded_content
    pos: top
    align: start
    gap: xs
    children: [#title, #subtitle, #perm_count]
  }

  #title: Txt {
    in: #header
    text: copy.admin.perm.effective.title
    size: xl
  }

  #subtitle: Txt {
    in: #header
    text: $display_name.exists
      ? format(copy.perm.effective.for_user, $display_name)
      : "User " + $user_id
    size: sm
  }

  #perm_count: Txt {
    in: #header
    text: format(copy.perm.effective.count, count($permissions))
    size: xs
    visible_when: !$is_loading
  }

  #error_banner: Banner {
    in: #loaded_content
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #perm_list: VStack {
    in: #loaded_content
    pos: below(#header, md)
    visible_when: !$is_empty && !$is_loading
    gap: xs
    data: $permissions
    item: #perm_row
  }

  #perm_row: Card {
    repeat_for: $permissions as $perm
    size: w:fill h:hug
    pad: md
    gap: xxs
    children {
      #action_text: Txt {
        text: $perm.action_id
        size: md
      }
      #resource_text: Txt {
        text: $perm.resource_type + ":" + $perm.resource_id
        size: xs
      }
    }
  }

  #empty_state: VStack {
    in: #loaded_content
    pos: parent.center
    visible_when: $is_empty
    align: center
    gap: md
    pad: xl
    children {
      #empty_img: Img {
        size: w:xl h:xl
        source: "empty_permissions"
      }
      #empty_title: Txt {
        text: copy.admin.perm.effective.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #loaded_content
    pos: below(#perm_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_indicator, hide all content
    allowed_actions: []
  }

  @loaded {
    trigger: api.success GetEffectivePermissions
    ui: show perm list with header
    allowed_actions: [pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: show #empty_state, hide #perm_list
    allowed_actions: [pull_to_refresh]
  }

  @refreshing {
    trigger: pull_to_refresh
    ui: refresh indicator visible
    allowed_actions: []
  }

  @loading_next {
    trigger: scroll.near_end && $has_next_page
    ui: show #load_more_spinner
    allowed_actions: [pull_to_refresh]
  }

  @error {
    trigger: api.failure
    ui: show #error_banner
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-EP-01: Effective permissions are computed by the Cedar authorization engine.
  BR-EP-02: Self-view uses identity.permission.read on User:self.
  BR-EP-03: Admin view uses identity.permission.read on System:authorization.
  BR-EP-04: Empty result means user has no effective permissions or user is not ACTIVE.
  BR-EP-05: Cursor pagination on the effective permissions list.
}

FLOW {
  on screen.view do loadEffectivePermissions()

  on pull_to_refresh #content do refreshPermissions()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()
}

ACTIONS {
  loadEffectivePermissions() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    # Optionally fetch display_name for admin view
    user_response = await GET /users/:user_id
    match user_response.status:
      200 => $display_name := user_response.data.display_name
      else => { }

    response = await GET /authorization/effective-permissions {
      params: {
        principal_user_id: $user_id,
        limit: 50
      }
    }

    $is_loading := false

    match response.status:
      200 => {
        $permissions := response.data.permissions
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit effective_permissions_viewed { user_id: $user_id, perm_count: count($permissions) }
        if count($permissions) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshPermissions() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /authorization/effective-permissions {
      params: {
        principal_user_id: $user_id,
        limit: 50
      }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $permissions := response.data.permissions
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($permissions) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /authorization/effective-permissions {
      params: {
        principal_user_id: $user_id,
        limit: 50,
        cursor: $next_cursor
      }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $permissions := append($permissions, response.data.permissions)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

API {
  GetEffectivePermissions {
    request: GET /authorization/effective-permissions

    params: {
      principal_user_id: ID
      limit: Integer := 50
      cursor?: String
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        permissions: Array({
          action_id: String
          resource_type: String
          resource_id: String
        })
        next_cursor?: String
      }
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied (lacks identity.permission.read)
      404: user_not_found
      500: server_error
    }

    timeout_ms: 15000
    retry: exponential_backoff(2)
    cache: no_store
  }
}

NAVIGATION {
  back_behavior { default: pop_to_previous }
}

ANALYTICS {
  effective_permissions_viewed {
    trigger: screen.view
    props: {
      user_id: $user_id
      perm_count: count($permissions)
      is_self_view: $is_self_view
    }
  }
}

A11Y {
  screen_title: copy.admin.perm.effective.title

  focus_order: [
    #title,
    #perm_row (repeated)
  ]

  screen_reader {
    #perm_row: "Action {action_id} on {resource_type} {resource_id}"
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
    #perm_count: "{count} effective permissions"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-EP-403 {
    when: GetEffectivePermissions returns 403
    ui: show #error_banner with copy.common.error.unauthorized
    recovery: contact permission administrator
  }

  ERR-EP-404 {
    when: GetEffectivePermissions returns 404
    ui: show #error_banner with "User not found"
    recovery: navigate back
  }

  ERR-EP-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: pull_to_refresh after network returns
  }

  ERR-EP-SERVER {
    when: GetEffectivePermissions returns 500
    ui: show #error_banner with copy.common.error.server
    recovery: pull_to_refresh retries
  }
}

ACCEPTANCE {
  AC-01:
    Given permission admin navigates to Effective Permissions
    Then spinner is shown while data loads

  AC-02:
    Given user has effective permissions
    When permissions load successfully
    Then flat list shows each permission's action_id, resource_type, and resource_id

  AC-03:
    Given user has many permissions (more than 50)
    When user scrolls near bottom
    Then next page appends to list

  AC-04:
    Given user has no effective permissions
    When permissions load
    Then empty state "No effective permissions" is shown

  AC-05:
    Given user viewing their own permissions (self-view)
    When permissions load
    Then same list behavior applies

  AC-06:
    Given permissions loaded
    When user pulls down
    Then list refreshes with fresh data

  AC-07:
    Given a non-ACTIVE user
    When permissions load
    Then empty permissions result is shown

  AC-08:
    Given displays_name is available
    Then subtitle shows "Permissions for {display_name}"
}
