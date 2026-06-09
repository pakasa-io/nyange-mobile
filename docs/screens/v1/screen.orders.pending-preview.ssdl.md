# screen.orders.pending-preview.ssdl.md — Pending Order Preview (Pre-Claim)
#
# Pre-claim detail view for an outlet operator. Shows order items
# and summary but NO full delivery address. Claim action confirms
# atomic reservation of the order for this outlet.

SCREEN PendingOrderPreview v1

META {
  feature: Orders / Outlet Operations
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet operators to review an unclaimed order's contents before
  claiming it. Once claimed, the full delivery address becomes visible
  and stock is atomically reserved for this outlet.
}

SCOPE {
  in:
    - Order summary: order_no, PENDING status badge, items list, total
    - Item detail: product name, vendor name, size, quantity, line total
    - "Claim Order" button with confirmation dialog
    - Loading, claiming, and error states

  out:
    - Full delivery address (not visible until post-claim)
    - Order modification
    - Cancellation (order not yet claimed)
}

ROUTE {
  path: /orders/:order_id/preview
  type: screen
  auth: required
  params: {
    order_id!: ID
    outlet_id!: ID
  }
}

ACTORS {
  primary: OutletOperator (active outlet only)
  secondary: OrdersService
  systems: [AnalyticsService]
}

ENTRY {
  - from: PendingOrderPool
    when: tap order card or claim button
}

EXIT {
  - to: ClaimedOrderDetail
    when: claim succeeds (POST /orders/:id/claim returns 200)

  - to: PendingOrderPool
    when: back navigation or claim dialog cancelled
}

MODEL {
  $order_id!: ID
  $outlet_id!: ID
  $order_no!: String
  $order_status!: Enum(PENDING)
  $order_total_minor!: Integer
  $order_currency: String
  $order_items: Array(OrderItem) := []
  $order_item_count: Integer ==> count($order_items)
  $customer_note?: String
  $delivery_area_summary: String
  $order_created_at: DateTime
  $total_display ==> formatMoney($order_total_minor, $order_currency)

  $is_loading: Boolean := true
  $is_claiming: Boolean := false
  $claim_error_msg?: String
  $load_error_msg?: String

  $dialog_visible: Boolean := false
  $dialog_title: String := "Claim Order"
  $dialog_message: String := "Claim this order for your outlet? This reserves the stock and reveals the delivery address."
}

COPY {
  preview.title: "Order {order_no}"
  preview.claim: "Claim Order"
  preview.claiming: "Claiming…"
  preview.claim_dialog.title: "Claim Order"
  preview.claim_dialog.message: "Claim this order for your outlet? This reserves the stock and reveals the delivery address."
  preview.detail.total: copy.orders.detail.total
  preview.detail.order_no: copy.orders.detail.order_no
  preview.detail.items: copy.orders.detail.items
  preview.detail.status: copy.orders.detail.status
}

UI {
  #screen: SafeArea {
    in: #tab_content
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #claim_dialog, #overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#header, #body, #claim_footer]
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
            color: amber
          }
        }
      }

      #total_text: Txt {
        text: $total_display
        size: xl
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    gap: md
    align: stretch
    children: [#items_header, #items_list]
  }

  #items_header: Txt {
    in: #body
    text: copy.orders.detail.items
    size: md
  }

  #items_list: VStack {
    in: #body
    data: $order_items
    gap: sm
    item: #item_row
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

  #customer_note_section: VStack {
    in: #body
    visible_when: $customer_note.exists
    gap: xs
    children {
      #note_label: Txt {
        text: "Note"
        size: sm
      }
      #note_text: Txt {
        text: $customer_note?
        size: sm
      }
    }
  }

  #claim_footer: Footer {
    in: #content
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    children {
      #claim_error_banner: Banner {
        in: #claim_footer
        visible_when: $claim_error_msg.exists
        text: $claim_error_msg?
        size: w:fill h:hug
        pad: sm
      }

      #claim_btn: Btn {
        in: #claim_footer
        text: copy.preview.claim
        size: w:fill h:lg
        enabled_when: !$is_claiming && !$is_loading
        loading_when: $is_claiming
        on_tap: showClaimDialog()
      }
    }
  }

  #claim_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $dialog_visible
    pos: parent.center
    size: w:fill h:hug
    pad: lg
    gap: md
    children {
      #dialog_title: Txt {
        text: $dialog_title
        size: lg
        align: center
      }
      #dialog_message: Txt {
        text: $dialog_message
        size: md
        align: center
      }
      #dialog_actions: HStack {
        align: main:end cross:center
        gap: md
        children {
          #cancel_dialog_btn: Btn {
            text: copy.common.cancel
            size: w:hug h:lg
            on_tap: dismissClaimDialog()
          }
          #confirm_dialog_btn: Btn {
            text: copy.preview.claim
            size: w:hug h:lg
            on_tap: claimOrder()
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
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #overlay with spinner, hide content
    allowed_actions: []
  }

  @loaded {
    trigger: api.success GetOrderPreview
    ui: show #content, hide #overlay
    allowed_actions: [showClaimDialog, back]
  }

  @claiming {
    trigger: tap confirm in claim dialog
    ui: show spinner in #claim_btn, disable all interactions
    allowed_actions: []
  }

  @claim_error {
    trigger: api.failure ClaimOrder
    ui: show #claim_error_banner, re-enable #claim_btn
    allowed_actions: [retryClaim, back]
  }

  @load_error {
    trigger: api.failure GetOrderPreview
    ui: show error state with retry
    allowed_actions: [retry, back]
  }
}

