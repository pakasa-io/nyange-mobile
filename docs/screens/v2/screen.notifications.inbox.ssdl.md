// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN NotificationsInbox v1

META {
  feature: Notifications
  owner: Platform Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  All authenticated users view their IN_APP notification inbox. Tapping marks as read
  and opens NotificationDetail. Badge count updates on FCM silent push and app foreground.
}

SCOPE {
  in:
    - Paginated IN_APP notifications (GET /v1/notifications/my)
    - Unread indicator (read_at is null)
    - Mark read on tap (POST /v1/notifications/:id/read) — optimistic update
    - Refresh on FCM silent push

  out:
    - SMS notifications (not exposed via API)
    - Bulk mark all read (post-MVP)
    - Delete notifications (not in MVP)
}

ROUTE {
  path: /notifications
  type: screen
  auth: required
  params: {}
  deep_links: ["/notifications/my"]
}

ACTORS {
  primary: Any authenticated user
  systems: [NotificationsAPI, AnalyticsService]
}

MODEL {
  $notifications: Array(Notification) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
  $unread_count ==> $notifications.filter(n => n.read_at == null).count
}

DATA {
  source: remote
  read:
    - remote: GET /v1/notifications/my
        cache: none
  write:
    - analytics: inbox viewed
}

COPY {
  notifications.title: "Notifications"
  notifications.empty: "No notifications yet."
  notifications.unread_dot: "Unread"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #notif_list, #overlay] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.notifications.title style: heading_lg }

  #notif_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $notifications item: #notif_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #notif_row: ListItem {
    repeat_for: $notifications as $n
    children: [#n_dot, #n_payload, #n_date]
    on_tap: { markRead($n); nav NotificationDetail { notification: $n } }
  }

  #n_dot: Icon {
    in: #notif_row
    size: xxs
    visible_when: $n.read_at == null
    pos: inside(#notif_row, top.left)
    a11y: copy.notifications.unread_dot
  }

  #n_payload: Txt {
    in: #notif_row
    text: $n.payload.title ?? "Notification"
    style: $n.read_at == null ? body_lg : body_md
    size: w:fill h:wrap
  }

  #n_date: Txt { in: #notif_row text: formatRelativeTime($n.created_at) style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.notifications.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $notifications.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $notifications.not_empty }
  @empty { trigger: refreshList.succeeded when $notifications.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $notifications.not_empty -> @loaded
  @loading + api.success when $notifications.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
  @empty + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
  on fcm.silent_push do refreshList()
}

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Only IN_APP channel notifications shown. SMS rows not exposed via API.
  BR-02: Mark read is optimistic — update read_at locally, rollback on 404.
  BR-03: Notification delivery never affects order, fulfillment, inventory, or cash state.
  BR-04: Badge count updated on app.foreground and FCM push.
  BR-05: Payload is redacted — no PII, no delivery address, no phone numbers.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await NotificationsAPI.getNotifications({ limit: 50 })
    match response.status:
      200 => {
        $notifications := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $notifications.empty ? @empty : @loaded
        emit inbox_viewed { unread_count: $unread_count }
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await NotificationsAPI.getNotifications({ limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $notifications := $notifications.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }

  markRead(notification: Notification) {
    // Optimistic update
    notification.read_at := now()
    resolveIdempotencyKey("mark_read_" + notification.id)
    response = await NotificationsAPI.markRead(notification.id, { idempotency_key: $idempotency_key })
    if response.status == 404:
      // Rollback — SMS-only or other-user notification
      notification.read_at := null
    // Other errors: leave optimistic update (non-critical)
  }
}

FLOW {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
  on fcm.silent_push do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #notif_row do { markRead($n); nav NotificationDetail { notification: $n } }
}

API {
  NotificationsAPI.getNotifications {
    request: GET /v1/notifications/my
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [Notification], next_cursor: String|null } }
    errors: {
      401: session_expired  // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  NotificationsAPI.markRead {
    request: POST /v1/notifications/:notification_id/read
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired  // handled: globally
      404: not_found        // handled: rollback optimistic update
      500: server_error     // handled: silently (non-critical)
    }
    timeout_ms: 5000
    retry: once
  }
}

NAVIGATION {
  on notif_row.tap -> NotificationDetail { params: { notification: $n } }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  inbox_viewed { trigger: screen.view; props: { unread_count: $unread_count } }
  notification_tapped { trigger: tap #notif_row; props: { notification_id: $n.id, was_unread: $n.read_at == null } }
  privacy { never_send: [$n.payload] }
}

A11Y {
  screen_title: "Notifications"
  focus_order: [#notif_list]
  screen_reader {
    #notif_row: $n.read_at == null ? "Unread notification: {title}, {time}" : "Notification: {title}, {time}"
    #n_dot: "Unread"
  }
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
    Given user has notifications
    Then unread notifications have visual indicator and bold text

  AC-02:
    Given user taps a notification
    Then it is marked as read optimistically and NotificationDetail opens

  AC-03:
    Given FCM silent push received
    Then inbox refreshes without user action

  AC-04:
    Given mark_read returns 404
    Then optimistic read_at is rolled back

  AC-05:
    Given no notifications
    Then empty state shown
