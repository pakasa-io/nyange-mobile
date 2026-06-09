# screen.orders.checkout.ssdl.md — Order Checkout Screen
#
# Delivery address form + order review and confirmation.
# Captures delivery details, shows order summary, and places the order.

SCREEN Checkout v1

META {
  feature: Orders
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Collect delivery address details from the customer, display an order review summary with line items and total, and submit the order via POST /orders. On success, navigate to Order Confirmation.
}

SCOPE {
  in:
    - Delivery address form with required and optional fields
    - Order review section (read-only line items and total from cart)
    - "Confirm Order" primary CTA with loading state
    - Client-side validation for required fields
    - Loading state while placing order
    - Error handling for server-side validation (e.g., items not sellable)

  out:
    - Payment method selection (always Cash on Delivery)
    - Promo codes or discounts
    - Loyalty points
    - Address autocomplete (future roadmap)
}

ROUTE {
  path: /checkout
  type: screen
  auth: required
}

uses: shared.copy-keys.ssdl.md
uses: shared.order-model.ssdl.md
uses: components.error-banner.ssdl.md
uses: components.primary-btn.ssdl.md
uses: layout.default

MODEL {
  $recipient_name!: String := ""
  $recipient_phone_e164!: String := ""
  $address_line1!: String := ""
  $address_line2?: String
  $locality!: String := ""
  $city!: String := ""
  $administrative_area?: String
  $country_code: String := "KE"
  $delivery_instructions?: String
  $customer_note?: String

  $recipient_name_valid ==> length(trim($recipient_name)) > 0
  $recipient_phone_valid ==> matchesPhoneE164($recipient_phone_e164)
  $address_line1_valid ==> length(trim($address_line1)) > 0
  $locality_valid ==> length(trim($locality)) > 0
  $city_valid ==> length(trim($city)) > 0
  $country_valid ==> length($country_code) == 2
  $form_valid ==> $recipient_name_valid && $recipient_phone_valid && $address_line1_valid && $locality_valid && $city_valid && $country_valid

  $cart_items: Array(CartItem)
  $cart_total_minor ==> sum($cart_items, line_total_minor)
  $cart_count ==> count($cart_items)
  $currency: String := "KES"
  $total_display ==> formatMoney($cart_total_minor, $currency)
  $can_place_order ==> $form_valid && $cart_count > 0 && !$is_placing_order

  $is_placing_order: Boolean := false
  $is_loaded: Boolean := false
  $has_error: Boolean := false
  $error_msg?: String
  $submit_attempted: Boolean := false

  $order_result_id?: ID
  $order_result_no?: String
}

