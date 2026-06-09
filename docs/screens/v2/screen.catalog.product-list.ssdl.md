// @import shared.layout.ssdl.md#ListShell
// @import shared.components.ssdl.md#SkeletonList
// @import shared.components.ssdl.md#EmptyState
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN CatalogProductList v1

META {
  feature: Catalog
  owner: Commerce Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  List all ACTIVE products (customer/agent/operator view) or all products with status filter
  (catalog admin view). Allows browsing by size category and vendor. Entry point for adding
  items to cart (customer) or selecting products for walk-in sale (outlet operator).
}

SCOPE {
  in:
    - Paginated product list (cursor-based infinite scroll)
    - Filter by size category (4 fixed sizes)
    - View context: customer/operator = ACTIVE only; catalog admin = all statuses with filter
    - Navigate to ProductDetail
    - Customer: add to cart from list

  out:
    - Price history
    - Product creation (catalog admin goes to CatalogProductEdit)
}

ROUTE {
  path: /catalog/products
  type: screen
  auth: required
  params: {
    context?: Enum(order, walkin_sale, admin) := order
    size_filter?: Enum(6KG, 12KG, 13KG, 20KG)
  }
}

ACTORS {
  primary: Customer, Outlet Operator, Delivery Agent (browsing), Catalog Admin
  systems: [CatalogAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard (catalog tile)
  - from: Cart (back to browse more)
  - from: WalkInSale (product selector context)
}

EXIT {
  - to: CatalogProductDetail when product row tapped
  - to: Cart when add-to-cart tapped (customer context)
}

MODEL {
  $products: Array(Product) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $size_filter?: Enum(6KG, 12KG, 13KG, 20KG)
  $status_filter?: Enum(ACTIVE, INACTIVE)   // admin only
  $context: Enum(order, walkin_sale, admin) := order
  $error_msg?: String
  $is_offline: Boolean := false

  $show_admin_controls ==> $context == "admin"
  $show_add_to_cart ==> $context == "order"
}

DATA {
  source: remote
  read:
    - remote: GET /v1/catalog/products
        cache: stale_while_revalidate ttl:600
    - local: size categories (cached from GET /v1/catalog/sizes on app start)
  write:
    - local: cart (when add-to-cart tapped)
    - analytics: product list events
}

COPY {
  product_list.title: "Products"
  product_list.filter_all: "All Sizes"
  product_list.empty: "No products available."
  product_list.empty_filtered: "No products match your filter."
  product_list.add_to_cart: "Add"
  product_list.status_inactive: "Inactive"
  product_list.create_product: "New Product"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #filter_bar, #products_list, #overlay, #fab_create]
  }

  #list_header: HStack {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: md
    align: main:space_between cross:center
    children: [#screen_title]
  }

  #screen_title: Txt {
    in: #list_header
    text: copy.product_list.title
    style: heading_lg
  }

  #filter_bar: Scroll {
    in: #screen
    pos: below(#list_header, none)
    size: w:fill h:hug
    pad: left:md right:md bottom:sm
    behavior: paged_scroll
    children: [#filter_all, #filter_6kg, #filter_12kg, #filter_13kg, #filter_20kg]
  }

  #filter_all: Btn {
    in: #filter_bar
    text: copy.product_list.filter_all
    size: w:hug h:sm
    style: label_sm
    on_tap: { $size_filter := null; refreshList() }
  }

  #filter_6kg:  Btn { in: #filter_bar text: "6KG"  size: w:hug h:sm style: label_sm on_tap: { $size_filter := "6KG";  refreshList() } }
  #filter_12kg: Btn { in: #filter_bar text: "12KG" size: w:hug h:sm style: label_sm on_tap: { $size_filter := "12KG"; refreshList() } }
  #filter_13kg: Btn { in: #filter_bar text: "13KG" size: w:hug h:sm style: label_sm on_tap: { $size_filter := "13KG"; refreshList() } }
  #filter_20kg: Btn { in: #filter_bar text: "20KG" size: w:hug h:sm style: label_sm on_tap: { $size_filter := "20KG"; refreshList() } }

  #products_list: List {
    in: #screen
    pos: below(#filter_bar, none)
    size: w:fill h:fill
    data: $products
    item: #product_row
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshList()
  }

  #product_row: ListItem {
    repeat_for: $products as $product
    children: [#prod_name, #prod_meta, #prod_price, #prod_status_badge, #prod_action]
    on_tap: nav CatalogProductDetail { product_id: $product.id, context: $context }
  }

  #prod_name: Txt {
    in: #product_row
    text: $product.name
    style: body_lg
  }

  #prod_meta: Txt {
    in: #product_row
    text: $product.vendor_name + " · " + $product.size_code
    style: body_sm
  }

  #prod_price: Txt {
    in: #product_row
    text: formatMoney($product.active_price.amount_minor, $product.active_price.currency)
    style: label_md
    pos: right_of(#prod_name, sm)
  }

  #prod_status_badge: Badge {
    in: #product_row
    text: copy.common.status.inactive
    visible_when: $product.status == "INACTIVE"
    style: label_sm
  }

  #prod_action: Btn {
    in: #product_row
    text: copy.product_list.add_to_cart
    size: w:hug h:sm
    visible_when: $show_add_to_cart
    on_tap: addToCart($product)
  }

  #empty_state: VStack {
    pos: parent.center
    align: center
    gap: md
    children: [#empty_title]
  }

  #empty_title: Txt {
    in: #empty_state
    text: $size_filter.exists ? copy.product_list.empty_filtered : copy.product_list.empty
    style: body_md
    align: center
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @loading && $products.empty
    children: [#skeleton_list]
  }

  #skeleton_list: VStack { in: #overlay gap: sm pad: md }

  // Admin: floating action button to create new product
  #fab_create: FAB {
    in: #screen
    text: "+"
    pos: floating(bottom.right)
    size: lg
    visible_when: $show_admin_controls
    on_tap: nav CatalogProductEdit { mode: create }
    a11y: copy.product_list.create_product
  }
}

