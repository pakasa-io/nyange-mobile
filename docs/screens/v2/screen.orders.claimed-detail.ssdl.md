// @import shared.layout.ssdl.md#DefaultShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.models.ssdl.md#idempotency_key
// @import shared.models.ssdl.md#order_status
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN ClaimedOrderDetail v1

META {
  feature: Orders / Outlet Operations
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator views full claimed order detail including the full delivery address
  (revealed after claim). Hosts two primary actions: Mark Ready (transitions to
  READY_FOR_PICKUP and creates DeliveryTask) and Cancel Claim (returns order to pool).
  Also supports empty returns reconciliation for supervisors.
}

SCOPE {
  in:
    - Full order detail with delivery address (PII visible post-claim)
    - Mark Order Ready (POST /v1/orders/:id/ready)
    - Cancel Claim (POST /v1/orders/:id/claim/cancel)
    - Status-dependent button visibility

  out:
    - Delivery assignment/pickup (delivery agent screens)
    - Customer contact
}

ROUTE {
  path: /orders/claimed/:order_id
  type: screen
  auth: required
  params: {
    order_id!: ID
    outlet_id!: ID
  }
  deep_links: ["/orders/:order_id"]  // role-resolved to this screen for operators
}

ACTORS {
  primary: Outlet Operator
  systems: [OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: ClaimedOrders when order row tapped
  - from: PendingOrderPreview after successful claim
  - from: DeepLink (/orders/:id role-resolved to outlet)
}

EXIT {
  - to: ClaimedOrders on Cancel Claim success or back
}

MODEL {
  $order_id!: ID
  $outlet_id!: ID
  $order?: OnlineOrder
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"
  $error_msg?: String
  $is_loading: Boolean := false
  $is_marking_ready: Boolean := false
  $is_cancelling: Boolean := false
  $mark_ready_confirm_open: Boolean := false
  $cancel_confirm_open: Boolean := false
  $idempotency_key?: String

  $order_status ==> $order.status
  $can_mark_ready ==> $order_status == "CLAIMED" && $outlet_is_active
  $can_cancel_claim ==> $order_status in ["CLAIMED", "READY_FOR_PICKUP"]
  $awaiting_pickup ==> $order_status == "READY_FOR_PICKUP"
  $post_pickup ==> $order_status in ["OUT_FOR_DELIVERY", "DELIVERED", "DELIVERY_FAILED", "CUSTOMER_CANCELLED"]
}

DATA {
  source: remote
  read:
    - route_param: order_id
    - route_param: outlet_id
    - remote: GET /v1/orders/:order_id
        cache: none
  write:
    - analytics: order management events
}

COPY {
  claimed_detail.title: "Order Detail"
  claimed_detail.section_items: "Items"
  claimed_detail.section_address: "Delivery Address"
  claimed_detail.mark_ready: "Mark Ready for Pickup"
  claimed_detail.awaiting_pickup: "Awaiting Pickup"
  claimed_detail.cancel_claim: "Release Order"
  claimed_detail.mark_ready_title: "Mark order as ready?"
  claimed_detail.mark_ready_body: "Delivery agents will be notified. Ensure cylinders are packed and ready."
  claimed_detail.cancel_claim_title: "Release this order?"
  claimed_detail.cancel_claim_body: "The order will return to the pending pool and your stock reservation will be released."
  claimed_detail.error.not_active: "Order not in correct state. Please refresh."
  claimed_detail.release_note_placeholder: "Optional note (no personal information)"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #mark_ready_dialog, #cancel_dialog, #overlay]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    children: [#order_header, #outlet_banner, #items_section, #address_section, #totals_section, #error_banner]
  }

  #order_header: HStack {
    in: #content
    align: main:space_between cross:center
    children: [#order_no_txt, #status_badge]
  }
  #order_no_txt: Txt { in: #order_header text: $order.order_no style: heading_md }
  #status_badge: Badge { in: #order_header text: localizeStatus($order_status) style: label_md }

  #outlet_banner: Banner {
    in: #content
    type: warning
    text: copy.common.outlet_not_active
    visible_when: !$outlet_is_active
  }

  #items_section: VStack { in: #content pos: below(#order_header, lg) gap: sm children: [#items_label, #items_list] }
  #items_label: Txt { in: #items_section text: copy.claimed_detail.section_items style: heading_sm }
  #items_list: VStack { in: #items_section gap: xs }

  #address_section: VStack { in: #content pos: below(#items_section, lg) gap: sm children: [#addr_label, #addr_body] }
  #addr_label: Txt { in: #address_section text: copy.claimed_detail.section_address style: heading_sm }
  #addr_body: VStack { in: #address_section gap: xs }

  #totals_section: HStack {
    in: #content
    align: main:space_between
    children: [#total_label, #total_value]
  }
  #total_label: Txt { in: #totals_section text: copy.common.field.total style: label_md }
  #total_value: Txt { in: #totals_section text: formatMoney($order.total_minor, $order.currency) style: heading_sm }

  #error_banner: Banner { in: #content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    gap: sm
    visible_when: !$post_pickup
    children: [#mark_ready_btn, #awaiting_label, #cancel_claim_btn]
  }

  #mark_ready_btn: Btn {
    in: #footer
    text: copy.claimed_detail.mark_ready
    size: w:fill h:lg
    style: label_lg
    visible_when: $can_mark_ready
    loading_when: $is_marking_ready
    enabled_when: $can_mark_ready && !$is_marking_ready
    on_tap: { $mark_ready_confirm_open := true }
    a11y: "Mark order ready for pickup"
  }

  #awaiting_label: Txt {
    in: #footer
    text: copy.claimed_detail.awaiting_pickup
    style: body_md
    align: center
    visible_when: $awaiting_pickup
  }

  #cancel_claim_btn: Btn {
    in: #footer
    text: copy.claimed_detail.cancel_claim
    size: w:fill h:md
    style: label_md
    visible_when: $can_cancel_claim
    loading_when: $is_cancelling
    enabled_when: $can_cancel_claim && !$is_cancelling
    on_tap: { $cancel_confirm_open := true }
    a11y: "Release this order back to pending pool"
  }

  #mark_ready_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $mark_ready_confirm_open
    children: [#mrd_title, #mrd_body, #mrd_actions]
  }
  #mrd_title: Txt { in: #mark_ready_dialog text: copy.claimed_detail.mark_ready_title style: heading_md }
  #mrd_body: Txt { in: #mark_ready_dialog text: copy.claimed_detail.mark_ready_body style: body_md }
  #mrd_actions: HStack { in: #mark_ready_dialog gap: md children: [#mrd_cancel, #mrd_confirm] }
  #mrd_cancel: Btn { in: #mrd_actions text: copy.common.action.cancel on_tap: { $mark_ready_confirm_open := false } style: label_md }
  #mrd_confirm: Btn {
    in: #mrd_actions
    text: copy.claimed_detail.mark_ready
    style: label_md
    loading_when: $is_marking_ready
    enabled_when: !$is_marking_ready
    on_tap: markReady()
  }

  #cancel_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $cancel_confirm_open
    children: [#cd_title, #cd_body, #cd_note, #cd_actions]
  }
  #cd_title: Txt { in: #cancel_dialog text: copy.claimed_detail.cancel_claim_title style: heading_md }
  #cd_body: Txt { in: #cancel_dialog text: copy.claimed_detail.cancel_claim_body style: body_md }
  #cd_note: Input { in: #cancel_dialog label: copy.claimed_detail.release_note_placeholder bind: $cancel_reason keyboard: text validation: none size: w:fill h:lg }
  #cd_actions: HStack { in: #cancel_dialog gap: md children: [#cd_keep, #cd_confirm] }
  #cd_keep: Btn { in: #cd_actions text: copy.common.action.cancel on_tap: { $cancel_confirm_open := false } style: label_md }
  #cd_confirm: Btn {
    in: #cd_actions
    text: copy.claimed_detail.cancel_claim
    style: label_md
    loading_when: $is_cancelling
    enabled_when: !$is_cancelling
    on_tap: cancelClaim()
  }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadOrder.succeeded }
  @error { trigger: loadOrder.failed }
  @marking_ready { trigger: markReady.started }
  @cancelling { trigger: cancelClaim.started }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + markReady.success -> @loaded  // status updates in-place
  @loaded + cancelClaim.success -> exit
}

