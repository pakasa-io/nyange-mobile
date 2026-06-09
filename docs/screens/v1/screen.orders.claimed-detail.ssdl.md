# screen.orders.claimed-detail.ssdl.md — Claimed Order Detail
#
# Full claimed order detail with COMPLETE delivery address visible
# (only after claim). Conditional action buttons based on status:
# Mark Ready, Cancel Claim, or read-only after dispatch.

SCREEN ClaimedOrderDetail v1

META {
  feature: Orders / Outlet Operations
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Show the full detail of a claimed order including the complete delivery
  address. Outlet operators take actions: Mark Ready (transitions to
  READY_FOR_PICKUP, creates DeliveryTask), or Cancel Claim (returns
  order to PENDING pool). After pickup, screen is read-only.
}

SCOPE {
  in:
    - Full order detail: order_no, status badge, items, total
    - COMPLETE delivery address (line1, line2, locality, city, country)
    - Recipient name and phone
    - Customer note if present
    - Conditional action buttons per status
    - "Mark Ready" -> POST /orders/:id/ready
    - "Cancel Claim" -> confirmation dialog -> POST /orders/:id/claim/cancel
    - Loading, error, marking_ready, cancelling states

  out:
    - Order modification
    - Delivery task management
    - Post-delivery actions
}

ROUTE {
  path: /orders/:order_id
  type: screen
  auth: required
  params: {
    order_id!: ID
  }
}

ACTORS {
  primary: OutletOperator (active outlet only)
  secondary: OrdersService, DeliveryService
  systems: [AnalyticsService]
}

ENTRY {
  - from: ClaimedOrdersList
    when: tap claimed order card

  - from: PendingOrderPreview
    when: claim succeeds (replace_stack)

  - from: TabShell
    when: deep link /orders/:order_id
}

EXIT {
  - to: ClaimedOrdersList
    when: claim cancelled (order removed) or back navigation

  - to: PendingOrderPool
    when: claim cancelled (navigate back two levels)
}

MODEL {
  $order_id!: ID
  $order_no!: String
  $order_status!: Enum(CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED)
  $order_total_minor!: Integer
  $order_currency: String
  $order_items: Array(OrderItem) := []
  $order_item_count: Integer ==> count($order_items)
  $customer_note?: String

  $delivery_recipient_name: String
  $delivery_phone: String
  $delivery_address_line1: String
  $delivery_address_line2?: String
  $delivery_locality: String
  $delivery_city: String
  $delivery_region: String
  $delivery_country: String
  $delivery_instructions?: String

  $order_created_at: DateTime
  $order_updated_at: DateTime
  $total_display ==> formatMoney($order_total_minor, $order_currency)

  $is_loading: Boolean := true
  $is_marking_ready: Boolean := false
  $is_cancelling: Boolean := false
  $action_error_msg?: String
  $load_error_msg?: String

  $can_mark_ready ==> $order_status == CLAIMED
  $can_cancel_claim ==> $order_status in [CLAIMED, READY_FOR_PICKUP]
  $is_post_pickup ==> $order_status in [OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED]
  $show_actions ==> $can_mark_ready or $can_cancel_claim

  $cancel_dialog_visible: Boolean := false
}

COPY {
  detail.status: copy.orders.detail.status
  detail.items: copy.orders.detail.items
  detail.total: copy.orders.detail.total
  detail.order_no: copy.orders.detail.order_no
  detail.delivery_address: copy.orders.detail.delivery_address
  detail.mark_ready: copy.orders.claimed.mark_ready
  detail.cancel_claim: copy.orders.claimed.cancel_claim
  detail.awaiting_pickup: copy.orders.claimed.awaiting_pickup
  detail.marking_ready: "Marking ready…"
  detail.cancelling: "Cancelling…"
  detail.cancel_confirm.title: "Cancel Claim"
  detail.cancel_confirm.message: "Return this order to the pending pool? The stock will be released and other outlets can claim it."
}

