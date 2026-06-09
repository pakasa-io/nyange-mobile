# screen.notifications.detail.ssdl.md — Notification Detail Screen
#
# Read-only view of a single notification with full payload (redacted — no PII, no delivery address).
# Re-uses copy keys.

SCREEN NotificationDetail v1

META {
  feature: Notifications
  owner: Platform Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display the full payload of a single notification. Payload is redacted server-side to exclude PII and delivery addresses. Simple read-only view with a back-to-inbox action.
}

SCOPE {
  in:
    - Display full notification payload (redacted — no PII, no delivery address)
    - Display timestamp and read status
    - Back to inbox navigation

  out:
    - Editing notification content
    - Notification action buttons (reply, archive, delete)
    - SMS content (not exposed via API)
    - Sensitive PII or delivery address data
}

ROUTE {
  path: /notifications/:notification_id
  type: screen
  auth: required
  params: {
    notification_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: layout.default

MODEL {
  $notification!: NotificationDetail
  $error_msg?: String
}

STRUCT NotificationDetail {
  $id: ID
  $payload_type: String
  $payload_summary: String
  $payload_body: String
  $is_read: Boolean
  $created_at: DateTime
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: sm
    children {
      #title: Txt {
        text: "Notification"
        size: lg
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md

    children {
      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #detail_card: Card {
        in: #body
        pad: lg
        children: [#detail_stack]
      }

      #detail_stack: VStack {
        in: #detail_card
        gap: md
        align: stretch

        children {
          #notification_type_badge: Badge {
            text: $notification.payload_type
            size: xxs
            pad: xxs
            color: mapPayloadTypeColor($notification.payload_type)
          }

          #notification_summary_text: Txt {
            text: $notification.payload_summary
            size: sm
          }

          #divider_1: Divider

          #notification_body_text: Txt {
            text: $notification.payload_body
            size: sm
          }

          #divider_2: Divider

          #timestamps_section: VStack {
            gap: sm
            children {
              #received_at_row: HStack {
                gap: sm
                align: main:space_between cross:center
                children {
                  #received_at_label: Txt {
                    text: "Received"
                    size: xs
                  }
                  #received_at_value: Txt {
                    text: formatDateTime($notification.created_at)
                    size: xs
                  }
                }
              }

              #read_status_row: HStack {
                gap: sm
                align: main:space_between cross:center
                children {
                  #read_status_label: Txt {
                    text: "Status"
                    size: xs
                  }
                  #read_status_value: Badge {
                    text: $notification.is_read ? "Read" : "Unread"
                    size: xxs
                    pad: xxs
                    color: $notification.is_read ? gray : accent
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  #loading_skeleton: Skeleton {
    in: #screen
    layer: z:overlay
    visible_when: @loading
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton
    allowed_actions: []
  }

  @populated {
    trigger: api.success
    ui: show #detail_card, hide #loading_skeleton
    allowed_actions: [navigateBack]
  }

  @error {
    trigger: api.failure
    ui: show #error_banner, hide #loading_skeleton, hide #detail_card
    allowed_actions: [retry, navigateBack]
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load notification detail from GET /notifications/:id
  BR-02: payload is server-redacted: no PII, no delivery addresses
  BR-03: notification.is_read is set server-side if navigated from inbox tap
  BR-04: when notification.is_read changes => update unread badge count on tab bar
}

ACTIONS {
  loadNotificationDetail(notification_id) {
    set @loading

    response = await NotificationAPI.getNotificationDetail({
      notification_id: notification_id
    })

    match response.status:
      200 => handleLoadSuccess(response)
      404 => handleNotFound()
      else => handleLoadError(response)
  }

  handleLoadSuccess(response) {
    $notification := response.body
    set @populated

    emit notification_detail_viewed {
      notification_id: $notification.id,
      payload_type: $notification.payload_type
    }
  }

  handleNotFound() {
    $error_msg := "Notification not found."
    set @error
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }
}

FLOW {
  on screen.view do loadNotificationDetail($notification_id)
  on api.success do set @populated
  on api.failure when response.status == 404 do {
    $error_msg := "Notification not found."
    set @error
  }
  on api.failure else do {
    $error_msg := copy.common.error.generic
    set @error
  }
}

API {
  NotificationAPI.getNotificationDetail {
    request: GET /notifications/:notification_id

    params: {
      notification_id: ID
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      id: ID
      payload_type: String
      payload_summary: String
      payload_body: String
      is_read: Boolean
      created_at: DateTime
    }

    errors: {
      401: unauthorized
      403: forbidden
      404: RESOURCE_NOT_FOUND
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }
}

NAVIGATION {
  back_behavior: previous_screen

  on back -> NotificationsInbox {
    route: /notifications
    presentation: pop
  }
}

ANALYTICS {
  notification_detail_viewed {
    trigger: @populated
    props: {
      notification_id: $notification.id
      payload_type: $notification.payload_type
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [payload_summary, payload_body]
  notification_id: allowed
}

A11Y {
  screen_title: "Notification Detail"

  focus_order: [
    #notification_summary_text,
    #notification_body_text
  ]

  screen_reader {
    #title: "Notification detail"
    #notification_summary_text: "Notification: {payload_summary}"
    #notification_body_text: "{payload_body}"
    #read_status_value: "{is_read ? Read : Unread}"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-NOT-FOUND {
    when: NotificationAPI.getNotificationDetail returns 404
    ui: show "Notification not found."
    recovery: navigate back to inbox
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: NotificationAPI returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /notifications/:notification_id
    Then loading skeleton is visible

  AC-02:
    Given NotificationAPI.getNotificationDetail returns 200
    Then payload_type badge, payload_summary, payload_body, timestamp, and read status are visible

  AC-03:
    Given notification is read
    Then read status badge shows "Read"

  AC-04:
    Given notification is unread
    Then read status badge shows "Unread"

  AC-05:
    Given NotificationAPI.getNotificationDetail returns 404
    Then user sees "Notification not found." error

  AC-06:
    Given user taps back
    Then user returns to NotificationsInbox
}
