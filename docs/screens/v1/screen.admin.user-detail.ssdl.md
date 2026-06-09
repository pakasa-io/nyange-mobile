# screen.admin.user-detail.ssdl.md — User Detail with Permissions
#
# Permission admin: view user details with current permissions section,
# grant permission and view effective permissions entry points.
# Re-uses StatusBadge for user status.

SCREEN UserDetail v1

META {
  feature: Admin / Users & Permissions
  owner: Permission Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow permission administrators to view a user's profile information,
  active permission grants, and navigate to grant new permissions or view
  all effective permissions.
}

SCOPE {
  in:
    - Display: display_name, phone, phone_verified, user status badge, created_at
    - Current permissions section: flat list of action_id + resource_type + resource_id
    - "Grant Permission" button -> Grant Permission screen
    - "View Effective Permissions" button -> Effective Permissions screen
    - Loading, populated, error states

  out:
    - Editing user profile fields
    - Changing user status (not possible via API)
    - Bulk operations
}

ROUTE {
  path: /admin/users/:user_id
  type: screen
  auth: required
  params: {
    user_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: PermissionAdmin (with identity.permission.read Cedar permission)
  secondary: UserService, AuthorizationService
  systems: [AnalyticsService]
}

ENTRY {
  - from: UserLookup
    when: user found, tap "View Details"
    params: { user_id: $found_user.user_id }
}

EXIT {
  - to: GrantPermission
    when: tap "Grant Permission" button
    params: { principal_user_id: $user_id }

  - to: EffectivePermissions
    when: tap "View Effective Permissions" button
    params: { user_id: $user_id }

  - to: UserLookup
    when: back navigation
}

MODEL {
  $user_id!: ID

  # User profile
  $cognito_sub?: String
  $display_name?: String
  $phone?: String
  $phone_verified: Boolean := false
  $user_status: Enum(ACTIVE, SUSPENDED, DELETED) := ACTIVE
  $created_at?: DateTime

  # Permissions
  $grants: Array(PermissionGrant) := []
  $grants_loading: Boolean := false

  # State
  $is_loading: Boolean := true
  $error_msg?: String
  $status_label ==> mapStatusLabel($user_status)
  $status_color ==> mapStatusColor($user_status)
  $has_permissions: Boolean ==> count($grants) > 0
}

STRUCT PermissionGrant {
  $policy_id: ID
  $action_id: String
  $resource_type: String
  $resource_id: String
  $grant_status: Enum(ACTIVE, REVOKED)
  $created_at: DateTime
  $grant_status_label ==> mapStatusLabel($grant_status)
  $grant_status_color ==> mapStatusColor($grant_status)
}

DATA {
  source: remote
  read:
    - route_param: user_id!
    - remote: GET /users/:user_id
    - remote: GET /authorization/grants?principal_user_id=:user_id
  write:
    - analytics: user_detail events
}

COPY {
  user.detail.title: copy.admin.user.detail.title
  user.detail.display_name: copy.profile.display_name
  user.detail.phone: copy.profile.phone
  user.detail.phone_verified: copy.profile.phone_verified
  user.detail.status: copy.profile.status
  user.detail.created: "Joined"
  user.detail.permissions: copy.admin.user.detail.permissions
  user.detail.grant: copy.admin.user.detail.grant
  user.detail.effective: copy.admin.perm.effective.title
  user.detail.no_permissions: copy.admin.user.detail.no_permissions
  user.detail.verified: "Verified"
  user.detail.unverified: "Unverified"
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
    behavior: [preserve_scroll_position]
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
    gap: lg
    children: [#error_banner, #profile_section, #permissions_section, #actions_section]
  }

  #error_banner: Banner {
    in: #loaded_content
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #profile_section: Card {
    in: #loaded_content
    size: w:fill h:hug
    pad: md
    gap: sm
    children {
      #profile_header: HStack {
        align: main:space_between cross:center
        children {
          #section_title: Txt {
            text: copy.admin.user.detail.title
            size: md
          }
          #user_status_badge: Badge {
            text: $status_label
            size: xxs
            pad: xxs
            color: $status_color
          }
        }
      }

      #display_name_field: VStack {
        gap: xxs
        children {
          #display_name_label: Txt { text: copy.user.detail.display_name; size: xs }
          #display_name_value: Txt { text: $display_name? || "—"; size: md }
        }
      }

      #phone_field: VStack {
        gap: xxs
        visible_when: $phone.exists
        children {
          #phone_label: Txt { text: copy.user.detail.phone; size: xs }
          #phone_value_row: HStack {
            align: main:start cross:center
            gap: sm
            children {
              #phone_value: Txt { text: $phone; size: md }
              #phone_verified_badge: Badge {
                text: $phone_verified ? copy.user.detail.verified : copy.user.detail.unverified
                size: xxs
                pad: xxs
                color: $phone_verified ? green : gray
              }
            }
          }
        }
      }

      #created_at_field: VStack {
        gap: xxs
        visible_when: $created_at.exists
        children {
          #created_at_label: Txt { text: copy.user.detail.created; size: xs }
          #created_at_value: Txt { text: formatDate($created_at); size: md }
        }
      }
    }
  }

  #permissions_section: Card {
    in: #loaded_content
    size: w:fill h:hug
    pad: md
    gap: sm
    children {
      #permissions_title: Txt {
        text: copy.user.detail.permissions
        size: md
      }

      #grants_loading: Spinner {
        visible_when: $grants_loading
        size: sm
        align: center
      }

      #grants_list: VStack {
        visible_when: !$grants_loading && $has_permissions
        gap: xs
        data: $grants
        item: #grant_row
      }

      #grant_row: HStack {
        repeat_for: $grants as $grant
        align: main:space_between cross:center
        size: w:fill h:hug
        pad: top:xs bottom:xs
        children {
          #grant_info: VStack {
            gap: xxs
            children {
              #grant_action: Txt { text: $grant.action_id; size: sm }
              #grant_resource: Txt {
                text: $grant.resource_type + ":" + $grant.resource_id
                size: xs
              }
            }
          }
          #grant_status_badge: Badge {
            text: $grant.grant_status_label
            size: xxs
            pad: xxs
            color: $grant.grant_status_color
          }
        }
      }

      #no_permissions: Txt {
        visible_when: !$grants_loading && !$has_permissions
        text: copy.user.detail.no_permissions
        size: sm
        align: center
      }
    }
  }

  #actions_section: VStack {
    in: #loaded_content
    gap: sm
    children {
      #grant_permission_btn: Btn {
        text: copy.user.detail.grant
        size: w:fill h:lg
        align: center
        on_tap: nav GrantPermission { principal_user_id: $user_id }
      }

      #view_effective_btn: Btn {
        text: copy.user.detail.effective
        size: w:fill h:lg
        align: center
        on_tap: nav EffectivePermissions { user_id: $user_id }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_indicator, hide all content
    allowed_actions: []
  }

  @loaded {
    trigger: api.success GetUserDetail AND grants loaded
    ui: show profile section, permissions section, action buttons
    allowed_actions: [tapGrantPermission, tapEffectivePermissions]
  }

  @error {
    trigger: api.failure GetUserDetail
    ui: show #error_banner
    allowed_actions: [retry]
  }
}

