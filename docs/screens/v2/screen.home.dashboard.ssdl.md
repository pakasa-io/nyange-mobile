// @import shared.layout.ssdl.md#DefaultShell
// @import shared.layout.ssdl.md#TabShell.*
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.models.ssdl.md#user_profile
// @import shared.copy-keys.ssdl.md

SCREEN HomeDashboard v1

META {
  feature: Home / Dashboard
  owner: Platform Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Role-contextual home screen. Reads the authenticated user's effective permissions to
  determine which tab shell to render and which summary tiles to surface. Also handles
  FCM device token registration and push notification refresh on foreground.
}

SCOPE {
  in:
    - Role-detection via effective permissions (no role field)
    - Tab shell selection and rendering
    - Summary tiles for primary actor workflows
    - FCM token registration on first_appear and onNewToken
    - Badge count refresh on app.foreground

  out:
    - Per-screen business logic (delegated to each tab's stack)
    - Admin-only operations (separate tab routes)
}

ROUTE {
  path: /home
  type: tab
  auth: required
  params: {}
  restore_behavior: reload
}

ACTORS {
  primary: Any authenticated user
  systems: [PermissionsAPI, NotificationsAPI, FCMService, AnalyticsService]
}

ENTRY {
  - from: OTPVerify
    when: auth.success (replace_stack)

  - from: DeepLink
    when: deep link resolves to /home
}

EXIT {
  - to: tab stack screens
    when: user taps a tab or tile
}

MODEL {
  $user_id!: ID
  $display_name?: String
  $effective_permissions: Array(EffectivePermission) := []
  $unread_notification_count: Integer := 0
  $error_msg?: String
  $is_loading: Boolean := false
  $fcm_token?: String

  // Permission-derived capability flags (never trust client — server enforces Cedar)
  $is_outlet_operator   ==> hasPermission("orders.pool.read")
  $is_delivery_agent    ==> hasPermission("fulfillment.ready.read")
  $is_cash_supervisor   ==> hasPermission("cash.report.accept")
  $is_catalog_admin     ==> hasPermission("catalog.product.create")
  $is_outlet_admin      ==> hasPermission("outlets.create")
  $is_permission_admin  ==> hasPermission("identity.permission.grant")
  $is_customer_only     ==> !$is_outlet_operator && !$is_delivery_agent && !$is_cash_supervisor
                            && !$is_catalog_admin && !$is_outlet_admin && !$is_permission_admin

  // Active tab shell selection
  $tab_shell ==> resolveTabShell($effective_permissions)
}

DATA {
  source: remote
  read:
    - remote: GET /v1/me
        cache: stale_while_revalidate ttl:300
    - remote: GET /v1/authorization/effective-permissions
        cache: stale_while_revalidate ttl:60
    - remote: GET /v1/notifications/my?limit=1
        cache: none  // badge count always fresh
  write:
    - local: $effective_permissions (session cache)
    - local: $fcm_token (secure storage)
    - analytics: screen view
}

COPY {
  dashboard.greeting: "Hello, {name}"
  dashboard.greeting_fallback: "Welcome"
  dashboard.pending_orders: "Pending Orders"
  dashboard.task_queue: "Task Queue"
  dashboard.inventory: "Inventory"
  dashboard.cash: "Cash"
  dashboard.notifications: "Notifications"
  dashboard.my_orders: "My Orders"
  dashboard.catalog: "Catalog"
  dashboard.manage_outlets: "Manage Outlets"
  dashboard.manage_catalog: "Manage Catalog"
  dashboard.manage_users: "Manage Users"
  dashboard.error.permissions_load: "Could not load your permissions. Please try again."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#tab_bar, #content]
  }

  // Tab bar — rendered by $tab_shell selection
  #tab_bar: Tabs {
    in: #screen
    pos: sticky(bottom.safe)
    data: $tab_shell.tabs
    badge_count_tab: notifications = $unread_notification_count
    size: w:fill h:hug
  }

  #content: VStack {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    children: [#greeting_header, #tiles_grid, #error_section, #skeleton_tiles]
  }

  #greeting_header: VStack {
    in: #content
    pos: top
    pad: lg
    gap: xs
    children: [#greeting_text, #subtitle_text]
  }

  #greeting_text: Txt {
    in: #greeting_header
    text: copy.dashboard.greeting { name: $display_name ?? "User" }
    style: heading_lg
    visible_when: $display_name.exists
  }

  #subtitle_text: Txt {
    in: #greeting_header
    text: copy.dashboard.greeting_fallback
    style: heading_lg
    visible_when: !$display_name.exists
  }

  #tiles_grid: Grid {
    in: #content
    pos: below(#greeting_header, md)
    pad: lg
    gap: md
    columns: 2
    data: $dashboard_tiles
    item: #tile_card
    visible_when: !@loading && !@error
  }

  #tile_card: Card {
    repeat_for: $dashboard_tiles as $tile
    size: w:fill h:hug
    pad: md
    gap: sm
    children: [#tile_icon, #tile_label, #tile_badge]
    on_tap: nav $tile.route
  }

  #tile_icon: Icon {
    in: #tile_card
    text: $tile.icon
    size: xl
  }

  #tile_label: Txt {
    in: #tile_card
    text: $tile.label
    style: label_md
  }

  #tile_badge: Badge {
    in: #tile_card
    text: $tile.badge_count
    visible_when: $tile.badge_count > 0
    pos: overlay(#tile_card, top.right)
  }

  #error_section: Banner {
    in: #content
    type: error
    text: $error_msg
    visible_when: @error
    a11y: announce_when_visible
    children: [#retry_btn]
  }

  #retry_btn: Btn {
    in: #error_section
    text: copy.common.action.retry
    size: w:hug h:sm
    on_tap: loadDashboard()
  }

  #skeleton_tiles: Grid {
    in: #content
    columns: 2
    gap: md
    pad: lg
    visible_when: @loading
    children: [#sk1, #sk2, #sk3, #sk4]
  }

  #sk1: Skeleton { size: w:fill h:xl animate: shimmer reduced_motion: pulse }
  #sk2: Skeleton { size: w:fill h:xl animate: shimmer reduced_motion: pulse }
  #sk3: Skeleton { size: w:fill h:xl animate: shimmer reduced_motion: pulse }
  #sk4: Skeleton { size: w:fill h:xl animate: shimmer reduced_motion: pulse }
}

