// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.models.ssdl.md#outlet_status
// @import shared.copy-keys.ssdl.md

SCREEN InventoryStockLevels v1

META {
  feature: Inventory
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator views current inventory levels grouped by vendor/size/condition.
  Shows on_hand, reserved, and available quantities. Entry point for stock adjustment.
  Available = on_hand − reserved (never negative).
}

SCOPE {
  in:
    - Paginated inventory lots (GET /v1/outlets/:id/inventory/lots)
    - Grouped by vendor → size → condition (FULL/EMPTY)
    - Shows on_hand, reserved, available per lot
    - Navigate to StockAdjustment
    - Navigate to MovementHistory

  out:
    - Lot editing (adjustments go through StockAdjustment)
    - Reserved release (system-managed)
}

ROUTE {
  path: /inventory/lots
  type: screen
  auth: required
  params: { outlet_id!: ID }
}

ACTORS {
  primary: Outlet Operator
  systems: [InventoryAPI, AnalyticsService]
}

MODEL {
  $outlet_id!: ID
  $lots: Array(InventoryLot) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id/inventory/lots
        cache: stale_while_revalidate ttl:30
  write:
    - analytics: stock levels viewed
}

COPY {
  inventory.title: "Inventory"
  inventory.empty: "No inventory recorded. Create a stock adjustment to start."
  inventory.on_hand: "On Hand"
  inventory.reserved: "Reserved"
  inventory.available: "Available"
  inventory.adjust: "Adjust Stock"
  inventory.history: "Movement History"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #lots_list, #overlay]
  }

  #list_header: HStack {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: md
    align: main:space_between
    children: [#screen_title, #history_btn]
  }
  #screen_title: Txt { in: #list_header text: copy.inventory.title style: heading_lg }
  #history_btn: Btn { in: #list_header text: copy.inventory.history size: w:hug h:sm style: label_sm on_tap: nav MovementHistory { outlet_id: $outlet_id } }

  #lots_list: List {
    in: #screen
    pos: below(#list_header, none)
    size: w:fill h:fill
    data: $lots
    item: #lot_row
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshList()
  }

  #lot_row: ListItem {
    repeat_for: $lots as $lot
    children: [#lot_header, #lot_quantities, #lot_adjust_btn]
  }

  #lot_header: HStack { in: #lot_row align: main:space_between children: [#lot_name, #lot_condition] }
  #lot_name: Txt { in: #lot_header text: $lot.vendor_name + " · " + $lot.size_code style: body_lg }
  #lot_condition: Badge { in: #lot_header text: $lot.condition_state == "FULL" ? copy.common.status.full : copy.common.status.empty style: label_sm }

  #lot_quantities: HStack { in: #lot_row gap: lg children: [#qty_on_hand, #qty_reserved, #qty_available] }
  #qty_on_hand: VStack { in: #lot_quantities align: center gap: xxs children: [#on_hand_label, #on_hand_val] }
  #on_hand_label: Txt { in: #qty_on_hand text: copy.inventory.on_hand style: label_sm }
  #on_hand_val: Txt { in: #qty_on_hand text: $lot.quantity_on_hand style: heading_sm }

  #qty_reserved: VStack { in: #lot_quantities align: center gap: xxs children: [#reserved_label, #reserved_val] }
  #reserved_label: Txt { in: #qty_reserved text: copy.inventory.reserved style: label_sm }
  #reserved_val: Txt { in: #qty_reserved text: $lot.quantity_reserved style: heading_sm }

  #qty_available: VStack { in: #lot_quantities align: center gap: xxs children: [#avail_label, #avail_val] }
  #avail_label: Txt { in: #qty_available text: copy.inventory.available style: label_sm }
  #avail_val: Txt { in: #qty_available text: $lot.quantity_available style: heading_sm }

  #lot_adjust_btn: Btn {
    in: #lot_row
    text: copy.inventory.adjust
    size: w:hug h:sm
    style: label_sm
    on_tap: nav StockAdjustment { outlet_id: $outlet_id, prefill_lot: $lot }
  }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.inventory.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $lots.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $lots.not_empty }
  @empty { trigger: refreshList.succeeded when $lots.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $lots.not_empty -> @loaded
  @loading + api.success when $lots.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
  @empty + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: quantity_available = quantity_on_hand − quantity_reserved. Server derives this.
  BR-02: quantity_available never negative; reserved never exceeds on_hand.
  BR-03: Sorted by vendor_id asc, size_category_id asc, condition_state asc (per API default).
  BR-04: Only available cylinders can be used for new sales/claims.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await InventoryAPI.listLots({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $lots := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $lots.empty ? @empty : @loaded
        emit stock_levels_viewed { lot_count: $lots.count }
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await InventoryAPI.listLots({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $lots := $lots.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #history_btn do nav MovementHistory { outlet_id: $outlet_id }
  on tap #lot_adjust_btn do nav StockAdjustment { outlet_id: $outlet_id, prefill_lot: $lot }
}

API {
  InventoryAPI.listLots {
    request: GET /v1/outlets/:outlet_id/inventory/lots
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: {
      data: { items: [InventoryLot], next_cursor: String|null }
    }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: stale_while_revalidate ttl:30
  }
}

NAVIGATION {
  on adjust_btn.tap -> StockAdjustment { route: /inventory/adjust; params: { outlet_id: $outlet_id } }
  on history_btn.tap -> MovementHistory { route: /inventory/movements; params: { outlet_id: $outlet_id } }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  stock_levels_viewed { trigger: screen.view; props: { outlet_id: $outlet_id, lot_count: $lots.count } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Inventory Levels"
  focus_order: [#lots_list, #history_btn]
  screen_reader {
    #lot_row: "{vendor} {size} {condition}: on hand {on_hand}, reserved {reserved}, available {available}"
    #lot_adjust_btn: "Adjust stock for {vendor} {size} {condition}"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-500 { when: 5xx; ui: show error; recovery: pull to refresh }
}

ACCEPTANCE {
  AC-01:
    Given outlet has inventory lots
    Then all three quantities shown per lot (on_hand, reserved, available)

  AC-02:
    Given no inventory
    Then empty state with guidance shown

  AC-03:
    Given user taps Adjust Stock
    Then StockAdjustment opens pre-filled with lot details

  AC-04:
    Given user taps Movement History
    Then MovementHistory screen opens
