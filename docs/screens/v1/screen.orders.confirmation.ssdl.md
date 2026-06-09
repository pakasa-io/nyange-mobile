# screen.orders.confirmation.ssdl.md — Order Confirmation Screen
#
# Post-order creation success screen with order details and navigation options.

SCREEN OrderConfirmation v1

META {
  feature: Orders
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display a success confirmation after the customer places an order. Show the order number, placement timestamp, and provide navigation to view the order or continue shopping. Emit order_placed analytics event.
}

SCOPE {
  in:
    - Success illustration / icon
    - Order number display
    - Placement timestamp (formatted)
    - "View My Orders" primary button
    - "Continue Shopping" secondary button
    - analytics: order_placed event

  out:
    - Delivery ETA (not available at order time)
    - Order status timeline
    - Share order details
}

ROUTE {
  path: /orders/:order_id/confirmed
  type: screen
  auth: required
  params: {
    order_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.primary-btn.ssdl.md
uses: layout.default

MODEL {
  $order_id!: ID
  $order_no: String := ""
  $order_placed_at: DateTime
  $order_placed_at_display: String := ""
  $is_loaded: Boolean := false
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    align: center

    children {
      #confirmation_body: VStack {
        pos: parent.center
        align: center
        gap: lg

        children {
          #success_illustration: Img {
            size: w:xl h:xl
            source: "order_success_illustration"
            a11y: "Order successfully placed"
          }

          #title: Txt {
            text: copy.orders.confirmation.title
            size: xxl
            align: center
          }

          #message: Txt {
            text: "Your order " + $order_no + " has been placed."
            size: md
            align: center
          }

          #order_details: VStack {
            gap: xs
            align: center
            pad: md
            uses: #order_details_section

            children {
              #order_no_row: HStack {
                gap: sm
                align: main:center cross:center

                children {
                  #order_no_label: Txt {
                    text: "Order Number"
                    size: sm
                  }

                  #order_no_value: Txt {
                    text: $order_no
                    size: lg
                  }
                }
              }

              #placed_at_row: Txt {
                text: $order_placed_at_display
                size: sm
                align: center
              }
            }
          }

          #action_buttons: VStack {
            gap: md
            size: w:fill h:hug
            align: center

            children {
              #view_orders_btn: Btn {
                text: "View My Orders"
                size: w:fill h:lg
                on_tap: nav MyOrders { replace_stack: true }
              }

              #continue_shopping_btn: Btn {
                text: "Continue Shopping"
                size: w:fill h:lg
                style: secondary
                on_tap: nav Catalog { replace_stack: true }
              }
            }
          }
        }
      }
    }
  }
}

STATES {
  @displaying {
    trigger: screen.view
    ui: show success content with order details
    allowed_actions: [viewOrders, continueShopping]
  }
}

BUSINESS_RULES {
  BR-01: This screen is always entered after successful order placement only
  BR-02: order_placed event must fire once and only once on screen view
  BR-03: Both navigation actions replace the current stack (checkout + confirmation)
}

ACTIONS {
  loadConfirmation() {
    response = await OrdersAPI.getOrder($order_id)

    match response.status:
      200 => {
        $order_no := response.data.order_no
        $order_placed_at := response.data.created_at
        $order_placed_at_display := formatDateTime($order_placed_at, "MMM d, yyyy 'at' h:mm a")
        $is_loaded := true

        emit order_placed {
          order_id: $order_id,
          order_no: $order_no,
          order_total_minor: response.data.total_minor,
          item_count: count(response.data.items),
          currency: response.data.currency
        }
      }
      else => {
        emit order_placed_fetch_failed {
          order_id: $order_id,
          error_code: response.status
        }
      }
  }
}

FLOW {
  on screen.view do loadConfirmation()
  on tap #view_orders_btn do nav MyOrders { replace_stack: true }
  on tap #continue_shopping_btn do nav Catalog { replace_stack: true }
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
      items: Array(OrderItem)
      created_at: DateTime
    }

    errors: {
      404: not_found
      401: unauthorized
      500: server_error
    }

    timeout_ms: 5000
    retry: none
    auth: required
  }
}

NAVIGATION {
  on tap #view_orders_btn -> MyOrders {
    route: /orders/my
    replace_stack: true
  }

  on tap #continue_shopping_btn -> Catalog {
    route: /catalog
    replace_stack: true
  }
}

ANALYTICS {
  order_placed {
    trigger: screen.view (once)
    props: {
      order_id: $order_id
      order_no: $order_no
      order_total_minor: response.data.total_minor
      item_count: count(response.data.items)
      currency: response.data.currency
    }
  }

  order_placed_fetch_failed {
    trigger: loadConfirmation failure
    props: {
      order_id: $order_id
      error_code: response.status
    }
  }

  order_confirmation_view_orders_tap {
    trigger: tap #view_orders_btn
  }

  order_confirmation_continue_shopping_tap {
    trigger: tap #continue_shopping_btn
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Order Placed Successfully"

  focus_order: [
    #view_orders_btn,
    #continue_shopping_btn
  ]

  screen_reader {
    #title: "Order Placed"
    #message: "Your order $order_no has been placed"
    #order_no_value: "Order number $order_no"
    #view_orders_btn: "View My Orders button"
    #continue_shopping_btn: "Continue Shopping button"
    #success_illustration: "Success illustration"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-404 {
    when: OrdersAPI.getOrder returns 404
    ui: still show confirmation screen with available data (order_id from route param)
    recovery: user can navigate away
  }

  ERR-FETCH-FAIL {
    when: OrdersAPI.getOrder fails for any reason
    ui: still show confirmation screen; order was placed successfully
    recovery: user navigates to MyOrders to confirm
  }
}

ACCEPTANCE {
  AC-01:
    Given user arrives at OrderConfirmation from Checkout
    Then success illustration is displayed
    And order_no is shown
    And placement timestamp is displayed

  AC-02:
    Given confirmation screen is displayed
    Then "View My Orders" button is visible
    And "Continue Shopping" button is visible

  AC-03:
    Given user taps "View My Orders"
    Then navigation to MyOrders occurs with stack replaced

  AC-04:
    Given user taps "Continue Shopping"
    Then navigation to Catalog occurs with stack replaced

  AC-05:
    Given screen loads
    Then order_placed analytics event is emitted with order details

  AC-06:
    Given OrdersAPI.getOrder fails
    Then confirmation screen still shows (order was placed)
    And user can navigate away
}
