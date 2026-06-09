# screen.admin.catalog-product-edit.ssdl.md — Product Create / Edit + Price Update
#
# Catalog admin: create a new product or edit an existing product's name
# and status. SKU, vendor, and size are immutable after creation.
# Price updates are handled via a dedicated "Update Price" section that
# supersedes the existing active price.

SCREEN CatalogProductEdit v1

META {
  feature: Admin / Catalog
  owner: Catalog Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow catalog administrators to create new products (SKU, name, vendor,
  size category, initial price) or edit existing products (name, status,
  price updates). SKU and vendor/size associations are immutable after creation.
  Price updates supersede existing active prices.
}

SCOPE {
  in:
    - Create: SKU, name, vendor_id dropdown (ACTIVE vendors only), size_category_id dropdown (4 sizes), initial_price_minor -> POST /catalog/products
    - Edit: name input, status toggle, "Update Price" section -> POST /catalog/products/:id/price
    - SKU, vendor, size displayed as read-only when editing
    - Price update supersedes existing active price (old -> SUPERSEDED)
    - Idempotency-Key on all POST requests
    - Error: CATALOG_PRODUCT_SKU_EXISTS (409), CATALOG_NOT_SELLABLE (409), RESOURCE_VERSION_CONFLICT (412)

  out:
    - Changing SKU, vendor, or size after creation
    - Deleting products
    - Viewing price history (beyond "current price" display)
}