DATA {
  source: mixed

  read:
    - local: CartStore.getItems()
    - local: UserProfile.user (for default phone)

  write:
    - remote: POST /orders
    - local: CartStore.clear() (on success)
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#checkout_content, #checkout_footer]
  }

  #checkout_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll, preserve_scroll_position]

    children {
      #header: VStack {
        pos: top
        gap: xs

        children {
          #back_btn: IconBtn {
            pos: parent.left
            size: sm
            icon: "arrow_back"
            on_tap: nav.back()
            a11y: "Back to cart"
          }

          #title: Txt {
            text: copy.checkout.title
            size: xl
            align: start
          }
        }
      }

      #error_banner: Banner {
        pos: below(#header, md)
        size: w:fill h:hug
        visible_when: $has_error
        text: $error_msg?
        retry_label: $error_msg.contains("not available") ? "Update Cart" : copy.common.retry
        on_tap: $error_msg.contains("not available") ? nav Cart : placeOrder()
      }

      #address_form: VStack {
        pos: below(#header, md)
        gap: md
        uses: #address_section

        children {
          #form_title: Txt {
            text: "Delivery Details"
            size: md
            align: start
          }

          #recipient_name_input: Input {
            label: copy.checkout.recipient_name
            bind: $recipient_name
            keyboard: default
            size: w:fill h:lg
            required: true
            on_blur: validate $recipient_name
            on_change: clearError()
          }
          #recipient_name_error: Txt {
            text: validation_message($recipient_name)
            size: xs
            visible_when: ($submit_attempted or field.blur) && !$recipient_name_valid
          }

          #recipient_phone_input: Input {
            label: copy.checkout.phone
            bind: $recipient_phone_e164
            keyboard: phone
            size: w:fill h:lg
            required: true
            placeholder: "+254 712 345 678"
            on_blur: validate $recipient_phone_e164
            on_change: clearError()
          }
          #recipient_phone_error: Txt {
            text: "Enter a valid phone number"
            size: xs
            visible_when: ($submit_attempted or field.blur) && !$recipient_phone_valid
          }

          #address_line1_input: Input {
            label: copy.checkout.address_line1
            bind: $address_line1
            keyboard: default
            size: w:fill h:lg
            required: true
            on_blur: validate $address_line1
            on_change: clearError()
          }
          #address_line1_error: Txt {
            text: "Address is required"
            size: xs
            visible_when: ($submit_attempted or field.blur) && !$address_line1_valid
          }

          #address_line2_input: Input {
            label: copy.checkout.address_line2
            bind: $address_line2
            keyboard: default
            size: w:fill h:lg
          }

          #locality_input: Input {
            label: copy.checkout.locality
            bind: $locality
            keyboard: default
            size: w:fill h:lg
            required: true
            on_blur: validate $locality
            on_change: clearError()
          }
          #locality_error: Txt {
            text: "Neighborhood or area is required"
            size: xs
            visible_when: ($submit_attempted or field.blur) && !$locality_valid
          }

          #city_input: Input {
            label: copy.checkout.city
            bind: $city
            keyboard: default
            size: w:fill h:lg
            required: true
            on_blur: validate $city
            on_change: clearError()
          }
          #city_error: Txt {
            text: "City is required"
            size: xs
            visible_when: ($submit_attempted or field.blur) && !$city_valid
          }

          #administrative_area_input: Input {
            label: copy.checkout.region
            bind: $administrative_area
            keyboard: default
            size: w:fill h:lg
          }

          #country_code_select: Select {
            label: copy.checkout.country
            bind: $country_code
            size: w:fill h:lg
            options: country_code_options
            default: "KE"
          }

          #delivery_instructions_input: TextArea {
            label: copy.checkout.instructions
            bind: $delivery_instructions
            size: w:fill h:xl
            max_length: 500
          }

          #customer_note_input: TextArea {
            label: copy.checkout.note
            bind: $customer_note
            size: w:fill h:lg
            max_length: 500
          }
        }
      }

      #order_review: VStack {
        pos: below(#address_form, xl)
        gap: md
        pad: md
        uses: #review_section

        children {
          #review_title: Txt {
            text: copy.checkout.review.title
            size: md
            align: start
          }

          Divider {}

          #review_items: VStack {
            gap: sm
            visible_when: !$cart_empty

            repeat_for: $cart_items as $item

            children {
              #review_item_row: HStack {
                align: main:space_between cross:start
                size: w:fill h:hug

                children {
                  #review_item_info: VStack {
                    gap: xxs

                    children {
                      #review_item_name: Txt {
                        text: $item.product_name
                        size: sm
                        align: start
                      }

                      #review_item_meta: Txt {
                        text: $item.vendor_name + " | " + $item.size_code + " × " + $item.quantity
                        size: xs
                        align: start
                      }
                    }
                  }

                  #review_item_total: Txt {
                    text: formatMoney($item.line_total_minor, $item.currency)
                    size: sm
                    align: end
                  }
                }
              }
            }
          }

          Divider {}

          #review_total_row: HStack {
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #review_total_label: Txt {
                text: copy.cart.total
                size: lg
              }

              #review_total_value: Txt {
                text: $total_display
                size: lg
                align: end
              }
            }
          }

          #payment_method_row: HStack {
            align: main:space_between cross:center

            children {
              #payment_method_label: Txt {
                text: "Payment Method"
                size: sm
              }

              #payment_method_value: Txt {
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

  #checkout_footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard

    children {
      #confirm_order_btn: Btn {
        text: copy.checkout.confirm
        size: w:fill h:lg
        enabled_when: $can_place_order
        loading_when: $is_placing_order
        on_tap: placeOrder()
      }
    }
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show form, show review, enable place order if valid
    allowed_actions: [editForm, reviewOrder]
  }

  @loading {
    trigger: placeOrder.started
    ui: disable form, spinner in #confirm_order_btn, show overlay
    allowed_actions: []
  }

  @success {
    trigger: placeOrder.success
    ui: none (navigate away immediately)
    allowed_actions: []
  }

  @error {
    trigger: placeOrder.failed
    ui: show #error_banner, enable form, enable button
    allowed_actions: [editForm, retry]
  }

  @invalid {
    trigger: $submit_attempted and !$form_valid
    ui: show all field errors
    allowed_actions: [editForm]
  }
}

