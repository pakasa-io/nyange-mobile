# screen.delivery.task-queue.ssdl.md — Delivery Ready Task Queue
#
# Lists unassigned READY_FOR_PICKUP delivery tasks. Delivery agents self-assign
# tasks directly from this queue (no dispatcher in MVP).

SCREEN DeliveryTaskQueue v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display a paginated list of unassigned READY_FOR_PICKUP delivery tasks at a
  specific outlet. Delivery agents browse the queue, self-assign tasks, or
  directly assign-and-pickup a task. The agent must have an ACTIVE
  DeliveryAgentProfile and fulfillment grants.
}

SCOPE {
  in:
    - Paginated list of READY_FOR_PICKUP tasks for a given outlet
    - "Assign to Me" per task (task transitions to ASSIGNED)
    - "Pick Up" per task (assign + pickup in one action)
    - Pull-to-refresh
    - Loading skeleton, empty state, error states
    - Outlet filter via query param

  out:
    - Dispatcher assignment (agents self-assign)
    - Multi-outlet view (single outlet per query)
    - Task detail inline (navigates to Task Detail screen)
    - ASSIGNED / PICKED_UP tasks (those live on My Tasks screen)
}

ROUTE {
  path: /delivery/ready
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

ACTORS {
  primary: DeliveryAgent
  secondary: DeliveryTaskAPI
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell
    when: user has role delivery_agent and taps "Task Queue" tile

  - from: TaskDetail
    when: after successful assign transitions back
}

EXIT {
  - to: TaskDetail
    when: tap task card

  - to: MyTasks
    when: tap "My Tasks" tab or header button
}

MODEL {
  # Pagination
  $tasks: Array(DeliveryTaskCard)
  $cursor?: String
  $has_next_page: Boolean := false
  $is_loading: Boolean := false
  $is_refreshing: Boolean := false
  $is_empty: Boolean ==> count($tasks) == 0
  $is_loaded: Boolean := false

  # Outlet context
  $outlet_id!: ID
  $outlet_name?: String

  # Agent profile guard
  $has_active_profile: Boolean := false
  $agent_profile_status?: Enum(ACTIVE, INACTIVE)
  $has_fulfillment_grants: Boolean := false

  # Mutating state per task
  $assigning_task_id?: ID
  $picking_up_task_id?: ID

  # Errors
  $error_msg?: String
  $error_code?: String
}

STRUCT DeliveryTaskCard {
  $task_id!: ID
  $task_reference!: String
  $outlet_name!: String
  $order_id!: ID
  $order_no!: String
  $item_count!: Integer
  $currency!: String
  $total_minor!: Integer
  $total_display ==> formatMoney($total_minor, $currency)
  $area_summary!: String
  $created_at!: DateTime
  $created_at_display ==> formatRelative($created_at)
}

DATA {
  source: remote

  read:
    - route_param: outlet_id!
    - remote: GET /delivery/ready-orders?outlet_id=:outlet_id&cursor=:cursor

  write:
    - remote: POST /delivery/tasks/:id/assign (per task)
    - remote: POST /delivery/tasks/:id/pickup (per task)
    - analytics: task_queue_viewed, task_assigned, task_pickup
}

COPY {
  delivery.queue.title: "Ready for Pickup"
  delivery.queue.empty: "No tasks available right now."
  delivery.queue.assign: "Assign to Me"
  delivery.queue.pickup: "Pick Up"
  delivery.queue.card.items: "{count} items"
  delivery.queue.card.order: "Order"
  delivery.queue.card.area: "{area}"
  delivery.queue.card.created: "{time}"
  delivery.queue.card.total: "{amount}"
  delivery.error.agent_not_active: "Your delivery profile is not active. Contact your administrator."
  delivery.error.outlet_not_active: "Outlet is not active."
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#header_bar, #content, #overlay]
  }

  #header_bar: Header {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: top:md right:md bottom:sm left:md
    children: [#back_btn, #title, #my_tasks_btn]
  }

  #back_btn: IconBtn {
    in: #header_bar
    pos: left
    size: sm
    icon: "arrow_back"
    a11y: "Go back"
    on_tap: nav previous_screen
  }

  #title: Txt {
    in: #header_bar
    text: copy.delivery.queue.title
    pos: center
    size: lg
    align: center
  }

  #my_tasks_btn: Btn {
    in: #header_bar
    pos: right
    text: copy.home.tile.my_tasks
    size: w:hug h:md
    on_tap: nav MyTasks
  }

  #content: Scroll {
    in: #screen
    pos: below(#header_bar)
    size: w:fill h:fill
    pad: md
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshTasks()
    children: [#outlet_label, #error_banner, #skeleton_list, #empty_state, #task_list]
  }

  #outlet_label: Txt {
    in: #content
    text: $outlet_name
    pos: top
    size: w:fill h:hug
    style: caption
    color: secondary
    visible_when: $outlet_name.exists && !$is_loading
  }

  #error_banner: Banner {
    in: #content
    pos: below(#outlet_label, md)
    type: error
    text: $error_msg
    size: w:fill h:wrap
    visible_when: $error_msg.exists
    a11y: announce_when_visible
  }

  #skeleton_list: VStack {
    in: #content
    pos: below(#outlet_label, md)
    gap: md
    visible_when: @loading

    children {
      #skeleton_1: Skeleton { size: w:fill h:xl }
      #skeleton_2: Skeleton { size: w:fill h:xl }
      #skeleton_3: Skeleton { size: w:fill h:xl }
      #skeleton_4: Skeleton { size: w:fill h:xl }
      #skeleton_5: Skeleton { size: w:fill h:xl }
    }
  }

  #empty_state: VStack {
    in: #content
    pos: parent.center
    align: center
    gap: md
    pad: xl
    visible_when: $is_empty && !$is_loading && !$error_msg.exists

    children {
      #empty_illustration: Img {
        size: w:xl h:xl
        source: "no_tasks_illustration"
      }

      #empty_title_text: Txt {
        text: copy.delivery.queue.empty
        size: lg
        align: center
      }

      #empty_pull_hint: Txt {
        text: "Pull down to refresh"
        size: sm
        color: secondary
        align: center
      }
    }
  }

  #task_list: VStack {
    in: #content
    pos: below(#outlet_label, md)
    gap: md
    visible_when: !$is_loading && !$is_empty && !$error_msg.exists

    repeat_for: $tasks as $task

    children {
      #task_card: Card {
        in: #task_list
        size: w:fill h:hug
        pad: md
        gap: sm

        children {
          #card_header: HStack {
            in: #task_card
            align: main:space_between cross:center
            size: w:fill h:hug

            children {
              #task_ref: Txt {
                text: $task.task_reference
                size: sm
                style: label
              }

              #order_no_badge: Badge {
                text: "#{$task.order_no}"
                size: xxs
                color: blue
              }
            }
          }

          #card_body: VStack {
            in: #task_card
            gap: xs
            size: w:fill h:hug

            children {
              #outlet_name: Txt {
                text: $task.outlet_name
                size: md
              }

              #order_summary: Txt {
                text: copy.delivery.queue.card.items(count: $task.item_count)
                size: sm
                color: secondary
              }

              #order_total: Txt {
                text: copy.delivery.queue.card.total(amount: $task.total_display)
                size: sm
              }

              #delivery_area: Txt {
                text: copy.delivery.queue.card.area(area: $task.area_summary)
                size: sm
                color: secondary
              }

              #task_created: Txt {
                text: copy.delivery.queue.card.created(time: $task.created_at_display)
                size: xs
                color: tertiary
              }
            }
          }

          #card_actions: HStack {
            in: #task_card
            align: main:end cross:center
            gap: sm
            size: w:fill h:hug

            children {
              #assign_btn: Btn {
                text: copy.delivery.queue.assign
                size: w:hug h:md
                style: secondary
                loading_when: $assigning_task_id == $task.task_id
                enabled_when: $assigning_task_id == null && $picking_up_task_id == null
                on_tap: assignTask($task.task_id)
                a11y: "Assign task {$task.task_reference} to me"
              }

              #pickup_btn: Btn {
                text: copy.delivery.queue.pickup
                size: w:hug h:md
                style: primary
                loading_when: $picking_up_task_id == $task.task_id
                enabled_when: $assigning_task_id == null && $picking_up_task_id == null
                on_tap: assignAndPickup($task.task_id)
                a11y: "Pick up task {$task.task_reference}"
              }
            }
          }
        }

        on_tap: nav TaskDetail { task_id: $task.task_id }
        a11y: "Task {$task.task_reference}, order {$task.order_no}, {$task.outlet_name}"
      }
    }
  }

  #overlay: Overlay {
    in: #screen
    layer: z:overlay
    visible_when: @transitioning
    children: [#transition_spinner]
  }

  #transition_spinner: Spinner {
    in: #overlay
    pos: parent.center
    size: lg
  }
}

