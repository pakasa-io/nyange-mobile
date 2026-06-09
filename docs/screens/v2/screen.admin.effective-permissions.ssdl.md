// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN EffectivePermissions v1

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
  Permission admin (or self) views the flat list of all currently active permissions
  for a user via GET /v1/authorization/effective-permissions?principal_user_id=.
  Used to verify grants after onboarding.
}

SCOPE {
  in:
    - Paginated effective permissions (action_id, resource_type, resource_id)
    - Filter/search by action (post-MVP)

  out:
    - Revocation (handled in PermissionGrants screen)
    - Granting (handled in GrantPermission screen)
}

ROUTE {
  path: /admin/users/:user_id/permissions
  type: screen
  auth: required
  params: { user_id!: ID }
}

ACTORS {
  primary: Permission Admin, or the user themselves (self-view)
  systems: [AuthorizationAPI, AnalyticsService]
}

MODEL {
  $user_id!: ID
  $permissions: Array(EffectivePermission) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: user_id
    - remote: GET /v1/authorization/effective-permissions?principal_user_id=$user_id
        cache: none
  write:
    - analytics: permissions viewed
}

COPY {
  effective_permissions.title: "Effective Permissions"
  effective_permissions.empty: "No active permissions."
  effective_permissions.action: "Action"
  effective_permissions.resource: "Resource"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #perms_list, #overlay] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.effective_permissions.title style: heading_lg }

  #perms_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $permissions item: #perm_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #perm_row: ListItem {
    repeat_for: $permissions as $p
    children: [#perm_action, #perm_resource]
  }
  #perm_action: Txt { in: #perm_row text: $p.action_id style: body_lg }
  #perm_resource: Txt { in: #perm_row text: $p.resource_type + "::" + $p.resource_id style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.effective_permissions.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $permissions.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $permissions.not_empty }
  @empty { trigger: refreshList.succeeded when $permissions.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $permissions.not_empty -> @loaded
  @loading + api.success when $permissions.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Returns only ACTIVE grants. REVOKED grants not included.
  BR-02: Returns empty list for non-ACTIVE users.
  BR-03: Service principal permissions not included.
  BR-04: For self-view (user_id == authenticated user): requires identity.permission.read on User:self.
  BR-05: For admin view (other user): requires identity.permission.read on System:authorization.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await AuthorizationAPI.getEffectivePermissions({ principal_user_id: $user_id, limit: 50 })
    match response.status:
      200 => {
        $permissions := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $permissions.empty ? @empty : @loaded
        emit permissions_viewed { user_id: $user_id, count: $permissions.count }
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await AuthorizationAPI.getEffectivePermissions({ principal_user_id: $user_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $permissions := $permissions.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
}

API {
  AuthorizationAPI.getEffectivePermissions {
    request: GET /v1/authorization/effective-permissions
    auth: bearer
    params: { principal_user_id: ID, limit: Integer, cursor?: String }
    success 200: {
      data: {
        items: [{ principal_user_id: ID, action_id: String, resource_type: String, resource_id: String, valid_until: null }],
        next_cursor: String|null
      }
    }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  back_behavior { default: previous_screen }
}

ANALYTICS {
  permissions_viewed { trigger: screen.view; props: { user_id: $user_id, count: $permissions.count } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Effective Permissions"
  focus_order: [#perms_list]
  screen_reader { #perm_row: "{action_id} on {resource_type}::{resource_id}" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-500 { when: 5xx; ui: show error; recovery: pull to refresh }
}

ACCEPTANCE {
  AC-01:
    Given user has active permissions
    Then all listed with action and resource

  AC-02:
    Given user has no permissions or is non-ACTIVE
    Then empty state shown

  AC-03:
    Given user scrolls to end
    Then next page loads

  AC-04:
    Given pull to refresh
    Then list reloads with latest grants
