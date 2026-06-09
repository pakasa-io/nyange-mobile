# screen.inventory.stock-levels.ssdl.md — Stock Levels
#
# Outlet inventory stock levels grouped by vendor, size, and condition.
# Shows on-hand, reserved, and available quantities. Pull-to-refresh
# paginated list for the current outlet.

SCREEN StockLevels v1

META {
  feature: Inventory
  owner: Inventory Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet operators to view current stock levels for their outlet,
  grouped by vendor, cylinder size, and condition (FULL/EMPTY).
  Shows on-hand, reserved, and available quantities per lot.
  Provides an entry point to stock adjustments.
}

SCOPE {
  in:
    - Paginated list of inventory lots
    - Grouped by vendor > size > condition
    - Each row: vendor_name, size_code, condition_state, quantity_on_hand, quantity_reserved, quantity_available
    - "Adjust Stock" button per row and global header action
    - Pull-to-refresh
    - Empty state

  out:
    - Movement history (separate screen)
    - Cross-outlet comparison
    - Stock forecasting
}

ROUTE {
  path: /inventory
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: OutletOperator
  secondary: InventoryService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (tab_inventory)
    when: user is OutletOperator

  - from: WalkInSaleConfirmation
    when: tap "View Inventory"
}

EXIT {
  - to: StockAdjustment
    when: tap "Adjust Stock"

  - to: MovementHistory
    when: tap "View Movements"

  - to: TabShell
    when: back navigation
}

MODEL {
  $outlet_id!: ID
  $lots: Array(InventoryLot) := []
  $grouped_lots: Array(VendorGroup) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($lots) == 0 && !$is_loading
}

STRUCT InventoryLot {
  $lot_id: ID
  $vendor_name: String
  $size_code: String
  $condition_state: Enum(FULL, EMPTY)
  $quantity_on_hand: Integer
  $quantity_reserved: Integer
  $quantity_available ==> $quantity_on_hand - $quantity_reserved
  $lot_version: Integer
}

STRUCT VendorGroup {
  $vendor_name: String
  $sizes: Array(SizeGroup)
  $vendor_total_on_hand ==> sum($lots, quantity_on_hand)
  $vendor_total_available ==> sum($lots, quantity_available)
}

STRUCT SizeGroup {
  $size_code: String
  $conditions: Array(InventoryLot)
}

COPY {
  stock.title: copy.inventory.title
  stock.empty: copy.inventory.empty
  stock.on_hand: copy.inventory.on_hand
  stock.reserved: copy.inventory.reserved
  stock.available: copy.inventory.available
  stock.adjust: copy.inventory.adjust
  stock.movements: "View Movements"
  stock.condition_full: copy.inventory.adjust.condition_full
  stock.condition_empty: copy.inventory.adjust.condition_empty
}

