// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN PermissionGrants v1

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
  Permission admin views all Cedar policy grants. Can revoke ACTIVE grants.
  Navigate to GrantPermission to add new grants.
}

ROUTE {
  path: /admin/grants
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Permission Admin
  systems: [AuthorizationAPI, AnalyticsService]
}

MODEL {
  $grants: Array(PermissionGrant) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
  $revoking_grant_id?: ID
  $revoke_confirm_open: Boolean := false
  $pending_revoke_id?: ID
  $idempotency_key?: String
}

DATA {
  source: remote
  read:
    - remote: GET /v1/authorization/grants
        cache: none
  write:
    - analytics: grants events
}

COPY {
  permission_grants.title: "Permission Grants"
  permission_grants.empty: "No permission grants configured."
  permission_grants.revoke: "Revoke"
  permission_grants.revoke_confirm: "Revoke this permission grant? The user will lose access immediately."
  permission_grants.new_grant: "New Grant"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #grants_list, #overlay, #fab_new, #revoke_dialog] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.permission_grants.title style: heading_lg }

  #grants_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $grants item: #grant_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #grant_row: ListItem {
    repeat_for: $grants as $g
    children: [#g_principal, #g_action, #g_resource, #g_status, #g_revoke_btn]
  }
  #g_principal: Txt { in: #grant_row text: $g.principal_user_id ?? $g.principal_service_principal_id style: body_sm }
  #g_action: Txt { in: #grant_row text: $g.action_id style: body_lg }
  #g_resource: Txt { in: #grant_row text: $g.resource_type + "::" + $g.resource_id style: body_sm }
  #g_status: Badge { in: #grant_row text: $g.status style: label_sm }
  #g_revoke_btn: Btn {
    in: #grant_row
    text: copy.permission_grants.revoke
    size: w:hug h:sm style: label_sm
    visible_when: $g.status == "ACTIVE"
    loading_when: $revoking_grant_id == $g.policy_id
    on_tap: { $pending_revoke_id := $g.policy_id; $revoke_confirm_open := true }
  }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.permission_grants.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $grants.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }

  #fab_new: FAB { in: #screen text: "+" pos: floating(bottom.right) size: lg on_tap: nav GrantPermission a11y: copy.permission_grants.new_grant }

  #revoke_dialog: Modal {
    in: #screen layer: z:modal visible_when: $revoke_confirm_open
    children: [#rd_title, #rd_actions]
  }
  #rd_title: Txt { in: #revoke_dialog text: copy.permission_grants.revoke_confirm style: heading_md }
  #rd_actions: HStack { in: #revoke_dialog gap: md children: [#rd_cancel, #rd_confirm] }
  #rd_cancel: Btn { in: #rd_actions text: copy.common.action.cancel style: label_md on_tap: { $revoke_confirm_open := false } }
  #rd_confirm: Btn { in: #rd_actions text: copy.permission_grants.revoke style: label_md loading_when: $revoking_grant_id.exists on_tap: revokeGrant() }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $grants.not_empty }
  @empty { trigger: refreshList.succeeded when $grants.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $grants.not_empty -> @loaded
  @loading + api.success when $grants.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #revoke_dialog { enter: slide_up(sm) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: Revoked grants have status REVOKED — shown grayed out, no revoke button.
  BR-02: Revocation is immediate — Cedar stops evaluating the grant.
  BR-03: Re-grant creates a new policy document (no reactivation).
  BR-04: Idempotency-Key required on DELETE.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await AuthorizationAPI.listGrants({ limit: 50 })
    match response.status:
      200 => {
        $grants := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $grants.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await AuthorizationAPI.listGrants({ limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $grants := $grants.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }

  revokeGrant() {
    resolveIdempotencyKey("revoke_grant_" + $pending_revoke_id)
    $revoking_grant_id := $pending_revoke_id
    $revoke_confirm_open := false

    response = await AuthorizationAPI.revokeGrant($pending_revoke_id, { idempotency_key: $idempotency_key })
    $revoking_grant_id := null
    $pending_revoke_id := null

    match response.status:
      200 => { emit grant_revoked { policy_id: $pending_revoke_id }; refreshList() }
      404 => { $error_msg := copy.common.error.not_found; refreshList() }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #g_revoke_btn do { $pending_revoke_id := $g.policy_id; $revoke_confirm_open := true }
  on tap #rd_cancel do { $revoke_confirm_open := false }
  on tap #rd_confirm do revokeGrant()
  on tap #fab_new do nav GrantPermission
}

API {
  AuthorizationAPI.listGrants {
    request: GET /v1/authorization/grants
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [PermissionGrant], next_cursor: String|null } }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  AuthorizationAPI.revokeGrant {
    request: DELETE /v1/authorization/grants/:policy_id
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired             // handled: globally
      404: not_found                   // handled: ERR-404
      409: resource_version_conflict   // handled: ERR-409 (idempotency)
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on fab_new.tap -> GrantPermission { route: /admin/grants/new }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  grants_viewed { trigger: screen.view; props: {} }
  grant_revoked { trigger: revokeGrant.success; props: { policy_id: String } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Permission Grants"
  focus_order: [#grants_list, #fab_new]
  screen_reader { #g_revoke_btn: "Revoke permission grant {action_id} for user {principal}" }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: grant not found; ui: show error; refresh list }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given grants exist
    Then listed with principal, action, resource, status

  AC-02:
    Given REVOKED grant
    Then shown grayed out, Revoke button hidden

  AC-03:
    Given user taps Revoke and confirms
    Then DELETE .../grants/:id called with Idempotency-Key
    And grant status updates to REVOKED

  AC-04:
    Given FAB tapped
    Then GrantPermission opens