STATES {
  @loading {
    trigger: screen.view || refreshTasks.started
    ui: show #skeleton_list, hide #task_list and #empty_state
    allowed_actions: []
  }

  @populated {
    trigger: data.loaded && !$is_empty
    ui: show #task_list, hide #skeleton_list and #empty_state
    allowed_actions: [assignTask, assignAndPickup, tapCard, refreshTasks]
  }

  @empty {
    trigger: data.loaded && $is_empty
    ui: show #empty_state, hide #skeleton_list and #task_list
    allowed_actions: [refreshTasks]
  }

  @error {
    trigger: api.failure || $has_active_profile == false
    ui: show #error_banner, hide #skeleton_list
    allowed_actions: [refreshTasks] unless OUTLET_NOT_ACTIVE or DELIVERY_AGENT_NOT_ACTIVE
  }

  @transitioning {
    trigger: assignTask.started || assignAndPickup.started
    ui: show #overlay with spinner, disable all task buttons
    allowed_actions: []
  }
}

VALIDATION {
  VAL-TQ-01: !$has_active_profile => "Your delivery profile is not active."
  VAL-TQ-02: !$has_fulfillment_grants => "Insufficient permissions."
  VAL-TQ-03: $outlet_id.empty => "Outlet is required."
}

BUSINESS_RULES {
  BR-TQ-01: only ACTIVE delivery agents with fulfillment.custody.pickup and
    fulfillment.task.assign grants may see and interact with this screen.

  BR-TQ-02: assignTask($task_id) performs an optimistic-happens check:
    the task must still be READY_FOR_PICKUP at the server. If adopted by
    another agent (409) or already picked up (CONFLICT), show error and
    refresh list.

  BR-TQ-03: assignAndPickup($task_id) is an atomic server operation that
    assigns + picks up in one round-trip. On success, task transitions
    directly to PICKED_UP and custody items are created.

  BR-TQ-04: when OUTLET_NOT_ACTIVE error is returned, the screen error
    banner shows permanently — refresh is disabled until the outlet
    becomes active.

  BR-TQ-05: when DELIVERY_AGENT_NOT_ACTIVE error is returned, show
    a non-dismissable error explaining the agent must have an active
    DeliveryAgentProfile.

  BR-TQ-06: all mutating commands MUST include an idempotency key
    generated client-side (e.g. uuid v4) in the Idempotency-Key header.
    If a 409 is received with idempotency_conflict, do not retry silently;
    refresh the task list and surface the current state.

  BR-TQ-07: cursor-based pagination. Append results on next page.
    "has_more" from response determines $has_next_page.
}