BUSINESS_RULES {
  BR-UD-01: User status cannot be changed via API. Status is displayed for reference only.
  BR-UD-02: Permission grants shown are filtered to ACTIVE only from GET /authorization/grants?principal_user_id=:id.
  BR-UD-03: No bulk operations on permissions from this screen.
  BR-UD-04: Self-view of own permissions uses identity.permission.read on User:self. Admin view uses identity.permission.read on System:authorization.
}

FLOW {
  on screen.view do loadUserDetail()

  on tap #grant_permission_btn do nav GrantPermission { principal_user_id: $user_id }

  on tap #view_effective_btn do nav EffectivePermissions { user_id: $user_id }
}

ACTIONS {
  loadUserDetail() {
    set @loading
    $is_loading := true

    user_response = await GET /users/:user_id

    match user_response.status:
      200 => {
        $cognito_sub := user_response.data.cognito_sub
        $display_name := user_response.data.display_name
        $phone := user_response.data.phone
        $phone_verified := user_response.data.phone_verified
        $user_status := user_response.data.status
        $created_at := user_response.data.created_at
      }
      else => {
        $error_msg := copy.common.error.generic
        $is_loading := false
        set @error
        return
      }

    $grants_loading := true

    grants_response = await GET /authorization/grants {
      params: {
        principal_user_id: $user_id,
        status: ACTIVE,
        limit: 50
      }
    }

    $grants_loading := false

    match grants_response.status:
      200 => {
        $grants := grants_response.data.grants
      }
      else => {
        # Grants loading failure is non-fatal; show empty permissions
      }

    $is_loading := false

    emit user_detail_viewed { user_id: $user_id, user_status: $user_status }
    set @loaded
  }
}

