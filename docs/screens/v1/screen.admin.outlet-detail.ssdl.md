# screen.admin.outlet-detail.ssdl.md — Outlet Detail + Status Management
#
# Outlet admin: view outlet details, edit mutable fields inline,
# and perform status transitions (activate, suspend, close).
# Re-uses ConfirmationDialog component for destructive actions.

SCREEN OutletDetail v1

META {
  feature: Admin / Outlets
  owner: Outlet Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow outlet administrators to view full outlet details, edit mutable
  fields (name, phone, address), and perform status transitions (DRAFT ->
  ACTIVATE, ACTIVE -> SUSPEND, SUSPENDED -> ACTIVATE, -> CLOSE). CLOSED is
  terminal and cannot be changed. Closure may be blocked by outstanding
  obligations.
}

SCOPE {
  in:
    - Display: code (read-only), name, phone, full address, status badge
    - Inline edit of mutable fields -> PATCH /outlets/:id
    - Status action buttons (conditional): ACTIVATE, SUSPEND, CLOSE OUTLET
    - Close readiness: if OUTLET_CLOSURE_BLOCKED, show checklist of blocking items
    - Confirmation dialog for close/activate/suspend actions
    - Idempotency-Key on all mutating requests
    - Error states: OUTLET_INVALID_STATUS_TRANSITION, OUTLET_CLOSURE_BLOCKED

  out:
    - Changing outlet code (immutable after creation)
    - Deleting outlets
    - Reopening a CLOSED outlet (terminal state)
    - Bulk operations
}

ROUTE {
  path: /admin/outlets/:outlet_id
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: components.confirmation-dialog.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: OutletAdmin (with outlet.update / outlet.activate / outlet.suspend / outlet.close Cedar permissions)
  secondary: OutletService
  systems: [AnalyticsService]
}

ENTRY {
  - from: OutletsList
    when: tap outlet row
    params: { outlet_id: $outlet_id }
}

EXIT {
  - to: OutletsList
    when: back navigation or after successful status transition
}

MODEL {
  $outlet_id!: ID
  $outlet_code!: String
  $outlet_status!: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED)
  $outlet_created_at?: DateTime

  $outlet_name!: String := ""
  $outlet_phone?: String
  $outlet_address_line1?: String
  $outlet_address_line2?: String
  $outlet_city?: String
  $outlet_region?: String
  $outlet_country_code?: String := "TZ"

  $original_name: String := ""
  $original_phone?: String
  $original_address_line1?: String
  $original_address_line2?: String
  $original_city?: String
  $original_region?: String
  $original_country_code: String := "TZ"

  $is_editing: Boolean := false
  $is_transitioning: Boolean := false
  $closure_blocked: Boolean := false
  $closure_blockers: Array(ClosureBlocker) := []

  $status_label ==> mapStatusLabel($outlet_status)
  $status_color ==> mapStatusColor($outlet_status)
  $has_changes ==> $is_editing && (
    $outlet_name != $original_name ||
    $outlet_phone != $original_phone ||
    $outlet_address_line1 != $original_address_line1 ||
    $outlet_address_line2 != $original_address_line2 ||
    $outlet_city != $original_city ||
    $outlet_region != $original_region ||
    $outlet_country_code != $original_country_code
  )
  $can_activate ==> $outlet_status in [DRAFT, SUSPENDED]
  $can_suspend ==> $outlet_status == ACTIVE
  $can_close ==> $outlet_status != CLOSED
  $can_edit ==> $outlet_status != CLOSED
  $can_save ==> $has_changes && !$is_transitioning
}

STRUCT ClosureBlocker {
  $blocker_type: String
  $blocker_description: String
  $blocker_count: Integer
}

DATA {
  source: mixed
  read:
    - route_param: outlet_id!
    - remote: GET /outlets/:outlet_id
  write:
    - remote: PATCH /outlets/:outlet_id
    - remote: POST /outlets/:outlet_id/activate
    - remote: POST /outlets/:outlet_id/suspend
    - remote: POST /outlets/:outlet_id/close
    - analytics: outlet_detail events
}