ROUTE {
  path: /admin/catalog/products/:product_id?
  type: screen
  auth: required
  params: {
    product_id?: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: CatalogAdmin (with catalog.product.write / catalog.product.update Cedar permission)
  secondary: CatalogService
  systems: [AnalyticsService]
}

ENTRY {
  - from: CatalogProducts
    when: tap create button (no product_id param)

  - from: CatalogProducts
    when: tap product row (product_id param)
}

EXIT {
  - to: CatalogProducts
    when: save succeeds or user taps back
}

MODEL {
  $product_id?: ID
  $is_edit_mode: Boolean ==> $product_id.exists

  # Create fields
  $sku!: String := ""
  $product_name!: String := ""
  $vendor_id?: ID
  $size_category_id?: ID
  $initial_price_minor?: Integer

  # Edit fields
  $product_status: Enum(ACTIVE, INACTIVE) := ACTIVE

  # Read-only display (edit mode)
  $display_sku?: String
  $display_vendor_name?: String
  $display_size_code?: String

  # Price update section
  $current_price_minor?: Integer
  $current_price_display ==> $current_price_minor.exists ? formatMoney($current_price_minor, $currency) : null
  $new_price_minor?: Integer
  $currency: String := "TZS"
  $show_price_section: Boolean := false

  # Vendor/size dropdowns (create mode)
  $available_vendors: Array(VendorOption) := []
  $available_sizes: Array(SizeOption) := []

  # State
  $is_loading: Boolean := false
  $is_saving: Boolean := false
  $is_updating_price: Boolean := false
  $error_msg?: String
  $price_error_msg?: String

  # Validation
  $form_valid ==> (
    $is_edit_mode
      ? length(trim($product_name)) >= 1
      : length(trim($sku)) >= 1 && length(trim($product_name)) >= 1
        && $vendor_id.exists && $size_category_id.exists && $initial_price_minor.exists
        && $initial_price_minor > 0
  )
  $can_save ==> $form_valid && !$is_saving
  $can_update_price ==> $new_price_minor.exists && $new_price_minor > 0 && !$is_updating_price

  $title_label ==> $is_edit_mode ? copy.admin.catalog.products.edit : copy.admin.catalog.products.create
}

STRUCT VendorOption {
  $id: ID
  $name: String
}

STRUCT SizeOption {
  $id: ID
  $code: String
  $label: String
}

DATA {
  source: mixed
  read:
    - route_param: product_id?
    - remote: GET /catalog/products/:product_id (edit mode)
    - remote: GET /catalog/vendors?status=ACTIVE (create mode, for vendor dropdown)
    - remote: GET /catalog/sizes (for size dropdown)
  write:
    - remote: POST /catalog/products (create)
    - remote: PATCH /catalog/products/:product_id (edit)
    - remote: POST /catalog/products/:product_id/price (price update)
    - analytics: product_save events
}

COPY {
  product.edit.title: copy.admin.catalog.products.edit
  product.create.title: copy.admin.catalog.products.create
  product.sku.label: copy.admin.catalog.products.sku
  product.name.label: copy.admin.catalog.products.name
  product.vendor.label: copy.admin.catalog.products.vendor
  product.size.label: copy.admin.catalog.products.size
  product.price.label: copy.admin.catalog.products.price
  product.update_price.title: copy.admin.catalog.products.update_price
  product.new_price.label: copy.admin.catalog.products.new_price
  product.current_price.label: "Current Price"
  product.status.label: "Status"
  product.save: copy.common.save
  product.update_price_btn: "Update Price"
  product.save_loading: "Saving…"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #overlay]
  }

  #content: Scroll {
    in: #screen
    pos: safe.top
    size: w:fill h:fill
    pad: lg
    behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll]
    children: [#header, #body]
  }

  #header: VStack {
    in: #content
    pos: top
    align: start
    gap: xs
    children: [#title]
  }

  #title: Txt {
    in: #header
    text: $title_label
    size: xl
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md
    children: [
      #error_banner,
      #sku_field,
      #name_input,
      #vendor_picker,
      #size_picker,
      #initial_price_input,
      #status_toggle_section,
      #price_section,
      #save_btn
    ]
  }

  #error_banner: Banner {
    in: #body
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #sku_field: VStack {
    in: #body
    visible_when: $is_edit_mode
    gap: xxs
    children {
      #sku_label: Txt {
        text: copy.admin.catalog.products.sku
        size: xs
      }
      #sku_value: Txt {
        text: $display_sku
        size: md
      }
    }
  }

  #sku_input: Input {
    in: #body
    label: copy.admin.catalog.products.sku
    bind: $sku
    size: w:fill h:lg
    autocapitalize: characters
    visible_when: !$is_edit_mode
    on_change: $error_msg := null
  }

  #name_input: Input {
    in: #body
    label: copy.admin.catalog.products.name
    bind: $product_name
    size: w:fill h:lg
    autocapitalize: words
    on_change: $error_msg := null
  }

  #vendor_picker: Select {
    in: #body
    label: copy.admin.catalog.products.vendor
    bind: $vendor_id
    size: w:fill h:lg
    options: $available_vendors
    visible_when: !$is_edit_mode
    on_change: $error_msg := null
  }

  #vendor_display: VStack {
    in: #body
    visible_when: $is_edit_mode
    gap: xxs
    children {
      #vendor_label: Txt {
        text: copy.admin.catalog.products.vendor
        size: xs
      }
      #vendor_value: Txt {
        text: $display_vendor_name
        size: md
      }
    }
  }

  #size_picker: Select {
    in: #body
    label: copy.admin.catalog.products.size
    bind: $size_category_id
    size: w:fill h:lg
    options: $available_sizes
    visible_when: !$is_edit_mode
    on_change: $error_msg := null
  }

  #size_display: VStack {
    in: #body
    visible_when: $is_edit_mode
    gap: xxs
    children {
      #size_label: Txt {
        text: copy.admin.catalog.products.size
        size: xs
      }
      #size_value: Txt {
        text: $display_size_code
        size: md
      }
    }
  }

  #initial_price_input: Input {
    in: #body
    label: copy.admin.catalog.products.price
    bind: $initial_price_minor
    keyboard: number
    size: w:fill h:lg
    visible_when: !$is_edit_mode
    on_change: $error_msg := null
  }

  #status_toggle_section: VStack {
    in: #body
    visible_when: $is_edit_mode
    gap: xxs
    children {
      #status_label: Txt {
        text: copy.product.status.label
        size: sm
      }
      #status_toggle: Switch {
        label: $product_status == ACTIVE ? "Active" : "Inactive"
        value: $product_status == ACTIVE
        on_change: toggleProductStatus()
      }
    }
  }

  #price_section: VStack {
    in: #body
    visible_when: $is_edit_mode
    gap: sm
    children {
      #price_section_divider: Divider { }
      #price_section_title: Txt {
        text: copy.admin.catalog.products.update_price
        size: md
      }
      #current_price_display: Txt {
        text: "Current Price: " + $current_price_display
        size: sm
        visible_when: $current_price_minor.exists
      }
      #no_price_text: Txt {
        text: "No active price set."
        size: sm
        visible_when: !$current_price_minor.exists
      }
      #price_error_banner: Banner {
        pos: top
        size: w:fill h:hug
        visible_when: $price_error_msg.exists
        text: $price_error_msg
        on_dismiss: $price_error_msg := null
      }
      #new_price_input: Input {
        label: copy.admin.catalog.products.new_price
        bind: $new_price_minor
        keyboard: number
        size: w:fill h:lg
        on_change: $price_error_msg := null
      }
      #update_price_btn: Btn {
        text: copy.product.update_price_btn
        size: w:fill h:lg
        align: center
        enabled_when: $can_update_price
        loading_when: $is_updating_price
        on_tap: updatePrice()
      }
    }
  }

  #save_btn: Btn {
    in: #body
    text: $is_edit_mode ? copy.common.save : copy.admin.catalog.products.create
    size: w:fill h:lg
    align: center
    enabled_when: $can_save
    loading_when: $is_saving
    on_tap: saveProduct()
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_saving || $is_updating_price
    children {
      #saving_spinner: Spinner {
        pos: parent.center
        size: md
      }
    }
  }
}

