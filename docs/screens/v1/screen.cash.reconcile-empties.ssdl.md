# screen.cash.reconcile-empties.ssdl.md — Reconcile Empty Returns Screen
#
# Supervisor reconciles returned empty cylinders from a delivered delivery task.
# Moves RETURNED_EMPTY custody lines back to outlet EMPTY inventory.
# Re-uses shared delivery model and copy keys.

SCREEN ReconcileEmpties v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow a supervisor (or outlet staff) to reconcile returned empty cylinders from a DELIVERED delivery task. Displays RETURNED_EMPTY custody lines with vendor, size, and quantity. On reconciliation, empties are moved back into the outlet EMPTY inventory. Only available for DELIVERED tasks with unreconciled custody.
}

SCOPE {
  in:
    - Display RETURNED_EMPTY custody lines for a DELIVERED task
    - Each line: vendor name, cylinder size code, quantity returned
    - "Reconcile" button to move empties back to outlet EMPTY inventory
    - Success state: shows reconciliation confirmation
    - Only available for DELIVERED tasks with unreconciled custody

  out:
    - Reconciling PICKUP_FULL custody lines
    - Reconciling tasks not yet DELIVERED
    - Manual stock adjustment (separate inventory screen)
    - Partial reconciliation (all-or-nothing)
}

ROUTE {
  path: /delivery/tasks/:task_id/reconcile
  type: screen
  auth: required
  params: {
    task_id!: ID
  }
}

uses: shared.delivery-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: layout.default

MODEL {
  $task!: DeliveryTask
  $returned_empties: Array(CustodyItem) := []
  $returned_count: Integer ==> count($returned_empties)
  $is_reconciling: Boolean := false
  $can_reconcile ==> $task.task_status == DELIVERED && $returned_count > 0 && !$is_reconciling
  $has_unreconciled ==> $returned_empties.any by $custody_item.status == RETURNED
  $error_msg?: String
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: sm
    children {
      #title: Txt {
        text: copy.cash.reconcile.title
        size: lg
        align: center
      }

      #subtitle: Txt {
        text: "Task #{task.task_id}"
        size: sm
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md

    children {
      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }

      #reconciled_banner: Banner {
        in: #body
        text: copy.cash.reconcile.success
        visible_when: @reconciled
        pos: top
        size: w:fill h:hug
      }

      #info_text: Txt {
        text: copy.cash.reconcile.message
        size: sm
        visible_when: !@reconciled
      }

      #empties_card: Card {
        in: #body
        pad: lg
        visible_when: $returned_count > 0
        children: [#empties_stack]
      }

      #empties_stack: VStack {
        in: #empties_card
        gap: md
        align: stretch

        children {
          #empties_header: HStack {
            align: main:space_between cross:center
            children {
              #empties_title: Txt {
                text: "Returned Empties ({count})" { count: $returned_count }
                size: sm
              }
            }
          }

          #divider_header: Divider

          #empties_list: VStack {
            gap: sm
            data: $returned_empties
            repeat_for: $returned_empties as $custody
            item: #custody_line
          }
        }
      }

      #custody_line: HStack {
        gap: sm
        align: main:space_between cross:center
        pad: top:xs bottom:xs

        children {
          #custody_vendor: Txt {
            text: $custody.vendor_name
            size: sm
          }

          #custody_size: Txt {
            text: $custody.size_code
            size: sm
          }

          #spacer_custody: Spacer

          #custody_quantity: Txt {
            text: "x{custody.quantity}"
            size: sm
          }

          #custody_status_badge: Badge {
            text: $custody.status == RETURNED ? "Unreconciled" : "Reconciled"
            size: xxs
            color: $custody.status == RETURNED ? amber : green
            pad: xxs
          }
        }
      }

      #no_empties: VStack {
        in: #body
        visible_when: $returned_count == 0 && !@loading
        pos: parent.center
        align: center
        gap: sm
        children {
          #no_empties_text: Txt {
            text: "No empty returns to reconcile."
            size: sm
            align: center
          }
        }
      }

      #not_delivered: VStack {
        in: #body
        visible_when: $task.task_status != DELIVERED && !@loading
        pos: parent.center
        align: center
        gap: sm
        children {
          #not_delivered_text: Txt {
            text: "Task must be delivered before reconciling empties."
            size: sm
            align: center
          }
        }
      }
    }
  }

  #footer: Footer {
    in: #screen
    pos: sticky(bottom.safe)
    size: w:fill h:hug
    pad: md
    behavior: avoid_keyboard
    visible_when: $can_reconcile && !@reconciled

    children {
      #reconcile_btn: Btn {
        text: "Reconcile"
        size: w:fill h:lg
        enabled_when: $can_reconcile
        loading_when: $is_reconciling
        on_tap: reconcileEmpties()
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: $is_reconciling
  }

  #loading_skeleton: Skeleton {
    in: #screen
    layer: z:overlay
    visible_when: @loading
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show #loading_skeleton
    allowed_actions: []
  }

  @populated {
    trigger: api.success and task is DELIVERED with unreconciled empties
    ui: show #empties_card, show #info_text, show #footer, hide #loading_skeleton
    allowed_actions: [reconcileEmpties]
  }

  @reconciling {
    trigger: reconcileEmpties.started
    ui: disable #reconcile_btn, show spinner, show #overlay
    allowed_actions: []
  }

  @reconciled {
    trigger: api.success reconcile
    ui: show #reconciled_banner, update custody statuses to RECONCILED, hide #footer, hide #info_text
    allowed_actions: [navigateBack]
  }

  @error {
    trigger: api.failure
    ui: show #error_banner
    allowed_actions: [retry, navigateBack]
  }

  @not_available {
    trigger: task not DELIVERED or no unreconciled empties
    ui: show appropriate message, hide #footer
    allowed_actions: [navigateBack]
  }
}

