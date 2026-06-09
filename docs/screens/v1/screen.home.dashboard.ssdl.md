# screen.home.dashboard.ssdl.md — Home Dashboard Screen
#
# Post-authentication landing screen with role-contextual action tiles.
# Serves as the tab shell host. Tile visibility derived from Cedar permissions.

SCREEN HomeDashboard v1

META {
  feature: Home / Dashboard
  owner: Core Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Provide the post-authentication landing screen. Display user greeting and contextual action tiles that adapt to the user's effective permissions (Cedar policy-based). Serve as the host for the bottom tab navigation shell.
}

SCOPE {
  in:
    - User greeting with display name
    - Role-contextual action tiles (catalog, orders, tasks, inventory, cash, reports, etc.)
    - Tile visibility derived from effective permissions
    - Loading state with skeleton cards
    - Error state with retry
    - Tab shell integration

  out:
    - Inline data tables or lists (delegated to child screens)
    - Role selection or switching
    - Onboarding wizard
}

ROUTE {
  path: /home
  type: screen
  auth: required
}

uses: shared.copy-keys.ssdl.md
uses: components.skeleton-loader.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.tab-shell.ssdl.md

MODEL {
  $user_greeting: String := ""
  $user_display_name?: String
  $user_phone?: String
  $user_status?: String

  $effective_permissions: Array(PermissionGrant)

  $is_customer ==> $effective_permissions.contains("orders.create")
  $is_outlet_operator ==> $effective_permissions.contains("orders.pool.read") or $effective_permissions.contains("orders.claim")
  $is_delivery_agent ==> $effective_permissions.contains("fulfillment.task.assign") or $effective_permissions.contains("fulfillment.task.pickup")
  $is_cash_supervisor ==> $effective_permissions.contains("cash.report.accept")
  $is_catalog_admin ==> $effective_permissions.contains("catalog.product.create")
  $is_outlet_admin ==> $effective_permissions.contains("outlets.create")
  $is_permission_admin ==> $effective_permissions.contains("identity.permission.grant")

  $is_loading: Boolean := true
  $has_error: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote

  read:
    - remote: GET /me
    - remote: GET /authorization/effective-permissions
    - remote: GET /notifications/my (for unread badge count)

  write:
    - analytics: dashboard_viewed event
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware

    children {
      #dashboard_content: Scroll {
        in: #screen
        pos: safe.top
        size: w:fill h:fill
        pad: lg
        behavior: [pull_to_refresh, preserve_scroll_position]

        children {
          #header: VStack {
            pos: top
            align: start
            gap: xs

            children {
              #greeting: Txt {
                text: $user_greeting
                size: xl
                align: start
              }

              #phone_display: Txt {
                text: $user_phone?
                size: sm
                visible_when: $user_phone.exists
              }
            }
          }

          #error_banner: Banner {
            pos: below(#header, md)
            size: w:fill h:hug
            visible_when: $has_error
            text: $error_msg?
            retry_action: retry: loadDashboard()
            retry_label: copy.common.retry
          }

          #loading_skeletons: VStack {
            pos: below(#header, xl)
            gap: md
            visible_when: $is_loading

            repeat_for: range(1, 6)

            children {
              #skeleton_card: Skeleton {
                size: w:fill h:xl
                type: card
              }
            }
          }

          #tiles_grid: Grid {
            pos: below(#header, xl)
            columns: 2
            gap: md
            visible_when: !$is_loading && !$has_error

            children {
              #tile_catalog: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_customer or $is_outlet_operator or $is_catalog_admin
                on_tap: nav Catalog

                children {
                  #tile_catalog_icon: Icon {
                    size: lg
                    icon: "storefront"
                    pos: parent.top.center
                  }

                  #tile_catalog_label: Txt {
                    text: copy.home.tile.catalog
                    size: sm
                    align: center
                    pos: below(#tile_catalog_icon, sm)
                  }
                }
              }

              #tile_my_orders: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_customer
                on_tap: nav MyOrders

                children {
                  #tile_my_orders_icon: Icon {
                    size: lg
                    icon: "receipt_long"
                    pos: parent.top.center
                  }

                  #tile_my_orders_label: Txt {
                    text: copy.home.tile.my_orders
                    size: sm
                    align: center
                    pos: below(#tile_my_orders_icon, sm)
                  }
                }
              }

              #tile_pending_pool: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_outlet_operator
                on_tap: nav PendingPool

                children {
                  #tile_pending_pool_icon: Icon {
                    size: lg
                    icon: "inbox"
                    pos: parent.top.center
                  }

                  #tile_pending_pool_label: Txt {
                    text: copy.home.tile.pending_pool
                    size: sm
                    align: center
                    pos: below(#tile_pending_pool_icon, sm)
                  }
                }
              }

              #tile_claimed_orders: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_outlet_operator
                on_tap: nav ClaimedOrders

                children {
                  #tile_claimed_orders_icon: Icon {
                    size: lg
                    icon: "assignment"
                    pos: parent.top.center
                  }

                  #tile_claimed_orders_label: Txt {
                    text: copy.home.tile.claimed_orders
                    size: sm
                    align: center
                    pos: below(#tile_claimed_orders_icon, sm)
                  }
                }
              }

              #tile_task_queue: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_outlet_operator or $is_delivery_agent
                on_tap: nav TaskQueue

                children {
                  #tile_task_queue_icon: Icon {
                    size: lg
                    icon: "local_shipping"
                    pos: parent.top.center
                  }

                  #tile_task_queue_label: Txt {
                    text: copy.home.tile.task_queue
                    size: sm
                    align: center
                    pos: below(#tile_task_queue_icon, sm)
                  }
                }
              }

              #tile_my_tasks: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_delivery_agent
                on_tap: nav MyTasks

                children {
                  #tile_my_tasks_icon: Icon {
                    size: lg
                    icon: "directions_bike"
                    pos: parent.top.center
                  }

                  #tile_my_tasks_label: Txt {
                    text: copy.home.tile.my_tasks
                    size: sm
                    align: center
                    pos: below(#tile_my_tasks_icon, sm)
                  }
                }
              }

              #tile_inventory: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_outlet_operator
                on_tap: nav Inventory

                children {
                  #tile_inventory_icon: Icon {
                    size: lg
                    icon: "inventory_2"
                    pos: parent.top.center
                  }

                  #tile_inventory_label: Txt {
                    text: copy.home.tile.inventory
                    size: sm
                    align: center
                    pos: below(#tile_inventory_icon, sm)
                  }
                }
              }

              #tile_cash: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_outlet_operator or $is_delivery_agent or $is_cash_supervisor
                on_tap: nav CashReceipts

                children {
                  #tile_cash_icon: Icon {
                    size: lg
                    icon: "payments"
                    pos: parent.top.center
                  }

                  #tile_cash_label: Txt {
                    text: copy.home.tile.cash
                    size: sm
                    align: center
                    pos: below(#tile_cash_icon, sm)
                  }
                }
              }

              #tile_reports: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_delivery_agent or $is_cash_supervisor
                on_tap: nav CashReports

                children {
                  #tile_reports_icon: Icon {
                    size: lg
                    icon: "assessment"
                    pos: parent.top.center
                  }

                  #tile_reports_label: Txt {
                    text: copy.home.tile.reports
                    size: sm
                    align: center
                    pos: below(#tile_reports_icon, sm)
                  }
                }
              }

              #tile_notifications: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: true
                on_tap: nav NotificationsInbox

                children {
                  #tile_notifications_icon: Icon {
                    size: lg
                    icon: "notifications"
                    pos: parent.top.center
                  }

                  #tile_notifications_label: Txt {
                    text: copy.home.tile.notifications
                    size: sm
                    align: center
                    pos: below(#tile_notifications_icon, sm)
                  }
                }
              }

              #tile_profile: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: true
                on_tap: nav MyProfile

                children {
                  #tile_profile_icon: Icon {
                    size: lg
                    icon: "person"
                    pos: parent.top.center
                  }

                  #tile_profile_label: Txt {
                    text: copy.home.tile.profile
                    size: sm
                    align: center
                    pos: below(#tile_profile_icon, sm)
                  }
                }
              }

              #tile_outlets: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_outlet_admin
                on_tap: nav OutletList

                children {
                  #tile_outlets_icon: Icon {
                    size: lg
                    icon: "store"
                    pos: parent.top.center
                  }

                  #tile_outlets_label: Txt {
                    text: "Outlets"
                    size: sm
                    align: center
                    pos: below(#tile_outlets_icon, sm)
                  }
                }
              }

              #tile_users: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_permission_admin
                on_tap: nav UserLookup

                children {
                  #tile_users_icon: Icon {
                    size: lg
                    icon: "group"
                    pos: parent.top.center
                  }

                  #tile_users_label: Txt {
                    text: "User Management"
                    size: sm
                    align: center
                    pos: below(#tile_users_icon, sm)
                  }
                }
              }

              #tile_catalog_admin: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_catalog_admin && !$is_customer
                on_tap: nav CatalogAdmin

                children {
                  #tile_catalog_admin_icon: Icon {
                    size: lg
                    icon: "category"
                    pos: parent.top.center
                  }

                  #tile_catalog_admin_label: Txt {
                    text: "Manage Catalog"
                    size: sm
                    align: center
                    pos: below(#tile_catalog_admin_icon, sm)
                  }
                }
              }

              #tile_permissions: Card {
                in: #tiles_grid
                size: w:fill h:xl
                pad: md
                visible_when: $is_permission_admin
                on_tap: nav PermissionGrants

                children {
                  #tile_permissions_icon: Icon {
                    size: lg
                    icon: "admin_panel_settings"
                    pos: parent.top.center
                  }

                  #tile_permissions_label: Txt {
                    text: "Permissions"
                    size: sm
                    align: center
                    pos: below(#tile_permissions_icon, sm)
                  }
                }
              }
            }
          }
        }
      }

      #tab_shell: Container {
        in: #screen
        pos: sticky(bottom.safe)
        uses: layout.tab-shell
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeletons, hide #tiles_grid, hide #error_banner
    allowed_actions: []
  }

  @populated {
    trigger: loadDashboard.success
    ui: hide #loading_skeletons, show #tiles_grid, hide #error_banner
    allowed_actions: [tapTile, pullToRefresh]
  }

  @error {
    trigger: loadDashboard.failed
    ui: hide #loading_skeletons, show #error_banner, hide #tiles_grid
    allowed_actions: [retry]
  }
}

