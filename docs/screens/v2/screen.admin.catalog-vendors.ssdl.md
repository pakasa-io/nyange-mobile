// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN CatalogVendors v1

META {
  feature: Admin / Catalog
  owner: Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Catalog admin views all vendors (ACTIVE and INACTIVE). Navigate to create or edit.
}

ROUTE {
  path: /admin/catalog/vendors
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Catalog Admin
  systems: [CatalogAPI, AnalyticsService]
}

MODEL {
  $vendors: Array(Vendor) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - remote: GET /v1/catalog/vendors?status=ACTIVE,INACTIVE
        cache: stale_while_revalidate ttl:60
  write:
    - analytics: vendors viewed
}

COPY {
  catalog_vendors.title: "Vendors"
  catalog_vendors.empty: "No vendors found."
  catalog_vendors.create: "New Vendor"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #vendors_list, #overlay, #fab_create] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.catalog_vendors.title style: heading_lg }

  #vendors_list: List {
    in: #screen pos: below(#list_header, none) size: w:fill h:fill
    data: $vendors item: #vendor_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #vendor_row: ListItem {
    repeat_for: $vendors as $v
    children: [#v_name, #v_status]
    on_tap: nav CatalogVendorEdit { vendor_id: $v.id }
  }
  #v_name: Txt { in: #vendor_row text: $v.name style: body_lg }
  #v_status: Badge { in: #vendor_row text: localizeStatus($v.status) style: label_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.catalog_vendors.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $vendors.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }

  #fab_create: FAB { in: #screen text: "+" pos: floating(bottom.right) size: lg on_tap: nav CatalogVendorEdit { mode: create } a11y: copy.catalog_vendors.create }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $vendors.not_empty }
  @empty { trigger: refreshList.succeeded when $vendors.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $vendors.not_empty -> @loaded
  @loading + api.success when $vendors.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Admin context: all statuses shown. Requires catalog.vendor.read on System:catalog-admin.
  BR-02: Sorted by name asc per API default.
}

ACTIONS {
  refreshList() {
    set @loading
    response = await CatalogAPI.listVendors({ status: "ACTIVE,INACTIVE", limit: 50 })
    match response.status:
      200 => {
        $vendors := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $vendors.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await CatalogAPI.listVendors({ status: "ACTIVE,INACTIVE", limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $vendors := $vendors.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #vendor_row do nav CatalogVendorEdit { vendor_id: $v.id }
  on tap #fab_create do nav CatalogVendorEdit { mode: create }
}

API {
  CatalogAPI.listVendors {
    request: GET /v1/catalog/vendors
    auth: bearer
    params: { status?: String, limit: Integer, cursor?: String }
    success 200: { data: { items: [Vendor], next_cursor: String|null } }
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
  on vendor_row.tap -> CatalogVendorEdit { route: /admin/catalog/vendors/:vendor_id }
  on fab_create.tap -> CatalogVendorEdit { route: /admin/catalog/vendors/new, params: { mode: create } }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  catalog_vendors_viewed { trigger: screen.view; props: {} }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Vendor Catalog"
  focus_order: [#vendors_list, #fab_create]
  screen_reader { #vendor_row: "{name}, {status}" }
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
    Given catalog admin view
    Then both ACTIVE and INACTIVE vendors shown

  AC-02:
    Given FAB tapped
    Then CatalogVendorEdit opens in create mode
