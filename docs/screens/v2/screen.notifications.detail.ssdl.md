// @import shared.layout.ssdl.md#DefaultShell
// @import shared.copy-keys.ssdl.md

SCREEN NotificationDetail v1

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
  Show full notification payload for a single notification. Mark read is already
  handled in NotificationsInbox (optimistic). Display only.
  Payload is redacted — no PII, no delivery address, no phone numbers.
}

ROUTE {
  path: /notifications/:notification_id
  type: screen
  auth: required
  params: {
    notification!: Notification   // passed from NotificationsInbox
  }
}

ACTORS {
  primary: Any authenticated user
  systems: [AnalyticsService]
}

MODEL {
  $notification!: Notification
  $payload_title ==> $notification.payload.title ?? "Notification"
  $payload_body ==> $notification.payload.body ?? ""
  $payload_action_url? ==> $notification.payload.action_url  // optional deep link
}

DATA {
  source: local
  read:
    - route_param: notification
  write:
    - analytics: notification detail viewed
}

COPY {
  notif_detail.title: "Notification"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#content] }

  #content: Scroll { in: #screen size: w:fill h:fill pad: lg children: [#notif_header, #notif_body, #action_section] }

  #notif_header: VStack { in: #content gap: xs children: [#notif_title, #notif_date] }
  #notif_title: Txt { in: #notif_header text: $payload_title style: heading_md }
  #notif_date: Txt { in: #notif_header text: formatDate($notification.created_at) style: body_sm }

  #notif_body: Txt { in: #content pos: below(#notif_header, lg) text: $payload_body style: body_md size: w:fill h:wrap }

  #action_section: VStack {
    in: #content
    pos: below(#notif_body, lg)
    visible_when: $payload_action_url.exists
    children: [#action_btn]
  }
  #action_btn: Btn { in: #action_section text: "View Details" size: w:fill h:lg style: label_lg on_tap: nav $payload_action_url }
}

STATES {
  @loaded { trigger: screen.view }
}

LIFECYCLE {
  on screen.first_appear do emit notification_detail_viewed { notification_id: $notification.id }
}

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Notification payload is redacted — no PII, no delivery address, no phone.
  BR-02: Mark read is already handled in NotificationsInbox on tap.
  BR-03: action_url (if present) is a deep link within the app — validate before following.
}

ACTIONS { /* display only */ }

FLOW {
  on screen.first_appear do emit notification_detail_viewed
  on tap #action_btn do nav $payload_action_url
}

API { /* no API calls */ }

NAVIGATION {
  back_behavior { default: previous_screen }
}

ANALYTICS {
  notification_detail_viewed { trigger: screen.view; props: { notification_id: $notification.id } }
  action_tapped { trigger: tap #action_btn; props: { notification_id: $notification.id } }
  privacy { never_send: [$notification.payload] }
}

A11Y {
  screen_title: "Notification"
  focus_order: [#notif_header, #notif_body, #action_btn]
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS { /* no API errors */ }

ACCEPTANCE {
  AC-01:
    Given NotificationDetail opened
    Then payload title and body displayed

  AC-02:
    Given notification has action_url
    Then View Details button shown

  AC-03:
    Given notification payload has no PII
    Then no names, phones, or addresses are displayed