COPY {
  outlet.detail.title: "Outlet Details"
  outlet.detail.code: copy.outlet.detail.code
  outlet.detail.name: copy.outlet.detail.name
  outlet.detail.phone: copy.outlet.detail.phone
  outlet.detail.address: copy.outlet.detail.address
  outlet.detail.city: copy.outlet.detail.city
  outlet.detail.region: copy.outlet.detail.region
  outlet.detail.country: copy.outlet.detail.country
  outlet.detail.activate: copy.outlet.detail.activate
  outlet.detail.suspend: copy.outlet.detail.suspend
  outlet.detail.close: copy.outlet.detail.close
  outlet.detail.close_blocked: copy.outlet.detail.close_blocked
  outlet.detail.edit: "Edit"
  outlet.activate.confirm_title: "Activate Outlet"
  outlet.activate.confirm_message: "Activate this outlet? It will become operational."
  outlet.suspend.confirm_title: "Suspend Outlet"
  outlet.suspend.confirm_message: "Suspend this outlet? Operations will be paused."
  outlet.close.confirm_title: "Close Outlet"
  outlet.close.confirm_message: "Are you sure? This action cannot be undone. The outlet will be permanently closed."
  outlet.errors.invalid_transition: "Invalid status transition. Refresh and try again."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content, #confirm_dialog_overlay]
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
    gap: sm
    children: [#title_row, #status_badge_row]
  }

  #title_row: HStack {
    in: #header
    align: main:space_between cross:center
    size: w:fill h:hug
    children {
      #title: Txt {
        text: copy.outlet.detail.title
        size: xl
      }
      #edit_btn: Btn {
        text: copy.outlet.detail.edit
        size: w:hug h:sm
        visible_when: $can_edit && !$is_editing
        on_tap: enterEditMode()
      }
    }
  }

  #status_badge_row: HStack {
    in: #header
    align: main:start cross:center
    gap: sm
    children {
      #status_badge: Badge {
        text: $status_label
        size: xxs
        pad: xxs
        color: $status_color
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md
    children: [
      #error_banner, #code_field, #name_field, #phone_field,
      #address_line1_field, #address_line2_field, #city_field,
      #region_field, #country_field, #closure_blockers_section,
      #status_actions, #save_action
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

  #code_field: VStack {
    in: #body
    gap: xxs
    children {
      #code_label: Txt { text: copy.outlet.detail.code; size: xs }
      #code_value: Txt { text: $outlet_code; size: md }
    }
  }

  #name_field: VStack {
    in: #body
    gap: xxs
    children {
      #name_label: Txt { text: copy.outlet.detail.name; size: xs }
      #name_display: Txt { text: $outlet_name; size: md; visible_when: !$is_editing }
      #name_input: Input { bind: $outlet_name; size: w:fill h:lg; visible_when: $is_editing }
    }
  }

  #phone_field: VStack {
    in: #body
    gap: xxs
    children {
      #phone_label: Txt { text: copy.outlet.detail.phone; size: xs }
      #phone_display: Txt { text: $outlet_phone?; size: md; visible_when: !$is_editing }
      #phone_input: Input {
        bind: $outlet_phone?
        keyboard: phone
        placeholder: "+255 712 345 678"
        size: w:fill h:lg
        visible_when: $is_editing
      }
    }
  }

  #address_line1_field: VStack {
    in: #body
    gap: xxs
    children {
      #address_line1_label: Txt { text: copy.outlet.detail.address; size: xs }
      #address_line1_display: Txt { text: $outlet_address_line1?; size: md; visible_when: !$is_editing }
      #address_line1_input: Input { bind: $outlet_address_line1?; size: w:fill h:lg; visible_when: $is_editing }
    }
  }

  #address_line2_field: VStack {
    in: #body
    gap: xxs
    children {
      #address_line2_display: Txt {
        text: $outlet_address_line2?
        size: md
        visible_when: !$is_editing && $outlet_address_line2.exists
      }
      #address_line2_input: Input { bind: $outlet_address_line2?; size: w:fill h:lg; visible_when: $is_editing }
    }
  }

  #city_field: VStack {
    in: #body
    gap: xxs
    children {
      #city_label: Txt { text: copy.outlet.detail.city; size: xs }
      #city_display: Txt { text: $outlet_city?; size: md; visible_when: !$is_editing }
      #city_input: Input { bind: $outlet_city?; size: w:fill h:lg; visible_when: $is_editing }
    }
  }

  #region_field: VStack {
    in: #body
    gap: xxs
    children {
      #region_label: Txt { text: copy.outlet.detail.region; size: xs }
      #region_display: Txt { text: $outlet_region?; size: md; visible_when: !$is_editing }
      #region_input: Input { bind: $outlet_region?; size: w:fill h:lg; visible_when: $is_editing }
    }
  }

  #country_field: VStack {
    in: #body
    gap: xxs
    children {
      #country_label: Txt { text: copy.outlet.detail.country; size: xs }
      #country_display: Txt { text: $outlet_country_code?; size: md; visible_when: !$is_editing }
      #country_input: Input { bind: $outlet_country_code?; size: w:fill h:lg; visible_when: $is_editing }
    }
  }

  #closure_blockers_section: VStack {
    in: #body
    visible_when: $closure_blocked && $closure_blockers.length > 0
    gap: sm
    pad: md
    children {
      #closure_blocked_title: Txt { text: copy.outlet.detail.close_blocked; size: sm }
      #closure_blockers_list: VStack {
        gap: xxs
        data: $closure_blockers
        item: #blocker_item
      }
      #blocker_item: Txt {
        repeat_for: $closure_blockers as $blocker
        text: $blocker.blocker_description + " (" + $blocker.blocker_count + ")"
        size: xs
      }
    }
  }

  #status_actions: VStack {
    in: #body
    gap: sm
    visible_when: !$is_editing && $outlet_status != CLOSED
    children {
      #status_actions_divider: Divider { }
      #activate_btn: Btn {
        text: copy.outlet.detail.activate
        size: w:fill h:lg
        align: center
        visible_when: $can_activate
        loading_when: $is_transitioning && $pending_transition == ACTIVATE
        on_tap: confirmActivate()
      }
      #suspend_btn: Btn {
        text: copy.outlet.detail.suspend
        size: w:fill h:lg
        align: center
        visible_when: $can_suspend
        loading_when: $is_transitioning && $pending_transition == SUSPEND
        on_tap: confirmSuspend()
      }
      #close_btn: Btn {
        text: copy.outlet.detail.close
        size: w:fill h:lg
        align: center
        destructive: true
        visible_when: $can_close
        loading_when: $is_transitioning && $pending_transition == CLOSE
        on_tap: initiateClose()
      }
    }
  }

  #save_action: VStack {
    in: #body
    gap: sm
    visible_when: $is_editing
    children {
      #save_btn: Btn {
        text: copy.common.save
        size: w:fill h:lg
        align: center
        enabled_when: $can_save
        loading_when: $is_transitioning
        on_tap: saveOutletDetails()
      }
      #cancel_edit_btn: Btn {
        text: copy.common.cancel
        size: w:fill h:lg
        align: center
        on_tap: cancelEdit()
      }
    }
  }

  #confirm_dialog_overlay: Modal {
    in: #screen
    layer: z:modal
    visible_when: $show_confirm_dialog
    pos: parent.center
    size: w:fill h:hug
    pad: lg
    gap: md
    children {
      #dialog_title: Txt { text: $confirm_dialog_title; size: md; align: center }
      #dialog_message: Txt { text: $confirm_dialog_message; size: sm; align: center }
      #dialog_actions: HStack {
        align: main:end cross:center
        gap: md
        children {
          #dialog_cancel: Btn {
            text: copy.common.cancel
            size: w:hug h:lg
            on_tap: dismissConfirmDialog()
          }
          #dialog_confirm: Btn {
            text: $confirm_dialog_action_label
            size: w:hug h:lg
            destructive: $confirm_dialog_destructive
            on_tap: executeTransition()
          }
        }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show loading indicator, hide all fields
    allowed_actions: []
  }

  @loaded {
    trigger: api.success GetOutletDetail
    ui: show all fields populated, show relevant status action buttons
    allowed_actions: [tapEdit, tapStatusAction]
  }

  @editing {
    trigger: tap #edit_btn
    ui: replace display text with input fields, show save/cancel buttons
    allowed_actions: [editFields, tapSave, tapCancel]
  }

  @saving_details {
    trigger: saveOutletDetails.started
    ui: disable inputs, show spinner in #save_btn
    allowed_actions: []
  }

  @transitioning {
    trigger: statusTransition.started
    ui: disable status buttons, show spinner on active button
    allowed_actions: []
  }

  @error {
    trigger: api.failure (load, save, or transition)
    ui: show #error_banner
    allowed_actions: [retry, dismissError]
  }

  @closure_blocked {
    trigger: initiateClose finds blockers
    ui: show #closure_blockers_section
    allowed_actions: [viewBlockers]
  }

  @success {
    trigger: statusTransition.succeeded
    ui: update status badge, refresh state
    allowed_actions: [navigateBack]
  }
}

