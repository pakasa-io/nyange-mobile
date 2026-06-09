# screen.admin.permission-grants.ssdl.md — Permission Grants List
#
# Permission admin: all active permission grants list with revoke capability.
# Newest-first cursor pagination. REVOKED grants grayed out.
# Re-uses StatusBadge and ConfirmationDialog components.

SCREEN PermissionGrants v1

META {
  feature: Admin / Users & Permissions
  owner: Permission Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow permission administrators to view all active (and REVOKED) permission
  grants, and revoke individual ACTIVE grants. Grants cannot be reactivated;
  re-granting creates a new policy document.
}

SCOPE {
  in:
    - Cursor-paginated grants list, newest first
    - Each row: principal_user_id, action_id, resource_type, resource_id, status badge, created_at
    - REVOKED grants grayed out (visually distinct)
    - "Revoke" action on each ACTIVE grant -> confirmation dialog -> DELETE /authorization/grants/:policy_id
    - Skeleton loading, empty state, error state
    - Pull-to-refresh and infinite scroll

  out:
    - Creating new grants (handled on Grant Permission screen)
    - Reactivating REVOKED grants (re-grant = new document)
    - Bulk revoke operations
    - Editing grants
}

ROUTE {
  path: /admin/permissions
  type: screen
  auth: required
  params: {}
}

uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.confirmation-dialog.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: PermissionAdmin (with identity.permission.read Cedar permission)
  secondary: AuthorizationService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (admin tab / permissions section)
    when: user has identity.permission.read permission

  - from: GrantPermission
    when: grant created successfully or back navigation

  - from: UserDetail
    when: back navigation
}

EXIT {
  - to: GrantPermission
    when: no grants, tap CTA (optional entry point)
    params: { }

  - to: TabShell
    when: back navigation
}

MODEL {
  $grants: Array(GrantRow) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($grants) == 0 && !$is_loading

  # Revoke dialog
  $revoke_policy_id?: ID
  $revoke_principal_user_id?: String
  $show_revoke_dialog: Boolean := false
  $is_revoking: Boolean := false
}

STRUCT GrantRow {
  $policy_id: ID
  $principal_user_id: ID
  $action_id: String
  $resource_type: String
  $resource_id: String
  $grant_status: Enum(ACTIVE, REVOKED)
  $created_at: DateTime
  $grant_status_label ==> mapStatusLabel($grant_status)
  $grant_status_color ==> mapStatusColor($grant_status)
  $is_revoked ==> $grant_status == REVOKED
}

DATA {
  source: remote
  read:
    - remote: GET /authorization/grants (cursor paginated, newest first)
  write:
    - remote: DELETE /authorization/grants/:policy_id (revoke)
    - analytics: permission_grants events
}