STATE_TRANSITIONS {
  @idle + tap #confirm_order_btn when $can_place_order -> @loading
  @idle + tap #confirm_order_btn when !$form_valid -> @invalid
  @loading + POST /orders 201 -> @success
  @loading + POST /orders error -> @error
  @error + tap #retry_btn -> @loading
  @invalid + input.changed -> @idle
}

VALIDATION {
  VAL-01: $recipient_name.empty => "Recipient name is required"
  VAL-02: $recipient_phone_e164.empty => "Phone number is required"
  VAL-03: !$recipient_phone_valid => "Enter a valid phone number"
  VAL-04: $address_line1.empty => "Address is required"
  VAL-05: $locality.empty => "Neighborhood or area is required"
  VAL-06: $city.empty => "City is required"
  VAL-07: length($country_code) != 2 => "Country is required"
}

VALIDATION_UI {
  show field error after:
    - field.blur
    - $submit_attempted == true

  clear field error when:
    - user edits field

  form_submit:
    - set $submit_attempted := true
    - show all field errors
}

BUSINESS_RULES {
  BR-01: Order is always Cash on Delivery (no payment selection)
  BR-02: Delivery address fields are stored as order metadata
  BR-03: Cart is cleared on successful order placement
  BR-04: Failed order placement does NOT clear cart
  BR-05: If server returns items-not-sellable, user must update cart
  BR-06: All monetary values in request are integer minor units
}

ACTIONS {
  loadCheckout() {
    $cart_items := CartStore.getItems()
    recompute $cart_total_minor
    recompute $total_display
    recompute $cart_count
    recompute $can_place_order

    prefillPhoneFromProfile()

    $is_loaded := true

    emit checkout_viewed {
      item_count: $cart_count,
      total_minor: $cart_total_minor
    }
  }

  prefillPhoneFromProfile() {
    if $recipient_phone_e164.empty:
      user = UserStore.getProfile()
      if user.phone.exists:
        $recipient_phone_e164 := user.phone
  }

  placeOrder() {
    $submit_attempted := true
    $has_error := false
    $error_msg := null

    validate $recipient_name
    validate $recipient_phone_e164
    validate $address_line1
    validate $locality
    validate $city
    validate $country_code

    if !$form_valid:
      set @invalid
      return

    if $cart_count == 0:
      $has_error := true
      $error_msg := "Your cart is empty. Please add items before placing an order."
      set @error
      return

    set @loading
    $is_placing_order := true

    body = buildOrderRequest()

    emit order_place_initiated {
      item_count: $cart_count,
      total_minor: $cart_total_minor,
      city: $city
    }

    response = await OrdersAPI.createOrder(body)

    $is_placing_order := false

    match response.status:
      201 => handleOrderSuccess(response.data)
      422 => handleOrderValidationError(response)
      409 => handleOrderConflict(response)
      else => handleOrderError(response)
  }

  buildOrderRequest() {
    return {
      items: map($cart_items, item => {
        product_id: item.$product_id,
        quantity: item.$quantity
      }),
      delivery: {
        recipient_name: trim($recipient_name),
        recipient_phone_e164: trim($recipient_phone_e164),
        address_line1: trim($address_line1),
        address_line2: trim($address_line2)?,
        locality: trim($locality),
        city: trim($city),
        administrative_area: trim($administrative_area)?,
        country_code: $country_code,
        delivery_instructions: trim($delivery_instructions)?
      },
      customer_note: trim($customer_note)?,
      payment_method: "CASH_ON_DELIVERY"
    }
  }

  handleOrderSuccess(data) {
    $order_result_id := data.order_id
    $order_result_no := data.order_no

    CartStore.clear()

    nav OrderConfirmation {
      route: /orders/:order_id/confirmed
      params: { order_id: $order_result_id }
      replace_stack: false
    }
  }

  handleOrderValidationError(response) {
    $has_error := true
    if response.code == "ITEMS_NOT_SELLABLE":
      $error_msg := copy.checkout.error.not_sellable
    else:
      $error_msg := response.message
    set @error

    emit order_place_failed {
      reason: response.code,
      item_count: $cart_count
    }
  }

  handleOrderConflict(response) {
    $has_error := true
    $error_msg := response.message
    set @error
  }

  handleOrderError(response) {
    $has_error := true
    $error_msg := copy.common.error.server
    set @error
  }

  clearError() {
    if $has_error:
      $has_error := false
      $error_msg := null
  }
}