STATES {
  @loading {
    trigger: screen.first_appear
    ui: show #skeleton_tiles, hide #tiles_grid
    allowed_actions: []
  }

  @loaded {
    trigger: loadDashboard.succeeded
    ui: show #tiles_grid, hide #skeleton_tiles
    allowed_actions: [tapTile, tapTab]
  }

  @error {
    trigger: loadDashboard.failed
    ui: show #error_section, hide #skeleton_tiles
    allowed_actions: [retry]
  }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @error + tap #retry_btn -> @loading
  @loaded + app.foreground -> @loaded  // silently refresh badge counts
}

LIFECYCLE {
  on screen.first_appear do {
    loadDashboard()
    registerFCMToken()
  }

  on screen.appear do {
    refreshNotificationBadge()
  }

  on app.foreground do {
    refreshNotificationBadge()
    registerFCMToken()  // handles onNewToken case
  }

  // FCM silent push handler — registered app-wide
  on fcm.silent_push do {
    refreshNotificationBadge()
  }
}

ANIMATION {
  screen {
    enter: fade_in(sm)
    exit: fade_out(xs)
    reduced_motion: instant
  }

  #tiles_grid {
    enter: fade_in(sm)
    reduced_motion: instant
  }
}

BUSINESS_RULES {
  BR-01: Tab shell selection is derived from Cedar effective permissions, never from a role field.
  BR-02: FCM token must be registered on screen.first_appear and on onNewToken callback.
  BR-03: FCM token is stored in iOS Keychain / Android Keystore, not in logs or analytics.
  BR-04: Notification badge count is refreshed on every screen.appear and app.foreground.
  BR-05: USER_NOT_ACTIVE (403) → clear session, redirect to PhoneEntry.
  BR-06: If effective permissions load fails, show retry. Do not render tabs from stale data.
  BR-07: Dashboard tiles are derived from permission flags — only show tiles for accessible features.
}

ACTIONS {
  loadDashboard() {
    set @loading
    $error_msg := null

    meResponse = await PermissionsAPI.getMe()
    if meResponse.status == 401:
      clearSession(); nav PhoneEntry { replace_stack: true }; return
    if meResponse.status == 403 USER_NOT_ACTIVE:
      clearSession(); nav PhoneEntry { replace_stack: true }; return

    permResponse = await PermissionsAPI.getEffectivePermissions()

    if meResponse.status == 200 && permResponse.status == 200:
      $user_id := meResponse.body.data.id
      $display_name := meResponse.body.data.display_name
      $effective_permissions := permResponse.body.data.items
      buildDashboardTiles()
      set @loaded
      emit dashboard_viewed { tab_shell: $tab_shell }
    else:
      $error_msg := copy.dashboard.error.permissions_load
      set @error
  }

  refreshNotificationBadge() {
    response = await NotificationsAPI.getNotifications({ limit: 1 })
    if response.status == 200:
      $unread_notification_count := response.body.data.unread_count ?? 0
  }

  registerFCMToken() {
    token = FCMService.getCurrentToken()
    if token.empty: return
    resolveIdempotencyKey("fcm_register_" + $user_id)
    await NotificationsAPI.registerDeviceToken({
      token: token,
      platform: device.platform,
      idempotency_key: $idempotency_key
    })
    // Silent; errors logged only
  }

  buildDashboardTiles() {
    $dashboard_tiles := []
    if $is_customer_only:
      $dashboard_tiles += [catalog_tile, my_orders_tile, notifications_tile]
    if $is_outlet_operator:
      $dashboard_tiles += [pending_orders_tile, claimed_orders_tile, inventory_tile, cash_tile]
    if $is_delivery_agent:
      $dashboard_tiles += [task_queue_tile, my_tasks_tile, cash_reports_tile]
    if $is_cash_supervisor:
      $dashboard_tiles += [cash_reports_tile, ledger_tile]
    if $is_catalog_admin:
      $dashboard_tiles += [manage_catalog_tile]
    if $is_outlet_admin:
      $dashboard_tiles += [manage_outlets_tile]
    if $is_permission_admin:
      $dashboard_tiles += [manage_users_tile]
  }
}