VALIDATION {
  VAL-OD-01: $outlet_name.empty => "Outlet name is required"
  VAL-OD-02: length(trim($outlet_name)) < 1 => "Outlet name must be at least 1 character"
  VAL-OD-03: length(trim($outlet_name)) > 160 => "Outlet name must be 160 characters or fewer"
  VAL-OD-04: $outlet_phone.exists && !matchesPhoneE164($outlet_phone) => "Enter a valid phone number in E.164 format"
}

BUSINESS_RULES {
  BR-OD-01: outlet.code is immutable after creation.
  BR-OD-02: Outlet status transitions: DRAFT -> ACTIVE (activate), ACTIVE -> SUSPENDED (suspend), SUSPENDED -> ACTIVE (activate).
  BR-OD-03: CLOSED is terminal. Once CLOSED, no further status transitions are possible.
  BR-OD-04: Close is blocked if outstanding obligations exist (active claims, in-progress tasks, unreconciled cash).
  BR-OD-05: When close is blocked, show checklist of blocking items with counts.
  BR-OD-06: Edit of mutable fields allowed for DRAFT, ACTIVE, SUSPENDED outlets. CLOSED outlets are read-only.
  BR-OD-07: Idempotency-Key on all POST/PATCH mutating requests.
}

FLOW {
  on screen.view do loadOutletDetail()

  on tap #edit_btn do enterEditMode()
  on tap #save_btn when $can_save do saveOutletDetails()
  on tap #cancel_edit_btn do cancelEdit()

  on tap #activate_btn do confirmActivate()
  on tap #suspend_btn do confirmSuspend()
  on tap #close_btn do initiateClose()

  on tap #dialog_confirm do executeTransition()
  on tap #dialog_cancel do dismissConfirmDialog()
}