STATES {
  @loading {
    trigger: screen.first_appear
    ui: show skeleton, hide list
    allowed_actions: []
  }

  @loaded {
    trigger: refreshList.succeeded
    ui: show list, hide skeleton
    allowed_actions: [scroll, filter, tapProduct, addToCart]
  }

  @empty {
    trigger: $products.empty after load
    ui: show #empty_state
    allowed_actions: [filter, pullToRefresh]
  }

  @error {
    trigger: refreshList.failed
    ui: show error banner
    allowed_actions: [retry, pullToRefresh]
  }
}

STATE_TRANSITIONS {
  @loading + api.success when $products.empty -> @empty
  @loading + api.success when $products.not_empty -> @loaded
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
  @empty + pull_to_refresh -> @loading
  @error + pull_to_refresh -> @loading
  @loaded + filter.change -> @loading
}

LIFECYCLE {
  on screen.appear do refreshIfStale()
  on app.foreground do refreshIfStale()
}

ANIMATION {
  screen {
    enter: slide_from_right(md)
    exit: slide_to_left(md)
    reduced_motion: instant
  }
}

BUSINESS_RULES {
  BR-01: Customer/agent/operator context: only ACTIVE products shown (no status filter param).
  BR-02: Admin context: status filter param passed; INACTIVE products visible with badge.
  BR-03: Only ACTIVE products can be added to cart or selected for walk-in sale.
  BR-04: Cart is client-side state; no API call for add-to-cart action.
  BR-05: Prices are from active_price snapshot; they are the current price, not historical.
  BR-06: Size filter maps to GET /v1/catalog/products?size_code=<size>.
  BR-07: List sorted by name ascending (per API default for catalog).
}