BUSINESS_RULES {
  BR-PREVIEW-01: Full delivery address (line1, line2, recipient name, phone) is NEVER shown before claim.
  BR-PREVIEW-02: Only PENDING status orders can be previewed this way.
  BR-PREVIEW-03: Claiming an order atomically reserves stock for the outlet.
  BR-PREVIEW-04: If another outlet already has an active claim on this order (ACTIVE_CLAIM_EXISTS), claim fails.
  BR-PREVIEW-05: If inventory is insufficient to fulfill the order (INVENTORY_INSUFFICIENT), claim fails.
  BR-PREVIEW-06: Claim requires idempotency key to prevent duplicate claims.
  BR-PREVIEW-07: Outlet must be ACTIVE to claim.
}

FLOW {
  on screen.view do loadOrderPreview()

  on tap #claim_btn when !$is_claiming do showClaimDialog()

  on tap #cancel_dialog_btn do dismissClaimDialog()

  on tap #confirm_dialog_btn do claimOrder()
}

ACTIONS {
  loadOrderPreview() {
    set @loading
    $is_loading := true
    $load_error_msg := null

    response = await GET /orders/{order_id}/preview {
      params: { outlet_id: $outlet_id }
    }

    $is_loading := false

    match response.status:
      200 => {
        $order_no := response.data.order_no
        $order_total_minor := response.data.total_minor
        $order_currency := response.data.currency
        $order_items := response.data.items
        $customer_note := response.data.customer_note?
        $delivery_area_summary := response.data.delivery_area_summary
        $order_created_at := response.data.created_at
        set @loaded
        emit pending_preview_viewed { order_id: $order_id }
      }
      404 => {
        $load_error_msg := "Order not found."
        set @load_error
      }
      409 when response.code == ORDER_NOT_PENDING => {
        $load_error_msg := "This order is no longer pending."
        set @load_error
      }
      else => {
        $load_error_msg := copy.common.error.generic
        set @load_error
      }
  }

  showClaimDialog() {
    if !@loaded: return
    $dialog_visible := true
    emit claim_dialog_shown { order_id: $order_id }
  }

  dismissClaimDialog() {
    $dialog_visible := false
  }

  claimOrder() {
    $dialog_visible := false
    set @claiming
    $is_claiming := true
    $claim_error_msg := null

    $idempotency_key := generateIdempotencyKey($outlet_id, $order_id)

    response = await POST /orders/{order_id}/claim {
      body: {
        outlet_id: $outlet_id
      }
      headers: {
        Idempotency-Key: $idempotency_key
      }
    }

    $is_claiming := false

    match response.status:
      200 => {
        emit claim_order_success { order_id: $order_id }
        nav ClaimedOrderDetail {
          route: /orders/{order_id}
          params: { order_id: $order_id }
          replace_stack: true
        }
      }
      409 when response.code == ORDER_NOT_PENDING => {
        $claim_error_msg := "This order is no longer pending. It may have been claimed by another outlet."
        set @claim_error
      }
      409 when response.code == ACTIVE_CLAIM_EXISTS => {
        $claim_error_msg := "Another outlet already has an active claim on this order."
        set @claim_error
      }
      409 when response.code == INVENTORY_INSUFFICIENT => {
        $claim_error_msg := "Insufficient stock to fulfill this order. Please adjust your inventory."
        set @claim_error
      }
      403 => {
        $claim_error_msg := "Your outlet is not active. Claiming is disabled."
        set @claim_error
      }
      else => {
        $claim_error_msg := copy.common.error.generic
        set @claim_error
      }
  }
}