STATE_TRANSITIONS {
  @loading + loadDashboard.success -> @populated
  @loading + loadDashboard.failure -> @error
  @error + tap #retry_btn -> @loading
  @populated + pull_to_refresh -> @loading
}

BUSINESS_RULES {
  BR-01: Tile visibility MUST be derived from $effective_permissions, never from hard-coded role checks
  BR-02: $user_greeting computes from $user_display_name or falls back to phone
  BR-03: If no tiles are visible (no active permissions), show error state
  BR-04: Pull-to-refresh triggers a fresh loadDashboard() call
  BR-05: The tab shell is always visible when @populated
}

ACTIONS {
  loadDashboard() {
    set @loading
    $is_loading := true
    $has_error := false
    $error_msg := null

    emit dashboard_viewed

    parallel:
      user_response = await ProfileAPI.getMe()
      perm_response = await AuthorizationAPI.getEffectivePermissions()

    match user_response.status:
      200 => handleUserSuccess(user_response.data)
      else => {
        $has_error := true
        $error_msg := copy.common.error.server
        set @error
        return
      }

    match perm_response.status:
      200 => handlePermSuccess(perm_response.data)
      else => {
        $has_error := true
        $error_msg := copy.common.error.server
        set @error
        return
      }

    $is_loading := false
    set @populated
  }

  handleUserSuccess(data) {
    $user_display_name := data.display_name
    $user_phone := data.phone
    $user_status := data.status

    if $user_display_name.exists:
      $user_greeting := "Hello, " + $user_display_name
    else:
      $user_greeting := copy.home.greeting + " " + $user_phone
  }

  handlePermSuccess(data) {
    $effective_permissions := data.permissions
    recompute $is_customer
    recompute $is_outlet_operator
    recompute $is_delivery_agent
    recompute $is_cash_supervisor
    recompute $is_catalog_admin
    recompute $is_outlet_admin
    recompute $is_permission_admin
  }
}

