// @import shared.layout.ssdl.md#FormShell
// @import shared.models.ssdl.md#idempotency_key
// @import shared.copy-keys.ssdl.md

SCREEN ReconcileEmptyReturns v1

META {
  feature: Cash / Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Supervisor reconciles returned empty cylinders from a DELIVERED delivery task.
  Calls POST /v1/delivery/tasks/:id/reconcile-empty-returns which writes positive
  EMPTY InventoryMovements and marks RETURNED_EMPTY custody rows as RECONCILED.
  Must be done by a supervisor (fulfillment.custody.reconcile grant), not the agent.
}

SCOPE {
  in:
    - Display RETURNED_EMPTY custody rows for the task
    - Confirm reconciliation (single button)
    - Idempotency-Key

  out:
    - Partial reconciliation (all-or-none)
    - Manual quantity override
}

ROUTE {
  path: /delivery/reconcile
  type: screen
  auth: required
  params: { task_id!: ID }
}

ACTORS {
  primary: Cash Supervisor (with fulfillment.custody.reconcile grant)
  systems: [FulfillmentAPI, AnalyticsService]
}

ENTRY {
  - from: TaskDetail (DELIVERED task) when Reconcile tapped
}

EXIT {
  - to: TaskDetail on success (pop)
}

MODEL {
  $task_id!: ID
  $task?: DeliveryTask
  $custody_rows: Array(DeliveryCustodyItem) := []
  $error_msg?: String
  $is_loading: Boolean := false
  $is_reconciling: Boolean := false
  $is_offline: Boolean := false
  $idempotency_key?: String

  $unreconciled_rows ==> $custody_rows.filter(c => c.custody_type == "RETURNED_EMPTY" && c.status == "IN_CUSTODY")
  $has_unreconciled ==> $unreconciled_rows.count > 0
  $already_reconciled ==> $unreconciled_rows.count == 0 && $custody_rows.count > 0
  $can_reconcile ==> $has_unreconciled && !$is_reconciling && !$is_offline
}

DATA {
  source: remote
  read:
    - route_param: task_id
    - remote: GET /v1/delivery/tasks/:task_id
        cache: none
  write:
    - analytics: reconcile events
}

COPY {
  reconcile.title: "Reconcile Empty Returns"
  reconcile.instructions: "Review the returned empty cylinders below. Tap Reconcile to add them to outlet empty stock."
  reconcile.custody_label: "Returned Empties"
  reconcile.submit: "Reconcile All Empties"
  reconcile.already_done: "All empty returns have been reconciled."
  reconcile.error.not_delivered: "Task must be DELIVERED to reconcile empties."
}

UI {
  #screen: SafeArea { size: w:screen h:screen behavior: safe_area_aware children: [#form_content, #form_footer, #form_overlay] }

  #form_content: Scroll {
    in: #screen size: w:fill h:fill pad: lg
    children: [#reconcile_title, #instructions_txt, #custody_section, #already_done_banner, #error_section]
  }

  #reconcile_title: Txt { in: #form_content text: copy.reconcile.title style: heading_lg }
  #instructions_txt: Txt { in: #form_content text: copy.reconcile.instructions style: body_md }

  #custody_section: VStack {
    in: #form_content pos: below(#instructions_txt, lg) gap: md
    visible_when: $has_unreconciled
    children: [#custody_label, #custody_list]
  }
  #custody_label: Txt { in: #custody_section text: copy.reconcile.custody_label style: heading_sm }
  #custody_list: VStack { in: #custody_section gap: sm }

  #custody_row: Card {
    repeat_for: $unreconciled_rows as $row
    in: #custody_list pad: sm
    children: [#row_meta, #row_qty]
  }
  #row_meta: Txt { in: #custody_row text: $row.vendor_name + " · " + $row.size_code + " Empty" style: body_md }
  #row_qty: Txt { in: #custody_row text: "Qty: " + $row.quantity style: label_md }

  #already_done_banner: Banner {
    in: #form_content
    type: success
    text: copy.reconcile.already_done
    visible_when: $already_reconciled
  }

  #error_section: Banner { in: #form_content type: error text: $error_msg visible_when: $error_msg.exists a11y: announce_when_visible }

  #form_footer: Footer {
    in: #screen pos: sticky(bottom.safe) size: w:fill h:hug pad: md
    visible_when: $has_unreconciled
    children: [#reconcile_btn]
  }

  #reconcile_btn: Btn {
    in: #form_footer
    text: copy.reconcile.submit
    size: w:fill h:lg style: label_lg
    enabled_when: $can_reconcile
    loading_when: $is_reconciling
    on_tap: reconcile()
    a11y: "Reconcile all returned empty cylinders"
  }

  #form_overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading children: [#spinner] }
  #spinner: Spinner { in: #form_overlay pos: parent.center size: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: loadTask.succeeded }
  @reconciling { trigger: reconcile.started }
  @success { trigger: reconcile.succeeded }
  @error { trigger: reconcile.failed }
}

