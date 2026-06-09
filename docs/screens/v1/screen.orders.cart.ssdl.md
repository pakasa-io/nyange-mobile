# screen.orders.cart.ssdl.md — Shopping Cart Screen
#
# Shopping cart / order builder showing cart items with quantity stepper,
# line totals, running total, and checkout navigation.

SCREEN Cart v1

META {
  feature: Orders
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display the customer's shopping cart with line items, quantity adjustment, swipe-to-remove, running total, and a "Continue to Checkout" button. All cart data is client-side until checkout.
}

SCOPE {
  in:
    - List of cart items with product name, vendor, size, unit price, quantity stepper, line total
    - Running total at footer
    - "Continue to Checkout" button (disabled when cart empty)
    - Swipe to remove items
    - Empty state with browse action
    - Cart persistence on app restart

  out:
    - Coupon codes or discounts
    - Delivery address (in checkout)
    - Payment method selection (always COD)
}

ROUTE {
  path: /cart
  type: screen
  auth: required
}

uses: shared.copy-keys.ssdl.md
uses: shared.order-model.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.primary-btn.ssdl.md
uses: layout.default

MODEL {
  $cart_items: Array(CartItem)
  $cart_total_minor ==> sum($cart_items, line_total_minor)
  $cart_count ==> count($cart_items)
  $cart_empty ==> $cart_count == 0
  $cart_valid ==> $cart_count > 0
  $currency: String := "KES"
  $total_display ==> formatMoney($cart_total_minor, $currency)

  $is_loaded: Boolean := false
}

STRUCT CartItem {
  $product_id!: ID
  $product_name: String
  $vendor_name: String
  $size_code: String
  $quantity!: Integer := 1
  $unit_price_minor: Integer
  $currency: String := "KES"
  $line_total_minor ==> $unit_price_minor * $quantity
  $line_total_display ==> formatMoney($line_total_minor, $currency)
  $unit_price_display ==> formatMoney($unit_price_minor, $currency)
  $can_decrement ==> $quantity > 1
  $can_increment ==> $quantity < 99
}

DATA {
  source: local

  read:
    - local: CartStore.getItems()

  write:
    - local: CartStore.updateItem(cart_item)
    - local: CartStore.removeItem(product_id)
    - local: CartStore.clear()
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#cart_content, #cart_footer]
  }

  #cart_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [dismiss_keyboard_on_scroll, preserve_scroll_position]

    children {
      #header: VStack {
        pos: top
        gap: xs

        children {
          #title: Txt {
            text: copy.cart.title
            size: xl
            align: start
          }

          #item_count: Txt {
            text: "$cart_count items"
            size: sm
            visible_when: !$cart_empty
          }
        }
      }

      #empty_state: Container {
        pos: below(#header, xl)
        visible_when: $cart_empty
        uses: components.empty-state

        children {
          #empty_title_text: Txt {
            text: copy.cart.empty
          }

          #empty_subtitle_text: Txt {
            text: "Browse products to start your order."
          }

          #empty_action_btn: Btn {
            text: copy.home.tile.catalog
            size: w:hug h:lg
            on_tap: nav Catalog
          }
        }
      }

      #cart_items_list: VStack {
        pos: below(#header, md)
        gap: md
        visible_when: !$cart_empty

        repeat_for: $cart_items as $item

        children {
          #cart_item_card: Card {
            size: w:fill h:hug
            pad: md
            gap: sm
            behavior: swipe_to_delete

            children {
              #item_info: VStack {
                gap: xxs

                children {
                  #item_name: Txt {
                    text: $item.product_name
                    size: md
                    align: start
                  }

                  #item_meta: HStack {
                    gap: xs
                    align: main:start cross:center

                    children {
                      #item_vendor: Badge {
                        text: $item.vendor_name
                        size: xxs
                      }

                      #item_size: Badge {
                        text: $item.size_code
                        size: xxs
                      }
                    }
                  }

                  #item_unit_price: Txt {
                    text: $item.unit_price_display + " each"
                    size: sm
                  }
                }
              }

              #item_actions: HStack {
                align: main:space_between cross:center

                children {
                  #item_stepper: HStack {
                    align: main:center cross:center
                    gap: sm

                    children {
                      #decrement_btn: IconBtn {
                        icon: "remove"
                        size: sm
                        enabled_when: $item.can_decrement
                        on_tap: updateQuantity($item.product_id, $item.quantity - 1)
                        a11y: "Decrease quantity of $item.product_name"
                      }

                      #quantity_value: Txt {
                        text: string($item.quantity)
                        size: md
                        pad: sm
                      }

                      #increment_btn: IconBtn {
                        icon: "add"
                        size: sm
                        enabled_when: $item.can_increment
                        on_tap: updateQuantity($item.product_id, $item.quantity + 1)
                        a11y: "Increase quantity of $item.product_name"
                      }
                    }
                  }

                  #item_line_total: Txt {
                    text: $item.line_total_display
                    size: md
                    align: end
                  }
                }
              }
            }

            on_swipe_left: removeItem($item.product_id)

            #swipe_action: Container {
              layer: below(#cart_item_card)
              align: center
              size: w:hug h:fill
              pad: md

              children {
                #remove_label: Txt {
                  text: copy.cart.remove
                  size: sm
                }
              }
            }
          }
        }
      }
    }
  }

  #cart_footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    gap: md
    behavior: avoid_keyboard
    visible_when: !$cart_empty

    children {
      #total_row: HStack {
        align: main:space_between cross:center
        size: w:fill h:hug

        children {
          #total_label: Txt {
            text: copy.cart.total
            size: lg
          }

          #total_value: Txt {
            text: $total_display
            size: lg
            align: end
          }
        }
      }

      #checkout_btn: Btn {
        text: "Continue to Checkout"
        size: w:fill h:lg
        enabled_when: $cart_valid
        on_tap: nav Checkout
      }
    }
  }
}