UI {
  #screen: SafeArea {
    in: #tab_content
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: md
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshStockLevels()
    children: [#header, #skeleton_list, #stock_list, #empty_state]
  }

  #header: HStack {
    in: #content
    pos: top
    align: main:space_between cross:center
    visible_when: !$is_loading
    children {
      #title: Txt {
        text: copy.stock.title
        size: xl
      }
      #header_actions: HStack {
        gap: sm
        children {
          #movements_btn: Btn {
            text: copy.stock.movements
            size: w:hug h:sm
            on_tap: nav MovementHistory { route: /inventory/movements }
          }
          #adjust_global_btn: Btn {
            text: copy.stock.adjust
            size: w:hug h:sm
            on_tap: nav StockAdjustment { route: /inventory/adjust }
          }
        }
      }
    }
  }

  #skeleton_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: $is_loading
    gap: md
    children: [#sk_1, #sk_2, #sk_3, #sk_4, #sk_5]
  }

  #sk_1: Skeleton { size: w:fill h:md }
  #sk_2: Skeleton { size: w:fill h:md }
  #sk_3: Skeleton { size: w:fill h:md }
  #sk_4: Skeleton { size: w:fill h:md }
  #sk_5: Skeleton { size: w:fill h:md }

  #stock_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: !$is_empty && !$is_loading
    gap: lg
    data: $grouped_lots
    item: #vendor_section
  }

  #vendor_section: VStack {
    repeat_for: $grouped_lots as $vendor_group
    gap: sm
    children {
      #vendor_header: HStack {
        align: main:space_between cross:center
        children {
          #vendor_name: Txt {
            text: $vendor_group.vendor_name
            size: md
          }
          #vendor_total: Txt {
            text: format("Available: {available} / On hand: {on_hand}", $vendor_group.vendor_total_available, $vendor_group.vendor_total_on_hand)
            size: xxs
          }
        }
      }

      #size_sections: VStack {
        repeat_for: $vendor_group.sizes as $size_group
        gap: xxs
        children {
          #size_header: Txt {
            text: $size_group.size_code
            size: sm
            pad: left:sm
          }

          #lot_rows: VStack {
            repeat_for: $size_group.conditions as $lot
            gap: none
            children {
              #lot_card: Card {
                size: w:fill h:hug
                pad: top:xs bottom:xs left:md right:md
                children {
                  #lot_row: HStack {
                    align: main:space_between cross:center
                    children {
                      #condition_badge: Badge {
                        text: $lot.condition_state == FULL ? copy.stock.condition_full : copy.stock.condition_empty
                        size: xxs
                        pad: xxs
                        color: $lot.condition_state == FULL ? green : gray
                      }
                      #quantity_stack: HStack {
                        gap: sm
                        children {
                          #on_hand: Txt {
                            text: format("{count} on hand", $lot.quantity_on_hand)
                            size: sm
                          }
                          #reserved: Txt {
                            text: format("{count} reserved", $lot.quantity_reserved)
                            size: xxs
                            visible_when: $lot.quantity_reserved > 0
                          }
                          #available: Txt {
                            text: format("{count} available", $lot.quantity_available)
                            size: sm
                          }
                        }
                      }
                      #adjust_lot_btn: Btn {
                        text: copy.stock.adjust
                        size: w:hug h:xs
                        on_tap: nav StockAdjustment {
                          route: /inventory/adjust
                          params: {
                            prefill_size: $lot.size_code,
                            prefill_vendor_id: $lot.vendor_id,
                            prefill_condition: $lot.condition_state
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  #empty_state: VStack {
    in: #content
    pos: parent.center
    visible_when: $is_empty
    align: center
    gap: md
    pad: xl
    children {
      #empty_illustration: Img {
        size: w:xl h:xl
        source: "empty_inventory"
      }
      #empty_text: Txt {
        text: copy.inventory.empty
        size: md
        align: center
      }
      #first_adjustment_btn: Btn {
        text: copy.inventory.adjust
        size: w:hug h:lg
        on_tap: nav StockAdjustment { route: /inventory/adjust }
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#stock_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show skeleton placeholders
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetInventoryLots
    ui: show grouped stock list
    allowed_actions: [tapAdjust, scroll_next, pull_to_refresh]
  }

  @empty {
    trigger: $is_empty == true
    ui: show empty illustration with "Adjust Stock" CTA
    allowed_actions: [tapAdjust, pull_to_refresh]
  }

  @refreshing {
    trigger: on_refresh
    ui: pull-to-refresh indicator
    allowed_actions: []
  }

  @loading_next {
    trigger: scroll.near_end && $has_next_page
    ui: show spinner at bottom
    allowed_actions: [pull_to_refresh]
  }

  @error {
    trigger: api.failure GetInventoryLots
    ui: show error banner with retry
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-STOCK-01: Inventory is scoped to a single outlet.
  BR-STOCK-02: Lots are keyed by (outlet_id, vendor_id, size_category_id, condition_state).
  BR-STOCK-03: quantity_available = quantity_on_hand - quantity_reserved.
  BR-STOCK-04: Reserved stock is held for claimed orders and cannot be used for walk-in sales.
  BR-STOCK-05: Stock adjustments create movement history entries (append-only ledger).
  BR-STOCK-06: Movement history is read-only from the app (no editing movement entries).
  BR-STOCK-07: Cursor pagination for lots list.
}

FLOW {
  on screen.view do loadStockLevels()

  on pull_to_refresh #content do refreshStockLevels()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #adjust_lot_btn do nav StockAdjustment {
    route: /inventory/adjust
    params: {
      prefill_size: $lot.size_code,
      prefill_vendor_id: $lot.vendor_id,
      prefill_condition: $lot.condition_state
    }
  }

  on tap #adjust_global_btn do nav StockAdjustment { route: /inventory/adjust }

  on tap #movements_btn do nav MovementHistory { route: /inventory/movements }
}