BUSINESS_RULES {
  BR-01: only DELIVERED tasks can be reconciled
  BR-02: only RETURNED_EMPTY custody lines with status RETURNED appear in the list
  BR-03: reconciliation is all-or-nothing — all RETURNED_EMPTY lines are reconciled together
  BR-04: on reconciliation, empties move back to outlet EMPTY inventory (server-side)
  BR-05: custody status changes from RETURNED to RECONCILED
  BR-06: if no unreconciled empties exist, show "No empty returns to reconcile"
  BR-07: if task is not DELIVERED, show "Task must be delivered before reconciling empties"
}

ACTIONS {
  loadTaskEmpties(task_id) {
    set @loading

    response = await DeliveryAPI.getTaskCustody({
      task_id: task_id
    })

    match response.status:
      200 => handleLoadSuccess(response)
      else => handleLoadError(response)
  }

  handleLoadSuccess(response) {
    $task := response.body.task
    $returned_empties := response.body.custody_items.filter by $custody_type == RETURNED_EMPTY && $status == RETURNED

    if $task.task_status != DELIVERED:
      set @not_available
    elif $returned_empties.empty:
      set @not_available
    else:
      set @populated
  }

  reconcileEmpties() {
    if !$can_reconcile:
      return

    set @reconciling
    $is_reconciling := true
    $error_msg := null

    emit reconcile_empties_initiated {
      task_id: $task_id,
      custody_count: $returned_count
    }

    response = await DeliveryAPI.reconcileEmptyReturns({
      task_id: $task_id,
      idempotency_key: generateIdempotencyKey()
    })

    $is_reconciling := false

    match response.status:
      200 => handleReconcileSuccess(response)
      409 => handleReconcileConflict(response)
      else => handleReconcileError(response)
  }

  handleReconcileSuccess(response) {
    emit reconcile_empties_success {
      task_id: $task_id,
      reconciled_count: $returned_count
    }

    set @reconciled
  }

  handleReconcileConflict(response) {
    $error_msg := "Empties already reconciled for this task."
    set @reconciled
  }

  handleReconcileError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }
}

FLOW {
  on screen.view do loadTaskEmpties($task_id)
  on tap #reconcile_btn when $can_reconcile do reconcileEmpties()
  on api.success load task do set @populated or @not_available
  on api.success reconcile do set @reconciled
  on api.failure load task do set @error
  on api.failure reconcile do set @error
}

