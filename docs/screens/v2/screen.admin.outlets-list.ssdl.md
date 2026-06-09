// @import shared.layout.ssdl.md#ListShell
// @import shared.components.ssdl.md#StatusBadge
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN OutletsList v1

META {
  feature: Admin / Outlets
  owner: Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Outlet admin views all outlets they are permitted to read. Navigate to OutletDetail,
  create new outlets. Sorted by name ascending.
}

ROUTE {
  path: /admin/outlets
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Outlet Admin
  systems: [OutletsAPI, AnalyticsService]
}

MODEL {
  $outlets: Array(OutletSummary) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - remote: GET /v1/outlets
        cache: stale_while_revalidate ttl:60
  write:
    - analytics: outlets list viewed
}

COPY {
  outlets_list.title: "Outlets"
  outlets_list.empty: "No outlets found."
  outlets_list.create: "New Outlet"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #outlets_list, #overlay, #fab_create] }

  #list_header: HStack { in: #screen pos: safe.top size: w:fill h:hug pad: md align: main:space_between children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.outlets_list.title style: heading_lg }

  #outlets_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $outlets item: #outlet_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #outlet_row: ListItem {
    repeat_for: $outlets as $o
    children: [#o_name, #o_code, #o_status, #o_city]
    on_tap: nav OutletDetail { outlet_id: $o.id }
  }
  #o_name: Txt { in: #outlet_row text: $o.name style: body_lg }
  #o_code: Txt { in: #outlet_row text: $o.code style: body_sm }
  #o_status: Badge { in: #outlet_row text: localizeStatus($o.status) style: label_sm }
  #o_city: Txt { in: #outlet_row text: $o.city ?? "—" style: body_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.outlets_list.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $outlets.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }

  #fab_create: FAB { in: #screen text: "+" pos: floating(bottom.right) size: lg on_tap: nav OutletCreate a11y: copy.outlets_list.create }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $outlets.not_empty }
  @empty { trigger: refreshList.succeeded when $outlets.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $outlets.not_empty -> @loaded
  @loading + api.success when $outlets.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: GET /v1/outlets returns only outlets the actor has outlets.read grant for.
  BR-02: Sorted by name asc per API default.
  BR-03: All statuses visible (DRAFT, ACTIVE, SUSPENDED, CLOSED).
}

ACTIONS {
  refreshList() {
    set @loading
    response = await OutletsAPI.listOutlets({ limit: 50 })
    match response.status:
      200 => {
        $outlets := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $outlets.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await OutletsAPI.listOutlets({ limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $outlets := $outlets.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #outlet_row do nav OutletDetail { outlet_id: $o.id }
  on tap #fab_create do nav OutletCreate
}

API {
  OutletsAPI.listOutlets {
    request: GET /v1/outlets
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [OutletSummary], next_cursor: String|null } }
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
  on outlet_row.tap -> OutletDetail { route: /admin/outlets/:outlet_id }
  on fab_create.tap -> OutletCreate { route: /admin/outlets/new }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  outlets_list_viewed { trigger: screen.view; props: {} }
  outlet_tapped { trigger: tap #outlet_row; props: { outlet_id: $o.id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Outlets"
  focus_order: [#outlets_list, #fab_create]
  screen_reader { #outlet_row: "{name} ({code}), {status}, {city}" }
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
    Given outlets exist with outlets.read grant
    Then outlets listed by name with status badge

  AC-02:
    Given FAB tapped
    Then OutletCreate opens

  AC-03:
    Given outlet row tapped
    Then OutletDetail opens