STATES {
  @loaded {
    trigger: screen.view
    ui: show cart items or empty state
    allowed_actions: [adjustQuantity, removeItem, checkout]
  }

  @empty {
    trigger: $cart_empty == true
    ui: show #empty_state, hide #cart_footer
    allowed_actions: [browseCatalog]
  }
}

STATE_TRANSITIONS {
  @loaded + removeItem.last when $cart_empty -> @empty
  @empty + cart.item_added -> @loaded
}

BUSINESS_RULES {
  BR-01: Cart is client-side only; persisted to local storage between sessions
  BR-02: Cart total is sum of all line totals (quantity * unit_price_minor)
  BR-03: When an item is removed, $cart_items is filtered and total recalculated
  BR-04: Quantity stepper range is 1 to 99
  BR-05: "Continue to Checkout" button is disabled when cart is empty
  BR-06: All prices are in integer minor units, formatted for display
}

ACTIONS {
  updateQuantity($product_id, $new_quantity) {
    item = find($cart_items, $product_id)

    if !item.exists:
      return

    if $new_quantity >= 1 and $new_quantity <= 99:
      item.$quantity := $new_quantity
      recompute item.$line_total_display
      recompute $cart_total_minor
      recompute $total_display
      CartStore.updateItem(item)

      emit cart_quantity_changed {
        product_id: $product_id
        new_quantity: $new_quantity
      }
  }

  removeItem($product_id) {
    $cart_items := filter($cart_items, product_id != $product_id)
    recompute $cart_total_minor
    recompute $total_display
    recompute $cart_count
    recompute $cart_empty
    recompute $cart_valid
    CartStore.removeItem($product_id)

    emit cart_item_removed {
      product_id: $product_id
      remaining_items: $cart_count
    }
  }
}

FLOW {
  on screen.view do {
    $cart_items := CartStore.getItems()
    recompute $cart_total_minor
    recompute $total_display
    recompute $cart_count
    recompute $cart_empty
    recompute $cart_valid
    $is_loaded := true
    emit cart_viewed { item_count: $cart_count }
  }

  on tap #decrement_btn do updateQuantity($item.product_id, $item.quantity - 1)
  on tap #increment_btn do updateQuantity($item.product_id, $item.quantity + 1)
  on swipe_left #cart_item_card do removeItem($item.product_id)
  on tap #checkout_btn when $cart_valid do nav Checkout
  on tap #empty_action_btn do nav Catalog
}

NAVIGATION {
  on tap #checkout_btn -> Checkout {
    route: /checkout
    presentation: push
  }

  on tap #empty_action_btn -> Catalog {
    route: /catalog
  }
}

ANALYTICS {
  cart_viewed {
    trigger: screen.view
    props: {
      item_count: $cart_count
      total_minor: $cart_total_minor
    }
  }

  cart_quantity_changed {
    trigger: quantity stepper changed
    props: {
      product_id: $product_id
      new_quantity: $new_quantity
      line_total_minor: $item.line_total_minor
    }
  }

  cart_item_removed {
    trigger: swipe to remove
    props: {
      product_id: $product_id
      remaining_items: $cart_count
    }
  }

  checkout_navigated {
    trigger: tap #checkout_btn
    props: {
      item_count: $cart_count
      total_minor: $cart_total_minor
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Shopping Cart"

  focus_order: [
    cart item cards in list order,
    #checkout_btn (if visible)
  ]

  screen_reader {
    #cart_item_card: "$item.product_name, $item.vendor_name, $item.size_code, quantity $item.quantity, $item.line_total_display"
    #total_row: "Cart total: $total_display"
    #checkout_btn: "Continue to Checkout, $cart_count items, total $total_display"
    #empty_state: announce "Your cart is empty"
    #decrement_btn: "Decrease quantity"
    #increment_btn: "Increase quantity"
    swipe action: "Swipe left to remove $item.product_name from cart"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {}

ACCEPTANCE {
  AC-01:
    Given user opens Cart with items
    Then cart items are displayed with name, vendor, size, unit price, quantity stepper, and line total
    And running total is shown in footer
    And "Continue to Checkout" button is enabled

  AC-02:
    Given user opens Cart with no items
    Then empty state is shown with "Browse Products" action
    And footer with checkout button is hidden

  AC-03:
    Given cart has items
    When user increments item quantity
    Then line total updates
    And running total updates

  AC-04:
    Given cart has items
    When user decrements item to 1
    Then decrement button is disabled

  AC-05:
    Given cart has items
    When user swipes an item left
    Then item is removed from cart
    And running total recalculates

  AC-06:
    Given last item removed
    Then cart enters empty state

  AC-07:
    Given cart has items
    When user taps "Continue to Checkout"
    Then navigation to Checkout screen occurs

  AC-08:
    Given cart is empty
    Then "Continue to Checkout" button is not visible
}
