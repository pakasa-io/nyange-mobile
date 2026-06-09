// @import shared.layout.ssdl.md#FormShell
// @import shared.components.ssdl.md#ErrorBanner
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN Checkout v1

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
  Customer enters delivery address and optional customer note, then places the online order.
  Calls POST /v1/orders. On success, navigates to OrderConfirmation with replace_stack.
}

SCOPE {
  in:
    - Delivery address form (all required/optional fields per API)
    - Customer note (optional)
    - Order summary (from cart, display-only)
    - Submit order with Idempotency-Key
    - Handle CATALOG_NOT_SELLABLE (some items became inactive)

  out:
    - Payment selection (COD only — no UI)
    - Price computation (server-authoritative)
    - Cart editing (Cart screen)
}

ROUTE {
  path: /orders/checkout
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Customer
  systems: [OrdersAPI, AnalyticsService]
}

ENTRY {
  - from: Cart when Checkout tapped
}

EXIT {
  - to: OrderConfirmation on success (replace_stack)
  - to: Cart on back
}

MODEL {
  // Delivery address fields
  $recipient_name!: String := ""
  $recipient_phone!: String := ""
  $address_line1!: String := ""
  $address_line2?: String := ""
  $locality!: String := ""
  $city!: String := ""
  $administrative_area?: String := ""
  $country_code!: String := ""
  $delivery_instructions?: String := ""
  $customer_note?: String := ""

  $error_msg?: String
  $is_loading: Boolean := false
  $submit_attempted: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  // Validation
  $name_valid ==> $recipient_name.length > 0 && $recipient_name.length <= 120
  $phone_valid ==> $recipient_phone.matches(e164_regex)
  $addr1_valid ==> $address_line1.length > 0 && $address_line1.length <= 160
  $locality_valid ==> $locality.length > 0 && $locality.length <= 120
  $city_valid ==> $city.length > 0 && $city.length <= 120
  $country_valid ==> $country_code.matches("[A-Z]{2}")
  $form_valid ==> $name_valid && $phone_valid && $addr1_valid && $locality_valid && $city_valid && $country_valid
  $can_submit ==> $form_valid && !$is_loading && !$is_offline
}

DATA {
  source: mixed
  read:
    - local: cart_items (for order summary display)
    - local: last_delivery_address? (optional prefill from last order)
  write:
    - analytics: order placement events
}

COPY {
  checkout.title: "Delivery Details"
  checkout.section_address: "Delivery Address"
  checkout.section_summary: "Order Summary"
  checkout.recipient_name: "Recipient Name"
  checkout.recipient_phone: "Recipient Phone"
  checkout.address_line1: "Address Line 1"
  checkout.address_line2: "Address Line 2 (optional)"
  checkout.locality: "Locality / Neighborhood"
  checkout.city: "City"
  checkout.administrative_area: "Region (optional)"
  checkout.country_code: "Country Code (2 letters)"
  checkout.instructions: "Delivery Instructions (optional)"
  checkout.customer_note: "Note to Outlet (optional)"
  checkout.total: "Total (estimated)"
  checkout.place_order: "Place Order"
  checkout.payment_method: "Cash on Delivery"
  checkout.error.catalog_not_sellable: "Some items in your cart are no longer available. Please update your cart."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#form_content, #form_footer, #form_overlay]
  }

  #form_content: Scroll {
    in: #screen
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#checkout_title, #summary_section, #address_section, #note_section, #error_section]
  }

  #checkout_title: Txt { in: #form_content text: copy.checkout.title style: heading_lg }

  #summary_section: VStack {
    in: #form_content
    pos: below(#checkout_title, lg)
    gap: sm
    children: [#summary_title, #summary_items, #payment_row]
  }
  #summary_title: Txt { in: #summary_section text: copy.checkout.section_summary style: heading_sm }
  #summary_items: VStack { in: #summary_section gap: xs }
  #payment_row: HStack {
    in: #summary_section
    align: main:space_between
    children: [#payment_label, #payment_value]
  }
  #payment_label: Txt { in: #payment_row text: "Payment" style: label_md }
  #payment_value: Txt { in: #payment_row text: copy.checkout.payment_method style: body_md }

  #address_section: VStack {
    in: #form_content
    pos: below(#summary_section, lg)
    gap: md
    children: [#address_title, #recipient_name_input, #recipient_phone_input,
               #addr1_input, #addr2_input, #locality_input, #city_input,
               #admin_area_input, #country_input, #instructions_input]
  }
  #address_title: Txt { in: #address_section text: copy.checkout.section_address style: heading_sm }

  #recipient_name_input: Input { in: #address_section label: copy.checkout.recipient_name bind: $recipient_name keyboard: text size: w:fill h:lg on_blur: validate $recipient_name }
  #recipient_phone_input: Input { in: #address_section label: copy.checkout.recipient_phone bind: $recipient_phone keyboard: phone size: w:fill h:lg on_blur: validate $recipient_phone }
  #addr1_input: Input { in: #address_section label: copy.checkout.address_line1 bind: $address_line1 keyboard: text size: w:fill h:lg on_blur: validate $address_line1 }
  #addr2_input: Input { in: #address_section label: copy.checkout.address_line2 bind: $address_line2 keyboard: text size: w:fill h:lg validation: none }
  #locality_input: Input { in: #address_section label: copy.checkout.locality bind: $locality keyboard: text size: w:fill h:lg on_blur: validate $locality }
  #city_input: Input { in: #address_section label: copy.checkout.city bind: $city keyboard: text size: w:fill h:lg on_blur: validate $city }
  #admin_area_input: Input { in: #address_section label: copy.checkout.administrative_area bind: $administrative_area keyboard: text size: w:fill h:lg validation: none }
  #country_input: Input { in: #address_section label: copy.checkout.country_code bind: $country_code keyboard: ascii size: w:fill h:lg maxlength: 2 autocapitalize: characters on_blur: validate $country_code }
  #instructions_input: TextArea { in: #address_section label: copy.checkout.instructions bind: $delivery_instructions size: w:fill h:hug maxlength: 500 validation: none }

  #note_section: VStack {
    in: #form_content
    pos: below(#address_section, md)
    gap: sm
    children: [#note_input]
  }
  #note_input: TextArea { in: #note_section label: copy.checkout.customer_note bind: $customer_note size: w:fill h:hug maxlength: 500 validation: none }

  #error_section: Banner {
    in: #form_content
    type: error
    text: $error_msg
    visible_when: $error_msg.exists
    animate: slide_down(sm)
    a11y: announce_when_visible
  }

  #form_footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    children: [#place_order_btn]
  }

  #place_order_btn: Btn {
    in: #form_footer
    text: copy.checkout.place_order
    size: w:fill h:lg
    style: label_lg
    enabled_when: $can_submit
    loading_when: $is_loading
    on_tap: placeOrder()
    a11y: "Place Order button"
  }

  #form_overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_loading
  }
}