ACTIONS {
  loadOutletDetail() {
    set @loading

    response = await GET /outlets/:outlet_id

    match response.status:
      200 => {
        $outlet_code := response.data.code
        $outlet_name := response.data.name
        $outlet_phone := response.data.phone
        $outlet_address_line1 := response.data.address_line1
        $outlet_address_line2 := response.data.address_line2
        $outlet_city := response.data.city
        $outlet_region := response.data.region
        $outlet_country_code := response.data.country_code
        $outlet_status := response.data.status
        $outlet_created_at := response.data.created_at

        $original_name := $outlet_name
        $original_phone := $outlet_phone
        $original_address_line1 := $outlet_address_line1
        $original_address_line2 := $outlet_address_line2
        $original_city := $outlet_city
        $original_region := $outlet_region
        $original_country_code := $outlet_country_code

        emit outlet_detail_viewed { outlet_id: $outlet_id, status: $outlet_status }
        set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        set @error
      }
  }

  enterEditMode() {
    $is_editing := true
    $error_msg := null
    set @editing
  }

  cancelEdit() {
    $outlet_name := $original_name
    $outlet_phone := $original_phone
    $outlet_address_line1 := $original_address_line1
    $outlet_address_line2 := $original_address_line2
    $outlet_city := $original_city
    $outlet_region := $original_region
    $outlet_country_code := $original_country_code
    $is_editing := false
    $error_msg := null
    set @loaded
  }

  saveOutletDetails() {
    validate $outlet_name
    validate $outlet_phone
    if !$can_save: return

    set @saving_details
    $is_transitioning := true

    emit outlet_detail_save_submitted { outlet_id: $outlet_id }

    response = await PATCH /outlets/:outlet_id {
      headers: { Idempotency-Key: generateIdempotencyKey() },
      body: {
        name: trim($outlet_name),
        phone: $outlet_phone,
        address_line1: $outlet_address_line1,
        address_line2: $outlet_address_line2,
        city: $outlet_city,
        region: $outlet_region,
        country_code: $outlet_country_code
      }
    }

    $is_transitioning := false

    match response.status:
      200 => {
        $original_name := $outlet_name
        $original_phone := $outlet_phone
        $original_address_line1 := $outlet_address_line1
        $original_address_line2 := $outlet_address_line2
        $original_city := $outlet_city
        $original_region := $outlet_region
        $original_country_code := $outlet_country_code
        $is_editing := false
        emit outlet_detail_save_success { outlet_id: $outlet_id }
        set @loaded
      }
      else => {
        $error_msg := copy.common.error.generic
        emit outlet_detail_save_failed { outlet_id: $outlet_id, error_code: response.error_code }
        set @error
      }
  }

  confirmActivate() {
    $confirm_dialog_title := copy.outlet.activate.confirm_title
    $confirm_dialog_message := copy.outlet.activate.confirm_message
    $confirm_dialog_action_label := copy.outlet.detail.activate
    $confirm_dialog_destructive := false
    $pending_transition := ACTIVATE
    $show_confirm_dialog := true
  }

  confirmSuspend() {
    $confirm_dialog_title := copy.outlet.suspend.confirm_title
    $confirm_dialog_message := copy.outlet.suspend.confirm_message
    $confirm_dialog_action_label := copy.outlet.detail.suspend
    $confirm_dialog_destructive := false
    $pending_transition := SUSPEND
    $show_confirm_dialog := true
  }

  initiateClose() {
    set @transitioning

    response = await GET /outlets/:outlet_id/close-readiness

    match response.status:
      200 when response.data.can_close == false => {
        $closure_blocked := true
        $closure_blockers := response.data.blockers
        $is_transitioning := false
        set @closure_blocked
      }
      200 when response.data.can_close == true => {
        $confirm_dialog_title := copy.outlet.close.confirm_title
        $confirm_dialog_message := copy.outlet.close.confirm_message
        $confirm_dialog_action_label := copy.outlet.detail.close
        $confirm_dialog_destructive := true
        $pending_transition := CLOSE
        $show_confirm_dialog := true
        $is_transitioning := false
      }
      else => {
        $error_msg := "Could not check close readiness."
        $is_transitioning := false
        set @error
      }
  }

  executeTransition() {
    $show_confirm_dialog := false
    set @transitioning
    $is_transitioning := true

    match $pending_transition:
      ACTIVATE => {
        emit outlet_activate_submitted { outlet_id: $outlet_id }
        response = await POST /outlets/:outlet_id/activate {
          headers: { Idempotency-Key: generateIdempotencyKey() }
        }
      }
      SUSPEND => {
        emit outlet_suspend_submitted { outlet_id: $outlet_id }
        response = await POST /outlets/:outlet_id/suspend {
          headers: { Idempotency-Key: generateIdempotencyKey() }
        }
      }
      CLOSE => {
        emit outlet_close_submitted { outlet_id: $outlet_id }
        response = await POST /outlets/:outlet_id/close {
          headers: { Idempotency-Key: generateIdempotencyKey() }
        }
      }

    $is_transitioning := false

    match response.status:
      200 => {
        $outlet_status := response.data.status
        emit outlet_transition_success { outlet_id: $outlet_id, new_status: $outlet_status }
        $closure_blocked := false
        $closure_blockers := []
        if $outlet_status == CLOSED:
          $is_editing := false
        set @loaded
      }
      409 when response.error_code == OUTLET_CLOSURE_BLOCKED => {
        $closure_blocked := true
        $closure_blockers := response.data.blockers
        $error_msg := copy.outlet.error.closure_blocked
        emit outlet_transition_failed { outlet_id: $outlet_id, error_code: "OUTLET_CLOSURE_BLOCKED" }
        set @closure_blocked
      }
      422 when response.error_code == OUTLET_INVALID_STATUS_TRANSITION => {
        $error_msg := copy.outlet.errors.invalid_transition
        emit outlet_transition_failed { outlet_id: $outlet_id, error_code: "OUTLET_INVALID_STATUS_TRANSITION" }
        set @error
      }
      else => {
        $error_msg := copy.common.error.generic
        emit outlet_transition_failed { outlet_id: $outlet_id, error_code: response.status }
        set @error
      }

    $pending_transition := null
  }

  dismissConfirmDialog() {
    $show_confirm_dialog := false
    $pending_transition := null
  }
}