API {
  DeliveryAPI.getTaskCustody {
    request: GET /delivery/tasks/:task_id/custody

    params: {
      task_id: ID
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      task: {
        task_id: ID
        task_status: Enum(READY_FOR_PICKUP, ASSIGNED, PICKED_UP, DELIVERED, FAILED, CANCELLED)
        order_id: ID
        outlet_id: ID
        assigned_agent_user_id?: ID
        created_at: DateTime
      }
      custody_items: [
        {
          size_category_id: ID
          size_code: String
          vendor_id: ID
          vendor_name: String
          condition_state: Enum(FULL, EMPTY)
          custody_type: Enum(PICKUP_FULL, RETURNED_EMPTY)
          quantity: Integer
          status: Enum(IN_CUSTODY, DELIVERED, RECONCILED, RETURNED)
        }
      ]
    }

    errors: {
      401: unauthorized
      403: forbidden
      404: not_found
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }

  DeliveryAPI.reconcileEmptyReturns {
    request: POST /delivery/tasks/:task_id/reconcile-empty-returns

    headers: {
      Authorization: Bearer <token>
      Idempotency-Key: <uuid>
    }

    success 200: {
      task_id: ID
      reconciled_custody_ids: Array(ID)
      reconciled_at: DateTime
    }

    errors: {
      400: invalid_request
      401: unauthorized
      403: forbidden
      404: not_found
      409: already_reconciled
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }
}

NAVIGATION {
  back_behavior {
    when @reconciled: navigate to task detail
    default: previous_screen
  }
}

ANALYTICS {
  reconcile_empties_screen_viewed {
    trigger: screen.view
    props: {
      task_id: $task_id
    }
  }

  reconcile_empties_initiated {
    trigger: tap #reconcile_btn
    props: {
      task_id: $task_id
      custody_count: $returned_count
    }
  }

  reconcile_empties_success {
    trigger: api.success reconcile
    props: {
      task_id: $task_id
      reconciled_count: $returned_count
    }
  }

  reconcile_empties_failed {
    trigger: api.failure reconcile
    props: {
      task_id: $task_id
      error_code: response.status
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [vendor_id, custody_item_ids]
}

A11Y {
  screen_title: "Reconcile Empty Returns"

  focus_order: [
    #empties_list,
    #reconcile_btn
  ]

  screen_reader {
    #title: "Reconcile Empty Returns"
    #subtitle: "Task {task_id}"
    #empties_title: "{count} returned empties"
    #custody_line: "{vendor_name}, {size_code}, quantity {quantity}, status {status_label}"
    #reconcile_btn: "Reconcile all empties button"
    #reconciled_banner: announce_when_visible
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-TASK-NOT-DELIVERED {
    when: task status is not DELIVERED
    ui: show "Task must be delivered before reconciling empties."
    recovery: wait for task delivery or navigate back
  }

  ERR-NO-EMPTIES {
    when: no returned empty custody lines
    ui: show "No empty returns to reconcile."
    recovery: navigate back
  }

  ERR-ALREADY-RECONCILED {
    when: DeliveryAPI.reconcileEmptyReturns returns 409
    ui: show "Empties already reconciled for this task."
    recovery: navigate back
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: API returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /delivery/tasks/:task_id/reconcile
    Then loading skeleton is visible

  AC-02:
    Given task is DELIVERED with RETURNED_EMPTY custody lines
    Then each line shows vendor_name, size_code, quantity, and "Unreconciled" status badge

  AC-03:
    Given task has unreconciled empties
    Then "Reconcile" button is visible and enabled

  AC-04:
    Given task is not DELIVERED
    Then "Task must be delivered before reconciling empties" is shown
    And no reconcile button

  AC-05:
    Given no RETURNED_EMPTY custody lines
    Then "No empty returns to reconcile" is shown

  AC-06:
    Given valid task
    When user taps "Reconcile"
    Then POST /delivery/tasks/:id/reconcile-empty-returns is called
    And screen enters @reconciling

  AC-07:
    Given POST returns 200
    Then screen enters @reconciled
    And "Empty returns reconciled" message is shown
    And custody statuses update to RECONCILED

  AC-08:
    Given POST returns 409
    Then "Empties already reconciled" message is shown

  AC-09:
    Given reconciliation succeeds
    Then empties are moved back to outlet EMPTY inventory (server-side)
}
