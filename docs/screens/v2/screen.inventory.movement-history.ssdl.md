// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN MovementHistory v1

META {
  feature: Inventory
  owner: Fulfillment Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet operator views the append-only inventory movement ledger for their outlet.
  All movements are created automatically by the server (adjustments, reservations, sales,
  deliveries). No editing or deletion possible.
}

SCOPE {
  in:
    - Paginated movement history (GET /v1/outlets/:id/inventory/movements)
    - Movement type, quantity delta, vendor, size, condition, date

  out:
    - Movement editing (append-only)
    - Filtering by type (post-MVP)
}

ROUTE {
  path: /inventory/movements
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
  $movements: Array(InventoryMovement) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/outlets/:outlet_id/inventory/movements
        cache: stale_while_revalidate ttl:60
  write:
    - analytics: movement history viewed
}

COPY {
  movement_history.title: "Movement History"
  movement_history.empty: "No inventory movements recorded."
  movement_history.delta_positive: "+{qty}"
  movement_history.delta_negative: "{qty}"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #movements_list, #overlay] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.movement_history.title style: heading_lg }

  #movements_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $movements item: #movement_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #movement_row: ListItem {
    repeat_for: $movements as $m
    children: [#mv_type, #mv_meta, #mv_delta, #mv_date]
  }
  #mv_type: Txt { in: #movement_row text: localizeMovementType($m.movement_type) style: body_lg }
  #mv_meta: Txt { in: #movement_row text: $m.vendor_name + " · " + $m.size_code + " · " + $m.condition_state style: body_sm }
  #mv_delta: Txt { in: #movement_row text: ($m.quantity_delta > 0 ? "+" : "") + $m.quantity_delta style: label_md }
  #mv_date: Txt { in: #movement_row text: formatDate($m.created_at) style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.movement_history.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $movements.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $movements.not_empty }
  @empty { trigger: refreshList.succeeded when $movements.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $movements.not_empty -> @loaded
  @loading + api.success when $movements.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
}

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Inventory movements are append-only and cannot be edited or deleted.
  BR-02: Sorted by created_at desc, id desc (newest first).
  BR-03: quantity_delta positive = stock entering outlet; negative = stock leaving.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await InventoryAPI.listMovements({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $movements := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $movements.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await InventoryAPI.listMovements({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $movements := $movements.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
}

API {
  InventoryAPI.listMovements {
    request: GET /v1/outlets/:outlet_id/inventory/movements
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [InventoryMovement], next_cursor: String|null } }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: stale_while_revalidate ttl:60
  }
}

NAVIGATION {
  back_behavior { default: previous_screen }
}

ANALYTICS {
  movement_history_viewed { trigger: screen.view; props: { outlet_id: $outlet_id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Inventory Movement History"
  focus_order: [#movements_list]
  screen_reader { #movement_row: "{type}, {vendor} {size} {condition}, delta {delta}, {date}" }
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
    Given movements exist
    Then listed newest-first with type, vendor, size, condition, delta, date

  AC-02:
    Given no movements
    Then empty state shown

  AC-03:
    Given user scrolls to end
    Then next page loads
