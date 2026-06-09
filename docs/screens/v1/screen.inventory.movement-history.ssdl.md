# screen.inventory.movement-history.ssdl.md — Inventory Movement History
#
# Append-only ledger of all inventory movements for an outlet.
# Read-only, chronological, paginated.

SCREEN InventoryMovementHistory v1

META {
  feature: Inventory
  owner: Inventory Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display a chronological, append-only ledger of all inventory movements
  for the current outlet. Each entry shows what changed, by how much,
  why, and who did it. Read-only — no editing or deletion of history.
}

SCOPE {
  in:
    - Cursor-paginated list of movement entries, newest first
    - Each row: timestamp, movement_type, size_code, vendor_name, condition, quantity_delta, source
    - Read-only — no editing
    - Pull-to-refresh
    - Empty state

  out:
    - Editing or deleting movement entries
    - Creating movements (done via stock adjustment or sales)
    - Filtering by movement type
}

ROUTE {
  path: /inventory/movements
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
  - from: StockLevels
    when: tap "View Movements"
}

EXIT {
  - to: StockLevels
    when: back navigation
}

MODEL {
  $outlet_id!: ID
  $movements: Array(MovementEntry) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($movements) == 0 && !$is_loading
}

STRUCT MovementEntry {
  $entry_id: ID
  $timestamp: DateTime
  $movement_type: Enum(ADJUSTMENT, SALE_ISSUE_FULL, SALE_RETURN_EMPTY, RESERVATION_CONSUME_FULL, DELIVERY_RETURN_EMPTY, DELIVERY_FAILED_RETURN_FULL)
  $movement_type_label: String ==> mapMovementTypeLabel($movement_type)
  $size_code: String
  $vendor_name: String
  $condition_state: Enum(FULL, EMPTY)
  $quantity_delta: Integer
  $quantity_delta_display ==> $quantity_delta > 0 ? format("+{delta}", $quantity_delta) : format("{delta}", $quantity_delta)
  $delta_positive: Boolean ==> $quantity_delta > 0
  $source_module: String
  $source_type: String
  $source_ref?: String
  $actor_user_name?: String
}

COPY {
  movements.title: copy.inventory.movements.title
  movements.empty: copy.inventory.movements.empty
  movements.type_adjustment: "Adjustment"
  movements.type_sale_issue: "Sale Issued"
  movements.type_sale_return: "Sale Return"
  movements.type_reservation_consume: "Reservation"
  movements.type_delivery_return: "Delivery Return"
  movements.type_delivery_failed_return: "Failed Return"
  movements.condition_full: copy.inventory.adjust.condition_full
  movements.condition_empty: copy.inventory.adjust.condition_empty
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
    on_refresh: refreshMovements()
    children: [#header, #skeleton_list, #movement_list, #empty_state]
  }

  #header: VStack {
    in: #content
    pos: top
    gap: xs
    visible_when: !$is_loading
    children: [#title, #count_hint]
  }

  #title: Txt {
    in: #header
    text: copy.movements.title
    size: xl
  }

  #count_hint: Txt {
    in: #header
    text: format("{count} entries", count($movements))
    size: xxs
  }

  #skeleton_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: $is_loading
    gap: md
    children: [#skel_1, #skel_2, #skel_3, #skel_4, #skel_5]
  }

  #skel_1: Skeleton { size: w:fill h:md }
  #skel_2: Skeleton { size: w:fill h:md }
  #skel_3: Skeleton { size: w:fill h:md }
  #skel_4: Skeleton { size: w:fill h:md }
  #skel_5: Skeleton { size: w:fill h:md }

  #movement_list: VStack {
    in: #content
    pos: below(#header, md)
    visible_when: !$is_empty && !$is_loading
    gap: sm
    data: $movements
    item: #movement_card
  }

  #movement_card: Card {
    repeat_for: $movements as $entry
    size: w:fill h:hug
    pad: md
    gap: xxs
    children {
      #entry_header: HStack {
        align: main:space_between cross:center
        children {
          #entry_type_badge: Badge {
            text: $entry.movement_type_label
            size: xxs
            pad: xxs
            color: mapMovementTypeColor($entry.movement_type)
          }
          #entry_delta: Txt {
            text: $entry.quantity_delta_display
            size: md
            color: $entry.delta_positive ? green : red
          }
        }
      }

      #entry_detail: HStack {
        align: main:space_between cross:center
        children {
          #entry_item: Txt {
            text: format("{vendor_name} {size_code} ({condition})", $entry.vendor_name, $entry.size_code, $entry.condition_state)
            size: sm
          }
          #entry_source: Txt {
            text: $entry.source_ref?
            size: xxs
            visible_when: $entry.source_ref.exists
          }
        }
      }

      #entry_footer: HStack {
        align: main:space_between cross:center
        children {
          #entry_timestamp: Txt {
            text: formatDateTime($entry.timestamp)
            size: xxs
          }
          #entry_actor: Txt {
            text: $entry.actor_user_name?
            size: xxs
            visible_when: $entry.actor_user_name.exists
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
        source: "empty_movements"
      }
      #empty_text: Txt {
        text: copy.inventory.movements.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#movement_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show skeleton cards
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetInventoryMovements
    ui: show movement cards
    allowed_actions: [scroll_next, pull_to_refresh]
  }

  @empty {
    trigger: $is_empty == true
    ui: show empty illustration and "No movements recorded."
    allowed_actions: [pull_to_refresh]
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
    trigger: api.failure GetInventoryMovements
    ui: show error banner with retry
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-MOV-01: Movement history is append-only. Entries can never be edited or deleted.
  BR-MOV-02: Every inventory change (sale, adjustment, reservation, delivery) creates a movement entry.
  BR-MOV-03: Movement entries are scoped to a single outlet.
  BR-MOV-04: quantity_delta is positive for additions (restock, found, sale return empty) and negative for subtractions (sale issue, damage, reservation consumption).
  BR-MOV-05: Cursor pagination, newest entries first.
  BR-MOV-06: Source reference identifies what caused the movement (sale_no, order_no, adjustment_id).
}

