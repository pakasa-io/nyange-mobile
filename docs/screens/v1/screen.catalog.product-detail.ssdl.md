# screen.catalog.product-detail.ssdl.md — Product Detail Screen
#
# Single product detail view with quantity selector and "Add to Cart" action.
# Displays product name, vendor, size, price, and SKU.

SCREEN CatalogProductDetail v1

META {
  feature: Catalog
  owner: Catalog Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display full product details: name, vendor, size category, active price, SKU. Allow the customer to select a quantity and add the item to their cart. Supports back navigation to the product list.
}

SCOPE {
  in:
    - Product detail display (name, vendor, size, price, SKU)
    - Quantity selector (stepper, min 1, max 99)
    - "Add to Cart" primary button
    - Back navigation to product list
    - Loading state
    - Error state (product not found, inactive, network)

  out:
    - Price history / changelog
    - Product reviews
    - Related products
    - Vendor or size detail navigation
}

ROUTE {
  path: /catalog/:product_id
  type: screen
  auth: required
  params: {
    product_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.primary-btn.ssdl.md
uses: components.error-banner.ssdl.md
uses: components.skeleton-loader.ssdl.md
uses: layout.default

MODEL {
  $product_id!: ID
  $product_name: String := ""
  $vendor_name: String := ""
  $size_code: String := ""
  $size_weight_kg: Integer := 0
  $sku: String := ""
  $active_price_minor: Integer := 0
  $currency: String := "KES"
  $price_display ==> formatMoney($active_price_minor, $currency)
  $product_status: String := ""
  $is_sellable: Boolean := false

  $quantity: Integer := 1
  $quantity_min: Integer := 1
  $quantity_max: Integer := 99
  $can_decrement ==> $quantity > $quantity_min
  $can_increment ==> $quantity < $quantity_max

  $is_loading: Boolean := true
  $has_error: Boolean := false
  $error_msg?: String
  $is_adding_to_cart: Boolean := false
  $cart_success_message?: String
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #footer]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]

    children {
      #back_btn: IconBtn {
        pos: top.left
        size: sm
        icon: "arrow_back"
        on_tap: nav.back()
        a11y: "Back to catalog"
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
        retry_action: retry: loadProduct()
        retry_label: copy.common.retry
      }

      #product_detail: VStack {
        pos: top
        gap: lg
        visible_when: !$is_loading && !$has_error

        children {
          #product_hero: VStack {
            gap: sm

            children {
              #product_name: Txt {
                text: $product_name
                size: xl
                align: start
              }

              #product_meta: HStack {
                align: main:start cross:center
                gap: sm

                children {
                  #vendor_badge: Badge {
                    text: $vendor_name
                    size: sm
                  }

                  #size_badge: Badge {
                    text: $size_code
                    size: sm
                  }
                }
              }
            }
          }

          #price_section: VStack {
            gap: xs

            children {
              #price_label: Txt {
                text: copy.catalog.detail.price
                size: sm
              }

              #price_value: Txt {
                text: $price_display
                size: xxl
                align: start
              }
            }
          }

          #detail_meta: VStack {
            gap: md
            pad: md

            children {
              #detail_vendor: HStack {
                align: main:space_between cross:center

                children {
                  #vendor_label: Txt {
                    text: copy.catalog.detail.vendor
                    size: sm
                  }

                  #vendor_value: Txt {
                    text: $vendor_name
                    size: md
                    align: end
                  }
                }
              }

              #detail_size: HStack {
                align: main:space_between cross:center

                children {
                  #size_label: Txt {
                    text: copy.catalog.detail.size
                    size: sm
                  }

                  #size_value: Txt {
                    text: $size_code + " (" + $size_weight_kg + " kg)"
                    size: md
                    align: end
                  }
                }
              }

              #detail_sku: HStack {
                align: main:space_between cross:center

                children {
                  #sku_label: Txt {
                    text: "SKU"
                    size: sm
                  }

                  #sku_value: Txt {
                    text: $sku
                    size: md
                    align: end
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    gap: md
    behavior: avoid_keyboard
    visible_when: !$is_loading && !$has_error && $is_sellable

    children {
      #quantity_row: HStack {
        align: main:space_between cross:center
        size: w:fill h:hug

        children {
          #quantity_label: Txt {
            text: "Quantity"
            size: md
          }

          #quantity_stepper: HStack {
            align: main:center cross:center
            gap: md

            children {
              #decrement_btn: IconBtn {
                icon: "remove"
                size: md
                enabled_when: $can_decrement
                on_tap: $quantity := $quantity - 1
                a11y: "Decrease quantity"
              }

              #quantity_value: Txt {
                text: string($quantity)
                size: md
                pad: sm
              }

              #increment_btn: IconBtn {
                icon: "add"
                size: md
                enabled_when: $can_increment
                on_tap: $quantity := $quantity + 1
                a11y: "Increase quantity"
              }
            }
          }
        }
      }

      #add_to_cart_btn: Btn {
        text: copy.catalog.detail.add_to_cart
        size: w:fill h:lg
        enabled_when: $is_sellable && $quantity >= $quantity_min && !$is_adding_to_cart
        loading_when: $is_adding_to_cart
        on_tap: addToCart()
      }
    }
  }

  #cart_success_toast: Toast {
    layer: z:toast
    pos: floating(bottom.center)
    visible_when: $cart_success_message.exists
    text: $cart_success_message
    duration: 3s
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton, hide #product_detail, hide #footer
    allowed_actions: []
  }

  @loaded {
    trigger: loadProduct.success
    ui: hide #loading_skeleton, show #product_detail, show #footer
    allowed_actions: [adjustQuantity, addToCart]
  }

  @adding_to_cart {
    trigger: addToCart.started
    ui: loading spinner in #add_to_cart_btn
    allowed_actions: []
  }

  @cart_added {
    trigger: addToCart.success
    ui: show #cart_success_toast, reset quantity to 1
    allowed_actions: [adjustQuantity, addToCart]
  }

  @error {
    trigger: loadProduct.failed or addToCart.failed
    ui: show #error_banner
    allowed_actions: [retry]
  }
}