FLOW {
  on screen.view do loadCheckout()
  on tap #confirm_order_btn when $can_place_order do placeOrder()
  on tap #back_btn do nav.back()
  on change #address_form when $has_error do clearError()
}

API {
  OrdersAPI.createOrder {
    request: POST /orders

    body: {
      items: Array(OrderItemRequest)
      delivery: DeliveryAddress
      customer_note?: String
      payment_method: String
    }

    success 201: {
      order_id: ID
      order_no: String
      status: String
      created_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      409: conflict (e.g., duplicate)
      422: unprocessable (e.g., ITEMS_NOT_SELLABLE)
      500: server_error
    }

    timeout_ms: 15000
    retry: none
    auth: required
  }
}

STRUCT DeliveryAddress {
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

STRUCT OrderItemRequest {
  product_id: ID
  quantity: Integer
}

NAVIGATION {
  on placeOrder.success -> OrderConfirmation {
    route: /orders/:order_id/confirmed
    params: { order_id: $order_result_id }
    presentation: push
  }
}

ANALYTICS {
  checkout_viewed {
    trigger: screen.view
    props: {
      item_count: $cart_count
      total_minor: $cart_total_minor
    }
  }

  order_place_initiated {
    trigger: tap #confirm_order_btn
    props: {
      item_count: $cart_count
      total_minor: $cart_total_minor
      city: $city
    }
  }

  order_place_failed {
    trigger: POST /orders failure
    props: {
      reason: response.code
      item_count: $cart_count
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [$recipient_phone_e164, $recipient_name, $address_line1]
  phone: hash_only
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Checkout - Delivery Address"

  focus_order: [
    #recipient_name_input,
    #recipient_phone_input,
    #address_line1_input,
    #address_line2_input,
    #locality_input,
    #city_input,
    #administrative_area_input,
    #country_code_select,
    #delivery_instructions_input,
    #customer_note_input,
    #confirm_order_btn
  ]

  screen_reader {
    required_fields: "Announce which fields are required"
    #review_total_row: "Total: $total_display, Cash on Delivery"
    #confirm_order_btn: "Confirm order button, $cart_count items, total $total_display"
    #error_banner: announce_when_visible
    field_errors: announce_when_visible "Field name, error message"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    recipient_name_return: next #recipient_phone_input
    recipient_phone_return: next #address_line1_input
    address_line1_return: next #address_line2_input
    address_line2_return: next #locality_input
    locality_return: next #city_input
    city_return: next #administrative_area_input
    administrative_area_return: next #delivery_instructions_input
    delivery_instructions_return: next #customer_note_input
    customer_note_return: done
  }
}

ERRORS {
  ERR-400 {
    when: OrdersAPI.createOrder returns 400
    ui: show #error_banner with response.message
    recovery: user corrects field values and retries
  }

  ERR-422 {
    when: OrdersAPI.createOrder returns 422 (ITEMS_NOT_SELLABLE)
    ui: show #error_banner with "Some items are no longer available. Please update your cart."
    recovery: user navigates back to cart to update
  }

  ERR-409 {
    when: OrdersAPI.createOrder returns 409
    ui: show #error_banner with response.message
    recovery: user retries
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: OrdersAPI.createOrder returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: tap retry
  }

  ERR-EMPTY-CART {
    when: $cart_count == 0 at submit time
    ui: show #error_banner with "Your cart is empty."
    recovery: user navigates to catalog
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens Checkout with items in cart
    Then delivery form fields are displayed
    And order review section shows line items and total
    And "Confirm Order" button is visible

  AC-02:
    Given all required fields empty
    And user taps "Confirm Order"
    Then field validation errors are displayed
    And order is not placed

  AC-03:
    Given valid delivery address and cart items
    When user taps "Confirm Order"
    Then POST /orders is called with correct body
    And "Confirm Order" button shows loading spinner

  AC-04:
    Given POST /orders returns 201
    Then cart is cleared
    And user navigates to OrderConfirmation

  AC-05:
    Given POST /orders returns 422 with ITEMS_NOT_SELLABLE
    Then error banner suggests updating cart
    And cart is NOT cleared

  AC-06:
    Given recipient_phone_e164 is empty
    Then user's profile phone is prefilled if available

  AC-07:
    Given delivery address form is valid but cart is empty
    Then error message about empty cart is shown
}