API {
  GetOutletDetail {
    request: GET /outlets/:outlet_id
    headers: { Authorization: Bearer {token} }
    success 200: {
      outlet_id: ID; code: String; name: String
      phone?: String; address_line1?: String; address_line2?: String
      city?: String; region?: String; country_code: String
      status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED)
      created_at: DateTime; version: Integer
    }
    errors: { 401: unauthorized; 403: permission_denied; 404: outlet_not_found }
    timeout_ms: 10000; retry: exponential_backoff(2)
  }

  UpdateOutlet {
    request: PATCH /outlets/:outlet_id
    headers: { Authorization: Bearer {token}; Idempotency-Key: String; If-Match: {version} }
    body: {
      name?: String; phone?: String; address_line1?: String; address_line2?: String
      city?: String; region?: String; country_code?: String
    }
    success 200: { outlet_id: ID; version: Integer }
    errors: { 400: invalid_request; 401: unauthorized; 403: permission_denied; 404: not_found; 412: version_conflict; 500: server_error }
    timeout_ms: 10000; retry: none
  }

  ActivateOutlet {
    request: POST /outlets/:outlet_id/activate
    headers: { Authorization: Bearer {token}; Idempotency-Key: String }
    success 200: { outlet_id: ID; status: ACTIVE }
    errors: { 401: unauthorized; 403: permission_denied; 404: not_found; 422: invalid_transition; 500: server_error }
    timeout_ms: 10000; retry: none
  }

  SuspendOutlet {
    request: POST /outlets/:outlet_id/suspend
    headers: { Authorization: Bearer {token}; Idempotency-Key: String }
    success 200: { outlet_id: ID; status: SUSPENDED }
    errors: { 401: unauthorized; 403: permission_denied; 404: not_found; 422: invalid_transition; 500: server_error }
    timeout_ms: 10000; retry: none
  }

  CloseOutlet {
    request: POST /outlets/:outlet_id/close
    headers: { Authorization: Bearer {token}; Idempotency-Key: String }
    success 200: { outlet_id: ID; status: CLOSED }
    errors: { 401: unauthorized; 403: permission_denied; 404: not_found; 409: closure_blocked; 422: invalid_transition; 500: server_error }
    timeout_ms: 10000; retry: none
  }

  CheckCloseReadiness {
    request: GET /outlets/:outlet_id/close-readiness
    headers: { Authorization: Bearer {token} }
    success 200: {
      can_close: Boolean
      blockers: Array({ blocker_type: String; blocker_description: String; blocker_count: Integer })
    }
    errors: { 401: unauthorized; 403: permission_denied; 404: outlet_not_found }
    timeout_ms: 10000; retry: exponential_backoff(2)
  }
}

