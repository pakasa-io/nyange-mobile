# screen.admin.outlets-list.ssdl.md — Outlet List
#
# Outlet admin: paginated outlet list with status badges.
# Each row shows outlet code, name, status badge, city, and region.

SCREEN OutletsList v1

META {
  feature: Admin / Outlets
  owner: Outlet Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet administrators to browse all outlets, view their status,
  and navigate to outlet detail or create a new outlet.
}

SCOPE {
  in:
    - Cursor-paginated outlet list, sorted by name ascending
    - Each row: outlet code, name, status badge, city, region
    - Tap row -> Outlet Detail screen
    - "Create Outlet" button -> Outlet Create screen
    - Skeleton loading, empty state, error state
    - Pull-to-refresh and infinite scroll

  out:
    - Inline editing of outlet fields
    - Status change from list view
    - Deleting outlets
    - Bulk operations
    - Filtering or searching
}

ROUTE {
  path: /admin/outlets
  type: screen
  auth: required
  params: {}
}

uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: OutletAdmin (with outlet.read Cedar permission)
  secondary: OutletService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (admin tab / outlets section)
    when: user has outlet.read permission

  - from: OutletDetail
    when: back navigation

  - from: OutletCreate
    when: outlet created successfully or back navigation
}

EXIT {
  - to: OutletDetail
    when: tap outlet row
    params: { outlet_id: $outlet.outlet_id }

  - to: OutletCreate
    when: tap "Create Outlet" button
    params: { }

  - to: TabShell
    when: back navigation
}

MODEL {
  $outlets: Array(OutletRow) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $is_empty: Boolean ==> count($outlets) == 0 && !$is_loading
}

STRUCT OutletRow {
  $outlet_id: ID
  $outlet_code: String
  $outlet_name: String
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED)
  $outlet_city?: String
  $outlet_region?: String
  $outlet_status_label ==> mapStatusLabel($outlet_status)
  $outlet_status_color ==> mapStatusColor($outlet_status)
}

DATA {
  source: remote
  read:
    - remote: GET /outlets (cursor paginated, sorted by name asc)
  write:
    - analytics: outlet_list_viewed events
}

COPY {
  outlets.title: copy.outlet.list.title
  outlets.empty: copy.outlet.list.empty
  outlets.create: copy.outlet.create.title
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#header_bar, #content]
  }

  #header_bar: Header {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: top:md right:md bottom:sm left:md
    children {
      #title: Txt {
        text: copy.outlet.list.title
        size: xl
      }
    }
  }

  #content: Scroll {
    in: #screen
    pos: below(#header_bar)
    size: w:fill h:fill
    pad: md
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshOutlets()
    children: [#error_banner, #skeleton_list, #outlet_list, #empty_state, #load_more_spinner]
  }

  #error_banner: Banner {
    in: #content
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #skeleton_list: VStack {
    in: #content
    pos: top
    visible_when: $is_loading
    gap: sm
    children: [#skel_1, #skel_2, #skel_3, #skel_4, #skel_5]
  }

  #skel_1: Skeleton { size: w:fill h:md }
  #skel_2: Skeleton { size: w:fill h:md }
  #skel_3: Skeleton { size: w:fill h:md }
  #skel_4: Skeleton { size: w:fill h:md }
  #skel_5: Skeleton { size: w:fill h:md }

  #outlet_list: VStack {
    in: #content
    pos: top
    visible_when: !$is_empty && !$is_loading
    gap: xs
    data: $outlets
    item: #outlet_row
  }

  #outlet_row: Card {
    repeat_for: $outlets as $outlet
    size: w:fill h:hug
    pad: md
    gap: xs
    on_tap: nav OutletDetail { outlet_id: $outlet.outlet_id }
    children {
      #row_top: HStack {
        align: main:space_between cross:center
        children {
          #outlet_name_text: Txt {
            text: $outlet.outlet_name
            size: md
          }
          #status_badge: Badge {
            text: $outlet.outlet_status_label
            size: xxs
            pad: xxs
            color: $outlet.outlet_status_color
          }
        }
      }

      #row_code: Txt {
        text: $outlet.outlet_code
        size: xs
      }

      #row_location: HStack {
        align: main:start cross:center
        gap: sm
        children {
          #city_text: Txt {
            text: $outlet.outlet_city?
            size: xs
            visible_when: $outlet.outlet_city.exists
          }
          #region_text: Txt {
            text: $outlet.outlet_region?
            size: xs
            visible_when: $outlet.outlet_region.exists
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
      #empty_img: Img {
        size: w:xl h:xl
        source: "empty_outlets"
      }
      #empty_title: Txt {
        text: copy.outlet.list.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#outlet_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }

  #create_outlet_btn: Btn {
    in: #screen
    pos: floating(bottom.center)
    size: w:hug h:lg
    text: copy.outlets.create
    visible_when: !$is_loading
    on_tap: nav OutletCreate { }
    a11y: copy.outlet.create.title
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #skeleton_list, hide #outlet_list, hide #empty_state
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetOutlets
    ui: hide #skeleton_list, show #outlet_list
    allowed_actions: [tapRow, tapCreate, pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: show #empty_state, hide #outlet_list
    allowed_actions: [tapCreate, pull_to_refresh]
  }

  @refreshing {
    trigger: pull_to_refresh
    ui: refresh indicator visible
    allowed_actions: []
  }

  @loading_next {
    trigger: scroll.near_end && $has_next_page
    ui: show #load_more_spinner
    allowed_actions: [pull_to_refresh]
  }

  @error {
    trigger: api.failure GetOutlets
    ui: show #error_banner
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-OL-01: Outlets sorted by name ascending.
  BR-OL-02: All outlet statuses are visible (DRAFT, ACTIVE, SUSPENDED, CLOSED).
  BR-OL-03: CLOSED is terminal; once closed, no status change is possible.
  BR-OL-04: Cursor pagination.
}