FLOW {
  on screen.first_appear do { loadDashboard(); registerFCMToken() }
  on screen.appear do refreshNotificationBadge()
  on app.foreground do { refreshNotificationBadge(); registerFCMToken() }
  on fcm.silent_push do refreshNotificationBadge()
  on tap #retry_btn do loadDashboard()
  on api.failure PermissionsAPI.getMe when response.status == 401 do clearSessionAndRedirect()
}

API {
  PermissionsAPI.getMe {
    request: GET /v1/me
    auth: bearer
    cache: stale_while_revalidate ttl:300
    success 200: {
      id: ID, display_name: String|null, primary_phone_e164: String|null,
      phone_verified: Boolean, status: String, version: Integer
    }
    errors: {
      401: session_expired     // handled: globally — clear session, nav PhoneEntry
      403: user_not_active     // handled: globally — clear session, nav PhoneEntry
      500: server_error        // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
  }

  PermissionsAPI.getEffectivePermissions {
    request: GET /v1/authorization/effective-permissions
    auth: bearer
    cache: stale_while_revalidate ttl:60
    params: { principal_user_id: $user_id }
    success 200: {
      data: { items: [EffectivePermission], next_cursor: String|null }
    }
    errors: {
      401: session_expired  // handled: globally
      403: denied           // handled: ERR-403
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
  }

  NotificationsAPI.getNotifications {
    request: GET /v1/notifications/my
    auth: bearer
    params: { limit: 1 }
    success 200: {
      data: { items: [Notification], next_cursor: String|null }
    }
    errors: {
      401: session_expired  // handled: globally
      500: server_error     // handled: silently
    }
    timeout_ms: 5000
    retry: none
    cache: none
  }

  NotificationsAPI.registerDeviceToken {
    request: POST /v1/notifications/device-tokens
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { token: String, platform: "android"|"ios" }
    success 200: {}
    errors: {
      400: invalid_token  // handled: silently
      401: auth_required  // handled: globally
    }
    timeout_ms: 5000
    retry: once
  }
}

NAVIGATION {
  on tile.tap -> $tile.route { presentation: tab_switch }

  back_behavior {
    default: exit_app  // Home is the root screen post-auth
  }
}

ANALYTICS {
  dashboard_viewed {
    trigger: screen.first_appear
    props: {
      tab_shell: $tab_shell
      permission_count: $effective_permissions.count
    }
  }

  tile_tapped {
    trigger: tap #tile_card
    props: { tile_id: $tile.id }
  }

  privacy {
    never_send: [$fcm_token]
    user_id: allowed_after_auth
  }
}

A11Y {
  screen_title: "Dashboard"
  focus_order: [#greeting_text, #tiles_grid, #tab_bar]
  screen_reader {
    #tile_badge: "{count} pending items"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-403 {
    when: effective permissions returns 403
    ui: show #error_section with "Access denied"
    recovery: contact administrator
  }

  ERR-500 {
    when: any API returns 5xx
    ui: show #error_section with copy.dashboard.error.permissions_load
    recovery: user taps Retry
  }
}

ACCEPTANCE {
  AC-01:
    Given authenticated user opens Home
    Then their profile and permissions are loaded
    And the correct tab shell is rendered

  AC-02:
    Given user has outlet operator permissions
    Then Pending Orders and Inventory tiles are visible
    And Customer catalog/orders tiles are not shown

  AC-03:
    Given dashboard loads successfully
    Then FCM token is registered via POST /notifications/device-tokens

  AC-04:
    Given app returns from background
    Then notification badge count is refreshed

  AC-05:
    Given permissions API fails
    Then retry button is shown, no tabs are rendered from stale data

  AC-06:
    Given USER_NOT_ACTIVE (403)
    Then session is cleared and user is redirected to PhoneEntry

  AC-07:
    Given FCM silent push received
    Then notification badge count updates without user action
}
