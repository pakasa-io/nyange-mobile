# screen.admin.catalog-vendor-edit.ssdl.md — Vendor Create / Edit
#
# Catalog admin: create a new vendor or edit an existing vendor's name
# and status. normalized_name is server-derived and display-only.

SCREEN CatalogVendorEdit v1

META {
  feature: Admin / Catalog
  owner: Catalog Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow catalog administrators to create a new vendor or edit an existing
  vendor's name and active/inactive status. Price updates happen on the
  product edit screen, not here.
}

SCOPE {
  in:
    - Create: vendor name input -> POST /catalog/vendors
    - Edit: vendor name input, status toggle (ACTIVE/INACTIVE) -> PATCH /catalog/vendors/:id
    - Display server-derived normalized_name (read-only when editing)
    - Validation: name required, min 1 char
    - Idempotency-Key header on POST and PATCH
    - Error states: CATALOG_VENDOR_EXISTS (409), CATALOG_IN_USE (409)
    - States: idle (create/edit), loading, error, success

  out:
    - Deleting vendors
    - Managing product associations from this screen
    - Updating normalized_name (server-derived)
}

ROUTE {
  path: /admin/catalog/vendors/:vendor_id?
  type: screen
  auth: required
  params: {
    vendor_id?: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: CatalogAdmin (with catalog.vendor.write / catalog.vendor.update Cedar permission)
  secondary: CatalogService
  systems: [AnalyticsService]
}

ENTRY {
  - from: CatalogVendors
    when: tap create FAB (no vendor_id param)

  - from: CatalogVendors
    when: tap vendor row (vendor_id param)
}

EXIT {
  - to: CatalogVendors
    when: save succeeds or user taps back
}

MODEL {
  $vendor_id?: ID
  $is_edit_mode: Boolean ==> $vendor_id.exists
  $vendor_name!: String := ""
  $vendor_status: Enum(ACTIVE, INACTIVE) := ACTIVE
  $normalized_name?: String
  $created_at?: DateTime
  $is_saving: Boolean := false
  $error_msg?: String
  $form_valid ==> length(trim($vendor_name)) >= 1
  $can_save ==> $form_valid && !$is_saving
  $title_label ==> $is_edit_mode ? copy.admin.catalog.vendors.edit : copy.admin.catalog.vendors.create
}

DATA {
  source: mixed
  read:
    - route_param: vendor_id?
    - remote: GET /catalog/vendors/:vendor_id (edit mode only)
  write:
    - remote: POST /catalog/vendors (create)
    - remote: PATCH /catalog/vendors/:vendor_id (edit)
    - analytics: vendor_save events
}

COPY {
  vendor.edit.title: copy.admin.catalog.vendors.edit
  vendor.create.title: copy.admin.catalog.vendors.create
  vendor.name.label: copy.admin.catalog.vendors.name
  vendor.status.label: copy.admin.catalog.vendors.status
  vendor.save: copy.common.save
  vendor.creating: "Creating vendor…"
  vendor.saving: "Saving changes…"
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
    children: [#error_banner, #name_input, #normalized_display, #status_toggle_section, #save_btn]
  }

  #error_banner: Banner {
    in: #body
    pos: top
    size: w:fill h:hug
    visible_when: $error_msg.exists
    text: $error_msg
    on_dismiss: $error_msg := null
  }

  #name_input: Input {
    in: #body
    label: copy.admin.catalog.vendors.name
    bind: $vendor_name
    size: w:fill h:lg
    autocapitalize: words
    on_change: $error_msg := null
  }

  #normalized_display: VStack {
    in: #body
    visible_when: $is_edit_mode && $normalized_name.exists
    gap: xxs
    children {
      #normalized_label: Txt {
        text: "Normalized Name"
        size: xs
      }
      #normalized_value: Txt {
        text: $normalized_name
        size: md
      }
    }
  }

  #status_toggle_section: VStack {
    in: #body
    visible_when: $is_edit_mode
    gap: xxs
    children {
      #status_label: Txt {
        text: copy.admin.catalog.vendors.status
        size: sm
      }
      #status_toggle: Switch {
        label: $vendor_status == ACTIVE ? "Active" : "Inactive"
        value: $vendor_status == ACTIVE
        on_change: toggleStatus()
      }
    }
  }

  #save_btn: Btn {
    in: #body
    text: $is_edit_mode ? copy.common.save : copy.admin.catalog.vendors.create
    size: w:fill h:lg
    align: center
    enabled_when: $can_save
    loading_when: $is_saving
    on_tap: saveVendor()
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_saving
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
    ui: show #name_input, hide #status_toggle_section, hide #normalized_display
    allowed_actions: [editName, tapSave]
  }

  @idle_edit {
    trigger: screen.view && $is_edit_mode
    ui: show #name_input (populated), show #status_toggle_section, show #normalized_display
    allowed_actions: [editName, toggleStatus, tapSave]
  }

  @loading {
    trigger: saveVendor.started OR (edit mode initial load started)
    ui: disable all inputs, show spinner in #save_btn, show #overlay
    allowed_actions: []
  }

  @loaded {
    trigger: edit mode data loaded
    ui: populate all fields from server response
    allowed_actions: [editName, toggleStatus, tapSave]
  }

  @error {
    trigger: saveVendor.failed OR edit mode load failed
    ui: show #error_banner, enable form
    allowed_actions: [editName, toggleStatus, retrySave]
  }

  @success {
    trigger: saveVendor.succeeded
    ui: none
    allowed_actions: [navigateBack]
  }
}

