// @import shared.layout.ssdl.md#DefaultShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.models.ssdl.md#idempotency_key
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN PendingOrderPreview v1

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
  Outlet operator reviews a PENDING order's non-PII details (items, total, delivery area)
  before deciding to claim. Full delivery address is NOT shown at this stage.
  Claim triggers the modal confirmation and calls POST /v1/orders/:id/claim.
}

SCOPE {
  in:
    - Non-PII order summary (items, total, delivery_area — no recipient name/phone/address)
    - Claim order (with Idempotency-Key)
    - Handle INVENTORY_INSUFFICIENT, ORDER_NOT_PENDING, ACTIVE_CLAIM_EXISTS, OUTLET_NOT_ACTIVE

  out:
    - Full delivery address (only after claim, visible in ClaimedOrderDetail)
    - Partial claims
}

ROUTE {
  path: /orders/pending/:order_id
  type: screen
  auth: required
  params: {
    order_id!: ID
    outlet_id!: ID
  }
}

ACTORS {
  primary: Outlet Operator
  systems: [OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: PendingOrderPool when order row tapped
}

EXIT {
  - to: ClaimedOrderDetail on successful claim
  - to: PendingOrderPool on back or if order no longer available
}

MODEL {
  $order_id!: ID
  $outlet_id!: ID
  $order?: PendingOrderSummary
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"
  $error_msg?: String
  $is_loading: Boolean := false
  $is_claiming: Boolean := false
  $claim_confirm_open: Boolean := false
  $idempotency_key?: String
}

DATA {
  source: remote
  read:
    - route_param: order_id
    - route_param: outlet_id
    - remote: GET /v1/orders/:order_id  // summary fields only
        cache: none
  write:
    - analytics: claim events
}

COPY {
  pending_preview.title: "Order Preview"
  pending_preview.section_items: "Items"
  pending_preview.delivery_area_label: "Delivery Area"
  pending_preview.total_label: "Total"
  pending_preview.claim: "Claim Order"
  pending_preview.claim_confirm_title: "Claim this order?"
  pending_preview.claim_confirm_body: "Your outlet will commit to fulfilling this order. Stock will be reserved."
  pending_preview.error.no_stock: "Insufficient stock for this order. Check your inventory before trying again."
  pending_preview.error.not_pending: "This order is no longer available."
  pending_preview.error.already_claimed: "This order has already been claimed."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer, #claim_dialog, #overlay]
  }

  #content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    children: [#order_header, #outlet_banner, #items_section, #area_section, #totals_section, #error_banner]
  }

  #order_header: HStack {
    in: #content
    align: main:space_between cross:center
    children: [#order_no_txt, #pending_badge]
  }
  #order_no_txt: Txt { in: #order_header text: $order.order_no style: heading_md }
  #pending_badge: Badge { in: #order_header text: copy.common.status.pending style: label_sm }

  #outlet_banner: Banner {
    in: #content
    type: warning
    text: copy.common.outlet_not_active.claim
    visible_when: !$outlet_is_active
  }

  #items_section: VStack {
    in: #content
    pos: below(#order_header, lg)
    gap: sm
    children: [#items_label, #items_list]
  }
  #items_label: Txt { in: #items_section text: copy.pending_preview.section_items style: heading_sm }
  #items_list: VStack { in: #items_section gap: xs }

  #area_section: HStack {
    in: #content
    pos: below(#items_section, md)
    align: main:space_between
    children: [#area_label, #area_value]
  }
  #area_label: Txt { in: #area_section text: copy.pending_preview.delivery_area_label style: label_md }
  #area_value: Txt { in: #area_section text: $order.delivery_area.locality + ", " + $order.delivery_area.city style: body_md }

  #totals_section: HStack {
    in: #content
    align: main:space_between
    children: [#total_label, #total_value]
  }
  #total_label: Txt { in: #totals_section text: copy.pending_preview.total_label style: label_md }
  #total_value: Txt { in: #totals_section text: formatMoney($order.total_minor, $order.currency) style: heading_sm }

  #error_banner: Banner {
    in: #content
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    animate: slide_down(sm)
    a11y: announce_when_visible
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    children: [#claim_btn]
  }

  #claim_btn: Btn {
    in: #footer
    text: copy.pending_preview.claim
    size: w:fill h:lg
    style: label_lg
    enabled_when: $outlet_is_active && !$is_claiming
    loading_when: $is_claiming
    on_tap: { $claim_confirm_open := true }
    a11y: "Claim this order"
  }

  #claim_dialog: Modal {
    in: #screen
    layer: z:modal
    visible_when: $claim_confirm_open
    children: [#cd_title, #cd_body, #cd_actions]
  }
  #cd_title: Txt { in: #claim_dialog text: copy.pending_preview.claim_confirm_title style: heading_md }
  #cd_body: Txt { in: #claim_dialog text: copy.pending_preview.claim_confirm_body style: body_md }
  #cd_actions: HStack { in: #claim_dialog gap: md children: [#cd_cancel, #cd_confirm] }
  #cd_cancel: Btn { in: #cd_actions text: copy.common.action.cancel style: label_md on_tap: { $claim_confirm_open := false } }
  #cd_confirm: Btn {
    in: #cd_actions
    text: copy.pending_preview.claim
    style: label_md
    loading_when: $is_claiming
    enabled_when: !$is_claiming
    on_tap: claimOrder()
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
  @claiming { trigger: claimOrder.started }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loading + api.failure -> @error
  @loaded + tap #claim_btn -> @loaded  // dialog shown
  @claiming + api.success -> exit (nav ClaimedOrderDetail)
  @claiming + api.failure -> @loaded
}

