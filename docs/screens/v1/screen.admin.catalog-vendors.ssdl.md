# screen.admin.catalog-vendors.ssdl.md — Vendor List
#
# Catalog admin: paginated vendor list with status management.
# Re-uses StatusBadge component for status display.

SCREEN CatalogVendors v1

META {
  feature: Admin / Catalog
  owner: Catalog Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow catalog administrators to browse all vendors (ACTIVE and INACTIVE),
  view their status, and navigate to create or edit a vendor.
}

SCOPE {
  in:
    - Cursor-paginated vendor list with status filter (ACTIVE, INACTIVE, ALL)
    - Each row shows vendor name, status badge, created_at
    - Tap row -> Vendor Edit screen
    - "New Vendor" FAB -> Vendor Edit screen (create mode)
    - Skeleton loading, empty state, error state
    - Pull-to-refresh and infinite scroll

  out:
    - Inline editing of vendor fields
    - Deleting vendors
    - Bulk operations
}

ROUTE {
  path: /admin/catalog/vendors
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
  primary: CatalogAdmin (with catalog.vendor.read Cedar permission)
  secondary: CatalogService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (admin tab / catalog section)
    when: user has catalog.vendor.read permission

  - from: CatalogVendorEdit
    when: vendor saved or back navigation
}

EXIT {
  - to: CatalogVendorEdit
    when: tap vendor row (edit mode)
    params: { vendor_id: $vendor.id }

  - to: CatalogVendorEdit
    when: tap "New Vendor" FAB (create mode)
    params: { }

  - to: TabShell
    when: back navigation
}

MODEL {
  $vendors: Array(VendorRow) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $status_filter: Enum(ALL, ACTIVE, INACTIVE) := ALL
  $is_empty: Boolean ==> count($vendors) == 0 && !$is_loading
}

STRUCT VendorRow {
  $vendor_id: ID
  $vendor_name: String
  $vendor_normalized_name: String
  $vendor_status: Enum(ACTIVE, INACTIVE)
  $vendor_created_at: DateTime
  $vendor_status_label ==> mapStatusLabel($vendor_status)
  $vendor_status_color ==> mapStatusColor($vendor_status)
}

DATA {
  source: remote
  read:
    - remote: GET /catalog/vendors (cursor paginated, status-filtered)
  write:
    - analytics: vendor_list_viewed events
}

COPY {
  vendors.title: copy.admin.catalog.vendors.title
  vendors.create: copy.admin.catalog.vendors.create
  vendors.empty: copy.admin.catalog.vendors.empty
  vendors.filter.all: "All"
  vendors.filter.active: "Active"
  vendors.filter.inactive: "Inactive"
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
        text: copy.admin.catalog.vendors.title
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
    on_refresh: refreshVendors()
    children: [#error_banner, #status_filter, #skeleton_list, #vendor_list, #empty_state, #load_more_spinner]
  }

  #error_banner: Banner {
    in: #content
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #status_filter: HStack {
    in: #content
    pos: below(#error_banner, md)
    size: w:fill h:hug
    align: main:start cross:center
    gap: sm
    visible_when: !$is_loading
    children: [#filter_all, #filter_active, #filter_inactive]
  }

  #filter_all: Btn {
    in: #status_filter
    text: copy.vendors.filter.all
    size: w:hug h:sm
    selected: $status_filter == ALL
    on_tap: setStatusFilter(ALL)
  }

  #filter_active: Btn {
    in: #status_filter
    text: copy.vendors.filter.active
    size: w:hug h:sm
    selected: $status_filter == ACTIVE
    on_tap: setStatusFilter(ACTIVE)
  }

  #filter_inactive: Btn {
    in: #status_filter
    text: copy.vendors.filter.inactive
    size: w:hug h:sm
    selected: $status_filter == INACTIVE
    on_tap: setStatusFilter(INACTIVE)
  }

  #skeleton_list: VStack {
    in: #content
    pos: below(#status_filter, md)
    visible_when: $is_loading
    gap: sm
    children: [#skel_1, #skel_2, #skel_3, #skel_4, #skel_5]
  }

  #skel_1: Skeleton { size: w:fill h:md }
  #skel_2: Skeleton { size: w:fill h:md }
  #skel_3: Skeleton { size: w:fill h:md }
  #skel_4: Skeleton { size: w:fill h:md }
  #skel_5: Skeleton { size: w:fill h:md }

  #vendor_list: VStack {
    in: #content
    pos: below(#status_filter, md)
    visible_when: !$is_empty && !$is_loading
    gap: xs
    data: $vendors
    item: #vendor_row
  }

  #vendor_row: Card {
    repeat_for: $vendors as $vendor
    size: w:fill h:hug
    pad: md
    gap: xs
    on_tap: nav CatalogVendorEdit { vendor_id: $vendor.vendor_id }
    children {
      #row_header: HStack {
        align: main:space_between cross:center
        children {
          #vendor_name_text: Txt {
            text: $vendor.vendor_name
            size: md
          }
          #status_badge: Badge {
            text: $vendor.vendor_status_label
            size: xxs
            pad: xxs
            color: $vendor.vendor_status_color
          }
        }
      }

      #normalized_text: Txt {
        text: $vendor.vendor_normalized_name
        size: xs
        visible_when: $vendor.vendor_normalized_name != $vendor.vendor_name
      }

      #created_text: Txt {
        text: formatDate($vendor.vendor_created_at)
        size: xxs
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
        source: "empty_vendors"
      }
      #empty_title: Txt {
        text: copy.admin.catalog.vendors.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#vendor_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }

  #new_vendor_fab: FAB {
    in: #screen
    pos: floating(bottom.right)
    size: lg
    text: "+"
    visible_when: !$is_loading
    on_tap: nav CatalogVendorEdit { }
    a11y: copy.admin.catalog.vendors.create
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #skeleton_list, hide #vendor_list, hide #empty_state
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetVendors
    ui: hide #skeleton_list, show #vendor_list
    allowed_actions: [tapRow, changeFilter, pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: show #empty_state, hide #vendor_list
    allowed_actions: [changeFilter, pull_to_refresh]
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
    trigger: api.failure GetVendors
    ui: show #error_banner
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-VL-01: Catalog admin interface shows ALL vendors (ACTIVE + INACTIVE) by default.
  BR-VL-02: Status filter persists in current session only; resets to ALL on screen re-entry.
  BR-VL-03: Cursor pagination, sorted by created_at descending.
  BR-VL-04: normalised_name is server-derived; displayed for reference but not editable.
}