NAVIGATION {
  back_behavior { default: pop_to_previous }
}

ANALYTICS {
  outlet_detail_viewed {
    trigger: screen.view
    props: { outlet_id: $outlet_id; status: $outlet_status }
  }
  outlet_detail_save_submitted { trigger: saveOutletDetails.started; props: { outlet_id: $outlet_id } }
  outlet_detail_save_success { trigger: saveOutletDetails.succeeded; props: { outlet_id: $outlet_id } }
  outlet_detail_save_failed { trigger: saveOutletDetails.failed; props: { outlet_id: $outlet_id; error_code: response.error_code } }
  outlet_activate_submitted { trigger: activate started; props: { outlet_id: $outlet_id } }
  outlet_suspend_submitted { trigger: suspend started; props: { outlet_id: $outlet_id } }
  outlet_close_submitted { trigger: close started; props: { outlet_id: $outlet_id } }
  outlet_transition_success { trigger: transition succeeded; props: { outlet_id: $outlet_id; new_status: $outlet_status } }
  outlet_transition_failed { trigger: transition failed; props: { outlet_id: $outlet_id; error_code: response.error_code } }
}

A11Y {
  screen_title: copy.outlet.detail.title
  focus_order: [
    #edit_btn, #name_field, #phone_field, #address_line1_field, #address_line2_field,
    #city_field, #region_field, #country_field, #activate_btn, #suspend_btn, #close_btn
  ]
  screen_reader {
    #code_value: "Outlet code: {outlet_code}, read-only"
    #name_display: "Name: {outlet_name}"
    #phone_display: "Phone: {outlet_phone}"
    #activate_btn: "Activate outlet"
    #suspend_btn: "Suspend outlet"
    #close_btn: "Permanently close outlet"
    #error_banner: announce_when_visible
    #closure_blockers_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    name_input_return: next #phone_input
  }
}