STATES {
  @idle_create {
    trigger: screen.view && !$is_edit_mode
    ui: show create fields, hide edit-only fields, hide price section
    allowed_actions: [fillForm, tapSave]
  }

  @loading_dropdowns {
    trigger: create mode, loading vendors/sizes
    ui: show spinners in dropdowns
    allowed_actions: []
  }

  @idle_edit {
    trigger: screen.view && $is_edit_mode
    ui: show edit fields (populated), read-only SKU/vendor/size, price section
    allowed_actions: [editName, toggleStatus, updatePrice, tapSave]
  }

  @loading {
    trigger: saveProduct.started OR (edit mode initial load)
    ui: disable all inputs, show spinner in buttons, show #overlay
    allowed_actions: []
  }

  @loaded {
    trigger: edit mode data loaded
    ui: populate all fields from server response
    allowed_actions: [editName, toggleStatus, updatePrice, tapSave]
  }

  @error {
    trigger: saveProduct.failed OR updatePrice.failed OR load failed
    ui: show #error_banner or #price_error_banner, enable form
    allowed_actions: [editFields, retry]
  }

  @success {
    trigger: saveProduct.succeeded
    ui: none
    allowed_actions: [navigateBack]
  }

  @price_updating {
    trigger: updatePrice.started
    ui: disable #new_price_input, show spinner in #update_price_btn
    allowed_actions: []
  }

  @price_updated {
    trigger: updatePrice.succeeded
    ui: update current price display, clear #new_price_input, show toast "Price updated"
    allowed_actions: [editName, toggleStatus, updatePriceAgain, tapSave]
  }
}

VALIDATION {
  VAL-PE-01: $sku.empty && !$is_edit_mode => "SKU is required"
  VAL-PE-02: length(trim($sku)) < 1 && !$is_edit_mode => "SKU must be at least 1 character"
  VAL-PE-03: $product_name.empty => "Product name is required"
  VAL-PE-04: length(trim($product_name)) < 1 => "Product name must be at least 1 character"
  VAL-PE-05: !$vendor_id.exists && !$is_edit_mode => "Vendor is required"
  VAL-PE-06: !$size_category_id.exists && !$is_edit_mode => "Size category is required"
  VAL-PE-07: !$initial_price_minor.exists && !$is_edit_mode => "Initial price is required"
  VAL-PE-08: $initial_price_minor <= 0 && !$is_edit_mode => "Price must be greater than zero"
  VAL-PE-09: !$new_price_minor.exists => "New price is required"
  VAL-PE-10: $new_price_minor <= 0 => "New price must be greater than zero"
}