ACTIONS {
  refreshList() {
    set @loading
    $error_msg := null
    params = { limit: 50 }
    if $size_filter.exists: params.size_code := $size_filter
    if $show_admin_controls: params.status := $status_filter

    response = await CatalogAPI.listProducts(params)
    match response.status:
      200 => {
        $products := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set @loaded
        emit product_list_viewed { size_filter: $size_filter, count: $products.count }
      }
      401 => clearSessionAndRedirect()
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    params = { limit: 50, cursor: $next_cursor }
    if $size_filter.exists: params.size_code := $size_filter
    response = await CatalogAPI.listProducts(params)
    $is_loading_next_page := false
    if response.status == 200:
      $products := $products.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }

  refreshIfStale() {
    if $products.empty || cacheExpired("catalog_products", 600):
      refreshList()
  }

  addToCart($product: Product) {
    if $product.status != "ACTIVE": return
    cart.addItem($product)
    emit add_to_cart { product_id: $product.id }
  }
}

FLOW {
  on screen.appear do refreshIfStale()
  on tap #filter_all do { $size_filter := null; refreshList() }
  on tap #filter_6kg do { $size_filter := "6KG"; refreshList() }
  on tap #filter_12kg do { $size_filter := "12KG"; refreshList() }
  on tap #filter_13kg do { $size_filter := "13KG"; refreshList() }
  on tap #filter_20kg do { $size_filter := "20KG"; refreshList() }
  on scroll.near_end #products_list when $has_next_page do loadNextPage()
  on pull_to_refresh #products_list do refreshList()
  on tap #fab_create do nav CatalogProductEdit { mode: create }
}

API {
  CatalogAPI.listProducts {
    request: GET /v1/catalog/products
    auth: bearer
    params: { limit: Integer, cursor?: String, status?: String, size_code?: String }
    success 200: {
      data: {
        items: [Product],
        next_cursor: String|null
      }
    }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: ERR-403
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: stale_while_revalidate ttl:600
  }
}

NAVIGATION {
  on product_row.tap -> CatalogProductDetail {
    route: /catalog/products/:product_id
    params: { product_id: $product.id, context: $context }
  }

  on fab_create.tap -> CatalogProductEdit {
    route: /admin/catalog/products/new
    params: { mode: create }
    visible_when: $show_admin_controls
  }

  back_behavior { default: previous_screen }
}

ANALYTICS {
  product_list_viewed {
    trigger: screen.view
    props: { size_filter: $size_filter, context: $context }
  }

  product_tapped {
    trigger: tap #product_row
    props: { product_id: $product.id, context: $context }
  }

  add_to_cart {
    trigger: tap #prod_action
    props: { product_id: $product.id }
  }

  privacy { never_send: [] }
}

A11Y {
  screen_title: "Product Catalog"
  focus_order: [#filter_bar, #products_list, #fab_create]
  screen_reader {
    #product_row: "{name}, {vendor}, {size}, {price}"
    #prod_status_badge: "Inactive product"
    #prod_action: "Add {name} to cart"
    #fab_create: "Create new product"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-403 {
    when: CatalogAPI.listProducts returns 403
    ui: show error banner with copy.common.error.unauthorized
    recovery: user returns to Home
  }

  ERR-500 {
    when: CatalogAPI.listProducts returns 5xx
    ui: show error banner with copy.common.error.generic
    recovery: user pulls to refresh
  }
}

ACCEPTANCE {
  AC-01:
    Given authenticated customer opens Catalog
    Then only ACTIVE products are shown

  AC-02:
    Given user selects 6KG filter
    Then only 6KG products are shown and list refreshes

  AC-03:
    Given no products match filter
    Then empty state is shown

  AC-04:
    Given user scrolls to end of list with more pages
    Then next page is loaded automatically

  AC-05:
    Given catalog admin context
    Then inactive products are visible with "Inactive" badge
    And FAB is visible for creating new product

  AC-06:
    Given customer context
    Then "Add" button is visible per product row

  AC-07:
    Given user taps a product row
    Then user navigates to CatalogProductDetail

  AC-08:
    Given user pulls to refresh
    Then list reloads from first page
}
