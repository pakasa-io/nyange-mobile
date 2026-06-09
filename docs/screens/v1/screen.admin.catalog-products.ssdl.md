# screen.admin.catalog-products.ssdl.md — Product List
#
# Catalog admin: paginated product list with status filter.
# Each row shows product name, SKU, vendor, size, status badge, and active price.

SCREEN CatalogProducts v1

META {
  feature: Admin / Catalog
  owner: Catalog Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow catalog administrators to browse all products (ACTIVE and INACTIVE),
  view their details, and navigate to create or edit a product.
}

SCOPE {
  in:
    - Cursor-paginated product list with status filter (ACTIVE, INACTIVE, ALL)
    - Each row: product name, SKU, vendor name, size code, status badge, active price in minor units
    - Tap row -> Product Edit screen
    - "New Product" button -> Product Edit screen (create mode)
    - Status filter toggle
    - Skeleton loading, empty state, error state
    - Pull-to-refresh and infinite scroll

  out:
    - Inline price updates
    - Product deletion
    - Bulk operations
}

ROUTE {
  path: /admin/catalog/products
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
  primary: CatalogAdmin (with catalog.product.read Cedar permission)
  secondary: CatalogService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (admin tab / catalog section)
    when: user has catalog.product.read permission

  - from: CatalogProductEdit
    when: product saved or back navigation
}

EXIT {
  - to: CatalogProductEdit
    when: tap product row (edit mode)
    params: { product_id: $product.product_id }

  - to: CatalogProductEdit
    when: tap "New Product" button (create mode)
    params: { }

  - to: TabShell
    when: back navigation
}

MODEL {
  $products: Array(ProductRow) := []
  $next_cursor?: String
  $has_next_page: Boolean := true
  $is_loading: Boolean := true
  $is_refreshing: Boolean := false
  $is_loading_next: Boolean := false
  $error_msg?: String
  $status_filter: Enum(ALL, ACTIVE, INACTIVE) := ALL
  $is_empty: Boolean ==> count($products) == 0 && !$is_loading
}

STRUCT ProductRow {
  $product_id: ID
  $product_name: String
  $product_sku: String
  $vendor_name: String
  $vendor_status: Enum(ACTIVE, INACTIVE)
  $size_code: String
  $product_status: Enum(ACTIVE, INACTIVE)
  $active_price_minor: Integer
  $currency: String
  $active_price_display ==> formatMoney($active_price_minor, $currency)
  $product_status_label ==> mapStatusLabel($product_status)
  $product_status_color ==> mapStatusColor($product_status)
}

DATA {
  source: remote
  read:
    - remote: GET /catalog/products (cursor paginated, status-filtered)
  write:
    - analytics: product_list_viewed events
}

