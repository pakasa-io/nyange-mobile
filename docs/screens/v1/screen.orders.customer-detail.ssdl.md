# screen.orders.customer-detail.ssdl.md — Order Detail (Customer) Screen
#
# Customer's full order detail view with items, delivery address, cancel action,
# and confirmation dialog for cancellation.

SCREEN OrderDetailCustomer v1

META {
  feature: Orders
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display the full detail of a customer's order: order number, status badge, item list with quantities and line totals, full delivery address (since customer owns the order), total, and timestamp. Support order cancellation for PENDING, CLAIMED, and READY_FOR_PICKUP statuses via a confirmation dialog.
}

SCOPE {
  in:
    - Order number, status badge, and placement timestamp
    - Item list with product name, vendor, size, quantity, unit price, line total
    - Full delivery address (all fields visible for customer)
    - Total with currency
    - "Cancel Order" button (visible for cancellable statuses)
    - Cancel confirmation dialog
    - Loading, populated, cancelling, cancelled, and error states

  out:
    - Claim management (outlet operator view, separate screen)
    - Delivery task tracking (delivery agent view, separate screen)
    - Invoice generation (future roadmap)
}

ROUTE {
  path: /orders/:order_id
  type: screen
  auth: required
  params: {
    order_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: shared.order-model.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.confirmation-dialog.ssdl.md
uses: components.error-banner.ssdl.md
uses: components.skeleton-loader.ssdl.md
uses: layout.default

MODEL {
  $order_id!: ID
  $order_no: String := ""
  $order_status: String := ""
  $order_status_label: String := ""
  $order_total_minor: Integer := 0
  $order_currency: String := "KES"
  $total_display ==> formatMoney($order_total_minor, $order_currency)
  $order_items: Array(OrderItem)
  $order_created_at: DateTime
  $order_created_at_display: String := ""

  $recipient_name?: String
  $recipient_phone?: String
  $address_line1?: String
  $address_line2?: String
  $locality?: String
  $city?: String
  $administrative_area?: String
  $country_code?: String
  $delivery_instructions?: String
  $customer_note?: String

  $can_cancel ==> $order_status in [PENDING, CLAIMED, READY_FOR_PICKUP]

  $is_loading: Boolean := true
  $is_cancelling: Boolean := false
  $has_error: Boolean := false
  $error_msg?: String

  $cancel_dialog_visible: Boolean := false
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #cancel_footer]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [preserve_scroll_position]

    children {
      #back_btn: IconBtn {
        pos: top.left
        size: sm
        icon: "arrow_back"
        on_tap: nav.back()
        a11y: "Back to orders"
      }

      #loading_skeleton: Skeleton {
        pos: top
        size: w:fill h:screen
        type: detail
        visible_when: $is_loading
      }

      #error_banner: Banner {
        pos: top
        size: w:fill h:hug
        visible_when: $has_error
        text: $error_msg?
        retry_action: retry: loadOrder()
        retry_label: copy.common.retry
      }

      #order_detail: VStack {
        pos: top
        gap: lg
        visible_when: !$is_loading && !$has_error

        children {
          #order_header: VStack {
            gap: sm

            children {
              #order_no: Txt {
                text: copy.orders.detail.order_no + " " + $order_no
                size: xl
                align: start
              }

              #order_meta: HStack {
                align: main:space_between cross:center

                children {
                  #status_badge: Badge {
                    text: $order_status_label
                    size: sm
                    uses: components.status-badge
                  }

                  #created_at: Txt {
                    text: $order_created_at_display
                    size: xs
                  }
                }
              }

              #cancelled_notice: Banner {
                text: copy.orders.detail.cancelled
                visible_when: $order_status == CUSTOMER_CANCELLED
              }
            }
          }

          #items_section: VStack {
            gap: md

            children {
              #items_title: Txt {
                text: copy.orders.detail.items
                size: md
                align: start
              }

              repeat_for: $order_items as $item

              children {
                #order_item_row: VStack {
                  gap: xxs
                  pad: md
                  uses: #item_row

                  children {
                    #item_header: HStack {
                      align: main:space_between cross:start

                      children {
                        #item_name: Txt {
                          text: $item.product_name
                          size: md
                          align: start
                        }

                        #item_line_total: Txt {
                          text: formatMoney($item.line_total_minor, $order_currency)
                          size: md
                          align: end
                        }
                      }
                    }

                    #item_meta: HStack {
                      align: main:space_between cross:center

                      children {
                        #item_details: Txt {
                          text: $item.vendor_name + " | " + $item.size_code + " × " + string($item.quantity)
                          size: sm
                        }

                        #item_unit_price: Txt {
                          text: formatMoney($item.unit_price_minor, $order_currency) + " each"
                          size: xs
                        }
                      }
                    }
                  }
                }
              }
            }
          }

          #delivery_section: VStack {
            gap: sm
            pad: md

            children {
              #delivery_title: Txt {
                text: copy.orders.detail.delivery_address
                size: md
                align: start
              }

              #delivery_recipient: Txt {
                text: $recipient_name
                size: md
                visible_when: $recipient_name.exists
              }

              #delivery_phone: Txt {
                text: $recipient_phone
                size: sm
                visible_when: $recipient_phone.exists
              }

              #delivery_address_full: VStack {
                gap: xxs

                children {
                  #delivery_line1: Txt {
                    text: $address_line1
                    size: sm
                  }

                  #delivery_line2: Txt {
                    text: $address_line2?
                    size: sm
                    visible_when: $address_line2.exists
                  }

                  #delivery_locality_city: Txt {
                    text: $locality + ", " + $city
                    size: sm
                  }

                  #delivery_region: Txt {
                    text: $administrative_area?
                    size: sm
                    visible_when: $administrative_area.exists
                  }

                  #delivery_country: Txt {
                    text: $country_code
                    size: sm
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
            gap: xs
            pad: md
            visible_when: $customer_note.exists

            children {
              #note_title: Txt {
                text: "Your Note"
                size: sm
              }

              #note_text: Txt {
                text: $customer_note
                size: md
              }
            }
          }

          #total_section: HStack {
            align: main:space_between cross:center
            pad: md

            children {
              #total_label: Txt {
                text: copy.orders.detail.total
                size: lg
              }

              #total_value: Txt {
                text: $total_display
                size: lg
                align: end
              }
            }
          }

          #payment_info: HStack {
            align: main:space_between cross:center
            pad: md

            children {
              #payment_label: Txt {
                text: "Payment"
                size: sm
              }

              #payment_value: Txt {
                text: copy.orders.detail.cod
                size: sm
                align: end
              }
            }
          }
        }
      }
    }
  }

  #cancel_footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    visible_when: !$is_loading && !$has_error && $can_cancel

    children {
      #cancel_order_btn: Btn {
        text: copy.orders.detail.cancel
        size: w:fill h:lg
        style: destructive
        enabled_when: $can_cancel && !$is_cancelling
        loading_when: $is_cancelling
        on_tap: showCancelDialog()
      }
    }
  }

  #cancel_dialog: Modal {
    in: #screen
    layer: z:modal
    pos: parent.center
    visible_when: $cancel_dialog_visible
    uses: components.confirmation-dialog

    children {
      #dialog_title: Txt {
        text: copy.orders.detail.cancel_confirmation.title
      }

      #dialog_message: Txt {
        text: copy.orders.detail.cancel_confirmation.message
      }

      #dialog_actions: HStack {
        children {
          #cancel_btn: Btn {
            text: copy.common.cancel
            on_tap: dismissCancelDialog()
          }

          #confirm_btn: Btn {
            text: copy.orders.detail.cancel
            destructive: true
            loading_when: $is_cancelling
            on_tap: cancelOrder()
          }
        }
      }
    }
  }

  #cancel_success_banner: Banner {
    pos: bottom
    size: w:fill h:hug
    visible_when: $order_status == CUSTOMER_CANCELLED
    text: copy.orders.detail.cancelled
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton, hide #order_detail, hide #cancel_footer
    allowed_actions: []
  }

  @populated {
    trigger: loadOrder.success
    ui: hide #loading_skeleton, show #order_detail, show/hide #cancel_footer based on $can_cancel
    allowed_actions: [viewItems, tapCancel]
  }

  @dialog_visible {
    trigger: showCancelDialog()
    ui: show #cancel_dialog above content
    allowed_actions: [confirmCancel, dismissDialog]
  }

  @cancelling {
    trigger: cancelOrder.started
    ui: spinner in #confirm_btn, disable dialog actions
    allowed_actions: []
  }

  @cancelled {
    trigger: cancelOrder.success
    ui: hide #cancel_dialog, hide #cancel_footer, show #cancel_success_banner, update status badge
    allowed_actions: [viewOrder]
  }

  @error {
    trigger: loadOrder.failed or cancelOrder.failed
    ui: show #error_banner
    allowed_actions: [retry, dismiss]
  }
}