FLOW {
  on screen.view do loadOutlets()

  on pull_to_refresh #content do refreshOutlets()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #outlet_row do nav OutletDetail { outlet_id: $outlet.outlet_id }

  on tap #create_outlet_btn do nav OutletCreate { }
}

ACTIONS {
  loadOutlets() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /outlets {
      params: {
        limit: 20
      }
    }

    $is_loading := false

    match response.status:
      200 => {
        $outlets := response.data.outlets
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit outlet_list_viewed { outlet_count: count($outlets) }
        if count($outlets) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshOutlets() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /outlets {
      params: {
        limit: 20
      }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $outlets := response.data.outlets
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($outlets) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /outlets {
      params: {
        limit: 20,
        cursor: $next_cursor
      }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $outlets := append($outlets, response.data.outlets)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }
}

API {
  GetOutlets {
    request: GET /outlets

    params: {
      limit: Integer := 20
      cursor?: String
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        outlets: Array({
          outlet_id: ID
          code: String
          name: String
          status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED)
          city?: String
          region?: String
          created_at: DateTime
        })
        next_cursor?: String
      }
    }

    errors: {
      401: unauthorized
      403: permission_denied
      500: server_error
    }

    timeout_ms: 15000
    retry: exponential_backoff(2)
    cache: no_store
  }
}

NAVIGATION {
  on tap #outlet_row -> OutletDetail {
    route: /admin/outlets/:outlet_id
    params: { outlet_id: $outlet.outlet_id }
    presentation: push
  }

  on tap #create_outlet_btn -> OutletCreate {
    route: /admin/outlets/new
    params: { }
    presentation: push
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  outlet_list_viewed {
    trigger: screen.view
    props: {
      outlet_count: count($outlets)
    }
  }

  outlet_row_tapped {
    trigger: tap #outlet_row
    props: {
      outlet_id: $outlet.outlet_id
      outlet_status: $outlet.outlet_status
    }
  }

  outlet_create_tapped {
    trigger: tap #create_outlet_btn
  }
}

A11Y {
  screen_title: copy.outlet.list.title

  focus_order: [
    #title,
    #outlet_row (repeated),
    #create_outlet_btn
  ]

  screen_reader {
    #outlet_row: "Outlet {outlet_name}, code {outlet_code}, status {outlet_status_label}, {city}, {region}. Double tap for details."
    #create_outlet_btn: "Create new outlet"
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-OL-NETWORK {
    when: network unavailable
    ui: show #error_banner
    recovery: pull_to_refresh after network returns
  }

  ERR-OL-403 {
    when: GetOutlets returns 403
    ui: show #error_banner with "Access denied"
    recovery: contact permission administrator
  }

  ERR-OL-500 {
    when: GetOutlets returns 500
    ui: show #error_banner
    recovery: pull_to_refresh retries
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet admin navigates to Outlets list
    Then skeleton loading cards are shown while data loads

  AC-02:
    Given outlets exist
    When list loads successfully
    Then outlet rows show code, name, status badge, city, and region

  AC-03:
    Given user taps outlet row
    Then navigates to OutletDetail with outlet_id param

  AC-04:
    Given user taps "Create Outlet" button
    Then navigates to OutletCreate screen

  AC-05:
    Given no outlets exist
    Then empty state is shown with "No outlets" message

  AC-06:
    Given more outlets exist beyond first page
    When user scrolls near bottom
    Then next page appends to list

  AC-07:
    Given user pulls down
    Then list refreshes with fresh data from server

  AC-08:
    Given outlet list contains outlets of all statuses
    Then each status badge shows correct color (DRAFT=gray, ACTIVE=green, SUSPENDED=red, CLOSED=gray)
}