FLOW {
  on screen.view do loadDashboard()
  on pull_to_refresh #dashboard_content do loadDashboard()
  on tap #tile_catalog do nav Catalog
  on tap #tile_my_orders do nav MyOrders
  on tap #tile_pending_pool do nav PendingPool
  on tap #tile_claimed_orders do nav ClaimedOrders
  on tap #tile_task_queue do nav TaskQueue
  on tap #tile_my_tasks do nav MyTasks
  on tap #tile_inventory do nav Inventory
  on tap #tile_cash do nav CashReceipts
  on tap #tile_reports do nav CashReports
  on tap #tile_notifications do nav NotificationsInbox
  on tap #tile_profile do nav MyProfile
  on tap #tile_outlets do nav OutletList
  on tap #tile_users do nav UserLookup
  on tap #tile_catalog_admin do nav CatalogAdmin
  on tap #tile_permissions do nav PermissionGrants
}

API {
  ProfileAPI.getMe {
    request: GET /me

    success 200: {
      user_id: ID
      phone: Phone
      display_name?: String
      status: String
      created_at: DateTime
    }

    errors: {
      401: unauthorized
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: required
  }

  AuthorizationAPI.getEffectivePermissions {
    request: GET /authorization/effective-permissions

    success 200: {
      permissions: Array(PermissionGrant)
    }

    errors: {
      401: unauthorized
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: required
  }
}

NAVIGATION {
  on tap #tile_catalog -> Catalog { route: /catalog }
  on tap #tile_my_orders -> MyOrders { route: /orders/my }
  on tap #tile_pending_pool -> PendingPool { route: /orders/pool }
  on tap #tile_claimed_orders -> ClaimedOrders { route: /orders/claimed }
  on tap #tile_task_queue -> TaskQueue { route: /delivery/queue }
  on tap #tile_my_tasks -> MyTasks { route: /delivery/my-tasks }
  on tap #tile_inventory -> Inventory { route: /inventory }
  on tap #tile_cash -> CashReceipts { route: /cash/receipts }
  on tap #tile_reports -> CashReports { route: /cash/reports }
  on tap #tile_notifications -> NotificationsInbox { route: /notifications }
  on tap #tile_profile -> MyProfile { route: /profile }
  on tap #tile_outlets -> OutletList { route: /outlets }
  on tap #tile_users -> UserLookup { route: /admin/users }
  on tap #tile_catalog_admin -> CatalogAdmin { route: /admin/catalog }
  on tap #tile_permissions -> PermissionGrants { route: /admin/permissions }
}

ANALYTICS {
  dashboard_viewed {
    trigger: screen.view
    props: {
      is_customer: $is_customer
      is_outlet_operator: $is_outlet_operator
      is_delivery_agent: $is_delivery_agent
      is_cash_supervisor: $is_cash_supervisor
      is_admin: $is_permission_admin
      active_tiles_count: count(visible tiles)
    }
  }

  dashboard_load_failed {
    trigger: loadDashboard.failure
    props: {
      error_type: response.status
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token, refresh_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Home"

  focus_order: [
    tiles in natural reading order (left-to-right, top-to-bottom)
  ]

  screen_reader {
    #greeting: "$user_greeting"
    each tile: "Navigate to {tile_label}"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-401 {
    when: ProfileAPI.getMe or AuthorizationAPI.getEffectivePermissions returns 401
    ui: redirect to login
    recovery: user re-authenticates
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: pull-to-refresh to retry
  }

  ERR-SERVER {
    when: any API returns 5xx
    ui: show #error_banner with copy.common.error.server and retry button
    recovery: tap retry
  }

  ERR-NO-PERMISSIONS {
    when: no tiles are visible (empty permissions)
    ui: show #error_banner with "No actions available. Contact your administrator."
    recovery: user contacts support
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens Dashboard
    Then screen shows skeleton loading cards
    And GET /me and GET /authorization/effective-permissions are called

  AC-02:
    Given both APIs succeed
    Then user greeting is displayed
    And role-appropriate tiles are visible

  AC-03:
    Given user has customer permissions
    Then #tile_catalog and #tile_my_orders are visible
    And outlet-only tiles (#tile_pending_pool, #tile_inventory) are hidden

  AC-04:
    Given user has outlet operator permissions
    Then #tile_pending_pool, #tile_claimed_orders, and #tile_inventory are visible

  AC-05:
    Given user has delivery agent permissions
    Then #tile_task_queue and #tile_reports are visible

  AC-06:
    Given any API fails
    Then error banner is shown with retry action

  AC-07:
    Given user taps a tile
    Then navigation to the corresponding screen occurs

  AC-08:
    Given user pull-to-refreshes
    Then loadDashboard() is called again

  AC-09:
    Given user has no effective permissions
    Then error state is shown directing user to contact support
}
