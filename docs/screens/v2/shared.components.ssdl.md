# Shared Component Definitions

> Reused across screens via `// @import shared.components.ssdl.md#<name>`

---

## SkeletonList

Placeholder for paginated list while data is loading.

```ssdl
// SkeletonList — use while @loading on list screens
#skeleton_list: VStack {
  gap: sm
  pad: md
  children: [#sk1, #sk2, #sk3, #sk4, #sk5]
}

// sk1..sk5 are identical Skeleton rows
#sk1: Skeleton {
  size: w:fill h:lg
  animate: shimmer
  reduced_motion: pulse
}
```

---

## EmptyState

Shown when a list has no items.

```ssdl
// EmptyState — use as empty_state: on List components
#empty_state: VStack {
  pos: parent.center
  align: center
  gap: md
  pad: xl
  children: [#empty_icon, #empty_title, #empty_body, #empty_action]
}

#empty_icon: Icon {
  in: #empty_state
  size: xxl
  style: body_md
  visible_when: $empty_icon.exists
}

#empty_title: Txt {
  in: #empty_state
  text: $empty_title
  align: center
  style: heading_sm
}

#empty_body: Txt {
  in: #empty_state
  text: $empty_body
  align: center
  style: body_md
  visible_when: $empty_body.exists
}

#empty_action: Btn {
  in: #empty_state
  text: $empty_action_label
  visible_when: $empty_action_label.exists
  on_tap: $empty_action_handler
  size: w:hug h:md
}
```

---

## ErrorBanner

Inline banner for screen-level errors.

```ssdl
// ErrorBanner — bind to $error_msg, visible_when $error_msg.exists
#error_banner: Banner {
  type: error
  text: $error_msg
  visible_when: $error_msg.exists
  animate: slide_down(sm)
  reduced_motion: instant
  a11y: announce_when_visible
  size: w:fill h:wrap
}
```

---

## OfflineBanner

Shown when network is unavailable (blocks mutations).

```ssdl
// OfflineBanner — always present, controlled by $is_offline
#offline_banner: Banner {
  type: warning
  text: copy.common.error.offline
  visible_when: $is_offline
  pos: sticky(top)
  size: w:fill h:hug
  layer: z:1
}
```

---

## ConfirmationDialog

Modal confirmation with destructive/primary action.

```ssdl
// ConfirmationDialog — use as sheet/modal overlay
#confirm_dialog: Modal {
  layer: z:modal
  visible_when: $confirm_open
  children: [#confirm_title, #confirm_body, #confirm_cancel, #confirm_primary]
}

#confirm_title: Txt {
  in: #confirm_dialog
  text: $confirm_title
  style: heading_md
}

#confirm_body: Txt {
  in: #confirm_dialog
  text: $confirm_body
  style: body_md
  visible_when: $confirm_body.exists
}

#confirm_cancel: Btn {
  in: #confirm_dialog
  text: copy.common.action.cancel
  style: label_md
  on_tap: { $confirm_open := false }
}

#confirm_primary: Btn {
  in: #confirm_dialog
  text: $confirm_action_label
  style: label_md
  loading_when: @saving
  enabled_when: !@saving
  on_tap: $confirm_action_handler
}
```

---

## StatusBadge

Color-coded status label for entities.

```ssdl
// StatusBadge — use badge.status_color mapped from entity status
#status_badge: Badge {
  text: $status_label
  style: label_sm
  // Color mapping (design system tokens):
  // OnlineOrder: PENDING=amber, CLAIMED=blue, READY_FOR_PICKUP=teal,
  //   OUT_FOR_DELIVERY=purple, DELIVERED=green,
  //   CUSTOMER_CANCELLED=gray, DELIVERY_FAILED=red
  // DeliveryTask: READY_FOR_PICKUP=teal, ASSIGNED=blue, PICKED_UP=purple,
  //   DELIVERED=green, FAILED=red, CANCELLED=gray
  // Outlet: DRAFT=gray, ACTIVE=green, SUSPENDED=amber, CLOSED=red
  // CashReport: SUBMITTED=blue, ACCEPTED=green
  // CashReceipt: RECORDED=amber, REPORTED=blue, ACCEPTED=green
  // Vendor/Product: ACTIVE=green, INACTIVE=gray
}
```

---

## PrimaryBtn

Standard full-width primary CTA.

```ssdl
// PrimaryBtn — reuse with enabled_when and loading_when bindings
#primary_btn: Btn {
  text: $primary_label
  size: w:fill h:lg
  style: label_lg
  enabled_when: $can_submit && !$is_offline
  loading_when: @saving
  on_tap: $primary_action
  a11y: $primary_label
}
```

---

## ListItem

Standard list row with title, subtitle, trailing badge and chevron.

```ssdl
// ListItem — standard row pattern for list screens
#list_row: ListItem {
  repeat_for: $items as $item
  children: [#row_title, #row_subtitle, #row_badge, #row_chevron]
  on_tap: nav $item.detail_route { id: $item.id }
}

#row_title: Txt {
  in: #list_row
  text: $item.title
  style: body_lg
}

#row_subtitle: Txt {
  in: #list_row
  text: $item.subtitle
  style: body_sm
  visible_when: $item.subtitle.exists
}

#row_badge: Badge {
  in: #list_row
  text: $item.status_label
  pos: right_of(#row_title, sm)
  visible_when: $item.status.exists
}

#row_chevron: Icon {
  in: #list_row
  pos: parent.right
  size: xs
}
```

---

## OutletNotActiveBanner

Warning banner shown when the user's outlet is not ACTIVE. Blocks all write operations.

```ssdl
// OutletNotActiveBanner
// BR: Outlet must be ACTIVE for all business operations (claims, sales, adjustments, pickups)
#outlet_inactive_banner: Banner {
  type: warning
  text: copy.common.outlet_not_active
  visible_when: $outlet_status != "ACTIVE"
  size: w:fill h:hug
}
```

---

## PaginationFooter

Load-more indicator at the bottom of paginated lists.

```ssdl
// PaginationFooter — shown while loading next page
#pagination_footer: HStack {
  pos: content.bottom
  align: main:center cross:center
  size: w:fill h:hug
  pad: md
  visible_when: $is_loading_next_page
  children: [#page_spinner, #page_label]
}

#page_spinner: Spinner {
  in: #pagination_footer
  size: xs
}

#page_label: Txt {
  in: #pagination_footer
  text: copy.common.loading_more
  style: body_sm
}
```