ACTIONS {
  onScreenView() {
    set @loading
    $is_loading := true
    $error_msg := null

    emit task_queue_viewed {
      outlet_id: $outlet_id
    }

    await checkAgentProfile()
    if !$has_active_profile:
      $error_msg := copy.delivery.error.agent_not_active
      $error_code := "DELIVERY_AGENT_NOT_ACTIVE"
      set @error
      $is_loading := false
      return

    await fetchTasks()
    $is_loading := false

    if $error_msg.exists:
      set @error
    else if $is_empty:
      set @empty
    else:
      set @populated
  }

  refreshTasks() {
    $is_refreshing := true
    $error_msg := null

    await fetchTasks(cursor: null)

    $is_refreshing := false

    if $error_msg.exists:
      set @error
    else if $is_empty:
      set @empty
    else:
      set @populated
  }

  fetchTasks(cursor?: String) {
    response = await DeliveryTaskAPI.getReadyOrders({
      params: { outlet_id: $outlet_id },
      query: { cursor: cursor }
    })

    match response.status:
      200 => {
        if cursor.exists:
          $tasks := append($tasks, response.body.tasks)
        else:
          $tasks := response.body.tasks

        $cursor := response.body.next_cursor
        $has_next_page := response.body.has_more
        $outlet_name := response.body.outlet_name

        $is_loaded := true
        $error_msg := null
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        $error_code := response.body.error_code
      }
  }

  checkAgentProfile() {
    response = await DeliveryTaskAPI.getAgentProfile()

    match response.status:
      200 => {
        $has_active_profile := response.body.status == "ACTIVE"
        $has_fulfillment_grants := response.body.has_fulfillment_grants
      }
      else => {
        $has_active_profile := false
        $has_fulfillment_grants := false
      }
  }

  assignTask(task_id: ID) {
    $assigning_task_id := task_id
    set @transitioning

    response = await DeliveryTaskAPI.assignTask({
      params: { id: task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() }
    })

    $assigning_task_id := null

    match response.status:
      200 => {
        emit task_assigned {
          task_id: task_id,
          outlet_id: $outlet_id
        }
        nav TaskDetail { task_id: task_id }
      }
      409 => {
        emit task_assigned_failed {
          task_id: task_id,
          reason: "conflict"
        }
        $error_msg := "This task is no longer available. The list has been refreshed."
        await refreshTasks()
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        $error_code := response.body.error_code
        set @error
      }
  }

  assignAndPickup(task_id: ID) {
    $picking_up_task_id := task_id
    set @transitioning

    response = await DeliveryTaskAPI.pickupTask({
      params: { id: task_id },
      header: { "Idempotency-Key": generateIdempotencyKey() }
    })

    $picking_up_task_id := null

    match response.status:
      200 => {
        emit task_picked_up {
          task_id: task_id,
          outlet_id: $outlet_id
        }
        nav TaskDetail { task_id: task_id }
      }
      409 => {
        emit task_pickup_failed {
          task_id: task_id,
          reason: "conflict"
        }
        $error_msg := "This task is no longer available. The list has been refreshed."
        await refreshTasks()
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        $error_code := response.body.error_code
        set @error
      }
  }

  loadNextPage() {
    if !$has_next_page || @loading:
      return

    await fetchTasks(cursor: $cursor)
  }
}