UI {
  #screen: SafeArea {
    in: #tab_content
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #cancel_dialog, #overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [dismiss_keyboard_on_scroll, preserve_scroll_position]
    children: [#header, #action_error, #body, #actions_footer]
  }

  #header: VStack {
    in: #content
    gap: xs
    children {
      #order_no_text: Txt {
        text: format(copy.orders.detail.order_no, $order_no)
        size: sm
      }

      #status_row: HStack {
        gap: sm
        align: main:start cross:center
        children {
          #status_badge: Badge {
            text: $order_status
            size: xxs
            pad: xxs
            color: mapStatusColor($order_status)
          }
          #awaiting_pickup_label: Txt {
            text: copy.orders.claimed.awaiting_pickup
            size: sm
            visible_when: $order_status == READY_FOR_PICKUP
          }
          #post_pickup_label: Txt {
            text: "This order is being delivered"
            size: sm
            visible_when: $is_post_pickup
          }
        }
      }

      #total_text: Txt {
        text: $total_display
        size: xl
      }
    }
  }

  #action_error: Banner {
    in: #content
    pos: below(#header, md)
    text: $action_error_msg?
    visible_when: $action_error_msg.exists
    size: w:fill h:hug
    pad: sm
  }

  #body: VStack {
    in: #content
    pos: below(#action_error, lg)
    gap: lg
    align: stretch
    children: [#items_section, #delivery_section, #customer_note_section]
  }

  #items_section: VStack {
    in: #body
    gap: sm
    children {
      #items_header: Txt {
        text: copy.orders.detail.items
        size: md
      }
      #items_list: VStack {
        data: $order_items
        gap: sm
        item: #item_row
      }
    }
  }

  #item_row: ListItem {
    repeat_for: $order_items as $item
    size: w:fill h:hug
    pad: sm
    children {
      #item_info: VStack {
        gap: xxs
        children {
          #item_name: Txt {
            text: $item.product_name
            size: md
          }
          #item_detail: Txt {
            text: "{vendor_name}  {size_code}"
            size: sm
          }
          #item_qty: Txt {
            text: "x{quantity}"
            size: sm
          }
        }
      }
      #item_total: Txt {
        pos: parent.right
        text: $item.line_total_display
        size: md
      }
    }
  }

  #delivery_section: VStack {
    in: #body
    gap: xs
    children {
      #delivery_header: Txt {
        text: copy.orders.detail.delivery_address
        size: md
      }
      #delivery_card: Card {
        size: w:fill h:hug
        pad: md
        gap: xxs
        children {
          #recipient_name: Txt {
            text: $delivery_recipient_name
            size: md
          }
          #recipient_phone: Txt {
            text: $delivery_phone
            size: sm
          }
          #address_line1: Txt {
            text: $delivery_address_line1
            size: sm
          }
          #address_line2: Txt {
            text: $delivery_address_line2?
            size: sm
            visible_when: $delivery_address_line2.exists
          }
          #address_locality: Txt {
            text: format("{locality}, {city}", $delivery_locality, $delivery_city)
            size: sm
          }
          #address_region: Txt {
            text: $delivery_region
            size: xxs
          }
          #address_country: Txt {
            text: $delivery_country
            size: xxs
          }
        }
      }
      #delivery_instructions: Txt {
        text: $delivery_instructions?
        size: sm
        visible_when: $delivery_instructions.exists
      }
    }
  }

  #customer_note_section: VStack {
    in: #body
    visible_when: $customer_note.exists
    gap: xs
    children {
      #note_header: Txt {
        text: "Customer Note"
        size: md
      }
      #note_text: Txt {
        text: $customer_note?
        size: sm
      }
    }
  }

  #actions_footer: Footer {
    in: #content
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    visible_when: $show_actions
    children: [#action_buttons]
  }

  #action_buttons: VStack {
    in: #actions_footer
    gap: sm
    children: [#mark_ready_btn, #cancel_claim_btn]
  }

  #mark_ready_btn: Btn {
    in: #action_buttons
    text: copy.orders.claimed.mark_ready
    size: w:fill h:lg
    visible_when: $can_mark_ready
    enabled_when: !$is_marking_ready && !$is_cancelling
    loading_when: $is_marking_ready
    on_tap: markOrderReady()
  }

  #cancel_claim_btn: Btn {
    in: #action_buttons
    text: copy.orders.claimed.cancel_claim
    size: w:fill h:lg
    visible_when: $can_cancel_claim
    enabled_when: !$is_marking_ready && !$is_cancelling
    destructive: true
    on_tap: showCancelClaimDialog()
  }

  #cancel_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $cancel_dialog_visible
    pos: parent.center
    size: w:fill h:hug
    pad: lg
    gap: md
    children {
      #dialog_title: Txt {
        text: copy.detail.cancel_confirm.title
        size: lg
        align: center
      }
      #dialog_message: Txt {
        text: copy.detail.cancel_confirm.message
        size: md
        align: center
      }
      #dialog_actions: HStack {
        align: main:end cross:center
        gap: md
        children {
          #dialog_cancel_btn: Btn {
            text: copy.common.cancel
            size: w:hug h:lg
            on_tap: dismissCancelDialog()
          }
          #dialog_confirm_btn: Btn {
            text: copy.orders.claimed.cancel_claim
            size: w:hug h:lg
            destructive: true
            on_tap: cancelClaim()
          }
        }
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading
  }

  #skeleton_detail: VStack {
    in: #content
    visible_when: $is_loading
    gap: md
    pad: lg
    children {
      #skel_header: Skeleton { size: w:fill h:lg }
      #skel_body_1: Skeleton { size: w:fill h:md }
      #skel_body_2: Skeleton { size: w:fill h:md }
      #skel_body_3: Skeleton { size: w:fill h:md }
      #skel_body_4: Skeleton { size: w:fill h:md }
      #skel_body_5: Skeleton { size: w:fill h:md }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show skeleton placeholders, hide content
    allowed_actions: []
  }

  @loaded {
    trigger: api.success GetClaimedOrderDetail
    ui: show #content, hide skeleton
    allowed_actions: [markReady, cancelClaim, back]
  }

  @marking_ready {
    trigger: tap #mark_ready_btn
    ui: show spinner in button, disable all actions
    allowed_actions: []
  }

  @cancelling {
    trigger: confirm cancel dialog
    ui: show spinner in button, disable all actions
    allowed_actions: []
  }

  @action_error {
    trigger: action api.failure
    ui: show #action_error banner, re-enable buttons
    allowed_actions: [retryAction, back]
  }

  @load_error {
    trigger: api.failure GetClaimedOrderDetail
    ui: show error state with retry
    allowed_actions: [retry, back]
  }

  @post_pickup {
    trigger: $is_post_pickup == true
    ui: hide all action buttons, show status badge only
    allowed_actions: [view_only, back]
  }
}