BUSINESS_RULES {
  BR-PE-01: SKU is immutable after product creation; displayed as read-only in edit mode.
  BR-PE-02: vendor_id and size_category_id are immutable after product creation; displayed as read-only in edit mode.
  BR-PE-03: Vendor dropdown in create mode only shows ACTIVE vendors.
  BR-PE-04: Price updates supersede existing price: old ACTIVE price -> SUPERSEDED; new price -> ACTIVE.
  BR-PE-05: CATALOG_PRODUCT_SKU_EXISTS (409): SKU must be unique across all products.
  BR-PE-06: CATALOG_NOT_SELLABLE (409): Activation requires ACTIVE vendor, ACTIVE size, AND an ACTIVE price.
  BR-PE-07: RESOURCE_VERSION_CONFLICT (412): retry with latest version.
  BR-PE-08: Price update can succeed independently of name/status save; they are separate API calls.
  BR-PE-09: Price amounts are integer minor units. No decimals. Single currency.
  BR-PE-10: Idempotency-Key on all POST mutating requests.
}

FLOW {
  on screen.view do onScreenEnter()

  on input.change #sku_input do {
    $error_msg := null
    validate $sku
    recompute $form_valid
  }

  on input.change #name_input do {
    $error_msg := null
    validate $product_name
    recompute $form_valid
  }

  on input.change #initial_price_input do {
    $error_msg := null
    validate $initial_price_minor
    recompute $form_valid
  }

  on tap #save_btn when $can_save do saveProduct()

  on tap #update_price_btn when $can_update_price do updatePrice()

  on input.submit #name_input when $can_save do saveProduct()
}

