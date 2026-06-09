# screen.notifications.inbox.ssdl.md — Notifications Inbox Screen
#
# IN_APP notifications inbox for any authenticated user.
# Paginated newest-first, cursor-based. FCM silent push triggers refresh.
# Re-uses empty-state component and copy keys.

SCREEN NotificationsInbox v1

META {
  feature: Notifications
  owner: Platform Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display IN_APP notifications for the authenticated user. Notifications are paginated newest-first via cursor. Each card shows a payload summary, relative timestamp, and read/unread indicator. Tapping a notification marks it as read optimistically and navigates to detail. FCM silent push triggers a background refresh. A badge count on the tab bar icon reflects unread count.
}

SCOPE {
  in:
    - Paginated list of IN_APP notifications (newest-first, cursor)
    - Each card: notification payload summary, time_ago, read/unread indicator (bold/dot)
    - Tap: optimistic mark-as-read + navigate to Notification Detail
    - FCM silent push triggers background refresh
    - Tab bar badge count for unread notifications
    - Empty state: "No notifications yet."

  out:
    - SMS notifications (not exposed via API)
    - Push notification content display (FCM push triggers silent refresh only)
    - Creating or sending notifications
    - Notification preferences/settings
}

ROUTE {
  path: /notifications
  type: tab
  auth: required
  params: {}
}

uses: shared.copy-keys.ssdl.md
uses: components.empty-state.ssdl.md
uses: layout.default

MODEL {
  $notifications: Array(Notification) := []
  $cursor?: String
  $has_next_page: Boolean := false
  $is_loading_more: Boolean := false
  $error_msg?: String
  $unread_count: Integer := 0
  $is_refreshing: Boolean := false

  $time_ago(created_at): String ==> relativeTime(created_at)
}

STRUCT Notification {
  $id: ID
  $payload_summary: String
  $payload_type: String
  $is_read: Boolean
  $created_at: DateTime
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: xs
    children {
      #title: Txt {
        text: copy.notifications.title
        size: lg
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: none

    children {
      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #notifications_list: List {
        in: #body
        data: $notifications
        behavior: [preserve_scroll_position, pull_to_refresh]
        on_refresh: refreshInbox()
        on_scroll_end: loadNextPage() when $has_next_page && !$is_loading_more

        item: #notification_card
      }

      #empty_state: EmptyState {
        in: #body
        visible_when: $notifications.empty && !@loading
        $empty_title: copy.notifications.empty
      }

      #loading_more: Spinner {
        in: #body
        size: sm
        align: center
        visible_when: $is_loading_more
      }
    }
  }

  #loading_skeleton: Skeleton {
    in: #screen
    layer: z:overlay
    visible_when: @loading && !$is_loading_more
  }
}

# Notification card — defined at screen level so List can repeat it

#notification_card: ListItem {
  pad: top:sm bottom:sm left:none right:none
  on_tap: openNotification($notification)
  children: [#notification_card_content]
}

#notification_card_content: HStack {
  align: main:start cross:center
  gap: md
  pad: sm

  children {
    #unread_dot: Badge {
      size: xxs
      visible_when: !$notification.is_read
      color: accent
    }

    #notification_text_stack: VStack {
      gap: xxs
      align: start

      children {
        #notification_summary: Txt {
          text: $notification.payload_summary
          size: sm
          style: !$notification.is_read ? bold : normal
        }

        #notification_time: Txt {
          text: $time_ago($notification.created_at)
          size: xs
        }
      }
    }

    #spacer_card: Spacer

    #unread_indicator: Icon {
      icon: "circle"
      size: xxs
      color: accent
      visible_when: !$notification.is_read
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton
    allowed_actions: []
  }

  @populated {
    trigger: api.success with notifications
    ui: show #notifications_list, hide #loading_skeleton, hide #empty_state
    allowed_actions: [tapNotification, scroll, pullToRefresh]
  }

  @empty {
    trigger: api.success with no notifications
    ui: show #empty_state, hide #notifications_list, hide #loading_skeleton
    allowed_actions: [pullToRefresh]
  }

  @error {
    trigger: api.failure on first page
    ui: show #error_banner, hide #notifications_list, hide #loading_skeleton
    allowed_actions: [retry, pullToRefresh]
  }

  @loading_more {
    trigger: loadNextPage.started
    ui: show #loading_more spinner
    allowed_actions: []
  }

  @refreshing {
    trigger: pull_to_refresh started
    ui: show pull-to-refresh indicator
    allowed_actions: []
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load first page newest-first via cursor pagination
  BR-02: FCM silent push triggers background fetch of new notifications; badge count updated
  BR-03: when tap notification => optimistically mark as read locally, POST /notifications/:id/read, nav to detail
  BR-04: when async read API fails => revert optimistic read status
  BR-05: unread notifications display bold text and accent-coloured dot indicator
  BR-06: tab bar badge shows unread count from latest API response
  BR-07: pull-to-refresh reloads the first page and resets cursor
}

