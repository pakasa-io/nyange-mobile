// @import shared.layout.ssdl.md#DefaultShell
// @import shared.components.ssdl.md#StatusBadge
// @import shared.models.ssdl.md#order_status
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN OrderDetailCustomer v1

META {
  feature: Orders
  owner: Commerce Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Customer views their full order detail including delivery address, items, status, and total.
  Allows cancellation before pickup (PENDING/CLAIMED/READY_FOR_PICKUP).
}

SCOPE {
  in:
    - Full order detail (status, items, delivery address, total, order_no)
    - Cancel order (pre-pickup only) with confirmation dialog
    - Real-time status display

  out:
    - Editing the order (immutable)
    - Delivery tracking map (post-MVP)
    - Reorder (post-MVP)
}

ROUTE {
  path: /orders/:order_id
  type: screen
  auth: required
  params: {
    order_id!: ID
  }
  deep_links: ["/orders/:order_id"]
}

ACTORS {
  primary: Customer
  systems: [OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: MyOrders when row tapped
  - from: DeepLink (/orders/:order_id resolved to customer role)
  - from: NotificationDetail
}

EXIT {
  - to: MyOrders on cancel success or back
}

MODEL {
  $order_id!: ID
  $order?: OnlineOrder
  $error_msg?: String
  $is_loading: Boolean := false
  $is_cancelling: Boolean := false
  $cancel_confirm_open: Boolean := false
  $idempotency_key?: String

  // from shared.models.ssdl.md#order_status
  $order_status ==> $order.status
  $order_is_cancellable ==> $order_status in ["PENDING", "CLAIMED", "READY_FOR_PICKUP"]
  $order_terminal ==> $order_status in ["DELIVERED", "CUSTOMER_CANCELLED", "DELIVERY_FAILED"]
  $total_display ==> formatMoney($order.total_minor, $order.currency)
}

DATA {
  source: remote
  read:
    - route_param: order_id
    - remote: GET /v1/orders/:order_id
        cache: none
  write:
    - analytics: order detail events
}

COPY {
  order_detail.title: "Order Details"
  order_detail.section_items: "Items"
  order_detail.section_address: "Delivery Address"
  order_detail.payment: "Cash on Delivery"
  order_detail.cancel_order: "Cancel Order"
  order_detail.cancel_confirm_title: "Cancel this order?"
  order_detail.cancel_confirm_body: "This cannot be undone. The order will be removed from the outlet queue."
  order_detail.cancelled_notice: "This order has been cancelled."
  order_detail.not_cancellable: "This order is already out for delivery and cannot be cancelled."
  order_detail.customer_note: "Note"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #cancel_dialog, #overlay]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    children: [#order_header, #status_section, #items_section, #address_section, #totals_section, #note_section, #error_banner]
  }

  #order_header: HStack {
    in: #content
    align: main:space_between cross:center
    children: [#order_no_txt, #status_badge]
  }
  #order_no_txt: Txt { in: #order_header text: $order.order_no style: heading_md }
  #status_badge: Badge { in: #order_header text: localizeStatus($order_status) style: label_md }

  #status_section: VStack {
    in: #content
    pos: below(#order_header, md)
    gap: sm
    visible_when: $order_terminal
    children: [#terminal_notice]
  }
  #terminal_notice: Banner {
    in: #status_section
    type: info
    text: $order_status == "CUSTOMER_CANCELLED" ? copy.order_detail.cancelled_notice : ""
    visible_when: $order_status == "CUSTOMER_CANCELLED"
  }

  #items_section: VStack {
    in: #content
    pos: below(#status_section, lg)
    gap: sm
    children: [#items_label, #items_list]
  }
  #items_label: Txt { in: #items_section text: copy.order_detail.section_items style: heading_sm }
  #items_list: VStack { in: #items_section gap: xs }

  #address_section: VStack {
    in: #content
    pos: below(#items_section, lg)
    gap: sm
    children: [#addr_label, #addr_recipient, #addr_phone, #addr_line1, #addr_line2, #addr_area]
  }
  #addr_label: Txt { in: #address_section text: copy.order_detail.section_address style: heading_sm }
  #addr_recipient: Txt { in: #address_section text: $order.delivery_address.recipient_name style: body_md }
  #addr_phone: Txt { in: #address_section text: $order.delivery_address.recipient_phone_e164 style: body_sm }
  #addr_line1: Txt { in: #address_section text: $order.delivery_address.address_line1 style: body_md }
  #addr_line2: Txt { in: #address_section text: $order.delivery_address.address_line2 style: body_sm visible_when: $order.delivery_address.address_line2.exists }
  #addr_area: Txt { in: #address_section text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_sm }

  #totals_section: HStack {
    in: #content
    pos: below(#address_section, lg)
    align: main:space_between
    children: [#total_label, #total_value]
  }
  #total_label: Txt { in: #totals_section text: copy.common.field.total style: label_md }
  #total_value: Txt { in: #totals_section text: $total_display style: heading_sm }

  #note_section: VStack {
    in: #content
    visible_when: $order.customer_note.exists
    children: [#note_label, #note_txt]
  }
  #note_label: Txt { in: #note_section text: copy.order_detail.customer_note style: label_md }
  #note_txt: Txt { in: #note_section text: $order.customer_note style: body_md }

  #error_banner: Banner {
    in: #content
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    a11y: announce_when_visible
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    visible_when: $order_is_cancellable
    children: [#cancel_btn]
  }

  #cancel_btn: Btn {
    in: #footer
    text: copy.order_detail.cancel_order
    size: w:fill h:lg
    style: label_lg
    visible_when: $order_is_cancellable
    loading_when: $is_cancelling
    on_tap: { $cancel_confirm_open := true }
    a11y: "Cancel this order"
  }

  #cancel_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $cancel_confirm_open
    children: [#cancel_dialog_title, #cancel_dialog_body, #cancel_dialog_actions]
  }
  #cancel_dialog_title: Txt { in: #cancel_dialog text: copy.order_detail.cancel_confirm_title style: heading_md }
  #cancel_dialog_body: Txt { in: #cancel_dialog text: copy.order_detail.cancel_confirm_body style: body_md }
  #cancel_dialog_actions: HStack {
    in: #cancel_dialog
    gap: md
    children: [#dialog_keep_btn, #dialog_cancel_btn]
  }
  #dialog_keep_btn: Btn { in: #cancel_dialog_actions text: copy.common.action.cancel style: label_md on_tap: { $cancel_confirm_open := false } }
  #dialog_cancel_btn: Btn {
    in: #cancel_dialog_actions
    text: copy.order_detail.cancel_order
    style: label_md
    loading_when: $is_cancelling
    enabled_when: !$is_cancelling
    on_tap: cancelOrder()
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
    children: [#spinner]
  }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadOrder.succeeded }
  @error { trigger: loadOrder.failed }
  @cancelling { trigger: cancelOrder.started }
  @cancelled { trigger: cancelOrder.succeeded }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + tap #cancel_btn -> @cancelling
  @cancelling + api.success -> @cancelled
  @cancelling + api.failure -> @loaded
}

LIFECYCLE {
  on screen.appear do loadOrder()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #cancel_dialog { enter: slide_up(sm) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: Cancel allowed only when status in [PENDING, CLAIMED, READY_FOR_PICKUP].
  BR-02: Cancel button is hidden/absent for terminal or post-pickup statuses.
  BR-03: ORDER_NOT_CANCELLABLE (409) returned if order is PICKED_UP or later.
  BR-04: Full delivery address shown (actor is the customer / order owner).
  BR-05: Idempotency-Key required on POST /v1/orders/:id/cancel.
  BR-06: After cancel, order status becomes CUSTOMER_CANCELLED — terminal.
}

ACTIONS {
  loadOrder() {
    set @loading
    response = await OrdersAPI.getOrder($order_id)
    match response.status:
      200 => { $order := response.body.data; set @loaded; emit order_detail_viewed { order_id: $order_id } }
      404 => { $error_msg := copy.common.error.not_found; set @error }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  cancelOrder() {
    resolveIdempotencyKey("cancel_order_" + $order_id)
    $is_cancelling := true
    set @cancelling

    response = await OrdersAPI.cancelOrder($order_id, { idempotency_key: $idempotency_key })
    $is_cancelling := false
    $cancel_confirm_open := false

    match response.status:
      200 => {
        $order := await OrdersAPI.getOrder($order_id).body.data  // refresh
        emit order_cancelled { order_id: $order_id }
        set @cancelled
      }
      409 ORDER_NOT_CANCELLABLE => {
        $error_msg := copy.order_detail.not_cancellable
        refreshOrder()
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

FLOW {
  on screen.appear do loadOrder()
  on tap #cancel_btn do { $cancel_confirm_open := true }
  on tap #dialog_keep_btn do { $cancel_confirm_open := false }
  on tap #dialog_cancel_btn do cancelOrder()
}

API {
  OrdersAPI.getOrder {
    request: GET /v1/orders/:order_id
    auth: bearer
    params: { order_id: $order_id }
    success 200: { data: OnlineOrder }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: ERR-403
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  OrdersAPI.cancelOrder {
    request: POST /v1/orders/:order_id/cancel
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired          // handled: globally
      403: access_denied            // handled: globally
      404: not_found                // handled: ERR-404
      409: order_not_cancellable    // handled: ERR-409
      500: server_error             // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on cancel.success -> MyOrders { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  order_detail_viewed { trigger: screen.view; props: { order_id: $order_id, status: $order_status } }
  cancel_order_tapped { trigger: tap #cancel_btn; props: { order_id: $order_id } }
  order_cancelled { trigger: cancelOrder.success; props: { order_id: $order_id } }

  privacy {
    never_send: [$order.delivery_address]
    order_id: allowed_after_auth
  }
}

A11Y {
  screen_title: "Order Details"
  focus_order: [#order_header, #items_section, #address_section, #totals_section, #cancel_btn]
  screen_reader {
    #status_badge: "Status: {status}"
    #cancel_btn: "Cancel order"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-403 { when: API returns 403; ui: show error; recovery: navigate back }
  ERR-404 { when: API returns 404; ui: show not found error; recovery: navigate back }
  ERR-409 {
    when: ORDER_NOT_CANCELLABLE
    ui: show copy.order_detail.not_cancellable; refresh order status
    recovery: no cancel option available
  }
  ERR-500 { when: 5xx; ui: show error banner; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given order detail opened for a PENDING order
    Then full address, items, total, and Cancel Order button are shown

  AC-02:
    Given order is DELIVERED
    Then Cancel Order button is hidden and terminal status shown

  AC-03:
    Given user taps Cancel Order
    Then confirmation dialog appears

  AC-04:
    Given user confirms cancellation
    Then POST /v1/orders/:id/cancel is called with Idempotency-Key
    And order status updates to CUSTOMER_CANCELLED

  AC-05:
    Given ORDER_NOT_CANCELLABLE (409) returned
    Then error shown and cancel button hidden after status refresh

  AC-06:
    Given deep link to /orders/:id
    Then correct order is loaded for the customer
