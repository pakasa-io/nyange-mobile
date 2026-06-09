# screen.catalog.product-list.ssdl.md — Product Catalog List Screen
#
# Customer-facing product catalog with size/vendor filtering.
# Paginated, cursor-based list of ACTIVE products only.

SCREEN CatalogProductList v1

META {
  feature: Catalog
  owner: Catalog Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Browse ACTIVE products available for ordering. Filter by cylinder size and vendor. Each card shows product name, vendor, size code, and price. Tapping navigates to the product detail screen.
}

SCOPE {
  in:
    - Paginated list (cursor-based, 20 items/page) of ACTIVE products
    - Filter by cylinder size (6KG, 12KG, 13KG, 20KG)
    - Filter by vendor
    - Product card: name, vendor, size, price (formatted)
    - Loading state with skeleton cards
    - Empty state when no products match filters
    - Pull-to-refresh

  out:
    - Product CRUD (admin only, separate screen)
    - Inactive/variant product management
    - Price history display
    - Bulk actions
}

ROUTE {
  path: /catalog
  type: screen
  auth: required
  params: {
    size_id?: ID
    vendor_id?: ID
    cursor?: String
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.skeleton-loader.ssdl.md
uses: components.empty-state.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

MODEL {
  $products: Array(ProductCard)
  $sizes: Array(SizeOption)
  $vendors: Array(VendorOption)

  $selected_size_id?: ID
  $selected_vendor_id?: ID

  $next_cursor?: String
  $has_next_page: Boolean := false
  $is_loading: Boolean := true
  $is_loading_more: Boolean := false
  $is_refreshing: Boolean := false
  $has_error: Boolean := false
  $error_msg?: String

  $is_empty ==> count($products) == 0 && !$is_loading
  $has_active_filter ==> $selected_size_id.exists or $selected_vendor_id.exists
}

STRUCT ProductCard {
  $product_id: ID
  $product_name: String
  $vendor_id: ID
  $vendor_name: String
  $size_category_id: ID
  $size_code: String
  $size_weight_kg: Integer
  $sku: String
  $active_price_minor: Integer
  $currency: String
  $price_display ==> formatMoney($active_price_minor, $currency)
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#catalog_content]
  }

  #catalog_content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [pull_to_refresh, preserve_scroll_position]

    children {
      #header: VStack {
        pos: top
        gap: sm

        children {
          #title: Txt {
            text: copy.catalog.title
            size: xl
            align: start
          }
        }
      }

      #filter_bar: HStack {
        pos: below(#header, md)
        align: main:start cross:center
        gap: sm
        size: w:fill h:hug
        behavior: scroll_horizontal

        children {
          #size_filter: Select {
            in: #filter_bar
            size: w:hug h:lg
            bind: $selected_size_id
            placeholder: copy.catalog.filter.size
            options: $sizes
            option_label: $sizes.label
            option_value: $sizes.id
            on_change: applyFilter()
          }

          #vendor_filter: Select {
            in: #filter_bar
            size: w:hug h:lg
            bind: $selected_vendor_id
            placeholder: copy.catalog.filter.vendor
            options: $vendors
            option_label: $vendors.name
            option_value: $vendors.id
            on_change: applyFilter()
          }

          #clear_filter_btn: IconBtn {
            in: #filter_bar
            size: sm
            icon: "clear"
            visible_when: $has_active_filter
            on_tap: clearFilters()
            a11y: "Clear all filters"
          }
        }
      }

      #error_banner: Banner {
        pos: below(#filter_bar, md)
        size: w:fill h:hug
        visible_when: $has_error
        text: $error_msg?
        retry_action: retry: loadCatalog()
        retry_label: copy.common.retry
      }

      #loading_skeletons: VStack {
        pos: below(#filter_bar, md)
        gap: md
        visible_when: $is_loading

        repeat_for: range(1, 5)

        children {
          #skeleton_item: Skeleton {
            size: w:fill h:xl
            type: card
          }
        }
      }

      #product_list: VStack {
        pos: below(#filter_bar, md)
        gap: md
        visible_when: !$is_loading && !$has_error && !$is_empty

        repeat_for: $products as $product

        children {
          #product_card: Card {
            size: w:fill h:hug
            pad: md
            gap: sm
            on_tap: nav ProductDetail { params: { product_id: $product.product_id } }

            children {
              #product_name: Txt {
                text: $product.product_name
                size: md
                align: start
              }

              #product_meta: HStack {
                align: main:space_between cross:center
                gap: sm

                children {
                  #vendor_badge: Badge {
                    text: $product.vendor_name
                    size: xxs
                  }

                  #size_badge: Badge {
                    text: $product.size_code
                    size: xxs
                  }
                }
              }

              #product_price: Txt {
                text: $product.price_display
                size: lg
                align: end
              }
            }
          }
        }
      }

      #load_more_loader: Spinner {
        pos: below(#product_list, md)
        size: md
        align: center
        visible_when: $is_loading_more
      }

      #empty_state: Container {
        pos: below(#filter_bar, xl)
        visible_when: $is_empty && !$is_loading
        uses: components.empty-state

        children {
          #empty_title_text: Txt {
            text: copy.common.no_results
          }

          #empty_subtitle_text: Txt {
            text: $has_active_filter ? "Try adjusting your filters." : copy.catalog.empty
          }

          #empty_action_btn: Btn {
            text: "Clear Filters"
            visible_when: $has_active_filter
            on_tap: clearFilters()
          }
        }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeletons, hide #product_list, hide #empty_state
    allowed_actions: []
  }

  @loaded {
    trigger: loadCatalog.success
    ui: hide #loading_skeletons, show #product_list or #empty_state
    allowed_actions: [tapProduct, filter, pullToRefresh]
  }

  @loading_more {
    trigger: loadNextPage.started
    ui: show #load_more_loader, keep #product_list
    allowed_actions: [tapProduct, filter]
  }

  @refreshing {
    trigger: pull_to_refresh
    ui: show pull-to-refresh indicator
    allowed_actions: []
  }

  @empty {
    trigger: $is_empty == true
    ui: hide #product_list, show #empty_state
    allowed_actions: [clearFilter, pullToRefresh]
  }

  @error {
    trigger: loadCatalog.failed
    ui: hide #loading_skeletons, show #error_banner
    allowed_actions: [retry]
  }
}