ERRORS {
  ERR-OD-LOAD {
    when: GetOutletDetail fails
    ui: show #error_banner
    recovery: retry or navigate back
  }

  ERR-OD-409-CLOSURE-BLOCKED {
    when: CloseOutlet returns 409
    ui: show #closure_blockers_section with blocking items
    recovery: resolve blocking obligations before retrying
  }

  ERR-OD-422-INVALID-TRANSITION {
    when: status transition returns 422
    ui: show #error_banner with "Invalid status transition"
    recovery: refresh to load current status
  }

  ERR-OD-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given outlet admin navigates to Outlet Detail
    Then outlet code (read-only), name, phone, address, city, region, country, and status badge are shown

  AC-02:
    Given outlet status is DRAFT or SUSPENDED
    Then ACTIVATE button is visible

  AC-03:
    Given outlet status is ACTIVE
    Then SUSPEND button is visible and ACTIVATE is hidden

  AC-04:
    Given outlet status is CLOSED
    Then all status action buttons are hidden and edit button is hidden

  AC-05:
    Given user taps Edit
    Then text fields become editable inputs and Save/Cancel buttons appear

  AC-06:
    Given user edits fields and taps Save
    When PATCH /outlets/:id returns 200
    Then fields revert to display mode with updated values

  AC-07:
    Given user taps "Close Outlet" and close is blocked
    Then checklist of blocking items with counts is shown

  AC-08:
    Given user taps Activate/Suspend/Close
    Then confirmation dialog appears before action executes

  AC-09:
    Given outlet code
    Then it is never editable

  AC-10:
    Given confirmation dialog
    When user taps Cancel
    Then dialog dismisses without executing action
}