STATES {
  @idle { trigger: screen.view; ui: show form }
  @loading { trigger: placeOrder.started; ui: disable form, show spinner }
  @error { trigger: placeOrder.failed; ui: show #error_section, enable form }
  @success { trigger: placeOrder.succeeded }
}

STATE_TRANSITIONS {
  @idle + tap #place_order_btn when $can_submit -> @loading
  @loading + api.success -> @success
  @loading + api.failure -> @error
  @error + input.changed -> @idle
  @success -> exit (replace_stack to OrderConfirmation)
}

LIFECYCLE {
  on screen.appear do prefillAddress()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
  #error_section { enter: slide_down(sm) reduced_motion: instant }
}

VALIDATION {
  VAL-01: $recipient_name.empty => "Recipient name is required"
  VAL-02: $recipient_name.length > 120 => "Name must be 120 characters or fewer"
  VAL-03: !$recipient_phone.matches(e164_regex) => "Enter a valid phone with country code"
  VAL-04: $address_line1.empty => "Address line 1 is required"
  VAL-05: $locality.empty => "Locality is required"
  VAL-06: $city.empty => "City is required"
  VAL-07: !$country_code.matches("[A-Z]{2}") => "Enter a 2-letter country code (e.g. KE)"
}

VALIDATION_UI {
  show field error after: [field.blur, submit attempted]
  clear field error when: user edits field
  form_submit: set $submit_attempted := true; show all field errors
}

BUSINESS_RULES {
  BR-01: Idempotency-Key generated per placeOrder attempt; same key on retry.
  BR-02: CATALOG_NOT_SELLABLE (409) means one or more products became inactive; prompt user to update cart.
  BR-03: No client-side total computation submitted — server is authoritative.
  BR-04: No offline submission — disable #place_order_btn when $is_offline.
  BR-05: On success, per-order Cedar grants are created server-side automatically.
  BR-06: Navigation to OrderConfirmation uses replace_stack — user cannot back to Checkout.
}

ACTIONS {
  prefillAddress() {
    last = localLoad("last_delivery_address")
    if last.exists:
      $recipient_name := last.recipient_name
      $recipient_phone := last.recipient_phone
      $address_line1 := last.address_line1
      // etc.
  }

  placeOrder() {
    $submit_attempted := true
    if !$form_valid: set @idle; return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("place_order")
    set @loading
    $is_loading := true
    $error_msg := null

    emit order_checkout_submitted { item_count: cart.items.count }

    response = await OrdersAPI.createOrder({
      items: cart.items.map(i => ({ product_id: i.product_id, quantity: i.quantity })),
      delivery_address: {
        recipient_name: $recipient_name,
        recipient_phone_e164: $recipient_phone,
        address_line1: $address_line1,
        address_line2: $address_line2,
        locality: $locality,
        city: $city,
        administrative_area: $administrative_area,
        country_code: $country_code,
        delivery_instructions: $delivery_instructions
      },
      customer_note: $customer_note,
      idempotency_key: $idempotency_key
    })

    $is_loading := false

    match response.status:
      200 => {
        localStore("last_delivery_address", { recipient_name: $recipient_name, ... })
        cart.clear()
        emit order_placed { order_id: response.body.data.id, order_no: response.body.data.order_no }
        set @success
        nav OrderConfirmation { order: response.body.data, replace_stack: true }
      }
      409 CATALOG_NOT_SELLABLE => {
        $error_msg := copy.checkout.error.catalog_not_sellable
        set @error
      }
      422 BUSINESS_RULE_VIOLATION => {
        $error_msg := copy.common.error.generic
        set @error
      }
      400 => {
        $error_msg := copy.common.error.generic
        set @error
        // Highlight specific fields from response.body.error.details
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }
}

FLOW {
  on screen.appear do prefillAddress()
  on tap #place_order_btn when $can_submit do placeOrder()
  on input.change do { $error_msg := null; validate respective field }
}

API {
  OrdersAPI.createOrder {
    request: POST /v1/orders
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {
      items: [{ product_id: ID, quantity: Integer }],
      delivery_address: {
        recipient_name: String,
        recipient_phone_e164: String,
        address_line1: String,
        address_line2: String|null,
        locality: String,
        city: String,
        administrative_area: String|null,
        country_code: String,
        delivery_instructions: String|null
      },
      customer_note: String|null
    }
    success 200: { data: OnlineOrder }
    errors: {
      400: validation_failed         // handled: ERR-400
      401: session_expired           // handled: globally
      409: catalog_not_sellable      // handled: ERR-409
      422: business_rule_violation   // handled: ERR-422
      429: rate_limited              // handled: globally
      500: server_error              // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none  // idempotency key allows retry but user initiates
  }
}

NAVIGATION {
  on placeOrder.success -> OrderConfirmation {
    route: /orders/confirmation
    params: { order: $created_order }
    replace_stack: true
  }

  back_behavior { default: pop_to Cart }
}

ANALYTICS {
  checkout_viewed { trigger: screen.view; props: { item_count: cart.items.count } }
  order_checkout_submitted { trigger: tap #place_order_btn; props: { item_count: cart.items.count } }
  order_placed { trigger: createOrder.success; props: { order_id: String } }
  order_placement_failed { trigger: createOrder.failure; props: { error_code: Integer } }

  privacy {
    never_send: [$recipient_name, $recipient_phone, $address_line1, $locality, $city, $delivery_instructions]
    order_id: allowed_after_auth
  }
}

A11Y {
  screen_title: "Delivery Details"
  focus_order: [#recipient_name_input, #recipient_phone_input, #addr1_input, #addr2_input, #locality_input, #city_input, #country_input, #instructions_input, #note_input, #place_order_btn]
  screen_reader {
    #place_order_btn: "Place Order"
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
  keyboard {
    each_field_return: next_field
    last_field_return: placeOrder when $can_submit
  }
}

ERRORS {
  ERR-400 {
    when: POST /v1/orders returns 400
    ui: highlight invalid fields from response.error.details
    recovery: user fixes validation errors
  }

  ERR-409 {
    when: CATALOG_NOT_SELLABLE
    ui: show #error_section with copy.checkout.error.catalog_not_sellable
    recovery: user returns to Cart and removes inactive items
  }

  ERR-422 {
    when: BUSINESS_RULE_VIOLATION
    ui: show #error_section with copy.common.error.generic
    recovery: user retries
  }

  ERR-OFFLINE {
    when: $is_offline
    ui: disable #place_order_btn; show offline error
    recovery: user reconnects
  }

  ERR-500 {
    when: server returns 5xx
    ui: show #error_section with copy.common.error.generic
    recovery: user retries with same idempotency key
  }
}

ACCEPTANCE {
  AC-01:
    Given Checkout opened with items in cart
    Then form is blank (or prefilled) and Place Order is disabled

  AC-02:
    Given all required fields filled with valid data
    Then Place Order is enabled

  AC-03:
    Given recipient phone is invalid
    When user leaves the field
    Then validation error is shown

  AC-04:
    Given valid form
    When user taps Place Order
    Then POST /v1/orders is called with Idempotency-Key header

  AC-05:
    Given order placed successfully
    Then cart is cleared and user navigated to OrderConfirmation with replace_stack

  AC-06:
    Given CATALOG_NOT_SELLABLE (409)
    Then error shown prompting cart update, user stays on Checkout

  AC-07:
    Given $is_offline
    Then Place Order is disabled and offline error shown

  AC-08:
    Given user taps back
    Then user returns to Cart (not replaces stack)