BUSINESS_RULES {
  BR-DETAIL-01: Full delivery address is visible ONLY on this post-claim screen.
  BR-DETAIL-02: CLAIMED status: "Mark Ready" and "Cancel Claim" are both available.
  BR-DETAIL-03: READY_FOR_PICKUP status: show "Awaiting Pickup" label; only "Cancel Claim" available.
  BR-DETAIL-04: Post-pickup (OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED): all action buttons hidden, read-only.
  BR-DETAIL-05: "Mark Ready" transitions order to READY_FOR_PICKUP and creates a DeliveryTask.
  BR-DETAIL-06: "Cancel Claim" returns order to PENDING pool atomically, releases reserved stock.
  BR-DETAIL-07: Cancel Claim requires idempotency key.
  BR-DETAIL-08: Outlet must be ACTIVE for operational actions (Mark Ready, Cancel Claim).
}

FLOW {
  on screen.view do loadOrderDetail()

  on tap #mark_ready_btn when $can_mark_ready do markOrderReady()

  on tap #cancel_claim_btn when $can_cancel_claim do showCancelClaimDialog()

  on tap #dialog_cancel_btn do dismissCancelDialog()

  on tap #dialog_confirm_btn do cancelClaim()
}

ACTIONS {
  loadOrderDetail() {
    set @loading
    $is_loading := true
    $load_error_msg := null

    response = await GET /orders/{order_id}

    $is_loading := false

    match response.status:
      200 => {
        $order_no := response.data.order_no
        $order_status := response.data.status
        $order_total_minor := response.data.total_minor
        $order_currency := response.data.currency
        $order_items := response.data.items
        $customer_note := response.data.customer_note?
        $delivery_recipient_name := response.data.delivery.recipient_name
        $delivery_phone := response.data.delivery.phone
        $delivery_address_line1 := response.data.delivery.address_line1
        $delivery_address_line2 := response.data.delivery.address_line2?
        $delivery_locality := response.data.delivery.locality
        $delivery_city := response.data.delivery.city
        $delivery_region := response.data.delivery.region
        $delivery_country := response.data.delivery.country
        $delivery_instructions := response.data.delivery.instructions?
        $order_created_at := response.data.created_at
        $order_updated_at := response.data.updated_at

        emit claimed_order_detail_viewed { order_id: $order_id, status: $order_status }

        if $is_post_pickup: set @post_pickup
        else: set @loaded
      }
      404 => {
        $load_error_msg := "Order not found."
        set @load_error
      }
      403 => {
        $load_error_msg := "Access denied. This order may not belong to your outlet."
        set @load_error
      }
      else => {
        $load_error_msg := copy.common.error.generic
        set @load_error
      }
  }

  markOrderReady() {
    set @marking_ready
    $is_marking_ready := true
    $action_error_msg := null

    $idempotency_key := generateIdempotencyKey($order_id, "mark_ready")

    response = await POST /orders/{order_id}/ready {
      headers: {
        Idempotency-Key: $idempotency_key
      }
    }

    $is_marking_ready := false

    match response.status:
      200 => {
        emit order_marked_ready { order_id: $order_id }
        $order_status := READY_FOR_PICKUP
        set @loaded
      }
      409 when response.code == ORDER_NOT_CLAIMED => {
        $action_error_msg := "This order is no longer in claimable state."
        set @action_error
      }
      403 => {
        $action_error_msg := "Your outlet is not active."
        set @action_error
      }
      else => {
        $action_error_msg := copy.common.error.generic
        set @action_error
      }
  }

  showCancelClaimDialog() {
    $cancel_dialog_visible := true
  }

  dismissCancelDialog() {
    $cancel_dialog_visible := false
  }

  cancelClaim() {
    $cancel_dialog_visible := false
    set @cancelling
    $is_cancelling := true
    $action_error_msg := null

    $idempotency_key := generateIdempotencyKey($order_id, "cancel_claim")

    response = await POST /orders/{order_id}/claim/cancel {
      headers: {
        Idempotency-Key: $idempotency_key
      }
    }

    $is_cancelling := false

    match response.status:
      200 => {
        emit claim_cancelled { order_id: $order_id }
        pop screen and pop screen (return to pool or claimed list)
        nav back with replace_stack
        show toast "Claim cancelled. Order returned to pool."
      }
      409 when response.code == ORDER_CANNOT_CANCEL => {
        $action_error_msg := "Cannot cancel: the order has already been picked up."
        set @action_error
      }
      403 => {
        $action_error_msg := "Your outlet is not active."
        set @action_error
      }
      else => {
        $action_error_msg := copy.common.error.generic
        set @action_error
      }
  }
}

