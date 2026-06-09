// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN CatalogProducts v1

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
  Catalog admin views all products (ACTIVE and INACTIVE) with status filter.
  Navigate to create or edit products.
}

ROUTE {
  path: /admin/catalog/products
  type: screen
  auth: required
  params: { status_filter?: Enum(ACTIVE, INACTIVE) }
}

ACTORS {
  primary: Catalog Admin
  systems: [CatalogAPI, AnalyticsService]
}

MODEL {
  $products: Array(Product) := []
  $status_filter?: Enum(ACTIVE, INACTIVE)
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - remote: GET /v1/catalog/products (admin scope, all statuses)
        cache: stale_while_revalidate ttl:60
}

COPY {
  catalog_products.title: "Products"
  catalog_products.empty: "No products found."
  catalog_products.create: "New Product"
  catalog_products.filter_all: "All"
  catalog_products.filter_active: "Active"
  catalog_products.filter_inactive: "Inactive"
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#list_header, #filter_bar, #products_list, #overlay, #fab_create] }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.catalog_products.title style: heading_lg }

  #filter_bar: HStack { in: #screen pos: below(#list_header, none) pad: md gap: sm children: [#all_filter, #active_filter, #inactive_filter] }
  #all_filter: Btn { in: #filter_bar text: copy.catalog_products.filter_all size: w:hug h:sm style: label_sm on_tap: { $status_filter := null; refreshList() } }
  #active_filter: Btn { in: #filter_bar text: copy.catalog_products.filter_active size: w:hug h:sm style: label_sm on_tap: { $status_filter := "ACTIVE"; refreshList() } }
  #inactive_filter: Btn { in: #filter_bar text: copy.catalog_products.filter_inactive size: w:hug h:sm style: label_sm on_tap: { $status_filter := "INACTIVE"; refreshList() } }

  #products_list: List {
    in: #screen pos: below(#filter_bar, none) size: w:fill h:fill
    data: $products item: #product_row pagination: endless_scroll
    empty_state: #empty_state on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position] on_refresh: refreshList()
  }

  #product_row: ListItem {
    repeat_for: $products as $p
    children: [#p_name, #p_meta, #p_price, #p_status]
    on_tap: nav CatalogProductEdit { product_id: $p.id }
  }
  #p_name: Txt { in: #product_row text: $p.name style: body_lg }
  #p_meta: Txt { in: #product_row text: $p.vendor_name + " · " + $p.size_code style: body_sm }
  #p_price: Txt { in: #product_row text: formatMoney($p.active_price.amount_minor, $p.active_price.currency) style: label_md }
  #p_status: Badge { in: #product_row text: localizeStatus($p.status) style: label_sm }

  #empty_state: VStack { pos: parent.center align: center children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.catalog_products.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $products.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }

  #fab_create: FAB { in: #screen text: "+" pos: floating(bottom.right) size: lg on_tap: nav CatalogProductEdit { mode: create } a11y: copy.catalog_products.create }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $products.not_empty }
  @empty { trigger: refreshList.succeeded when $products.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $products.not_empty -> @loaded
  @loading + api.success when $products.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
  @loaded + filter.change -> @loading
}

LIFECYCLE { on screen.appear do refreshList() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Admin context: requires catalog.product.read on System:catalog-admin.
  BR-02: All statuses shown with optional filter.
}

ACTIONS {
  refreshList() {
    set @loading
    params = { limit: 50 }
    if $status_filter.exists: params.status := $status_filter
    response = await CatalogAPI.listProducts(params)
    match response.status:
      200 => {
        $products := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $products.empty ? @empty : @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    params = { limit: 50, cursor: $next_cursor }
    if $status_filter.exists: params.status := $status_filter
    response = await CatalogAPI.listProducts(params)
    $is_loading_next_page := false
    if response.status == 200:
      $products := $products.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #product_row do nav CatalogProductEdit { product_id: $p.id }
  on tap #fab_create do nav CatalogProductEdit { mode: create }
}

API {
  CatalogAPI.listProducts {
    request: GET /v1/catalog/products
    auth: bearer
    params: { limit: Integer, cursor?: String, status?: String }
    success 200: { data: { items: [Product], next_cursor: String|null } }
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
  on product_row.tap -> CatalogProductEdit { route: /admin/catalog/products/:id }
  on fab_create.tap -> CatalogProductEdit { route: /admin/catalog/products/new, params: { mode: create } }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  catalog_products_viewed { trigger: screen.view; props: { status_filter: $status_filter } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Product Catalog (Admin)"
  focus_order: [#filter_bar, #products_list, #fab_create]
  screen_reader { #product_row: "{name}, {vendor} {size}, {price}, {status}" }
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
    Then both ACTIVE and INACTIVE products shown

  AC-02:
    Given ACTIVE filter selected
    Then only ACTIVE products shown

  AC-03:
    Given FAB tapped
    Then CatalogProductEdit opens in create mode