FLOW {
  on screen.view do loadMovements()

  on pull_to_refresh #content do refreshMovements()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()
}

ACTIONS {
  loadMovements() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/inventory/movements {
      params: { limit: 30 }
    }

    $is_loading := false

    match response.status:
      200 => {
        $movements := response.data.movements
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit movement_history_viewed { outlet_id: $outlet_id, entry_count: count($movements) }
        if count($movements) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshMovements() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /outlets/{outlet_id}/inventory/movements {
      params: { limit: 30 }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $movements := response.data.movements
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($movements) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /outlets/{outlet_id}/inventory/movements {
      params: { limit: 30, cursor: $next_cursor }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $movements := append($movements, response.data.movements)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

API {
  GetInventoryMovements {
    request: GET /outlets/:outlet_id/inventory/movements
    params: {
      outlet_id!: ID
      limit: Integer := 30
      cursor?: String
    }
    headers: {
      Authorization: Bearer {token}
    }
    success 200: {
      data: {
        movements: Array({
          movement_id: ID
          created_at: DateTime
          movement_type: Enum(ADJUSTMENT, SALE_ISSUE_FULL, SALE_RETURN_EMPTY, RESERVATION_CONSUME_FULL, DELIVERY_RETURN_EMPTY, DELIVERY_FAILED_RETURN_FULL)
          size_code: String
          vendor_name: String
          condition_state: Enum(FULL, EMPTY)
          quantity_delta: Integer
          source_module: String
          source_type: String
          source_id: ID
          source_ref?: String
          actor_user_name?: String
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
  back_behavior {
    default: previous_screen (StockLevels)
  }
}

ANALYTICS {
  movement_history_viewed {
    trigger: screen.view
    props: { outlet_id: $outlet_id, entry_count: count($movements) }
  }
}

A11Y {
  screen_title: copy.movements.title

  focus_order: [
    #title,
    #movement_card (repeated)
  ]

  screen_reader {
    #movement_card: "{movement_type_label}: {vendor_name} {size_code} {condition_state} delta {quantity_delta_display}, {timestamp}"
    #empty_state: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-MOV-NETWORK {
    when: network unavailable
    ui: offline indicator
    recovery: pull_to_refresh
  }

  ERR-MOV-SERVER {
    when: GetInventoryMovements returns 500
    ui: error banner with retry
    recovery: pull_to_refresh
  }

  ERR-MOV-403 {
    when: GetInventoryMovements returns 403
    ui: "Access denied" message
    recovery: navigate back
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet operator navigates to movement history
    Then skeleton loading cards are shown

  AC-02:
    Given movement entries exist
    When history loads
    Then each card shows timestamp, movement_type badge, vendor_name, size_code, condition, quantity_delta (with +/- sign), and source reference

  AC-03:
    Given positive quantity delta
    Then delta is displayed in green

  AC-04:
    Given negative quantity delta
    Then delta is displayed in red

  AC-05:
    Given no movement entries
    When history loads
    Then "No movements recorded." is shown

  AC-06:
    Given movement list
    When user pulls down to refresh
    Then list refreshes with latest movements

  AC-07:
    Given movement list has more pages
    When user scrolls near bottom
    Then next page appends to list

  AC-08:
    Given movement list
    Then no editing controls exist — the list is entirely read-only
}