STATE_TRANSITIONS {
  @loading + loadProduct.success -> @loaded
  @loading + loadProduct.failure -> @error
  @loaded + tap #add_to_cart_btn -> @adding_to_cart
  @adding_to_cart + addToCart.success -> @cart_added
  @adding_to_cart + addToCart.failure -> @loaded (with error)
  @cart_added + toast.dismiss -> @loaded
  @error + tap #retry_btn -> @loading
}

BUSINESS_RULES {
  BR-01: Only ACTIVE products with ACTIVE vendor and ACTIVE size may be added to cart
  BR-02: If product is not sellable, hide the footer and show a notice
  BR-03: Quantity is reset to 1 after successful addition to cart
  BR-04: Price is always shown in formatted minor units with currency symbol
  BR-05: Cart is client-side only until checkout
}

ACTIONS {
  loadProduct() {
    set @loading
    $is_loading := true
    $has_error := false
    $error_msg := null

    response = await CatalogAPI.getProduct($product_id)

    match response.status:
      200 => {
        data := response.data
        $product_name := data.name
        $vendor_name := data.vendor_name
        $size_code := data.size_code
        $size_weight_kg := data.size_weight_kg
        $sku := data.sku
        $active_price_minor := data.price_minor
        $currency := data.currency
        $product_status := data.status
        $is_sellable := data.is_sellable

        $is_loading := false
        set @loaded

        emit product_detail_viewed {
          product_id: $product_id
          product_name: $product_name
          sellable: $is_sellable
        }
      }
      404 => {
        $has_error := true
        $error_msg := "Product not found."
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

  addToCart() {
    if !$is_sellable:
      return

    set @adding_to_cart
    $is_adding_to_cart := true

    emit product_add_to_cart {
      product_id: $product_id
      product_name: $product_name
      quantity: $quantity
      price_minor: $active_price_minor
    }

    CartService.addItem({
      product_id: $product_id,
      product_name: $product_name,
      vendor_name: $vendor_name,
      size_code: $size_code,
      quantity: $quantity,
      unit_price_minor: $active_price_minor,
      currency: $currency
    })

    $is_adding_to_cart := false

    $cart_success_message := $product_name + " added to cart"
    set @cart_added
    $quantity := 1
  }
}

FLOW {
  on screen.view do loadProduct()
  on tap #add_to_cart_btn when $is_sellable do addToCart()
  on tap #back_btn do nav.back()
  on tap #decrement_btn when $can_decrement do $quantity := $quantity - 1
  on tap #increment_btn when $can_increment do $quantity := $quantity + 1
}

API {
  CatalogAPI.getProduct {
    request: GET /catalog/products/:product_id

    params: {
      product_id: ID
    }

    success 200: {
      product_id: ID
      sku: String
      name: String
      vendor_id: ID
      vendor_name: String
      size_category_id: ID
      size_code: String
      size_weight_kg: Integer
      status: String
      is_sellable: Boolean
      price_minor: Integer
      currency: String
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
  back_behavior {
    default: previous_screen
    on: tap #back_btn -> Catalog
  }
}

ANALYTICS {
  product_detail_viewed {
    trigger: screen.view
    props: {
      product_id: $product_id
      product_name: $product_name
      vendor: $vendor_name
      size: $size_code
      price_minor: $active_price_minor
      sellable: $is_sellable
    }
  }

  product_add_to_cart {
    trigger: tap #add_to_cart_btn
    props: {
      product_id: $product_id
      product_name: $product_name
      quantity: $quantity
      price_minor: $active_price_minor
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "$product_name Detail"

  focus_order: [
    #back_btn,
    #decrement_btn,
    #quantity_value,
    #increment_btn,
    #add_to_cart_btn
  ]

  screen_reader {
    #product_name: "$product_name"
    #price_value: "Price: $price_display"
    #decrement_btn: "Decrease quantity, current quantity $quantity"
    #increment_btn: "Increase quantity, current quantity $quantity"
    #add_to_cart_btn: "Add to cart, $quantity item(s)"
    #cart_success_toast: announce "$product_name added to cart"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-404 {
    when: CatalogAPI.getProduct returns 404
    ui: show #error_banner with "Product not found."
    recovery: user navigates back to catalog
  }

  ERR-NOT-SELLABLE {
    when: $is_sellable == false
    ui: hide #footer, show notice that product is unavailable
    recovery: user navigates back to catalog
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: tap retry
  }

  ERR-SERVER {
    when: any API returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: tap retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens ProductDetail with valid product_id
    Then GET /catalog/products/:product_id is called
    And loading skeleton is shown

  AC-02:
    Given product loads successfully
    Then product name, vendor badge, size badge, SKU, and formatted price are displayed
    And footer with quantity stepper and "Add to Cart" button is visible

  AC-03:
    Given product is loaded and sellable
    When user increments quantity to 3
    Then quantity display shows "3"
    And "Add to Cart" button shows "Add to Cart" with quantity context

  AC-04:
    Given minimum quantity reached
    Then decrement button is disabled

  AC-05:
    Given maximum quantity reached
    Then increment button is disabled

  AC-06:
    Given user taps "Add to Cart"
    Then item is added to client-side cart
    And success toast appears
    And quantity resets to 1

  AC-07:
    Given CatalogAPI.getProduct returns 404
    Then error banner shows "Product not found."
    And user can navigate back

  AC-08:
    Given product is not sellable
    Then footer is hidden
    And notice is shown
}