ACTIONS {
  onScreenEnter() {
    if $is_edit_mode:
      set @loading
      loadExistingProduct()
    else:
      set @loading_dropdowns
      loadDropdownOptions()
  }

  loadExistingProduct() {
    response = await GET /catalog/products/:product_id

    match response.status:
      200 => {
        $product_name := response.data.name
        $display_sku := response.data.sku
        $display_vendor_name := response.data.vendor_name
        $display_size_code := response.data.size_code
        $product_status := response.data.status
        $current_price_minor := response.data.active_price_minor
        $currency := response.data.currency
        set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  loadDropdownOptions() {
    vendors_response = await GET /catalog/vendors { params: { status: ACTIVE, limit: 100 } }
    match vendors_response.status:
      200 => $available_vendors := vendors_response.data.vendors
      else => { }

    sizes_response = await GET /catalog/sizes { }
    match sizes_response.status:
      200 => $available_sizes := sizes_response.data.sizes
      else => { }

    set @idle_create
  }

  toggleProductStatus() {
    if $product_status == ACTIVE:
      $product_status := INACTIVE
    else:
      $product_status := ACTIVE
    $error_msg := null
  }

  saveProduct() {
    if $is_edit_mode:
      validate $product_name
      if !$form_valid: return
    else:
      validate $sku
      validate $product_name
      validate $vendor_id
      validate $size_category_id
      validate $initial_price_minor
      if !$form_valid: return

    set @loading
    $is_saving := true
    $error_msg := null

    if $is_edit_mode:
      emit product_update_submitted { product_id: $product_id }
      response = await PATCH /catalog/products/:product_id {
        headers: { Idempotency-Key: generateIdempotencyKey() },
        body: {
          name: trim($product_name),
          status: $product_status
        }
      }
    else:
      emit product_create_submitted { }
      response = await POST /catalog/products {
        headers: { Idempotency-Key: generateIdempotencyKey() },
        body: {
          sku: trim($sku),
          name: trim($product_name),
          vendor_id: $vendor_id,
          size_category_id: $size_category_id,
          initial_price_minor: $initial_price_minor
        }
      }

    $is_saving := false

    match response.status:
      200 | 201 => {
        emit product_save_success { is_create: !$is_edit_mode }
        set @success
        nav CatalogProducts
      }
      409 when response.error_code == CATALOG_PRODUCT_SKU_EXISTS => {
        $error_msg := copy.admin.catalog.error.sku_exists
        emit product_save_failed { error_code: "CATALOG_PRODUCT_SKU_EXISTS" }
        set @error
      }
      409 when response.error_code == CATALOG_NOT_SELLABLE => {
        $error_msg := copy.admin.catalog.error.not_sellable
        emit product_save_failed { error_code: "CATALOG_NOT_SELLABLE" }
        set @error
      }
      412 => {
        $error_msg := "Product was modified by another session. Please refresh."
        emit product_save_failed { error_code: "RESOURCE_VERSION_CONFLICT" }
        set @error
      }
      else => {
        $error_msg := copy.common.error.generic
        emit product_save_failed { error_code: response.status }
        set @error
      }
  }

  updatePrice() {
    validate $new_price_minor
    if !$can_update_price: return

    set @price_updating
    $is_updating_price := true
    $price_error_msg := null

    emit product_price_update_submitted { product_id: $product_id }

    response = await POST /catalog/products/:product_id/price {
      headers: { Idempotency-Key: generateIdempotencyKey() },
      body: {
        price_minor: $new_price_minor
      }
    }

    $is_updating_price := false

    match response.status:
      200 => {
        $current_price_minor := response.data.price_minor
        $new_price_minor := null
        emit product_price_update_success { product_id: $product_id }
        set @price_updated
      }
      412 => {
        $price_error_msg := "Product modified by another session. Please refresh."
        emit product_price_update_failed { error_code: "RESOURCE_VERSION_CONFLICT" }
        set @error
      }
      else => {
        $price_error_msg := copy.common.error.generic
        emit product_price_update_failed { error_code: response.status }
        set @error
      }
  }
}

API {
  GetProductDetail {
    request: GET /catalog/products/:product_id

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      product_id: ID
      sku: String
      name: String
      vendor_id: ID
      vendor_name: String
      size_category_id: ID
      size_code: String
      status: Enum(ACTIVE, INACTIVE)
      active_price_minor?: Integer
      currency: String
      version: Integer
    }

    errors: {
      401: unauthorized
      403: permission_denied
      404: product_not_found
    }

    timeout_ms: 10000
    retry: exponential_backoff(2)
  }

  GetActiveVendors {
    request: GET /catalog/vendors

    params: {
      status: ACTIVE
      limit: 100
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        vendors: Array({
          vendor_id: ID
          name: String
        })
      }
    }

    errors: {
      401: unauthorized
      403: permission_denied
    }

    timeout_ms: 10000
    retry: exponential_backoff(2)
  }

  GetSizes {
    request: GET /catalog/sizes

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      data: {
        sizes: Array({
          size_category_id: ID
          code: String
          label: String
          weight_kg: Integer
        })
      }
    }

    errors: {
      401: unauthorized
      403: permission_denied
    }

    timeout_ms: 10000
    retry: exponential_backoff(2)
  }

  CreateProduct {
    request: POST /catalog/products

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }

    body: {
      sku: String
      name: String
      vendor_id: ID
      size_category_id: ID
      initial_price_minor: Integer
    }

    success 201: {
      product_id: ID
      sku: String
      name: String
      vendor_id: ID
      vendor_name: String
      size_category_id: ID
      size_code: String
      status: Enum(ACTIVE, INACTIVE)
      active_price_minor: Integer
      currency: String
      version: Integer
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      409(CATALOG_PRODUCT_SKU_EXISTS): sku_already_exists
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }

  UpdateProduct {
    request: PATCH /catalog/products/:product_id

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
      If-Match: {version}
    }

    body: {
      name?: String
      status?: Enum(ACTIVE, INACTIVE)
    }

    success 200: {
      product_id: ID
      name: String
      status: Enum(ACTIVE, INACTIVE)
      version: Integer
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      404: product_not_found
      409(CATALOG_NOT_SELLABLE): cannot_activate_without_active_vendor_size_price
      412(RESOURCE_VERSION_CONFLICT): version_mismatch
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }

  UpdateProductPrice {
    request: POST /catalog/products/:product_id/price

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }

    body: {
      price_minor: Integer
    }

    success 200: {
      price_id: ID
      product_id: ID
      price_minor: Integer
      currency: String
      status: Enum(ACTIVE)
      updated_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      404: product_not_found
      412(RESOURCE_VERSION_CONFLICT): version_mismatch
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on save.success -> CatalogProducts {
    route: /admin/catalog/products
    presentation: pop
  }

  back_behavior {
    default: pop_to_previous
  }
}