API {
  GetClaimedOrderDetail {
    request: GET /orders/:order_id
    params: {
      order_id!: ID
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        order_id: ID
        order_no: String
        status: Enum(CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED)
        total_minor: Integer
        currency: String
        items: Array({
          product_name: String
          vendor_name: String
          size_code: String
          quantity: Integer
          unit_price_minor: Integer
          line_total_minor: Integer
        })
        customer_note?: String
        delivery: {
          recipient_name: String
          phone: String
          address_line1: String
          address_line2?: String
          locality: String
          city: String
          region: String
          country: String
          instructions?: String
        }
        claimed_outlet_id: ID
        created_at: DateTime
        updated_at: DateTime
      }
    }
    errors: {
      401: unauthorized
      403: access_denied
      404: order_not_found
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: no_store
  }

  MarkOrderReady {
    request: POST /orders/:order_id/ready
    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }
    success 200: {
      data: {
        order_id: ID
        status: READY_FOR_PICKUP
        delivery_task_id?: ID
      }
    }
    errors: {
      403: outlet_not_active
      404: order_not_found
      409: ORDER_NOT_CLAIMED
      500: server_error
    }
    timeout_ms: 15000
    retry: none
    cache: no_store
  }

  CancelClaim {
    request: POST /orders/:order_id/claim/cancel
    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }
    success 200: {
      data: {
        order_id: ID
        status: PENDING
      }
    }
    errors: {
      403: outlet_not_active
      404: order_not_found
      409: ORDER_CANNOT_CANCEL
      500: server_error
    }
    timeout_ms: 15000
    retry: none
    cache: no_store
  }
}