COPY {
  products.title: copy.admin.catalog.products.title
  products.create: copy.admin.catalog.products.create
  products.empty: copy.admin.catalog.products.empty
  products.filter.all: "All"
  products.filter.active: "Active"
  products.filter.inactive: "Inactive"
  products.sku_label: copy.admin.catalog.products.sku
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
        text: copy.admin.catalog.products.title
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
    on_refresh: refreshProducts()
    children: [#error_banner, #status_filter, #skeleton_list, #product_list, #empty_state, #load_more_spinner]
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
    text: copy.products.filter.all
    size: w:hug h:sm
    selected: $status_filter == ALL
    on_tap: setStatusFilter(ALL)
  }

  #filter_active: Btn {
    in: #status_filter
    text: copy.products.filter.active
    size: w:hug h:sm
    selected: $status_filter == ACTIVE
    on_tap: setStatusFilter(ACTIVE)
  }

  #filter_inactive: Btn {
    in: #status_filter
    text: copy.products.filter.inactive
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

  #skel_1: Skeleton { size: w:fill h:lg }
  #skel_2: Skeleton { size: w:fill h:lg }
  #skel_3: Skeleton { size: w:fill h:lg }
  #skel_4: Skeleton { size: w:fill h:lg }
  #skel_5: Skeleton { size: w:fill h:lg }

  #product_list: VStack {
    in: #content
    pos: below(#status_filter, md)
    visible_when: !$is_empty && !$is_loading
    gap: xs
    data: $products
    item: #product_row
  }

  #product_row: Card {
    repeat_for: $products as $product
    size: w:fill h:hug
    pad: md
    gap: xs
    on_tap: nav CatalogProductEdit { product_id: $product.product_id }
    children {
      #row_top: HStack {
        align: main:space_between cross:start
        children {
          #product_name_text: Txt {
            text: $product.product_name
            size: md
          }
          #status_badge: Badge {
            text: $product.product_status_label
            size: xxs
            pad: xxs
            color: $product.product_status_color
          }
        }
      }

      #row_middle: HStack {
        align: main:space_between cross:center
        children {
          #sku_text: Txt {
            text: "SKU: " + $product.product_sku
            size: xs
          }
          #size_text: Txt {
            text: $product.size_code
            size: xs
          }
        }
      }

      #row_bottom: HStack {
        align: main:space_between cross:center
        children {
          #vendor_text: Txt {
            text: $product.vendor_name
            size: xs
          }
          #price_text: Txt {
            text: $product.active_price_display
            size: md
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
        source: "empty_products"
      }
      #empty_title: Txt {
        text: copy.admin.catalog.products.empty
        size: md
        align: center
      }
    }
  }

  #load_more_spinner: Spinner {
    in: #content
    pos: below(#product_list, md)
    visible_when: $is_loading_next
    align: center
    size: sm
  }

  #new_product_btn: Btn {
    in: #screen
    pos: floating(bottom.center)
    size: w:hug h:lg
    text: copy.admin.catalog.products.create
    visible_when: !$is_loading
    on_tap: nav CatalogProductEdit { }
    a11y: copy.admin.catalog.products.create
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #skeleton_list, hide #product_list, hide #empty_state
    allowed_actions: [pull_to_refresh]
  }

  @loaded {
    trigger: api.success GetProducts
    ui: hide #skeleton_list, show #product_list
    allowed_actions: [tapRow, changeFilter, pull_to_refresh, scroll_next]
  }

  @empty {
    trigger: $is_empty == true
    ui: show #empty_state, hide #product_list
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
    trigger: api.failure GetProducts
    ui: show #error_banner
    allowed_actions: [retry, pull_to_refresh]
  }
}

BUSINESS_RULES {
  BR-PL-01: Catalog admin interface shows ALL products (ACTIVE + INACTIVE) by default.
  BR-PL-02: Price display uses active_price_minor in integer minor units, formatted via formatMoney().
  BR-PL-03: SKU and vendor/size associations are immutable after product creation; edit screen only allows name and status changes.
  BR-PL-04: Price updates REPLACE (supersede old price), never additive. Only one ACTIVE price per product at a time.
  BR-PL-05: Cursor pagination, sorted by created_at descending.
}

FLOW {
  on screen.view do loadProducts()

  on pull_to_refresh #content do refreshProducts()

  on scroll.near_end #content when $has_next_page && !$is_loading_next do loadNextPage()

  on tap #product_row do nav CatalogProductEdit { product_id: $product.product_id }

  on tap #new_product_btn do nav CatalogProductEdit { }

  on tap #filter_all do setStatusFilter(ALL)
  on tap #filter_active do setStatusFilter(ACTIVE)
  on tap #filter_inactive do setStatusFilter(INACTIVE)
}