LIFECYCLE {
  on screen.appear do loadOrder()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #claim_dialog { enter: slide_up(sm) reduced_motion: instant }
  #error_banner { enter: slide_down(sm) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: No PII shown (no recipient name, phone, address). Only delivery_area.
  BR-02: Outlet must be ACTIVE to claim. Show banner if not.
  BR-03: Idempotency-Key required on POST /v1/orders/:id/claim.
  BR-04: INVENTORY_INSUFFICIENT (422) — show specific message about insufficient stock.
  BR-05: ORDER_NOT_PENDING (409) or ACTIVE_CLAIM_EXISTS (409) — order no longer available; go back.
  BR-06: On successful claim, navigate to ClaimedOrderDetail (full address now visible).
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

  claimOrder() {
    resolveIdempotencyKey("claim_order_" + $order_id + "_" + $outlet_id)
    $is_claiming := true
    $claim_confirm_open := false
    $error_msg := null

    emit claim_submitted { order_id: $order_id }

    response = await OrdersAPI.claimOrder($order_id, {
      outlet_id: $outlet_id,
      idempotency_key: $idempotency_key
    })

    $is_claiming := false

    match response.status:
      200 => {
        emit order_claimed { order_id: $order_id }
        nav ClaimedOrderDetail { order_id: $order_id, outlet_id: $outlet_id }
      }
      409 ORDER_NOT_PENDING => {
        $error_msg := copy.pending_preview.error.not_pending
        // Go back to pool after brief delay
      }
      409 ACTIVE_CLAIM_EXISTS => {
        $error_msg := copy.pending_preview.error.already_claimed
      }
      409 OUTLET_NOT_ACTIVE => {
        $outlet_status := "SUSPENDED"
        $error_msg := copy.common.outlet_not_active
      }
      422 INVENTORY_INSUFFICIENT => {
        $error_msg := copy.pending_preview.error.no_stock
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

FLOW {
  on screen.appear do loadOrder()
  on tap #claim_btn when $outlet_is_active do { $claim_confirm_open := true }
  on tap #cd_cancel do { $claim_confirm_open := false }
  on tap #cd_confirm do claimOrder()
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

  OrdersAPI.claimOrder {
    request: POST /v1/orders/:order_id/claim
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { outlet_id: ID }
    success 200: { data: OrderClaim }
    errors: {
      401: session_expired          // handled: globally
      404: not_found                // handled: ERR-404
      409: order_not_pending        // handled: ERR-409
      409: active_claim_exists      // handled: ERR-409
      409: outlet_not_active        // handled: ERR-409
      422: inventory_insufficient   // handled: ERR-422
      500: server_error             // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on claim.success -> ClaimedOrderDetail {
    route: /orders/claimed/:order_id
    params: { order_id: $order_id, outlet_id: $outlet_id }
  }
  back_behavior { default: pop_to PendingOrderPool }
}

ANALYTICS {
  pending_preview_viewed { trigger: screen.view; props: { order_id: $order_id } }
  claim_submitted { trigger: tap #cd_confirm; props: { order_id: $order_id, outlet_id: $outlet_id } }
  order_claimed { trigger: claimOrder.success; props: { order_id: $order_id } }
  claim_failed { trigger: claimOrder.failure; props: { error_code: Integer } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Order Preview"
  focus_order: [#order_header, #items_section, #area_section, #totals_section, #claim_btn]
  screen_reader {
    #claim_btn: "Claim this order"
    #error_banner: announce_when_visible
    #outlet_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-404 { when: order not found; ui: show error; recovery: go back }
  ERR-409 {
    when: ORDER_NOT_PENDING or ACTIVE_CLAIM_EXISTS
    ui: show "order no longer available" error
    recovery: go back to pool
  }
  ERR-422 {
    when: INVENTORY_INSUFFICIENT
    ui: show copy.pending_preview.error.no_stock
    recovery: check inventory then retry
  }
  ERR-500 { when: 5xx; ui: show generic error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given PendingOrderPreview opened
    Then items, delivery area, and total are shown
    And NO recipient name, phone, or full address is shown

  AC-02:
    Given outlet is SUSPENDED
    Then Claim button is disabled and banner shown

  AC-03:
    Given user taps Claim
    Then confirmation dialog appears

  AC-04:
    Given user confirms claim and API succeeds
    Then POST /v1/orders/:id/claim called with Idempotency-Key
    And user navigated to ClaimedOrderDetail

  AC-05:
    Given INVENTORY_INSUFFICIENT (422)
    Then specific stock error shown, user stays on screen

  AC-06:
    Given ORDER_NOT_PENDING (409)
    Then "no longer available" error shown