STATE_TRANSITIONS {
  @loading + loadCatalog.success when count($products) > 0 -> @loaded
  @loading + loadCatalog.success when count($products) == 0 -> @empty
  @loading + loadCatalog.failure -> @error
  @loaded + scroll.near_end -> @loading_more
  @loading_more + loadNextPage.success -> @loaded
  @loaded + filter.applied -> @loading
  @empty + filter.cleared -> @loading
  @error + tap #retry_btn -> @loading
}

BUSINESS_RULES {
  BR-01: Only products with status ACTIVE are shown to customers
  BR-02: Cursor-based pagination with 20 items per page
  BR-03: Filter changes reset pagination and reload from first page
  BR-04: Size and vendor filters apply concurrently (AND logic)
  BR-05: Price is shown in integer minor units, formatted with currency
  BR-06: Pull-to-refresh reloads from first page preserving filters
}

ACTIONS {
  loadCatalog() {
    set @loading
    $is_loading := true
    $has_error := false
    $error_msg := null
    $products := []
    $next_cursor := null

    parallel:
      sizes_response = await CatalogAPI.getSizes()
      vendors_response = await CatalogAPI.getVendors()

    match sizes_response.status:
      200 => $sizes := sizes_response.data
      else => {
        $has_error := true
        $error_msg := copy.common.error.generic
        set @error
        return
      }

    match vendors_response.status:
      200 => $vendors := vendors_response.data
      else => {
        $has_error := true
        $error_msg := copy.common.error.generic
        set @error
        return
      }

    loadProducts(null)

    emit catalog_viewed {
      has_filter: $has_active_filter
      size_filter: $selected_size_id
      vendor_filter: $selected_vendor_id
    }
  }

  loadProducts(cursor?) {
    $is_loading_more := cursor.exists
    $is_loading := !cursor.exists

    response = await CatalogAPI.getProducts({
      cursor: cursor?,
      limit: 20,
      size_category_id: $selected_size_id?,
      vendor_id: $selected_vendor_id?
    })

    match response.status:
      200 => {
        if cursor.exists:
          $products.append(response.data.items)
        else:
          $products := response.data.items

        $next_cursor := response.data.next_cursor
        $has_next_page := response.data.next_cursor.exists

        $is_loading := false
        $is_loading_more := false

        if count($products) == 0:
          set @empty
        else:
          set @loaded
      }
      else => {
        $is_loading := false
        $is_loading_more := false
        $has_error := true
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page or $is_loading_more:
      return

    loadProducts($next_cursor)
  }

  applyFilter() {
    loadProducts(null)
    emit catalog_filtered {
      size_id: $selected_size_id
      vendor_id: $selected_vendor_id
    }
  }

  clearFilters() {
    $selected_size_id := null
    $selected_vendor_id := null
    loadProducts(null)
    emit catalog_filter_cleared
  }
}

FLOW {
  on screen.view do loadCatalog()
  on pull_to_refresh #catalog_content do loadCatalog()
  on scroll.near_end #catalog_content when $has_next_page do loadNextPage()
  on change #size_filter do applyFilter()
  on change #vendor_filter do applyFilter()
  on tap #clear_filter_btn do clearFilters()
  on tap #product_card do nav ProductDetail { params: { product_id: $product.product_id } }
}

API {
  CatalogAPI.getSizes {
    request: GET /catalog/sizes

    success 200: {
      sizes: Array(SizeOption)
    }

    errors: {
      401: unauthorized
      500: server_error
    }

    timeout_ms: 5000
    retry: none
    auth: required
    cache: ttl_300s
  }

  CatalogAPI.getVendors {
    request: GET /catalog/vendors

    success 200: {
      vendors: Array(VendorOption)
    }

    errors: {
      401: unauthorized
      500: server_error
    }

    timeout_ms: 5000
    retry: none
    auth: required
    cache: ttl_300s
  }

  CatalogAPI.getProducts {
    request: GET /catalog/products

    params: {
      cursor?: String
      limit: Integer := 20
      size_category_id?: ID
      vendor_id?: ID
    }

    success 200: {
      items: Array(ProductCard)
      next_cursor?: String
      total_count: Integer
    }

    errors: {
      400: invalid_param
      401: unauthorized
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: required
  }
}

NAVIGATION {
  on tap #product_card -> ProductDetail {
    route: /catalog/:product_id
    params: { product_id: $product.product_id }
    presentation: push
  }
}

ANALYTICS {
  catalog_viewed {
    trigger: screen.view
    props: {
      has_filter: $has_active_filter
      size_filter: $selected_size_id
      vendor_filter: $selected_vendor_id
    }
  }

  catalog_filtered {
    trigger: filter changed
    props: {
      size_id: $selected_size_id
      vendor_id: $selected_vendor_id
    }
  }

  catalog_filter_cleared {
    trigger: tap #clear_filter_btn
  }

  catalog_product_tapped {
    trigger: tap #product_card
    props: {
      product_id: $product.product_id
      product_name: $product.product_name
    }
  }

  catalog_load_more {
    trigger: loadNextPage
    props: {
      cursor: $next_cursor
    }
  }
}

A11Y {
  screen_title: "Products Catalog"

  focus_order: [
    #size_filter,
    #vendor_filter,
    #clear_filter_btn (if visible),
    #product_card items in list order
  ]

  screen_reader {
    #product_card: "$product.product_name, $product.vendor_name, $product.size_code, $product.price_display"
    #empty_state: announce "No products found. Adjust filters."
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-EMPTY {
    when: count($products) == 0 after load
    ui: show #empty_state
    recovery: user adjusts filters or clears them
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: pull-to-refresh or tap retry
  }

  ERR-SERVER {
    when: any API returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: tap retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user opens Catalog
    Then GET /catalog/sizes, GET /catalog/vendors, and GET /catalog/products are called
    And skeleton loading cards are shown

  AC-02:
    Given products exist
    When data loads
    Then product cards show name, vendor badge, size badge, and formatted price

  AC-03:
    Given user selects a size filter
    Then products reload filtered by selected size

  AC-04:
    Given user selects both size and vendor filter
    Then products reload with both filters applied (AND)

  AC-05:
    Given no products match filters
    Then empty state shows with "Clear Filters" action

  AC-06:
    Given $has_next_page is true
    When user scrolls near bottom
    Then next page is loaded and appended

  AC-07:
    Given user taps a product card
    Then navigation to ProductDetail occurs with product_id param

  AC-08:
    Given user pull-to-refreshes
    Then loadCatalog() reloads from first page preserving filters

  AC-09:
    Given user taps "Clear Filters"
    Then both filters are reset and products reload without filters
}