COPY {
  perm.grants.title: copy.admin.perm.grants.title
  perm.grants.empty: copy.admin.perm.grants.empty
  perm.grants.revoke: copy.admin.perm.grants.revoke
  perm.grants.revoke_confirm: copy.admin.perm.grants.revoke_confirm
  perm.grants.revoke_title: "Revoke Permission"
  perm.grants.active: "ACTIVE"
  perm.grants.revoked: "REVOKED"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#header_bar, #content, #revoke_dialog]
  }

  #header_bar: Header {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: top:md right:md bottom:sm left:md
    children {
      #title: Txt {
        text: copy.admin.perm.grants.title
        size: xl
      }
    }
  }

  #content: Scroll {
    in: #screen
    pos: below(#header_bar)
    size: w:fill h:fill
    pad: md
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshGrants()
    children: [#error_banner, #skeleton_list, #grants_list, #empty_state, #load_more_spinner]
  }

  #error_banner: Banner {
    in: #content
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #skeleton_list: VStack {
    in: #content
    pos: top
    visible_when: $is_loading
    gap: sm
    children: [#skel_1, #skel_2, #skel_3, #skel_4, #skel_5]
  }

  #skel_1: Skeleton { size: w:fill h:lg }
  #skel_2: Skeleton { size: w:fill h:lg }
  #skel_3: Skeleton { size: w:fill h:lg }
  #skel_4: Skeleton { size: w:fill h:lg }
  #skel_5: Skeleton { size: w:fill h:lg }

  #grants_list: VStack {
    in: #content
    pos: top
    visible_when: !$is_empty && !$is_loading
    gap: xs
    data: $grants
    item: #grant_row
  }

  #grant_row: Card {
    repeat_for: $grants as $grant
    size: w:fill h:hug
    pad: md
    gap: xs
    opacity: $grant.is_revoked ? 0.5 : 1.0
    children {
      #row_header: HStack {
        align: main:space_between cross:center
        children {
          #user_id_text: Txt {
            text: $grant.principal_user_id
            size: md
          }
          #status_badge: Badge {
            text: $grant.grant_status_label
            size: xxs
            pad: xxs
            color: $grant.grant_status_color
          }
        }
      }

      #row_action: Txt {
        text: $grant.action_id
        size: sm
      }

      #row_resource: Txt {
        text: $grant.resource_type + ":" + $grant.resource_id
        size: xs
      }

      #row_bottom: HStack {
        align: main:space_between cross:center
        children {
          #created_text: Txt {
            text: formatDate($grant.created_at)
            size: xxs
          }
          #revoke_btn: Btn {
            text: copy.admin.perm.grants.revoke
            size: w:hug h:sm
            destructive: true
            visible_when: $grant.grant_status == ACTIVE && !$is_revoking
            on_tap: showRevokeConfirm($grant.policy_id, $grant.principal_user_id)
          }
        }
      }
    }
  }

  #empty_state: VStack {
    in: #content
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
        text: copy.admin.perm.grants.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#grants_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }

  #revoke_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $show_revoke_dialog
    pos: parent.center
    size: w:fill h:hug
    pad: lg
    gap: md
    children {
      #dialog_title: Txt {
        text: copy.perm.grants.revoke_title
        size: md
        align: center
      }
      #dialog_message: Txt {
        text: copy.admin.perm.grants.revoke_confirm
        size: sm
        align: center
      }
      #dialog_actions: HStack {
        align: main:end cross:center
        gap: md
        children {
          #dialog_cancel: Btn {
            text: copy.common.cancel
            size: w:hug h:lg
            enabled_when: !$is_revoking
            on_tap: dismissRevokeDialog()
          }
          #dialog_confirm: Btn {
            text: copy.admin.perm.grants.revoke
            size: w:hug h:lg
            destructive: true
            loading_when: $is_revoking
            on_tap: executeRevoke()
          }
        }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #skeleton_list, hide #grants_list
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetGrants
    ui: show #grants_list
    allowed_actions: [tapRevoke, pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: show #empty_state, hide #grants_list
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

  @revoking {
    trigger: executeRevoke started
    ui: disable revoke buttons, show spinner in #dialog_confirm
    allowed_actions: []
  }

  @error {
    trigger: api.failure
    ui: show #error_banner
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-PG-01: Grants are listed newest first (cursor pagination).
  BR-PG-02: REVOKED grants remain in the list but grayed out at 50% opacity.
  BR-PG-03: Revoke changes status ACTIVE -> REVOKED. Cannot reactivate a REVOKED grant.
  BR-PG-04: Re-granting creates a new policy document with a new policy_id.
  BR-PG-05: Idempotency-Key required on DELETE (revoke) request.
}

FLOW {
  on screen.view do loadGrants()

  on pull_to_refresh #content do refreshGrants()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #revoke_btn do showRevokeConfirm($grant.policy_id, $grant.principal_user_id)

  on tap #dialog_confirm do executeRevoke()
  on tap #dialog_cancel do dismissRevokeDialog()
}

ACTIONS {
  loadGrants() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /authorization/grants {
      params: { limit: 20 }
    }

    $is_loading := false

    match response.status:
      200 => {
        $grants := response.data.grants
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit grants_list_viewed { grant_count: count($grants) }
        if count($grants) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshGrants() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /authorization/grants {
      params: { limit: 20 }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $grants := response.data.grants
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($grants) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /authorization/grants {
      params: { limit: 20, cursor: $next_cursor }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $grants := append($grants, response.data.grants)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  showRevokeConfirm(policy_id, principal_user_id) {
    $revoke_policy_id := policy_id
    $revoke_principal_user_id := principal_user_id
    $show_revoke_dialog := true
  }

  dismissRevokeDialog() {
    $show_revoke_dialog := false
    $revoke_policy_id := null
    $revoke_principal_user_id := null
  }

  executeRevoke() {
    set @revoking
    $is_revoking := true

    emit grant_revoke_submitted { policy_id: $revoke_policy_id }

    response = await DELETE /authorization/grants/:revoke_policy_id {
      headers: { Idempotency-Key: generateIdempotencyKey() }
    }

    $is_revoking := false
    $show_revoke_dialog := false

    match response.status:
      200 | 204 => {
        # Update local state: mark as REVOKED
        for each index in $grants where $grants[index].policy_id == $revoke_policy_id:
          $grants[index].grant_status := REVOKED
          $grants[index].is_revoked := true
        emit grant_revoke_success { policy_id: $revoke_policy_id }
        $revoke_policy_id := null
        set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        emit grant_revoke_failed { policy_id: $revoke_policy_id, error_code: response.status }
        $revoke_policy_id := null
        set @error
      }
  }
}

API {
  GetGrants {
    request: GET /authorization/grants

    params: {
      limit: Integer := 20
      cursor?: String
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        grants: Array({
          policy_id: ID
          principal_user_id: ID
          action_id: String
          resource_type: String
          resource_id: String
          status: Enum(ACTIVE, REVOKED)
          created_at: DateTime
        })
        next_cursor?: String
      }
    }

    errors: {
      401: unauthorized
      403: permission_denied
      500: server_error
    }

    timeout_ms: 15000
    retry: exponential_backoff(2)
    cache: no_store
  }

  RevokeGrant {
    request: DELETE /authorization/grants/:policy_id

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }

    success 200: {
      policy_id: ID
      status: REVOKED
      revoked_at: DateTime
    }

    success 204: { }

    errors: {
      401: unauthorized
      403: permission_denied
      404: grant_not_found
      409: already_revoked
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  back_behavior { default: previous_screen }
}

ANALYTICS {
  grants_list_viewed { trigger: screen.view; props: { grant_count: count($grants) } }
  grant_revoke_submitted { trigger: tap #dialog_confirm; props: { policy_id: $revoke_policy_id } }
  grant_revoke_success { trigger: DELETE 200/204; props: { policy_id: $revoke_policy_id } }
  grant_revoke_failed { trigger: DELETE error; props: { policy_id: $revoke_policy_id; error_code: response.status } }
}

A11Y {
  screen_title: copy.admin.perm.grants.title

  focus_order: [
    #title,
    #grant_row (repeated),
    #revoke_btn (per ACTIVE grant)
  ]

  screen_reader {
    #grant_row: "Grant for user {principal_user_id}, action {action_id} on {resource_type} {resource_id}, status {grant_status_label}"
    #revoke_btn: "Revoke permission grant for user {principal_user_id}"
    #revoke_dialog: announce_when_visible
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-PG-NETWORK {
    when: network unavailable
    ui: show #error_banner
    recovery: pull_to_refresh after network returns
  }

  ERR-PG-403 {
    when: GetGrants returns 403
    ui: show #error_banner with "Access denied"
    recovery: contact permission administrator
  }

  ERR-PG-REVOKE-404 {
    when: RevokeGrant returns 404
    ui: show #error_banner with "Grant not found"
    recovery: refresh list
  }

  ERR-PG-REVOKE-409 {
    when: RevokeGrant returns 409 (already revoked)
    ui: show #error_banner with "Grant is already revoked"
    recovery: refresh list
  }
}

ACCEPTANCE {
  AC-01:
    Given permission admin navigates to Permission Grants
    Then skeleton loading is shown while data loads

  AC-02:
    Given grants exist
    When grants load successfully
    Then rows show principal_user_id, action_id, resource_type, resource_id, status badge, and created_at

  AC-03:
    Given grant status is ACTIVE
    Then row is full opacity and "Revoke" button is shown

  AC-04:
    Given grant status is REVOKED
    Then row is grayed at 50% opacity and no "Revoke" button is shown

  AC-05:
    Given ACTIVE grant
    When user taps Revoke
    Then confirmation dialog appears

  AC-06:
    Given confirmation dialog shown
    When user confirms
    Then DELETE /authorization/grants/:policy_id is called with Idempotency-Key

  AC-07:
    Given DELETE returns 200
    Then local grant row status changes to REVOKED and row grays out

  AC-08:
    Given confirmation dialog
    When user taps Cancel
    Then dialog dismisses without revoking

  AC-09:
    Given no grants exist
    Then empty state is shown

  AC-10:
    Given more grants exist beyond first page
    When user scrolls near bottom
    Then next page appends to list
}