API {
  GetUserDetail {
    request: GET /users/:user_id
    headers: { Authorization: Bearer {token} }
    success 200: {
      user_id: ID; cognito_sub: String
      display_name?: String; phone?: String
      phone_verified: Boolean
      status: Enum(ACTIVE, SUSPENDED, DELETED)
      created_at: DateTime
    }
    errors: { 401: unauthorized; 403: permission_denied; 404: user_not_found }
    timeout_ms: 10000; retry: exponential_backoff(2)
  }

  GetUserGrants {
    request: GET /authorization/grants
    params: { principal_user_id: ID; status: Enum(ACTIVE); limit: Integer := 50 }
    headers: { Authorization: Bearer {token} }
    success 200: {
      grants: Array({
        policy_id: ID; action_id: String; resource_type: String
        resource_id: String; status: Enum(ACTIVE, REVOKED); created_at: DateTime
      })
    }
    errors: { 401: unauthorized; 403: permission_denied }
    timeout_ms: 10000; retry: exponential_backoff(2)
  }
}

NAVIGATION {
  on tap #grant_permission_btn -> GrantPermission {
    route: /admin/permissions/grant
    params: { principal_user_id: $user_id }
    presentation: push
  }

  on tap #view_effective_btn -> EffectivePermissions {
    route: /admin/users/:user_id/permissions
    params: { user_id: $user_id }
    presentation: push
  }

  back_behavior { default: previous_screen }
}

ANALYTICS {
  user_detail_viewed {
    trigger: screen.view
    props: { user_id: $user_id; user_status: $user_status }
  }
  user_detail_grant_tapped {
    trigger: tap #grant_permission_btn
    props: { user_id: $user_id }
  }
  user_detail_effective_tapped {
    trigger: tap #view_effective_btn
    props: { user_id: $user_id }
  }
}

A11Y {
  screen_title: copy.admin.user.detail.title

  focus_order: [
    #display_name_value, #phone_value,
    #grant_row (repeated), #grant_permission_btn, #view_effective_btn
  ]

  screen_reader {
    #user_status_badge: "User status: {status_label}"
    #phone_verified_badge: $phone_verified ? "Phone verified" : "Phone unverified"
    #grant_row: "Action {action_id} on {resource_type} {resource_id}, status {grant_status_label}"
    #no_permissions: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-UD-LOAD {
    when: GetUserDetail fails
    ui: show #error_banner
    recovery: retry or navigate back
  }

  ERR-UD-NOT-FOUND {
    when: GetUserDetail returns 404
    ui: show #error_banner with "User not found"
    recovery: navigate back
  }

  ERR-UD-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given permission admin navigates to User Detail
    Then spinner is shown while data loads

  AC-02:
    Given user detail loads successfully
    Then display_name, phone, phone_verified badge, user status badge, and created_at are shown

  AC-03:
    Given user has ACTIVE permission grants
    Then flat list shows each grant's action_id, resource_type, and resource_id

  AC-04:
    Given user has no ACTIVE permission grants
    Then "No active permissions" message is shown

  AC-05:
    Given user detail loaded
    When user taps "Grant Permission"
    Then navigates to GrantPermission with principal_user_id

  AC-06:
    Given user detail loaded
    When user taps "View Effective Permissions"
    Then navigates to EffectivePermissions with user_id

  AC-07:
    Given user status is SUSPENDED
    Then status badge shows red "Suspended"

  AC-08:
    Given user status is ACTIVE
    Then status badge shows green "Active"
}
