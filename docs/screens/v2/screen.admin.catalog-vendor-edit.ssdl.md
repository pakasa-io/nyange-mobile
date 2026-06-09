// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN CatalogVendorEdit v1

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
  Catalog admin creates a new vendor (POST /v1/catalog/vendors) or updates name/status
  of an existing vendor (PATCH /v1/catalog/vendors/:id). normalized_name is immutable.
}

ROUTE {
  path: /admin/catalog/vendors/:vendor_id
  type: screen
  auth: required
  params: {
    vendor_id?: ID    // null = create mode
    mode?: Enum(create, edit) := edit
  }
}

ACTORS {
  primary: Catalog Admin
  systems: [CatalogAPI, AnalyticsService]
}

MODEL {
  $vendor_id?: ID
  $mode: Enum(create, edit) := "edit"
  $vendor?: Vendor
  $name: String := ""
  $status: Enum(ACTIVE, INACTIVE) := "ACTIVE"
  $error_msg?: String
  $is_loading: Boolean := false
  $is_saving: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $is_create ==> $mode == "create"
  $name_valid ==> $name.length > 0
  $can_save ==> $name_valid && !$is_saving && !$is_offline
}

DATA {
  source: remote
  read:
    - route_param: vendor_id?
    - remote: GET /v1/catalog/vendors (if edit mode, find vendor by id)
        cache: stale_while_revalidate ttl:60
  write:
    - analytics: vendor saved
}

COPY {
  vendor_edit.title_create: "New Vendor"
  vendor_edit.title_edit: "Edit Vendor"
  vendor_edit.name_label: "Vendor Name"
  vendor_edit.normalized: "Normalized Name (server-derived, immutable)"
  vendor_edit.status_label: "Status"
  vendor_edit.save: "Save"
  vendor_edit.create: "Create Vendor"
  vendor_edit.error.exists: "A vendor with this name already exists."
  vendor_edit.error.in_use: "Cannot inactivate: active products reference this vendor."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll { in: #screen size: w:fill h:fill pad: lg behavior: scroll_when_keyboard_open children: [#edit_title, #name_input, #normalized_row, #status_toggle, #error_section] }

  #edit_title: Txt { in: #form_content text: $is_create ? copy.vendor_edit.title_create : copy.vendor_edit.title_edit style: heading_lg }

  #name_input: Input { in: #form_content label: copy.vendor_edit.name_label bind: $name keyboard: text size: w:fill h:lg on_blur: validate $name a11y: "Vendor name, required" }

  #normalized_row: VStack {
    in: #form_content visible_when: !$is_create && $vendor.exists gap: xs
    children: [#norm_label, #norm_value]
  }
  #norm_label: Txt { in: #normalized_row text: copy.vendor_edit.normalized style: label_sm }
  #norm_value: Txt { in: #normalized_row text: $vendor.normalized_name style: body_md }

  #status_toggle: VStack {
    in: #form_content visible_when: !$is_create gap: sm
    children: [#status_label, #status_row]
  }
  #status_label: Txt { in: #status_toggle text: copy.vendor_edit.status_label style: label_md }
  #status_row: HStack { in: #status_toggle gap: md children: [#active_btn, #inactive_btn] }
  #active_btn: Btn { in: #status_row text: "Active" size: w:fill h:md on_tap: { $status := "ACTIVE" } }
  #inactive_btn: Btn { in: #status_row text: "Inactive" size: w:fill h:md on_tap: { $status := "INACTIVE" } }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists animate: slide_down(sm) a11y: announce_when_visible }

  #form_footer: Footer { in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md children: [#save_btn] }
  #save_btn: Btn { in: #form_footer text: $is_create ? copy.vendor_edit.create : copy.vendor_edit.save size: w:fill h:lg style: label_lg enabled_when: $can_save loading_when: $is_saving on_tap: save() }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear when !$is_create }
  @loaded { trigger: loadVendor.succeeded }
  @idle { trigger: screen.appear when $is_create }
  @saving { trigger: save.started }
  @error { trigger: save.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @idle + tap #save_btn when $can_save -> @saving
  @loaded + tap #save_btn when $can_save -> @saving
  @saving + api.success -> exit (pop to CatalogVendors)
  @saving + api.failure -> @loaded
}

LIFECYCLE { on screen.appear do { if !$is_create: loadVendor() } }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

VALIDATION {
  VAL-01: $name.empty => "Vendor name is required"
}

BUSINESS_RULES {
  BR-01: normalized_name is immutable after creation — server-derived; show read-only in edit mode.
  BR-02: CATALOG_VENDOR_EXISTS (409) → name normalized to same value already exists.
  BR-03: CATALOG_IN_USE (409) → cannot inactivate if ACTIVE products reference vendor.
  BR-04: Idempotency-Key required.
}

ACTIONS {
  loadVendor() {
    set @loading
    // find vendor from list (no single-vendor GET endpoint)
    response = await CatalogAPI.listVendors({ limit: 100, status: "ACTIVE,INACTIVE" })
    if response.status == 200:
      $vendor := response.body.data.items.find(v => v.id == $vendor_id)
      if $vendor.exists:
        $name := $vendor.name
        $status := $vendor.status
      set @loaded
  }

  save() {
    resolveIdempotencyKey($is_create ? "create_vendor_" + $name : "edit_vendor_" + $vendor_id)
    $is_saving := true
    $error_msg := null

    if $is_create:
      response = await CatalogAPI.createVendor({ name: $name, idempotency_key: $idempotency_key })
    else:
      response = await CatalogAPI.updateVendor($vendor_id, { name: $name, status: $status, idempotency_key: $idempotency_key })

    $is_saving := false

    match response.status:
      200 => { emit vendor_saved { vendor_id: response.body.data.id }; nav_back() }
      409 CATALOG_VENDOR_EXISTS => { $error_msg := copy.vendor_edit.error.exists }
      409 CATALOG_IN_USE => { $error_msg := copy.vendor_edit.error.in_use }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do { if !$is_create: loadVendor() }
  on tap #save_btn when $can_save do save()
}

API {
  CatalogAPI.createVendor {
    request: POST /v1/catalog/vendors
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { name: String }
    success 200: { data: Vendor }
    errors: {
      401: session_expired         // handled: globally
      409: catalog_vendor_exists   // handled: ERR-409
      500: server_error            // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }

  CatalogAPI.updateVendor {
    request: PATCH /v1/catalog/vendors/:vendor_id
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: { name?: String, status?: String }
    success 200: { data: Vendor }
    errors: {
      401: session_expired    // handled: globally
      404: not_found          // handled: ERR-404
      409: catalog_in_use     // handled: ERR-409
      500: server_error       // handled: ERR-500
    }
    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on save.success -> CatalogVendors { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  vendor_edit_viewed { trigger: screen.view; props: { mode: $mode } }
  vendor_saved { trigger: save.success; props: { vendor_id: String, mode: $mode } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: $is_create ? "New Vendor" : "Edit Vendor"
  focus_order: [#name_input, #status_row, #save_btn]
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: CATALOG_VENDOR_EXISTS or CATALOG_IN_USE; ui: show specific error; recovery: fix and retry }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given create mode
    Then form blank, Create button shown

  AC-02:
    Given edit mode
    Then existing name prefilled, normalized_name shown read-only

  AC-03:
    Given CATALOG_VENDOR_EXISTS (409)
    Then name conflict error shown

  AC-04:
    Given CATALOG_IN_USE on inactivate attempt
    Then in-use error shown
