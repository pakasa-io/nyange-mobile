// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN CatalogProductEdit v1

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
  Catalog admin creates a new product (POST /v1/catalog/products) or updates
  name/status (PATCH /v1/catalog/products/:id) and/or replaces the price
  (POST /v1/catalog/products/:id/price). SKU, vendor, and size category are
  immutable after creation.
}

ROUTE {
  path: /admin/catalog/products/:product_id
  type: screen
  auth: required
  params: {
    product_id?: ID
    mode?: Enum(create, edit) := edit
  }
}

ACTORS {
  primary: Catalog Admin
  systems: [CatalogAPI, AnalyticsService]
}

MODEL {
  $product_id?: ID
  $mode: Enum(create, edit) := "edit"
  $product?: Product
  $sku: String := ""
  $vendor_id?: ID
  $size_category_id?: ID
  $name: String := ""
  $status: Enum(ACTIVE, INACTIVE) := "ACTIVE"
  $initial_price_minor: Integer := 0
  $new_price_minor?: Integer
  $vendors: Array(Vendor) := []
  $sizes: Array(CylinderSizeCategory) := []
  $error_msg?: String
  $is_loading: Boolean := false
  $is_saving: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $is_create ==> $mode == "create"
  $form_valid ==> $name.length > 0 && ($is_create ? ($sku.length > 0 && $vendor_id.exists && $size_category_id.exists && $initial_price_minor > 0) : true)
  $can_save ==> $form_valid && !$is_saving && !$is_offline
}

DATA {
  source: remote
  read:
    - route_param: product_id?
    - remote: GET /v1/catalog/vendors (ACTIVE + INACTIVE for admin)
    - remote: GET /v1/catalog/sizes
    - remote: GET /v1/catalog/products (find by id if edit mode)
  write:
    - analytics: product saved
}