FLOW {
  on screen.view do onScreenView()

  on tap #back_btn do nav previous_screen

  on tap #my_tasks_btn do nav MyTasks

  on tap #task_card do nav TaskDetail { task_id: $task.task_id }

  on tap #assign_btn when $assigning_task_id == null do assignTask($task.task_id)

  on tap #pickup_btn when $picking_up_task_id == null do assignAndPickup($task.task_id)

  on scroll.near_end #content when $has_next_page do loadNextPage()

  on pull_refresh #content do refreshTasks()
}

API {
  DeliveryTaskAPI.getReadyOrders {
    request: GET /delivery/ready-orders
    params: {
      outlet_id!: ID
    }
    query: {
      cursor?: String
    }

    success 200: {
      outlet_name: String
      tasks: Array({
        task_id: ID
        task_reference: String
        outlet_name: String
        order_id: ID
        order_no: String
        item_count: Integer
        currency: String
        total_minor: Integer
        area_summary: String
        created_at: DateTime
      })
      next_cursor?: String
      has_more: Boolean
    }

    errors: {
      400: invalid_outlet_id
      403: insufficient_permissions
      404: outlet_not_found
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }

  DeliveryTaskAPI.getAgentProfile {
    request: GET /delivery/agent/profile

    success 200: {
      status: Enum(ACTIVE, INACTIVE)
      has_fulfillment_grants: Boolean
    }

    errors: {
      403: not_a_delivery_agent
      500: server_error
    }
  }

  DeliveryTaskAPI.assignTask {
    request: POST /delivery/tasks/{id}/assign
    params: {
      id!: ID
    }
    headers: {
      Idempotency-Key!: String
    }

    success 200: {
      task_id: ID
      status: "ASSIGNED"
    }

    errors: {
      403: insufficient_permissions (not fulfillment.task.assign)
      409: task_already_assigned or idempotency_conflict
      410: task_cancelled_or_invalid
      422: DELIVERY_AGENT_NOT_ACTIVE or OUTLET_NOT_ACTIVE or RESERVATION_NOT_ACTIVE
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }

  DeliveryTaskAPI.pickupTask {
    request: POST /delivery/tasks/{id}/pickup
    params: {
      id!: ID
    }
    headers: {
      Idempotency-Key!: String
    }

    success 200: {
      task_id: ID
      status: "PICKED_UP"
      custody_items: Array(CustodyItem)
    }

    errors: {
      403: insufficient_permissions
      409: task_mismatch or idempotency_conflict
      422: DELIVERY_AGENT_NOT_ACTIVE or OUTLET_NOT_ACTIVE or RESERVATION_NOT_ACTIVE
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on tap #back_btn -> previous_screen {
    presentation: pop
  }

  on tap #my_tasks_btn -> MyTasks {
    route: /delivery/my-tasks
    params: { outlet_id: $outlet_id? }
    presentation: push
  }

  on tap #task_card -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: { task_id: $task.task_id }
    presentation: push
  }

  on assignTask.success -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: { task_id: assigning_task_id }
    presentation: push
  }

  on assignAndPickup.success -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: { task_id: picking_up_task_id }
    presentation: push
  }

  back_behavior {
    default: pop
  }
}

