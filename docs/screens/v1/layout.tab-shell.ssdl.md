# layout.tab-shell.ssdl.md — Bottom Tab Navigation Shell
#
# Shared layout for the main app shell with bottom tab navigation.
# Actor type determines which tabs are visible (derived from Cedar effective permissions).

LAYOUT TabShell v1

META {
  feature: Navigation
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Provide the bottom tab navigation shell that hosts all post-authentication screens. Tab visibility and order are determined by actor context (derived from effective permissions). Supports deep linking into nested stacks.
}

ROUTE {
  path: /home
  type: screen
  auth: required
}

MODEL {
  $active_tab: Enum(catalog, orders, pool, claimed, tasks, inventory, cash, reports, notifications, profile, outlets, users, catalog_admin) := catalog
  $unread_notification_count: Integer := 0
  $has_pending_orders: Boolean := false
  $has_ready_tasks: Boolean := false
  $is_customer: Boolean ==> $permissions.contains("orders.create")
  $is_outlet_operator: Boolean ==> $permissions.contains("orders.pool.read")
  $is_delivery_agent: Boolean ==> $permissions.contains("fulfillment.task.assign")
  $is_cash_supervisor: Boolean ==> $permissions.contains("cash.report.accept")
  $is_catalog_admin: Boolean ==> $permissions.contains("catalog.product.create")
  $is_outlet_admin: Boolean ==> $permissions.contains("outlets.create")
  $is_permission_admin: Boolean ==> $permissions.contains("identity.permission.grant")
}

UI {
  #tab_shell: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#tab_content, #tab_bar]
  }

  #tab_content: Container {
    in: #tab_shell
    size: w:fill h:fill
    pos: safe.top
  }

  #tab_bar: HStack {
    in: #tab_shell
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: top:sm bottom:safe
    layer: z:1
    align: main:space_around cross:center
    behavior: avoid_keyboard

    children {
      #tab_catalog: IconBtn "Catalog" {
        visible_when: $is_customer or $is_catalog_admin or $is_outlet_operator
        badge: ""  # empty unless catalog admin
        on_tap: set $active_tab := catalog
      }

      #tab_orders: IconBtn "Orders" {
        visible_when: $is_customer
        badge: $unread_badge
        on_tap: set $active_tab := orders
      }

      #tab_pool: IconBtn "Pending" {
        visible_when: $is_outlet_operator
        badge: $has_pending_orders ? "!" : ""
        on_tap: set $active_tab := pool
      }

      #tab_claimed: IconBtn "Claimed" {
        visible_when: $is_outlet_operator
        on_tap: set $active_tab := claimed
      }

      #tab_tasks: IconBtn "Tasks" {
        visible_when: $is_delivery_agent
        badge: $has_ready_tasks ? "!" : ""
        on_tap: set $active_tab := tasks
      }

      #tab_inventory: IconBtn "Stock" {
        visible_when: $is_outlet_operator
        on_tap: set $active_tab := inventory
      }

      #tab_cash: IconBtn "Cash" {
        visible_when: $is_outlet_operator or $is_cash_supervisor
        on_tap: set $active_tab := cash
      }

      #tab_reports: IconBtn "Reports" {
        visible_when: $is_delivery_agent or $is_cash_supervisor
        on_tap: set $active_tab := reports
      }

      #tab_notifications: IconBtn "Inbox" {
        visible_when: true
        badge: $unread_notification_count > 0 ? string($unread_notification_count) : ""
        on_tap: nav NotificationsInbox
      }

      #tab_profile: IconBtn "Profile" {
        visible_when: true
        on_tap: nav MyProfile
      }

      #tab_outlets: IconBtn "Outlets" {
        visible_when: $is_outlet_admin
        on_tap: set $active_tab := outlets
      }

      #tab_users: IconBtn "Users" {
        visible_when: $is_permission_admin
        on_tap: set $active_tab := users
      }

      #tab_catalog_admin: IconBtn "Catalog" {
        visible_when: $is_catalog_admin and !$is_customer
        on_tap: set $active_tab := catalog_admin
      }
    }
  }
}

NAVIGATION {
  on deep_link /orders/:order_id when $is_customer -> OrderDetailCustomer {
    route: /orders/:order_id
  }

  on deep_link /orders/:order_id when $is_outlet_operator -> ClaimedOrderDetail {
    route: /orders/:order_id
  }

  on deep_link /delivery/tasks/:task_id when $is_delivery_agent -> TaskDetail {
    route: /delivery/tasks/:task_id
  }

  on deep_link /notifications/my -> NotificationsInbox {
    route: /notifications
  }
}

DATA {
  source: remote

  read:
    - remote: GET /me
    - remote: GET /authorization/effective-permissions
    - remote: GET /notifications/my (for badge count)
}