VALIDATION {
  VAL-VE-01: $vendor_name.empty => "Vendor name is required"
  VAL-VE-02: length(trim($vendor_name)) < 1 => "Vendor name must be at least 1 character"
}

BUSINESS_RULES {
  BR-VE-01: when $is_edit_mode: name input and status toggle are editable; normalized_name is read-only.
  BR-VE-02: when creating: status defaults to ACTIVE (not user-selectable).
  BR-VE-03: when CATALOG_VENDOR_EXISTS (409): show error; user must choose a different name.
  BR-VE-04: when CATALOG_IN_USE (409): cannot set status to INACTIVE if active products reference this vendor.
  BR-VE-05: normalised_name is server-derived from vendor_name on creation; never editable client-side.
  BR-VE-06: Idempotency-Key required on all mutating requests (POST/PATCH).
}

FLOW {
  on screen.view do onScreenEnter()

  on input.change #name_input do {
    $error_msg := null
    validate $vendor_name
    recompute $form_valid
  }

  on tap #save_btn when $can_save do saveVendor()

  on input.submit #name_input when $can_save do saveVendor()
}

ACTIONS {
  onScreenEnter() {
    if $is_edit_mode:
      set @loading
      loadExistingVendor()
    else:
      set @idle_create
  }

  loadExistingVendor() {
    response = await GET /catalog/vendors/:vendor_id

    match response.status:
      200 => {
        $vendor_name := response.data.name
        $vendor_status := response.data.status
        $normalized_name := response.data.normalized_name
        $created_at := response.data.created_at
        set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  toggleStatus() {
    if $vendor_status == ACTIVE:
      $vendor_status := INACTIVE
    else:
      $vendor_status := ACTIVE
    $error_msg := null
  }

  saveVendor() {
    validate $vendor_name
    if !$form_valid:
      return

    set @loading
    $is_saving := true
    $error_msg := null

    if $is_edit_mode:
      emit vendor_update_submitted { vendor_id: $vendor_id }
      response = await PATCH /catalog/vendors/:vendor_id {
        headers: { Idempotency-Key: generateIdempotencyKey() },
        body: {
          name: trim($vendor_name),
          status: $vendor_status
        }
      }
    else:
      emit vendor_create_submitted { }
      response = await POST /catalog/vendors {
        headers: { Idempotency-Key: generateIdempotencyKey() },
        body: {
          name: trim($vendor_name)
        }
      }

    $is_saving := false

    match response.status:
      200 | 201 => {
        emit vendor_save_success { is_create: !$is_edit_mode }
        set @success
        nav CatalogVendors
      }
      409 when response.error_code == CATALOG_VENDOR_EXISTS => {
        $error_msg := copy.admin.catalog.error.in_use
        emit vendor_save_failed { error_code: "CATALOG_VENDOR_EXISTS" }
        set @error
      }
      409 when response.error_code == CATALOG_IN_USE => {
        $error_msg := copy.admin.catalog.error.in_use
        emit vendor_save_failed { error_code: "CATALOG_IN_USE" }
        set @error
      }
      412 => {
        $error_msg := "Vendor was modified by another session. Please refresh."
        emit vendor_save_failed { error_code: "RESOURCE_VERSION_CONFLICT" }
        set @error
      }
      else => {
        $error_msg := copy.common.error.generic
        emit vendor_save_failed { error_code: response.status }
        set @error
      }
  }
}

API {
  GetVendorDetail {
    request: GET /catalog/vendors/:vendor_id

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      vendor_id: ID
      name: String
      normalized_name: String
      status: Enum(ACTIVE, INACTIVE)
      created_at: DateTime
      version: Integer
    }

    errors: {
      401: unauthorized
      403: permission_denied
      404: vendor_not_found
    }

    timeout_ms: 10000
    retry: exponential_backoff(2)
  }

  CreateVendor {
    request: POST /catalog/vendors

    headers: {
      Authorization: Bearer {token}
      Idempotency-Key: String
    }

    body: {
      name: String
    }

    success 201: {
      vendor_id: ID
      name: String
      normalized_name: String
      status: Enum(ACTIVE, INACTIVE)
      created_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      409(CATALOG_VENDOR_EXISTS): vendor_name_already_exists
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }

  UpdateVendor {
    request: PATCH /catalog/vendors/:vendor_id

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
      vendor_id: ID
      name: String
      normalized_name: String
      status: Enum(ACTIVE, INACTIVE)
      version: Integer
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: permission_denied
      404: vendor_not_found
      409(CATALOG_VENDOR_EXISTS): vendor_name_already_exists
      409(CATALOG_IN_USE): cannot_inactivate_with_active_products
      412(RESOURCE_VERSION_CONFLICT): version_mismatch
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on save.success -> CatalogVendors {
    route: /admin/catalog/vendors
    presentation: pop
  }

  back_behavior {
    default: pop_to_previous
  }
}

ANALYTICS {
  vendor_edit_viewed {
    trigger: screen.view
    props: {
      is_create: !$is_edit_mode
      vendor_id: $vendor_id? || null
    }
  }

  vendor_create_submitted {
    trigger: saveVendor when !$is_edit_mode
  }

  vendor_update_submitted {
    trigger: saveVendor when $is_edit_mode
    props: {
      vendor_id: $vendor_id
    }
  }

  vendor_save_success {
    trigger: saveVendor.succeeded
    props: {
      is_create: !$is_edit_mode
    }
  }

  vendor_save_failed {
    trigger: saveVendor.failed
    props: {
      error_code: response.error_code
      is_create: !$is_edit_mode
    }
  }
}

A11Y {
  screen_title: $title_label

  focus_order: [
    #name_input,
    #status_toggle (edit mode only),
    #save_btn
  ]

  screen_reader {
    #name_input: "Vendor name, required"
    #status_toggle: "Vendor status, {active|inactive}"
    #normalized_value: "Normalized name: {normalized_name}"
    #save_btn: $is_edit_mode ? "Save changes button" : "Create vendor button"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    name_input_return: submitSave when $can_save
  }
}

ERRORS {
  ERR-VE-409-VENDOR_EXISTS {
    when: CreateVendor or UpdateVendor returns 409 (CATALOG_VENDOR_EXISTS)
    ui: show #error_banner with "A vendor with this name already exists."
    recovery: user modifies name and retries
  }

  ERR-VE-409-IN-USE {
    when: UpdateVendor returns 409 (CATALOG_IN_USE)
    ui: show #error_banner with copy.admin.catalog.error.in_use
    recovery: user leaves status as ACTIVE; must inactivate associated products first
  }

  ERR-VE-412 {
    when: UpdateVendor returns 412
    ui: show #error_banner with "Vendor was modified by another session. Please refresh."
    recovery: user refreshes to load latest version
  }

  ERR-VE-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given create mode (no vendor_id param)
    When screen opens
    Then #name_input is shown empty, #status_toggle_section is hidden
    And #save_btn shows "New Vendor"

  AC-02:
    Given edit mode (vendor_id param)
    When screen opens
    Then existing name, status, and normalized_name are displayed

  AC-03:
    Given $vendor_name is empty
    Then #save_btn is disabled

  AC-04:
    Given valid name entered in create mode
    When user taps #save_btn
    Then POST /catalog/vendors is called with Idempotency-Key

  AC-05:
    Given POST returns 201
    Then navigates back to CatalogVendors

  AC-06:
    Given POST returns 409 (CATALOG_VENDOR_EXISTS)
    Then error banner shows name already exists

  AC-07:
    Given edit mode, user sets INACTIVE
    When PATCH returns 409 (CATALOG_IN_USE)
    Then error banner shows cannot inactivate due to active products

  AC-08:
    Given edit mode
    Then normalized_name is displayed as read-only text

  AC-09:
    Given edit mode, user edits name and toggles status, taps Save
    When PATCH /catalog/vendors/:id succeeds
    Then navigates back to CatalogVendors list

  AC-10:
    Given network unavailable
    When user taps #save_btn
    Then error banner with network message is shown
}