STATE_TRANSITIONS {
  @loading + loadOrder.success -> @populated
  @loading + loadOrder.failure -> @error
  @populated + tap #cancel_order_btn -> @dialog_visible
  @dialog_visible + tap #cancel_btn -> @populated
  @dialog_visible + tap #confirm_btn -> @cancelling
  @cancelling + cancelOrder.success -> @cancelled
  @cancelling + cancelOrder.failure -> @error (dialog dismisses)
  @error + tap #retry_btn -> @loading
}

BUSINESS_RULES {
  BR-01: Full delivery address is visible because the customer owns the order
  BR-02: Cancel button is only visible for PENDING, CLAIMED, READY_FOR_PICKUP statuses
  BR-03: Cancellation is irreversible; confirmation dialog is always shown
  BR-04: Once cancelled, the cancel button is permanently hidden
  BR-05: If the order is already out for delivery (OUT_FOR_DELIVERY), cancellation is not possible
  BR-06: Status badge color follows standard convention
  BR-07: Item prices shown are from the order snapshot (not current live price)
}

ACTIONS {
  loadOrder() {
    set @loading
    $is_loading := true
    $has_error := false
    $error_msg := null

    response = await OrdersAPI.getOrder($order_id)

    match response.status:
      200 => handleOrderLoaded(response.data)
      404 => {
        $has_error := true
        $error_msg := "Order not found."
        $is_loading := false
        set @error
      }
      else => {
        $has_error := true
        $error_msg := copy.common.error.generic
        $is_loading := false
        set @error
      }
  }

  handleOrderLoaded(data) {
    $order_no := data.order_no
    $order_status := data.status
    $order_status_label := mapStatusLabel(data.status)
    $order_total_minor := data.total_minor
    $order_currency := data.currency
    $order_items := data.items
    $order_created_at := data.created_at
    $order_created_at_display := formatDateTime(data.created_at, "MMM d, yyyy 'at' h:mm a")

    $recipient_name := data.delivery.recipient_name
    $recipient_phone := data.delivery.recipient_phone_e164
    $address_line1 := data.delivery.address_line1
    $address_line2 := data.delivery.address_line2
    $locality := data.delivery.locality
    $city := data.delivery.city
    $administrative_area := data.delivery.administrative_area
    $country_code := data.delivery.country_code
    $delivery_instructions := data.delivery.delivery_instructions
    $customer_note := data.customer_note

    $is_loading := false
    recompute $can_cancel
    recompute $total_display
    set @populated

    emit order_detail_viewed {
      order_id: $order_id,
      order_status: $order_status,
      order_total_minor: $order_total_minor,
      item_count: count($order_items)
    }
  }

  showCancelDialog() {
    $cancel_dialog_visible := true
    emit order_cancel_dialog_shown {
      order_id: $order_id
    }
  }

  dismissCancelDialog() {
    $cancel_dialog_visible := false
  }

  cancelOrder() {
    set @cancelling
    $is_cancelling := true
    $has_error := false
    $error_msg := null

    response = await OrdersAPI.cancelOrder($order_id)

    $is_cancelling := false
    $cancel_dialog_visible := false

    match response.status:
      200 => {
        $order_status := response.data.status
        $order_status_label := mapStatusLabel(response.data.status)
        recompute $can_cancel
        set @cancelled

        emit order_cancelled {
          order_id: $order_id,
          order_no: $order_no
        }
      }
      409 => {
        $has_error := true
        $error_msg := "Order cannot be cancelled. It may already be out for delivery."
        set @error
      }
      422 => {
        $has_error := true
        $error_msg := copy.orders.detail.not_cancellable
        set @error
      }
      else => {
        $has_error := true
        $error_msg := copy.common.error.generic
        set @error
      }
  }
}

