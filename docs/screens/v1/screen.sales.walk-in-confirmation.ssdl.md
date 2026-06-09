# screen.sales.walk-in-confirmation.ssdl.md — Walk-In Sale Confirmation
#
# Post-sale success confirmation screen. Shows sale receipt summary
# with navigation options to start a new sale or view inventory.

SCREEN WalkInSaleConfirmation v1

META {
  feature: Sales / Walk-In
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display a success confirmation after recording a walk-in sale.
  Show the sale number, total, and timestamp. Offer quick actions
  for another sale or inventory review.
}

SCOPE {
  in:
    - Success illustration
    - Sale summary: sale_no, total, timestamp
    - "New Sale" button -> Walk-In Sale form
    - "View Inventory" button -> Stock Levels
    - Auto-dismiss option

  out:
    - Sale item detail (full detail via history)
    - Printing receipt
    - Share/copy actions
}

ROUTE {
  path: /sales/:sale_id/confirmed
  type: screen
  auth: required
  params: {
    sale_id!: ID
    sale_no!: String
    total_minor!: Integer
    created_at!: DateTime
  }
}

ACTORS {
  primary: OutletOperator
  secondary: SalesService
  systems: [AnalyticsService]
}

ENTRY {
  - from: WalkInSale
    when: POST /outlets/:id/walk-in-sales returns 201 (replace_stack)

  - from: WalkInSaleHistory
    when: tap sale row (view-only confirmation reprint)
}

EXIT {
  - to: WalkInSale
    when: tap "New Sale" (replace_stack)

  - to: StockLevels
    when: tap "View Inventory"

  - to: TabShell
    when: back (disabled if arrived via replace_stack)
}

MODEL {
  $sale_id!: ID
  $sale_no!: String
  $total_minor!: Integer
  $sale_currency: String := "KES"
  $created_at!: DateTime
  $total_display ==> formatMoney($total_minor, $sale_currency)
  $came_from_walk_in: Boolean := true
}

COPY {
  confirmation.title: copy.sale.confirmation.title
  confirmation.message: copy.sale.confirmation.message
  confirmation.new_sale: copy.sale.new
  confirmation.view_inventory: "View Inventory"
  confirmation.sale_no: "Sale"
  confirmation.total: copy.orders.detail.total
}

UI {
  #screen: SafeArea {
    in: #tab_content
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
  }

  #content: VStack {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: xl
    align: main:center cross:center
    gap: lg
    children: [#illustration, #message, #detail_card, #actions]
  }

  #illustration: Img {
    size: w:xxl h:xxl
    source: "sale_success"
  }

  #message: VStack {
    align: center
    gap: xs
    children {
      #title: Txt {
        text: copy.sale.confirmation.title
        size: xl
        align: center
      }
      #subtitle: Txt {
        text: format(copy.sale.confirmation.message, $sale_no)
        size: md
        align: center
      }
    }
  }

  #detail_card: Card {
    size: w:fill h:hug
    pad: lg
    gap: sm
    align: stretch
    children {
      #sale_no_row: HStack {
        align: main:space_between cross:center
        children {
          #sale_no_label: Txt {
            text: copy.confirmation.sale_no
            size: sm
          }
          #sale_no_value: Txt {
            text: $sale_no
            size: md
          }
        }
      }

      #total_row: HStack {
        align: main:space_between cross:center
        children {
          #total_label: Txt {
            text: copy.confirmation.total
            size: sm
          }
          #total_value: Txt {
            text: $total_display
            size: md
          }
        }
      }

      #timestamp_row: HStack {
        align: main:space_between cross:center
        children {
          #timestamp_label: Txt {
            text: "Time"
            size: sm
          }
          #timestamp_value: Txt {
            text: formatDateTime($created_at)
            size: sm
          }
        }
      }
    }
  }

  #actions: VStack {
    size: w:fill h:hug
    gap: md
    children: [#new_sale_btn, #view_inventory_btn]
  }

  #new_sale_btn: Btn {
    in: #actions
    text: copy.confirmation.new_sale
    size: w:fill h:lg
    on_tap: nav WalkInSale {
      route: /sales/walk-in/new
      params: { outlet_id: $outlet_id }
      replace_stack: true
    }
  }

  #view_inventory_btn: Btn {
    in: #actions
    text: copy.confirmation.view_inventory
    size: w:fill h:lg
    on_tap: nav StockLevels {
      route: /inventory
      params: { outlet_id: $outlet_id }
    }
  }
}

STATES {
  @display {
    trigger: screen.view
    ui: show success illustration, sale summary, action buttons
    allowed_actions: [newSale, viewInventory]
  }
}

BUSINESS_RULES {
  BR-WSC-01: This screen is only reachable after a successful sale submission.
  BR-WSC-02: "New Sale" clears the form and opens a fresh WalkInSale screen.
  BR-WSC-03: Back navigation is disabled if arrived via replace_stack (prevent going back to stale form).
  BR-WSC-04: Sale data displayed comes from route params (no additional API call required).
}

FLOW {
  on screen.view do {
    emit walk_in_sale_confirmation_viewed { sale_id: $sale_id }
  }

  on tap #new_sale_btn do nav WalkInSale {
    route: /sales/walk-in/new
    params: { outlet_id: $outlet_id }
    replace_stack: true
  }

  on tap #view_inventory_btn do nav StockLevels {
    route: /inventory
    params: { outlet_id: $outlet_id }
  }
}

NAVIGATION {
  on tap #new_sale_btn -> WalkInSale {
    route: /sales/walk-in/new
    params: { outlet_id: $outlet_id }
    replace_stack: true
  }

  on tap #view_inventory_btn -> StockLevels {
    route: /inventory
    params: { outlet_id: $outlet_id }
    presentation: push
  }

  back_behavior {
    when came_from_walk_in: disabled
    default: previous_screen
  }
}

ANALYTICS {
  walk_in_sale_confirmation_viewed {
    trigger: screen.view
    props: {
      sale_id: $sale_id,
      total_minor: $total_minor
    }
  }

  new_sale_tapped {
    trigger: tap #new_sale_btn
    props: { from_sale_id: $sale_id }
  }

  view_inventory_tapped {
    trigger: tap #view_inventory_btn
    props: { from_sale_id: $sale_id }
  }
}

A11Y {
  screen_title: copy.sale.confirmation.title

  focus_order: [
    #title,
    #subtitle,
    #detail_card,
    #new_sale_btn,
    #view_inventory_btn
  ]

  screen_reader {
    #illustration: "Sale recorded successfully, decorative"
    #title: copy.sale.confirmation.title
    #subtitle: format(copy.sale.confirmation.message, $sale_no)
    #sale_no_value: "Sale number {sale_no}"
    #total_value: "Total {total_display}"
    #timestamp_value: formatDateTime($created_at)
    #new_sale_btn: "New Sale button, double tap to create another sale"
    #view_inventory_btn: "View Inventory button, double tap to check stock levels"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ACCEPTANCE {
  AC-01:
    Given walk-in sale submitted successfully
    When confirmation screen loads
    Then success illustration, title "Sale Recorded", and message with sale number are displayed

  AC-02:
    Given confirmation screen
    Then detail card shows sale_no, total, and timestamp

  AC-03:
    Given confirmation screen
    When user taps "New Sale"
    Then navigates to WalkInSale form with fresh state

  AC-04:
    Given confirmation screen
    When user taps "View Inventory"
    Then navigates to StockLevels screen

  AC-05:
    Given user arrived via replace_stack from walk-in sale form
    Then system back button is suppressed
}