ANALYTICS {
  product_edit_viewed {
    trigger: screen.view
    props: {
      is_create: !$is_edit_mode
      product_id: $product_id? || null
    }
  }

  product_create_submitted {
    trigger: saveProduct when !$is_edit_mode
  }

  product_update_submitted {
    trigger: saveProduct when $is_edit_mode
    props: {
      product_id: $product_id
    }
  }

  product_save_success {
    trigger: saveProduct.succeeded
    props: {
      is_create: !$is_edit_mode
    }
  }

  product_save_failed {
    trigger: saveProduct.failed
    props: {
      error_code: response.error_code
      is_create: !$is_edit_mode
    }
  }

  product_price_update_submitted {
    trigger: updatePrice.started
    props: {
      product_id: $product_id
    }
  }

  product_price_update_success {
    trigger: updatePrice.succeeded
    props: {
      product_id: $product_id
    }
  }

  product_price_update_failed {
    trigger: updatePrice.failed
    props: {
      error_code: response.error_code
      product_id: $product_id
    }
  }
}

A11Y {
  screen_title: $title_label

  focus_order: [
    #sku_input (create), #sku_value (edit),
    #name_input,
    #vendor_picker (create), #vendor_value (edit),
    #size_picker (create), #size_value (edit),
    #initial_price_input (create),
    #status_toggle (edit),
    #new_price_input (edit),
    #update_price_btn (edit),
    #save_btn
  ]

  screen_reader {
    #sku_value: "SKU: {display_sku}, read-only"
    #vendor_value: "Vendor: {display_vendor_name}, read-only"
    #size_value: "Size: {display_size_code}, read-only"
    #name_input: "Product name, required"
    #save_btn: $is_edit_mode ? "Save changes button" : "Create product button"
    #update_price_btn: "Update price button"
    #error_banner: announce_when_visible
    #price_error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    name_input_return: submitSave when $can_save
    new_price_input_return: activateUpdatePrice when $can_update_price
  }
}

ERRORS {
  ERR-PE-409-SKU-EXISTS {
    when: CreateProduct returns 409 (CATALOG_PRODUCT_SKU_EXISTS)
    ui: show #error_banner with copy.admin.catalog.error.sku_exists
    recovery: user modifies SKU and retries
  }

  ERR-PE-409-NOT-SELLABLE {
    when: UpdateProduct returns 409 (CATALOG_NOT_SELLABLE)
    ui: show #error_banner with copy.admin.catalog.error.not_sellable
    recovery: ensure active vendor, active size, and active price exist before activating
  }

  ERR-PE-412 {
    when: UpdateProduct or UpdateProductPrice returns 412
    ui: show #error_banner with "Product modified by another session. Please refresh."
    recovery: user refreshes to load latest version and retries
  }

  ERR-PE-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given create mode (no product_id param)
    When screen opens
    Then SKU input, name input, vendor picker, size picker, and initial price input are shown
    And status toggle and price update section are hidden

  AC-02:
    Given edit mode (product_id param)
    When screen opens
    Then SKU, vendor, and size are displayed as read-only text
    And name input, status toggle, and price update section are shown

  AC-03:
    Given create mode, required fields filled
    When user taps save
    Then POST /catalog/products is called with Idempotency-Key

  AC-04:
    Given POST returns 409 (CATALOG_PRODUCT_SKU_EXISTS)
    Then error banner shows SKU already exists

  AC-05:
    Given edit mode, user sets ACTIVE -> INACTIVE
    When PATCH returns 200
    Then navigates back to product list

  AC-06:
    Given edit mode, user sets INACTIVE -> ACTIVE
    When PATCH returns 409 (CATALOG_NOT_SELLABLE)
    Then error banner shows activation requirements

  AC-07:
    Given edit mode, user enters new price and taps "Update Price"
    When POST /catalog/products/:id/price returns 200
    Then current price display updates and new price input clears

  AC-08:
    Given edit mode, product has current active price
    Then current price is displayed in the price section

  AC-09:
    Given edit mode
    Then vendor picker and size picker are never shown

  AC-10:
    Given network unavailable
    When user taps save
    Then error banner with network message is shown
}