FLOW {
  on screen.view do loadOrder()
  on tap #cancel_order_btn when $can_cancel do showCancelDialog()
  on tap #confirm_btn (in dialog) do cancelOrder()
  on tap #cancel_btn (in dialog) do dismissCancelDialog()
  on tap #back_btn do nav.back()
}

API {
  OrdersAPI.getOrder {
    request: GET /orders/:order_id

    params: {
      order_id: ID
    }

    success 200: {
      order_id: ID
      order_no: String
      status: String
      total_minor: Integer
      currency: String
      payment_method: String
      customer_note?: String
      created_at: DateTime
      updated_at: DateTime
      version: Integer
      items: Array(OrderItem)
      delivery: {
        recipient_name: String
        recipient_phone_e164: String
        address_line1: String
        address_line2?: String
        locality: String
        city: String
        administrative_area?: String
        country_code: String
        delivery_instructions?: String
      }
    }

    errors: {
      404: not_found
      401: unauthorized
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: required
  }

  OrdersAPI.cancelOrder {
    request: POST /orders/:order_id/cancel

    params: {
      order_id: ID
    }

    success 200: {
      order_id: ID
      status: String
      updated_at: DateTime
    }

    errors: {
      404: not_found
      401: unauthorized
      409: conflict (cannot cancel in current state)
      422: unprocessable
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: required
  }
}

NAVIGATION {
  back_behavior {
    default: previous_screen
    when cancelled: reload previous screen to reflect status change
  }
}

ANALYTICS {
  order_detail_viewed {
    trigger: screen.view
    props: {
      order_id: $order_id
      order_status: $order_status
      order_total_minor: $order_total_minor
      item_count: count($order_items)
    }
  }

  order_cancel_dialog_shown {
    trigger: tap #cancel_order_btn
    props: {
      order_id: $order_id
    }
  }

  order_cancelled {
    trigger: cancelOrder.success
    props: {
      order_id: $order_id
      order_no: $order_no
    }
  }

  order_cancel_failed {
    trigger: cancelOrder.failure
    props: {
      order_id: $order_id
      error_code: response.status
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [$recipient_name, $recipient_phone, $address_line1]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Order $order_no"

  focus_order: [
    #back_btn,
    order items in list order,
    #cancel_order_btn (if visible)
  ]

  screen_reader {
    #order_no: "Order $order_no"
    #status_badge: "Status: $order_status_label"
    #order_item_row: "$item.product_name, $item.vendor_name, $item.size_code, quantity $item.quantity, line total $item.line_total_minor"
    #delivery_section: announce full delivery address
    #total_value: "Total: $total_display, payment: Cash on Delivery"
    #cancel_order_btn: "Cancel Order button, destructive action"
    #cancel_dialog: announce "$dialog_title, $dialog_message"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-404 {
    when: OrdersAPI.getOrder returns 404
    ui: show #error_banner with "Order not found."
    recovery: user navigates back to orders list
  }

  ERR-409 {
    when: OrdersAPI.cancelOrder returns 409
    ui: show #error_banner with "Order cannot be cancelled."
    recovery: user dismissed and continues viewing order
  }

  ERR-422 {
    when: OrdersAPI.cancelOrder returns 422
    ui: show #error_banner with copy.orders.detail.not_cancellable
    recovery: user dismissed and continues viewing order
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry
  }

  ERR-SERVER {
    when: any API returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: tap retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens OrderDetailCustomer with valid order_id
    Then GET /orders/:order_id is called
    And loading skeleton is shown

  AC-02:
    Given order loads successfully
    Then order_no, status badge, item list, full delivery address, total, and created_at are displayed

  AC-03:
    Given order status is PENDING, CLAIMED, or READY_FOR_PICKUP
    Then "Cancel Order" button is visible in footer

  AC-04:
    Given order status is OUT_FOR_DELIVERY, DELIVERED, CUSTOMER_CANCELLED, or DELIVERY_FAILED
    Then "Cancel Order" button is NOT visible

  AC-05:
    Given user taps "Cancel Order"
    Then cancel confirmation dialog is shown

  AC-06:
    Given cancel confirmation dialog is shown
    When user taps "Cancel" (dialog button)
    Then dialog dismisses and order is unchanged

  AC-07:
    Given cancel confirmation dialog is shown
    When user taps "Cancel Order" (confirm)
    Then POST /orders/:order_id/cancel is called
    And dialog shows loading state

  AC-08:
    Given POST /orders/:order_id/cancel returns 200
    Then order status updates to CUSTOMER_CANCELLED
    And cancel button is hidden
    And cancelled banner is shown

  AC-09:
    Given POST /orders/:order_id/cancel returns 409 or 422
    Then error message is shown
    And order remains unchanged

  AC-10:
    Given order loads with delivery address
    Then all address fields are visible (recipient, phone, full address)
}