ACTIONS {
  loadNotifications() {
    set @loading

    response = await NotificationAPI.getMyNotifications({
      limit: 20
    })

    match response.status:
      200 => handleFirstPage(response)
      else => handleLoadError(response)
  }

  handleFirstPage(response) {
    $notifications := response.body.notifications
    $cursor := response.body.next_cursor?
    $has_next_page := response.body.has_next_page
    $unread_count := response.body.unread_count

    updateTabBarBadge($unread_count)

    if $notifications.empty:
      set @empty
    else:
      set @populated
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_more:
      return

    $is_loading_more := true
    set @loading_more

    response = await NotificationAPI.getMyNotifications({
      cursor: $cursor,
      limit: 20
    })

    $is_loading_more := false

    match response.status:
      200 => {
        append response.body.notifications into $notifications
        $cursor := response.body.next_cursor?
        $has_next_page := response.body.has_next_page
        $unread_count := response.body.unread_count
        updateTabBarBadge($unread_count)
        set @populated
      }
      else => handleLoadMoreError()
  }

  refreshInbox() {
    $is_refreshing := true
    set @refreshing

    response = await NotificationAPI.getMyNotifications({
      limit: 20
    })

    $is_refreshing := false

    match response.status:
      200 => handleFirstPage(response)
      else => {
        $error_msg := copy.common.error.generic
        set @populated
      }
  }

  openNotification(notification) {
    if !notification.is_read:
      markAsReadOptimistic(notification)

    emit notification_tapped {
      notification_id: notification.id,
      payload_type: notification.payload_type
    }

    nav NotificationDetail {
      route: /notifications/:notification_id
      params: { notification_id: notification.id }
    }
  }

  markAsReadOptimistic(notification) {
    notification.is_read := true
    $unread_count := max(0, $unread_count - 1)
    updateTabBarBadge($unread_count)

    response = await NotificationAPI.markAsRead({
      notification_id: notification.id
    })

    match response.status:
      200 => {
        // optimistic update confirmed
      }
      else => {
        notification.is_read := false
        $unread_count := $unread_count + 1
        updateTabBarBadge($unread_count)
      }
  }

  onFcmSilentPush() {
    // Background refresh triggered by FCM silent push
    refreshInbox()
    updateTabBarBadgeFromServer()
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }

  handleLoadMoreError() {
    show Toast "Failed to load notifications." duration: 3s
    set @populated
  }
}

FLOW {
  on screen.view do loadNotifications()
  on fcm.silent_push do onFcmSilentPush()
  on pull_to_refresh #notifications_list do refreshInbox()
  on scroll.near_end #notifications_list when $has_next_page && !$is_loading_more do loadNextPage()
  on tap #notification_card do openNotification($notification)
  on api.success first_page with notifications do set @populated
  on api.success first_page with no notifications do set @empty
  on api.failure first_page do set @error
}

API {
  NotificationAPI.getMyNotifications {
    request: GET /notifications/my

    params: {
      cursor?: String
      limit: Integer
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      notifications: [
        {
          id: ID
          payload_type: String
          payload_summary: String
          is_read: Boolean
          created_at: DateTime
        }
      ]
      unread_count: Integer
      next_cursor?: String
      has_next_page: Boolean
    }

    errors: {
      401: unauthorized
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }

  NotificationAPI.markAsRead {
    request: POST /notifications/:notification_id/read

    params: {
      notification_id: ID
    }

    headers: {
      Authorization: Bearer <token>
      Idempotency-Key: <uuid>
    }

    success 200: {
      id: ID
      is_read: true
    }

    errors: {
      401: unauthorized
      404: not_found
      500: server_error
    }

    timeout_ms: 5000
    retry: none
    auth: Bearer
  }
}

NAVIGATION {
  on tap #notification_card -> NotificationDetail {
    route: /notifications/:notification_id
    params: { notification_id: $notification.id }
    presentation: push
  }

  back_behavior: previous_screen
}

ANALYTICS {
  notifications_inbox_viewed {
    trigger: screen.view
    props: {
      unread_count: $unread_count
    }
  }

  notification_tapped {
    trigger: tap #notification_card
    props: {
      notification_id: notification.id
      payload_type: notification.payload_type
      was_unread: !notification.is_read_before_tap
    }
  }

  notification_mark_read {
    trigger: markAsReadOptimistic
    props: {
      notification_id: notification.id
    }
  }

  notifications_refresh {
    trigger: pull_to_refresh or fcm.silent_push
  }
}

ANALYTICS_PRIVACY {
  never_send: [payload_summary]
  notification_id: allowed
}

A11Y {
  screen_title: "Notifications"

  focus_order: [
    #notifications_list
  ]

  screen_reader {
    #title: "Notifications"
    #notification_card: "{payload_summary}, {time_ago}, {is_read ? read : unread}"
    #unread_dot: "Unread notification"
    #empty_state: "No notifications yet"
    #loading_more: "Loading more notifications"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-NETWORK {
    when: network unavailable on first page
    ui: show #error_banner with copy.common.error.network
    recovery: pull-to-refresh or retry after network returns
  }

  ERR-SERVER {
    when: NotificationAPI returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }

  ERR-MARK-READ {
    when: NotificationAPI.markAsRead fails
    ui: revert optimistic read status silently
    recovery: retry on next tap
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /notifications
    Then loading skeleton is visible

  AC-02:
    Given NotificationAPI.getMyNotifications returns notifications
    Then list shows cards with payload_summary, time_ago, and read/unread indicator

  AC-03:
    Given notification is unread
    Then card text is bold and accent-coloured dot indicator is visible

  AC-04:
    Given notification is read
    Then card text is normal weight and no dot indicator

  AC-05:
    Given no notifications
    Then empty state "No notifications yet" is shown

  AC-06:
    Given user taps an unread notification
    Then notification is optimistically marked as read
    And user navigates to NotificationDetail

  AC-07:
    Given FCM silent push received
    Then notifications are refreshed in background
    And badge count updates

  AC-08:
    Given pull-to-refresh gesture
    Then first page is reloaded and cursor resets

  AC-09:
    Given $has_next_page is true
    When user scrolls to end of list
    Then next page is loaded and appended
}