ACTIONS {
  loadProducts() {
    set @loading
    $is_loading := true
    $error_msg := null
    $next_cursor := null

    response = await GET /catalog/products {
      params: {
        status: $status_filter == ALL ? null : $status_filter,
        limit: 20
      }
    }

    $is_loading := false

    match response.status:
      200 => {
        $products := response.data.products
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        emit product_list_viewed { product_count: count($products), filter: $status_filter }
        if count($products) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  refreshProducts() {
    $is_refreshing := true
    $next_cursor := null

    response = await GET /catalog/products {
      params: {
        status: $status_filter == ALL ? null : $status_filter,
        limit: 20
      }
    }

    $is_refreshing := false

    match response.status:
      200 => {
        $products := response.data.products
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
        if count($products) == 0: set @empty else: set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page: return
    $is_loading_next := true

    response = await GET /catalog/products {
      params: {
        status: $status_filter == ALL ? null : $status_filter,
        limit: 20,
        cursor: $next_cursor
      }
    }

    $is_loading_next := false

    match response.status:
      200 => {
        $products := append($products, response.data.products)
        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists
      }
      else => {
        $error_msg := copy.common.error.generic
      }
  }

  setStatusFilter(filter) {
    $status_filter := filter
    loadProducts()
  }
}

API {
  GetProducts {
    request: GET /catalog/products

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
        products: Array({
          product_id: ID
          name: String
          sku: String
          vendor_id: ID
          vendor_name: String
          vendor_status: Enum(ACTIVE, INACTIVE)
          size_category_id: ID
          size_code: String
          status: Enum(ACTIVE, INACTIVE)
          active_price_minor: Integer
          currency: String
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
  on tap #product_row -> CatalogProductEdit {
    route: /admin/catalog/products/:product_id
    params: { product_id: $product.product_id }
    presentation: push
  }

  on tap #new_product_btn -> CatalogProductEdit {
    route: /admin/catalog/products/new
    params: { }
    presentation: push
  }

  back_behavior {
    default: previous_screen
  }
}

ANALYTICS {
  product_list_viewed {
    trigger: screen.view
    props: {
      product_count: count($products)
      filter: $status_filter
    }
  }

  product_row_tapped {
    trigger: tap #product_row
    props: {
      product_id: $product.product_id
      product_status: $product.product_status
    }
  }

  product_create_tapped {
    trigger: tap #new_product_btn
  }
}

A11Y {
  screen_title: copy.admin.catalog.products.title

  focus_order: [
    #title,
    #filter_all,
    #filter_active,
    #filter_inactive,
    #product_row (repeated),
    #new_product_btn
  ]

  screen_reader {
    #product_row: "Product {product_name}, SKU {product_sku}, {vendor_name}, {size_code}, price {active_price_display}, status {product_status_label}. Double tap to edit."
    #new_product_btn: "Create new product"
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-PL-NETWORK {
    when: network unavailable
    ui: show #error_banner
    recovery: pull_to_refresh after network returns
  }

  ERR-PL-403 {
    when: GetProducts returns 403
    ui: show #error_banner with "Access denied"
    recovery: contact permission administrator
  }

  ERR-PL-500 {
    when: GetProducts returns 500
    ui: show #error_banner
    recovery: pull_to_refresh retries
  }
}

ACCEPTANCE {
  AC-01:
    Given catalog admin navigates to Catalog Products screen
    Then skeleton loading cards are shown while data loads

  AC-02:
    Given products exist
    When products load successfully
    Then product rows show name, SKU, vendor, size, status badge, and active price

  AC-03:
    Given status filter ALL is selected (default)
    Then both ACTIVE and INACTIVE products are shown

  AC-04:
    Given user taps "Active" filter
    Then only ACTIVE products are shown

  AC-05:
    Given user taps product row
    Then navigates to CatalogProductEdit with product_id param

  AC-06:
    Given user taps "New Product" button
    Then navigates to CatalogProductEdit without product_id (create mode)

  AC-07:
    Given no products match current filter
    Then empty state is shown

  AC-08:
    Given more products exist beyond first page
    When user scrolls near bottom
    Then next page appends to list

  AC-09:
    Given user pulls down
    Then list refreshes with fresh data from server
}