LIFECYCLE {
  on screen.appear do loadOrder()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #mark_ready_dialog { enter: slide_up(sm) reduced_motion: instant }
  #cancel_dialog { enter: slide_up(sm) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: Full delivery address shown (outlet has claimed the order).
  BR-02: Mark Ready only visible/enabled when order is CLAIMED and outlet is ACTIVE.
  BR-03: Cancel Claim visible when CLAIMED or READY_FOR_PICKUP (pre-pickup).
  BR-04: Both actions require Idempotency-Key.
  BR-05: RESOURCE_VERSION_CONFLICT (409) on Mark Ready → refresh and retry.
  BR-06: Cancel reason is safe operational text only — no PII allowed in reason field.
  BR-07: Post-pickup statuses (OUT_FOR_DELIVERY, etc.) hide action buttons.
}

ACTIONS {
  loadOrder() {
    set @loading
    response = await OrdersAPI.getOrder($order_id)
    match response.status:
      200 => { $order := response.body.data; set @loaded }
      404 => { $error_msg := copy.common.error.not_found; set @error }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  markReady() {
    resolveIdempotencyKey("mark_ready_" + $order_id)
    $is_marking_ready := true
    $mark_ready_confirm_open := false
    $error_msg := null

    response = await OrdersAPI.markReady($order_id, { idempotency_key: $idempotency_key })
    $is_marking_ready := false

    match response.status:
      200 => {
        emit order_marked_ready { order_id: $order_id }
        loadOrder()  // refresh to show READY_FOR_PICKUP status
      }
      409 RESOURCE_VERSION_CONFLICT => {
        $error_msg := copy.common.error.version_conflict
        loadOrder()
      }
      409 OUTLET_NOT_ACTIVE => {
        $outlet_status := "SUSPENDED"
        $error_msg := copy.common.outlet_not_active
      }
      else => { $error_msg := copy.claimed_detail.error.not_active }
  }

  cancelClaim() {
    resolveIdempotencyKey("cancel_claim_" + $order_id)
    $is_cancelling := true
    $cancel_confirm_open := false
    $error_msg := null

    response = await OrdersAPI.cancelClaim($order_id, {
      reason: $cancel_reason,
      idempotency_key: $idempotency_key
    })
    $is_cancelling := false

    match response.status:
      200 => {
        emit claim_cancelled { order_id: $order_id }
        nav_back()  // returns to ClaimedOrders
      }
      409 ORDER_NOT_CANCELLABLE => {
        $error_msg := copy.order_detail.not_cancellable
        loadOrder()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadOrder()
  on tap #mark_ready_btn do { $mark_ready_confirm_open := true }
  on tap #mrd_cancel do { $mark_ready_confirm_open := false }
  on tap #mrd_confirm do markReady()
  on tap #cancel_claim_btn do { $cancel_confirm_open := true }
  on tap #cd_keep do { $cancel_confirm_open := false }
  on tap #cd_confirm do cancelClaim()
}

API {
  OrdersAPI.getOrder {
    request: GET /v1/orders/:order_id
    auth: bearer
    success 200: { data: OnlineOrder }
    errors: {
      401: session_expired  // handled: globally
      404: not_found        // handled: ERR-404
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }

  OrdersAPI.markReady {
    request: POST /v1/orders/:order_id/ready
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired           // handled: globally
      409: order_not_pending         // handled: ERR-409
      409: outlet_not_active         // handled: ERR-409
      409: resource_version_conflict // handled: ERR-409-vc
      500: server_error              // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }

  OrdersAPI.cancelClaim {
    request: POST /v1/orders/:order_id/claim/cancel
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { reason: String|null }
    success 200: { data: OnlineOrder }
    errors: {
      401: session_expired          // handled: globally
      409: order_not_cancellable    // handled: ERR-409
      409: outlet_not_active        // handled: ERR-409
      500: server_error             // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on cancelClaim.success -> ClaimedOrders { presentation: pop }
  back_behavior { default: pop_to ClaimedOrders }
}

ANALYTICS {
  claimed_detail_viewed { trigger: screen.view; props: { order_id: $order_id, status: $order_status } }
  mark_ready_tapped { trigger: tap #mrd_confirm; props: { order_id: $order_id } }
  order_marked_ready { trigger: markReady.success; props: { order_id: $order_id } }
  cancel_claim_tapped { trigger: tap #cd_confirm; props: { order_id: $order_id } }
  claim_cancelled { trigger: cancelClaim.success; props: { order_id: $order_id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Order Detail"
  focus_order: [#order_header, #items_section, #address_section, #mark_ready_btn, #cancel_claim_btn]
  screen_reader {
    #status_badge: "Status: {status}"
    #mark_ready_btn: "Mark order ready for pickup"
    #cancel_claim_btn: "Release order back to pending pool"
    #error_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: 404; ui: show not found error; recovery: go back }
  ERR-409 {
    when: ORDER_NOT_PENDING or ORDER_NOT_CANCELLABLE
    ui: show error and refresh order status
    recovery: no action available
  }
  ERR-409-vc {
    when: RESOURCE_VERSION_CONFLICT
    ui: show copy.common.error.version_conflict; refresh order
    recovery: retry mark_ready
  }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given claimed order (CLAIMED status)
    Then full delivery address is shown
    And "Mark Ready" button is visible

  AC-02:
    Given order is READY_FOR_PICKUP
    Then "Mark Ready" is replaced by "Awaiting Pickup" label
    And "Release Order" is still visible

  AC-03:
    Given order is OUT_FOR_DELIVERY or later
    Then action buttons are hidden

  AC-04:
    Given user taps Mark Ready and confirms
    Then POST /v1/orders/:id/ready called with Idempotency-Key
    And status updates to READY_FOR_PICKUP

  AC-05:
    Given user taps Release Order and confirms
    Then POST /v1/orders/:id/claim/cancel called
    And user returns to ClaimedOrders list

  AC-06:
    Given outlet is SUSPENDED
    Then Mark Ready is disabled and banner shown