ACTIONS {
  loadStockLevels() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/inventory/lots {
      params: { limit: 50 }
    }

    $is_loading := false

    match response.status:
      200 => {
        $lots := response.data.lots
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        $grouped_lots := groupAndSortLots($lots)
        emit stock_levels_viewed { outlet_id: $outlet_id, lot_count: count($lots) }
        if count($lots) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshStockLevels() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/inventory/lots {
      params: { limit: 50 }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $lots := response.data.lots
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        $grouped_lots := groupAndSortLots($lots)
        if count($lots) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /outlets/{outlet_id}/inventory/lots {
      params: { limit: 50, cursor: $next_cursor }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $lots := append($lots, response.data.lots)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        $grouped_lots := groupAndSortLots($lots)
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  groupAndSortLots($lots: Array(InventoryLot)) {
    sort by vendor_name ASC, size_code ASC, condition_state (FULL first)
    group by vendor_name, then by size_code
    return grouped structure
  }
}

API {
  GetInventoryLots {
    request: GET /outlets/:outlet_id/inventory/lots
    params: {
      outlet_id!: ID
      limit: Integer := 50
      cursor?: String
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        lots: Array({
          lot_id: ID
          vendor_id: ID
          vendor_name: String
          size_category_id: ID
          size_code: String
          condition_state: Enum(FULL, EMPTY)
          quantity_on_hand: Integer
          quantity_reserved: Integer
          version: Integer
        })
        next_cursor?: String
      }
    }
    errors: {
      401: unauthorized
      403: outlet_not_accessible
      500: server_error
    }
    timeout_ms: 10000
    retry: exponential_backoff(2)
    cache: no_store
  }
}

NAVIGATION {
  on tap #adjust_lot_btn -> StockAdjustment {
    route: /inventory/adjust
    params: {
      outlet_id: $outlet_id,
      prefill_size: $lot.size_code,
      prefill_vendor_id: $lot.vendor_id,
      prefill_condition: $lot.condition_state
    }
    presentation: push
  }

  on tap #adjust_global_btn -> StockAdjustment {
    route: /inventory/adjust
    params: { outlet_id: $outlet_id }
    presentation: push
  }

  on tap #movements_btn -> MovementHistory {
    route: /inventory/movements
    params: { outlet_id: $outlet_id }
    presentation: push
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  stock_levels_viewed {
    trigger: screen.view
    props: { outlet_id: $outlet_id, lot_count: count($lots) }
  }

  stock_adjust_initiated_from_levels {
    trigger: tap adjust button
    props: { source: "stock_levels", vendor_name: $lot.vendor_name, size_code: $lot.size_code }
  }
}

A11Y {
  screen_title: copy.stock.title

  focus_order: [
    #title,
    #movements_btn,
    #adjust_global_btn,
    #vendor_section (repeated),
    #lot_card (repeated)
  ]

  screen_reader {
    #vendor_name: "{vendor_name}, available {total_available}, on hand {total_on_hand}"
    #lot_card: "{condition_state} {size_code}: {quantity_on_hand} on hand, {quantity_reserved} reserved, {quantity_available} available"
    #adjust_lot_btn: "Adjust stock for {vendor_name} {size_code} {condition_state}"
    #empty_state: announce_when_visible - copy.inventory.empty
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-STOCK-NETWORK {
    when: network unavailable
    ui: offline indicator
    recovery: pull_to_refresh
  }

  ERR-STOCK-SERVER {
    when: GetInventoryLots returns 500
    ui: error banner with retry
    recovery: pull_to_refresh
  }

  ERR-STOCK-403 {
    when: GetInventoryLots returns 403
    ui: "Access denied" message
    recovery: navigate back
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator navigates to Stock tab
    Then skeleton loading is shown

  AC-02:
    Given inventory lots exist
    When data loads
    Then lots are grouped by vendor > size > condition (FULL/EMPTY)

  AC-03:
    Given each lot row
    Then vendor_name, size_code, condition_state, on_hand, reserved, and available quantities are shown

  AC-04:
    Given lot has reserved quantity > 0
    Then reserved count is visible

  AC-05:
    Given no inventory lots
    When data loads
    Then empty state with "No inventory recorded yet. Create a stock adjustment to start." and "Adjust Stock" button

  AC-06:
    Given stock list populated
    When user pulls down
    Then refresh fetches latest inventory lots

  AC-07:
    Given stock list populated
    When user taps "Adjust Stock" on a lot row
    Then navigates to StockAdjustment with pre-filled size, vendor, and condition

  AC-08:
    Given stock list populated
    When user taps "View Movements"
    Then navigates to MovementHistory
}