NAVIGATION {
  on cancelClaim.success -> {
    if came from ClaimedOrdersList: nav ClaimedOrdersList { replace_stack: true }
    else if came from PendingOrderPool: nav PendingOrderPool { replace_stack: true }
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  claimed_order_detail_viewed {
    trigger: screen.view
    props: { order_id: $order_id, status: $order_status }
  }

  order_marked_ready {
    trigger: MarkOrderReady returns 200
    props: { order_id: $order_id }
  }

  claim_cancelled {
    trigger: CancelClaim returns 200
    props: { order_id: $order_id }
  }
}

A11Y {
  screen_title: format("Order {order_no} detail")

  focus_order: [
    #order_no_text,
    #status_badge,
    #total_text,
    #items_list,
    #delivery_section,
    #note_text,
    #mark_ready_btn,
    #cancel_claim_btn
  ]

  screen_reader {
    #status_badge: "Status: {order_status}"
    #total_text: "Total: {total_display}"
    #item_row: "Item {product_name} from {vendor_name}, {size_code}, quantity {quantity}"
    #delivery_section: "Delivery to {recipient_name}, phone {phone}, {address_line1}, {locality}, {city}, {region}, {country}"
    #mark_ready_btn: "Mark Order Ready button"
    #cancel_claim_btn: "Cancel Claim button, this action returns the order to the pending pool"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-DETAIL-404 {
    when: GetClaimedOrderDetail returns 404
    ui: show "Order not found" error
    recovery: navigate back
  }

  ERR-DETAIL-403 {
    when: GetClaimedOrderDetail returns 403
    ui: show access denied error
    recovery: navigate back to claimed list
  }

  ERR-MARK-409 {
    when: MarkOrderReady returns ORDER_NOT_CLAIMED
    ui: show #action_error banner
    recovery: reload order to get current status
  }

  ERR-MARK-403 {
    when: MarkOrderReady returns 403
    ui: show outlet not active error
    recovery: outlet administrator activates outlet
  }

  ERR-CANCEL-409 {
    when: CancelClaim returns ORDER_CANNOT_CANCEL
    ui: show #action_error banner
    recovery: reload order to get current status
  }

  ERR-CANCEL-403 {
    when: CancelClaim returns 403
    ui: show outlet not active error
    recovery: outlet administrator activates outlet
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator opens claimed order detail
    Then full order detail loads: order_no, status badge, items, total, COMPLETE delivery address

  AC-02:
    Given FULL address section
    Then recipient name, phone, address_line1, address_line2, locality, city, region, country are all visible

  AC-03:
    Given order status is CLAIMED
    Then "Mark Ready" and "Cancel Claim" buttons are both visible

  AC-04:
    Given order status is READY_FOR_PICKUP
    Then "Awaiting Pickup" label is visible, "Mark Ready" hidden, "Cancel Claim" button visible

  AC-05:
    Given order status is OUT_FOR_DELIVERY, DELIVERED, or DELIVERY_FAILED
    Then all action buttons are hidden, screen is read-only

  AC-06:
    Given CLAIMED status
    When user taps "Mark Ready"
    Then POST /orders/:id/ready is called with Idempotency-Key
    And button shows loading state
    And on success, status changes to READY_FOR_PICKUP

  AC-07:
    Given CLAIMED or READY_FOR_PICKUP status
    When user taps "Cancel Claim"
    Then confirmation dialog appears

  AC-08:
    Given cancel confirmation dialog
    When user confirms
    Then POST /orders/:id/claim/cancel is called with Idempotency-Key
    And on success, user navigates back to claimed list or pending pool
    And toast confirms cancellation

  AC-09:
    Given cancel confirmation dialog
    When user taps "Cancel"
    Then dialog dismisses, user stays on detail screen

  AC-10:
    Given customer note exists on order
    Then note section is visible with content
}