ANALYTICS {
  task_queue_viewed {
    trigger: screen.view
    props: {
      outlet_id: $outlet_id
    }
  }

  task_assigned {
    trigger: assignTask.success
    props: {
      task_id: $task_id
      outlet_id: $outlet_id
    }
  }

  task_assigned_failed {
    trigger: assignTask.failure (409)
    props: {
      task_id: $task_id
      reason: "conflict"
    }
  }

  task_picked_up {
    trigger: assignAndPickup.success
    props: {
      task_id: $task_id
      outlet_id: $outlet_id
    }
  }

  task_pickup_failed {
    trigger: assignAndPickup.failure (409)
    props: {
      task_id: $task_id
      reason: "conflict"
    }
  }

  task_list_refreshed {
    trigger: pull_refresh or refreshTasks
    props: {
      outlet_id: $outlet_id,
      count: count($tasks)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "Ready for Pickup"

  focus_order: [
    #back_btn,
    #my_tasks_btn,
    #outlet_label,
    #task_list (first card first),
    #assign_btn,
    #pickup_btn
  ]

  screen_reader {
    #title: "Task Queue, Ready for Pickup"
    #outlet_label: "Showing tasks for {$outlet_name}"
    #task_ref: "Task {$task.task_reference}"
    #order_no_badge: "Order {$task.order_no}"
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
    #assign_btn: "Assign task to me, double tap to confirm"
    #pickup_btn: "Pick up task, double tap to confirm"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion

  keyboard {
    no_keyboard_input: this_screen_is_list_only
  }
}

ERRORS {
  ERR-TQ-403 {
    when: insufficient permissions
    ui: show #error_banner with copy.common.error.unauthorized
    recovery: contact administrator
  }

  ERR-TQ-409 {
    when: task conflict (already assigned or idempotency conflict)
    ui: silent refresh of task list, list re-renders
    recovery: agent can try another task
  }

  ERR-TQ-422-AGENT {
    when: DELIVERY_AGENT_NOT_ACTIVE
    ui: show #error_banner with copy.delivery.error.agent_not_active
    recovery: activate delivery profile through administrator
  }

  ERR-TQ-422-OUTLET {
    when: OUTLET_NOT_ACTIVE
    ui: show #error_banner with copy.delivery.error.outlet_not_active
    recovery: wait for outlet activation or select another outlet
  }

  ERR-TQ-422-RESERVATION {
    when: RESERVATION_NOT_ACTIVE
    ui: show #error_banner with copy.delivery.error.reservation_inactive
    recovery: task is stale; list auto-refreshes
  }

  ERR-TQ-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry via pull-to-refresh
  }

  ERR-TQ-TIMEOUT {
    when: API request times out
    ui: show #error_banner with copy.common.error.generic
    recovery: retry via pull-to-refresh
  }
}

ACCEPTANCE {
  AC-TQ-01:
    Given user navigates to /delivery/ready with valid outlet_id
    Then the header shows "Ready for Pickup"
    And the outlet name is displayed
    And a list of READY_FOR_PICKUP task cards loads

  AC-TQ-02:
    Given the task list is empty
    Then "No tasks available right now." is shown
    And pull-to-refresh hint is visible

  AC-TQ-03:
    Given tasks exist
    Then each card shows: task_reference, outlet_name, order_no, item_count,
      total, area_summary, and relative creation time
    And each card has "Assign to Me" and "Pick Up" buttons

  AC-TQ-04:
    Given agent has no active DeliveryAgentProfile
    When the screen loads
    Then "Your delivery profile is not active." error is shown

  AC-TQ-05:
    Given user taps "Assign to Me" and server returns 200
    Then task card shows loading on the button
    And user is navigated to Task Detail

  AC-TQ-06:
    Given user taps "Assign to Me" and server returns 409
    Then the task list refreshes
    And the conflicted task is no longer visible

  AC-TQ-07:
    Given user taps "Pick Up" and server returns 200
    Then task card shows loading on the button
    And user is navigated to Task Detail
    And task status is now PICKED_UP

  AC-TQ-08:
    Given user pulls down on the list
    Then the list refreshes with latest tasks

  AC-TQ-09:
    Given user taps a task card (not the buttons)
    Then user is navigated to Task Detail for that task

  AC-TQ-10:
    Given screen reader is enabled
    Then task cards announce task reference, order number, and outlet
    And buttons announce their action labels
}