API {
  GetOrderPreview {
    request: GET /orders/:order_id/preview
    params: {
      order_id!: ID
      outlet_id!: ID
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        order_no: String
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
        delivery_area_summary: String
        created_at: DateTime
      }
    }
    errors: {
      404: order_not_found
      409: ORDER_NOT_PENDING
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: no_store
  }

  ClaimOrder {
    request: POST /orders/:order_id/claim
    body: {
      outlet_id!: ID
    }
    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }
    success 200: {
      data: {
        claim_id: ID
        order_id: ID
        outlet_id: ID
        status: CLAIMED
      }
    }
    errors: {
      403: outlet_not_active
      404: order_not_found
      409: [ORDER_NOT_PENDING, ACTIVE_CLAIM_EXISTS, INVENTORY_INSUFFICIENT]
      500: server_error
    }
    timeout_ms: 15000
    retry: none
    cache: no_store
  }
}

NAVIGATION {
  on claimOrder.success -> ClaimedOrderDetail {
    route: /orders/{order_id}
    params: { order_id: $order_id }
    replace_stack: true
  }

  back_behavior {
    default: previous_screen (PendingOrderPool)
  }
}

ANALYTICS {
  pending_preview_viewed {
    trigger: screen.view
    props: { order_id: $order_id }
  }

  claim_dialog_shown {
    trigger: tap #claim_btn
    props: { order_id: $order_id }
  }

  claim_dialog_dismissed {
    trigger: tap #cancel_dialog_btn
    props: { order_id: $order_id }
  }

  claim_order_success {
    trigger: ClaimOrder returns 200
    props: { order_id: $order_id, outlet_id: $outlet_id }
  }

  claim_order_failed {
    trigger: ClaimOrder returns error
    props: { order_id: $order_id, error_code: response.code }
  }
}

A11Y {
  screen_title: format("Order {order_no} preview")

  focus_order: [
    #order_no_text,
    #status_badge,
    #total_text,
    #items_list,
    #claim_btn
  ]

  screen_reader {
    #status_badge: "Status: Pending"
    #total_text: "Total: {total_display}"
    #item_row: "Item {product_name}, {vendor_name}, {size_code}, quantity {quantity}, {line_total_display}"
    #claim_btn: "Claim Order button, double tap to claim"
    #claim_error_banner: announce_when_visible
    #claim_dialog: announce when opened — "Claim order confirmation dialog"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-PREV-404 {
    when: GetOrderPreview returns 404
    ui: show error with "Order not found"
    recovery: navigate back to pool
  }

  ERR-PREV-409-NOT_PENDING {
    when: GetOrderPreview or ClaimOrder returns ORDER_NOT_PENDING
    ui: show #claim_error_banner
    recovery: navigate back, order no longer claimable
  }

  ERR-PREV-409-ACTIVE_CLAIM {
    when: ClaimOrder returns ACTIVE_CLAIM_EXISTS
    ui: show #claim_error_banner
    recovery: navigate back, order claimed by another outlet
  }

  ERR-PREV-409-INVENTORY {
    when: ClaimOrder returns INVENTORY_INSUFFICIENT
    ui: show #claim_error_banner with stock guidance
    recovery: adjust inventory then retry claim
  }

  ERR-PREV-403 {
    when: ClaimOrder returns 403
    ui: show #claim_error_banner
    recovery: outlet must be activated
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator opens preview for a PENDING order
    Then order_no, PENDING status badge, items list with product/vendor/size/qty/price, and total are displayed

  AC-02:
    Given preview loaded
    Then NO full delivery address (no line1, line2, recipient name, phone) is visible on screen

  AC-03:
    Given preview loaded
    When user taps "Claim Order"
    Then confirmation dialog appears with claim message

  AC-04:
    Given confirmation dialog open
    When user taps "Cancel"
    Then dialog dismisses, user remains on preview

  AC-05:
    Given confirmation dialog open
    When user taps confirm
    Then POST /orders/:id/claim is called with Idempotency-Key
    And button shows loading state

  AC-06:
    Given claim succeeds (200)
    Then user navigates to ClaimedOrderDetail with full address visible

  AC-07:
    Given claim fails with ORDER_NOT_PENDING
    Then error banner shows order no longer pending message

  AC-08:
    Given claim fails with ACTIVE_CLAIM_EXISTS
    Then error banner shows another outlet claimed it message

  AC-09:
    Given claim fails with INVENTORY_INSUFFICIENT
    Then error banner shows insufficient stock message
}