STATE_TRANSITIONS {
  @loading + api.success -> @loaded
  @loaded + tap #reconcile_btn when $can_reconcile -> @reconciling
  @reconciling + api.success -> @success
  @reconciling + api.failure -> @loaded
}

LIFECYCLE { on screen.appear do loadTask() }

ANIMATION { screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant } }

BUSINESS_RULES {
  BR-01: Task must be DELIVERED and have unreconciled RETURNED_EMPTY custody rows.
  BR-02: Reconciliation is supervisor-only — requires fulfillment.custody.reconcile grant.
  BR-03: All-or-none: all unreconciled rows are reconciled in one atomic call.
  BR-04: Idempotency-Key required.
  BR-05: No offline mutations.
  BR-06: Server creates positive EMPTY InventoryMovements; marks rows RECONCILED.
}

ACTIONS {
  loadTask() {
    set @loading
    response = await FulfillmentAPI.getTask($task_id)
    match response.status:
      200 => {
        $task := response.body.data
        $custody_rows := $task.custody_items ?? []
        set @loaded
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  reconcile() {
    if !$can_reconcile: return
    if $is_offline: $error_msg := copy.common.error.offline; return

    resolveIdempotencyKey("reconcile_" + $task_id)
    $is_reconciling := true
    $error_msg := null
    set @reconciling

    response = await FulfillmentAPI.reconcileEmpties($task_id, { idempotency_key: $idempotency_key })
    $is_reconciling := false

    match response.status:
      200 => {
        emit empties_reconciled { task_id: $task_id }
        set @success
        nav_back()
      }
      422 BUSINESS_RULE_VIOLATION => { $error_msg := copy.reconcile.error.not_delivered }
      409 RESOURCE_VERSION_CONFLICT => {
        // Already reconciled — treat as success
        set @success; nav_back()
      }
      else => { $error_msg := copy.common.error.generic }
  }
}

FLOW {
  on screen.appear do loadTask()
  on tap #reconcile_btn when $can_reconcile do reconcile()
}

API {
  FulfillmentAPI.reconcileEmpties {
    request: POST /v1/delivery/tasks/:task_id/reconcile-empty-returns
    auth: bearer
    headers: { Idempotency-Key: $idempotency_key }
    body: {}
    success 200: {}
    errors: {
      401: session_expired             // handled: globally
      409: outlet_not_active           // handled: ERR-409
      409: resource_version_conflict   // handled: ERR-409-vc
      422: business_rule_violation     // handled: ERR-422
      500: server_error                // handled: ERR-500
    }
    timeout_ms: 15000
    retry: none
  }
}

NAVIGATION {
  on reconcile.success -> TaskDetail { presentation: pop }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  reconcile_viewed { trigger: screen.view; props: { task_id: $task_id } }
  empties_reconciled { trigger: reconcileEmpties.success; props: { task_id: $task_id, row_count: $unreconciled_rows.count } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Reconcile Empty Returns"
  focus_order: [#custody_section, #reconcile_btn]
  screen_reader {
    #reconcile_btn: "Reconcile all returned empty cylinders, action is irreversible"
    #already_done_banner: announce_when_visible
    #error_section: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: OUTLET_NOT_ACTIVE; ui: show error; recovery: contact admin }
  ERR-409-vc { when: RESOURCE_VERSION_CONFLICT; treat as success; pop back }
  ERR-422 { when: BUSINESS_RULE_VIOLATION; ui: show not delivered error; recovery: go back }
  ERR-OFFLINE { when: $is_offline; ui: disable button; recovery: connect to network }
  ERR-500 { when: 5xx; ui: show error; recovery: retry }
}

ACCEPTANCE {
  AC-01:
    Given DELIVERED task with unreconciled RETURNED_EMPTY rows
    Then custody rows listed and Reconcile button enabled

  AC-02:
    Given all rows already reconciled
    Then "already reconciled" banner shown, button hidden

  AC-03:
    Given user taps Reconcile
    Then POST .../reconcile-empty-returns called with Idempotency-Key
    And user returns to TaskDetail

  AC-04:
    Given $is_offline
    Then Reconcile button disabled