COPY {
  product_edit.title_create: "New Product"
  product_edit.title_edit: "Edit Product"
  product_edit.sku_label: "SKU (immutable after create)"
  product_edit.vendor_label: "Vendor (immutable after create)"
  product_edit.size_label: "Size (immutable after create)"
  product_edit.name_label: "Product Name"
  product_edit.status_label: "Status"
  product_edit.price_label: "Initial Price (minor units)"
  product_edit.new_price_label: "Update Price (minor units, leave blank to keep current)"
  product_edit.save: "Save"
  product_edit.create: "Create Product"
  product_edit.error.sku_exists: "A product with this SKU already exists."
  product_edit.error.not_sellable: "Cannot activate: vendor or size is inactive, or no active price."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: [scroll_when_keyboard_open, dismiss_keyboard_on_scroll] children: [#edit_title, #sku_section, #vendor_section, #size_section, #name_input, #status_section, #price_section, #error_section] }

  #edit_title: Txt { in: #form_content text: $is_create ? copy.product_edit.title_create : copy.product_edit.title_edit style: heading_lg }

  // SKU — editable in create, read-only in edit
  #sku_section: VStack { in: #form_content gap: xs children: [#sku_input, #sku_readonly] }
  #sku_input: Input { in: #sku_section label: copy.product_edit.sku_label bind: $sku keyboard: ascii autocapitalize: none size: w:fill h:lg visible_when: $is_create on_blur: validate $sku a11y: "SKU, required, immutable after creation" }
  #sku_readonly: HStack { in: #sku_section align: main:space_between visible_when: !$is_create children: [#sku_label, #sku_value] }
  #sku_label: Txt { in: #sku_readonly text: copy.product_edit.sku_label style: label_md }
  #sku_value: Txt { in: #sku_readonly text: $product.sku style: body_md }

  // Vendor — selector in create, read-only in edit
  #vendor_section: VStack { in: #form_content gap: xs children: [#vendor_select, #vendor_readonly] }
  #vendor_select: Select { in: #vendor_section label: copy.product_edit.vendor_label bind: $vendor_id options: $vendors placeholder: "Select vendor" size: w:fill h:lg visible_when: $is_create }
  #vendor_readonly: HStack { in: #vendor_section align: main:space_between visible_when: !$is_create children: [#vendor_label, #vendor_value] }
  #vendor_label: Txt { in: #vendor_readonly text: copy.product_edit.vendor_label style: label_md }
  #vendor_value: Txt { in: #vendor_readonly text: $product.vendor_name style: body_md }

  // Size — selector in create, read-only in edit
  #size_section: VStack { in: #form_content gap: xs children: [#size_select, #size_readonly] }
  #size_select: Select { in: #size_section label: copy.product_edit.size_label bind: $size_category_id options: $sizes placeholder: "Select size" size: w:fill h:lg visible_when: $is_create }
  #size_readonly: HStack { in: #size_section align: main:space_between visible_when: !$is_create children: [#size_label, #size_value] }
  #size_label: Txt { in: #size_readonly text: copy.product_edit.size_label style: label_md }
  #size_value: Txt { in: #size_readonly text: $product.size_code style: body_md }

  #name_input: Input { in: #form_content label: copy.product_edit.name_label bind: $name keyboard: text size: w:fill h:lg on_blur: validate $name a11y: "Product name, required" }

  #status_section: HStack { in: #form_content visible_when: !$is_create gap: md children: [#status_active, #status_inactive] }
  #status_active: Btn { in: #status_section text: "Active" size: w:fill h:md on_tap: { $status := "ACTIVE" } }
  #status_inactive: Btn { in: #status_section text: "Inactive" size: w:fill h:md on_tap: { $status := "INACTIVE" } }

  #price_section: VStack { in: #form_content gap: sm children: [#price_label, #price_input, #new_price_input] }
  #price_label: Txt { in: #price_section text: $is_create ? copy.product_edit.price_label : "Current Price: " + formatMoney($product.active_price.amount_minor, $product.active_price.currency) style: label_md }
  #price_input: Input { in: #price_section label: copy.product_edit.price_label bind: $initial_price_minor keyboard: number size: w:fill h:lg visible_when: $is_create a11y: "Initial price in minor units" }
  #new_price_input: Input { in: #price_section label: copy.product_edit.new_price_label bind: $new_price_minor keyboard: number size: w:fill h:lg visible_when: !$is_create validation: none a11y: "New price in minor units, optional" }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists animate: slide_down(sm) a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#save_btn] }
  #save_btn: Btn { in: #form_footer text: $is_create ? copy.product_edit.create : copy.product_edit.save size: w:fill h:lg style: label_lg enabled_when: $can_save loading_when: $is_saving on_tap: save() }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear when !$is_create }
  @idle { trigger: screen.appear when $is_create }
  @loaded { trigger: loadProduct.succeeded }
  @saving { trigger: save.started }
  @error { trigger: loadProduct.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @idle + tap #save_btn when $can_save -> @saving
  @loaded + tap #save_btn when $can_save -> @saving
  @saving + api.success -> exit
  @saving + api.failure -> @loaded
}

LIFECYCLE { on screen.appear do { if !$is_create: loadProduct(); loadCatalogReferences() } }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

VALIDATION {
  VAL-01: $name.empty => "Product name is required"
  VAL-02: $is_create && $sku.empty => "SKU is required"
  VAL-03: $is_create && !$vendor_id.exists => "Select a vendor"
  VAL-04: $is_create && !$size_category_id.exists => "Select a size category"
  VAL-05: $is_create && $initial_price_minor <= 0 => "Enter a valid initial price"
}

BUSINESS_RULES {
  BR-01: SKU, vendor, and size are immutable after creation — shown read-only in edit mode.
  BR-02: CATALOG_PRODUCT_SKU_EXISTS (409) → SKU already taken.
  BR-03: CATALOG_NOT_SELLABLE (409) on reactivation if vendor/size inactive or no ACTIVE price.
  BR-04: If new_price_minor provided in edit mode, call POST .../price after product update.
  BR-05: Idempotency-Key required on all mutations.
}

ACTIONS {
  loadProduct() {
    set @loading
    response = await CatalogAPI.listProducts({ limit: 100, status: "ACTIVE,INACTIVE" })
    if response.status == 200:
      $product := response.body.data.items.find(p => p.id == $product_id)
      if $product.exists:
        $name := $product.name
        $status := $product.status
      set @loaded
  }

  loadCatalogReferences() {
    sizesResp = await CatalogAPI.listSizes()
    vendorsResp = await CatalogAPI.listVendors({ status: "ACTIVE,INACTIVE", limit: 100 })
    if sizesResp.status == 200: $sizes := sizesResp.body.data
    if vendorsResp.status == 200: $vendors := vendorsResp.body.data.items
  }

  save() {
    resolveIdempotencyKey($is_create ? "create_product_" + $sku : "edit_product_" + $product_id)
    $is_saving := true
    $error_msg := null

    if $is_create:
      response = await CatalogAPI.createProduct({
        sku: $sku, vendor_id: $vendor_id, size_category_id: $size_category_id,
        name: $name, initial_price_minor: $initial_price_minor,
        idempotency_key: $idempotency_key
      })
    else:
      response = await CatalogAPI.updateProduct($product_id, { name: $name, status: $status, idempotency_key: $idempotency_key })
      if response.status == 200 && $new_price_minor.exists && $new_price_minor > 0:
        resolveIdempotencyKey("price_" + $product_id)
        await CatalogAPI.updatePrice($product_id, { amount_minor: $new_price_minor, idempotency_key: $idempotency_key })

    $is_saving := false

    match response.status:
      200 => { emit product_saved { product_id: response.body.data?.id ?? $product_id }; nav_back() }
      409 CATALOG_PRODUCT_SKU_EXISTS => { $error_msg := copy.product_edit.error.sku_exists }
      409 CATALOG_NOT_SELLABLE => { $error_msg := copy.product_edit.error.not_sellable }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do { if !$is_create: loadProduct(); loadCatalogReferences() }
  on tap #save_btn when $can_save do save()
}

API {
  CatalogAPI.createProduct {
    request: POST /v1/catalog/products
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { sku: String, vendor_id: ID, size_category_id: ID, name: String, initial_price_minor: Integer }
    success 200: { data: Product }
    errors: {
      401: session_expired                 // handled: globally
      409: catalog_product_sku_exists      // handled: ERR-409
      409: catalog_not_sellable            // handled: ERR-409
      422: business_rule_violation         // handled: ERR-422
      500: server_error                    // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }

  CatalogAPI.updateProduct {
    request: PATCH /v1/catalog/products/:product_id
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { name?: String, status?: String }
    success 200: { data: Product }
    errors: {
      401: session_expired         // handled: globally
      404: not_found               // handled: ERR-404
      409: catalog_not_sellable    // handled: ERR-409
      500: server_error            // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }

  CatalogAPI.updatePrice {
    request: POST /v1/catalog/products/:product_id/price
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { amount_minor: Integer }
    success 200: { data: ProductPrice }
    errors: {
      401: session_expired             // handled: globally
      409: resource_version_conflict   // handled: silently
      500: server_error                // handled: silently
    }
    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on save.success -> CatalogProducts { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  product_edit_viewed { trigger: screen.view; props: { mode: $mode } }
  product_saved { trigger: save.success; props: { product_id: String, mode: $mode } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: $is_create ? "New Product" : "Edit Product"
  focus_order: [#sku_section, #vendor_section, #size_section, #name_input, #status_section, #price_section, #save_btn]
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: CATALOG_PRODUCT_SKU_EXISTS or CATALOG_NOT_SELLABLE; ui: show specific error }
  ERR-422 { when: BUSINESS_RULE_VIOLATION; ui: show generic error }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given create mode
    Then SKU, vendor, size, name, price all editable

  AC-02:
    Given edit mode
    Then SKU, vendor, size shown read-only; name, status, price update editable

  AC-03:
    Given CATALOG_PRODUCT_SKU_EXISTS (409)
    Then SKU conflict error shown

  AC-04:
    Given new_price_minor provided in edit mode
    Then POST .../price called after product update