FLOW {
  on screen.view do loadVendors()

  on pull_to_refresh #content do refreshVendors()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #vendor_row do nav CatalogVendorEdit { vendor_id: $vendor.vendor_id }

  on tap #new_vendor_fab do nav CatalogVendorEdit { }

  on tap #filter_all do setStatusFilter(ALL)
  on tap #filter_active do setStatusFilter(ACTIVE)
  on tap #filter_inactive do setStatusFilter(INACTIVE)
}

ACTIONS {
  loadVendors() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /catalog/vendors {
      params: {
        status: $status_filter == ALL ? null : $status_filter,
        limit: 20
      }
    }

    $is_loading := false

    match response.status:
      200 => {
        $vendors := response.data.vendors
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit vendor_list_viewed { vendor_count: count($vendors), filter: $status_filter }
        if count($vendors) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshVendors() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /catalog/vendors {
      params: {
        status: $status_filter == ALL ? null : $status_filter,
        limit: 20
      }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $vendors := response.data.vendors
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($vendors) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /catalog/vendors {
      params: {
        status: $status_filter == ALL ? null : $status_filter,
        limit: 20,
        cursor: $next_cursor
      }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $vendors := append($vendors, response.data.vendors)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  setStatusFilter(filter) {
    $status_filter := filter
    loadVendors()
  }
}

API {
  GetVendors {
    request: GET /catalog/vendors

    params: {
      status?: Enum(ACTIVE, INACTIVE)
      limit: Integer := 20
      cursor?: String
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        vendors: Array({
          vendor_id: ID
          vendor_name: String
          normalized_name: String
          status: Enum(ACTIVE, INACTIVE)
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
  on tap #vendor_row -> CatalogVendorEdit {
    route: /admin/catalog/vendors/:vendor_id
    params: { vendor_id: $vendor.vendor_id }
    presentation: push
  }

  on tap #new_vendor_fab -> CatalogVendorEdit {
    route: /admin/catalog/vendors/new
    params: { }
    presentation: push
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  vendor_list_viewed {
    trigger: screen.view
    props: {
      vendor_count: count($vendors)
      filter: $status_filter
    }
  }

  vendor_row_tapped {
    trigger: tap #vendor_row
    props: {
      vendor_id: $vendor.vendor_id
      vendor_status: $vendor.vendor_status
    }
  }

  vendor_create_tapped {
    trigger: tap #new_vendor_fab
  }
}

A11Y {
  screen_title: copy.admin.catalog.vendors.title

  focus_order: [
    #title,
    #filter_all,
    #filter_active,
    #filter_inactive,
    #vendor_row (repeated),
    #new_vendor_fab
  ]

  screen_reader {
    #vendor_row: "Vendor {vendor_name}, status {vendor_status_label}. Double tap to edit."
    #new_vendor_fab: "Create new vendor"
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-VL-NETWORK {
    when: network unavailable
    ui: show #error_banner
    recovery: pull_to_refresh after network returns
  }

  ERR-VL-403 {
    when: GetVendors returns 403
    ui: show #error_banner with "Access denied"
    recovery: contact permission administrator
  }

  ERR-VL-500 {
    when: GetVendors returns 500
    ui: show #error_banner
    recovery: pull_to_refresh retries
  }
}

ACCEPTANCE {
  AC-01:
    Given catalog admin navigates to Catalog Vendors screen
    Then skeleton loading cards are shown while data loads

  AC-02:
    Given vendors exist
    When vendors load successfully
    Then vendor rows show name, status badge, normalized_name (if different), and created_at

  AC-03:
    Given status filter ALL is selected (default)
    Then both ACTIVE and INACTIVE vendors are shown

  AC-04:
    Given user taps "Active" filter
    Then only ACTIVE vendors are shown
    And the "Active" filter button appears selected

  AC-05:
    Given user taps "Inactive" filter
    Then only INACTIVE vendors are shown
    And the "Inactive" filter button appears selected

  AC-06:
    Given user taps vendor row
    Then navigates to CatalogVendorEdit with vendor_id param

  AC-07:
    Given user taps FAB
    Then navigates to CatalogVendorEdit without vendor_id (create mode)

  AC-08:
    Given no vendors match current filter
    When list loads
    Then empty state is shown

  AC-09:
    Given more vendors exist beyond first page
    When user scrolls near bottom
    Then next page appends to list

  AC-10:
    Given user pulls down
    Then list refreshes with fresh data from server
}
