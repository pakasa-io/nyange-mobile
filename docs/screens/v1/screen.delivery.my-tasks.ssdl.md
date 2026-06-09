# screen.delivery.my-tasks.ssdl.md — Delivery Agent My Tasks
#
# Lists the delivery agent's in-progress tasks (ASSIGNED + PICKED_UP).
# Each card shows task status, outlet, order reference, and timestamps.
# Tap navigates to Task Detail.

SCREEN DeliveryMyTasks v1

META {
  feature: Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Show all in-progress delivery tasks assigned to the current agent.
  Provides a quick overview of status (ASSIGNED / PICKED_UP), outlet,
  order reference, and key timestamps. Tap any card to open Task Detail
  for full actions.
}

SCOPE {
  in:
    - Paginated list of ASSIGNED and PICKED_UP tasks for current agent
    - Task status badge per card (reuses components.status-badge)
    - Outlet name, order reference, assigned_at / pickup_at timestamps
    - Tap to Task Detail
    - Pull-to-refresh
    - Empty state

  out:
    - READY_FOR_PICKUP tasks (those live on Task Queue screen)
    - Terminal tasks (DELIVERED, FAILED, CANCELLED)
    - Task actions inline (actions live in Task Detail)
}

ROUTE {
  path: /delivery/my-tasks
  type: screen
  auth: required
  params: {
    outlet_id?: ID
  }
}

ACTORS {
  primary: DeliveryAgent
  secondary: DeliveryTaskAPI
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell
    when: agent taps "My Tasks" tile

  - from: TaskQueue
    when: tap "My Tasks" header button

  - from: TaskDetail
    when: after task action completes (delivered, failed) and back navigation
}

EXIT {
  - to: TaskDetail
    when: tap task card

  - to: TaskQueue
    when: tap back or "Task Queue" button
}

MODEL {
  # Task list
  $tasks: Array(MyTaskCard)
  $cursor?: String
  $has_next_page: Boolean := false
  $is_loading: Boolean := false
  $is_refreshing: Boolean := false
  $is_empty: Boolean ==> count($tasks) == 0
  $is_loaded: Boolean := false

  # Outlet filter (optional)
  $outlet_id?: ID

  # Errors
  $error_msg?: String
  $error_code?: String
}

STRUCT MyTaskCard {
  $task_id!: ID
  $task_status!: Enum(ASSIGNED, PICKED_UP)
  $task_status_label: String ==> formatStatusLabel($task_status)
  $task_reference!: String
  $outlet_id!: ID
  $outlet_name!: String
  $order_id!: ID
  $order_no!: String
  $item_count!: Integer
  $currency!: String
  $total_minor!: Integer
  $total_display ==> formatMoney($total_minor, $currency)
  $area_summary!: String
  $assigned_at!: DateTime
  $assigned_at_display ==> formatRelative($assigned_at)
  $pickup_at?: DateTime
  $pickup_at_display ==> formatRelative($pickup_at?)
}

DATA {
  source: remote

  read:
    - route_param: outlet_id?

  write:
    - analytics: my_tasks_viewed, my_task_tapped
}

COPY {
  delivery.my_tasks.title: "My Tasks"
  delivery.my_tasks.empty: "No in-progress tasks."
  delivery.my_tasks.card.assigned: "Assigned"
  delivery.my_tasks.card.picked_up: "Picked Up"
  delivery.my_tasks.card.assigned_at: "Assigned {time}"
  delivery.my_tasks.card.picked_up_at: "Picked up {time}"
  delivery.my_tasks.card.items: "{count} items"
  delivery.my_tasks.card.total: "{amount}"
  delivery.my_tasks.tab.queue: "Queue"
  delivery.my_tasks.action_row.assigned: "Confirm Pickup"
  delivery.my_tasks.action_row.picked_up: "Out for Delivery"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#header_bar, #content]
  }

  #header_bar: Header {
    in: #screen
    pos: safe.top
    size: w:fill h:hug
    pad: top:md right:md bottom:sm left:md
    children: [#back_btn, #title, #queue_btn]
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
    text: copy.delivery.my_tasks.title
    pos: center
    size: lg
    align: center
  }

  #queue_btn: Btn {
    in: #header_bar
    pos: right
    text: copy.delivery.my_tasks.tab.queue
    size: w:hug h:md
    on_tap: nav TaskQueue
  }

  #content: Scroll {
    in: #screen
    pos: below(#header_bar)
    size: w:fill h:fill
    pad: md
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshTasks()
    children: [#error_banner, #skeleton_list, #empty_state, #task_list]
  }

  #error_banner: Banner {
    in: #content
    pos: top
    type: error
    text: $error_msg
    size: w:fill h:wrap
    visible_when: $error_msg.exists
    a11y: announce_when_visible
  }

  #skeleton_list: VStack {
    in: #content
    pos: top
    gap: md
    visible_when: @loading

    children {
      #skeleton_1: Skeleton { size: w:fill h:xl }
      #skeleton_2: Skeleton { size: w:fill h:xl }
      #skeleton_3: Skeleton { size: w:fill h:xl }
      #skeleton_4: Skeleton { size: w:fill h:xl }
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
        text: copy.delivery.my_tasks.empty
        size: lg
        align: center
      }

      #empty_action_btn: Btn {
        text: copy.delivery.my_tasks.tab.queue
        size: w:hug h:lg
        on_tap: nav TaskQueue
        a11y: "View ready task queue"
      }
    }
  }

  #task_list: VStack {
    in: #content
    pos: top
    gap: md
    visible_when: !$is_loading && !$is_empty && !$error_msg.exists

    repeat_for: $tasks as $task

    children {
      #task_card: Card {
        in: #task_list
        size: w:fill h:hug
        pad: md
        gap: sm
        on_tap: nav TaskDetail { task_id: $task.task_id }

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

              #status_badge: Badge {
                text: $task.task_status_label
                size: xxs
                pad: xxs
                color: mapStatusColor($task.task_status)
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

              #order_summary: HStack {
                in: #card_body
                align: main:start cross:center
                gap: xs

                children {
                  #order_no: Txt {
                    text: "#{$task.order_no}"
                    size: sm
                    style: label
                  }

                  #item_count: Txt {
                    text: copy.delivery.my_tasks.card.items(count: $task.item_count)
                    size: sm
                    color: secondary
                  }

                  #row_total: Txt {
                    text: copy.delivery.my_tasks.card.total(amount: $task.total_display)
                    size: sm
                    style: label
                  }
                }
              }

              #delivery_area: Txt {
                text: $task.area_summary
                size: sm
                color: secondary
              }

              #timeline: VStack {
                in: #card_body
                gap: xxs

                children {
                  #assigned_at_row: Txt {
                    text: copy.delivery.my_tasks.card.assigned_at(time: $task.assigned_at_display)
                    size: xs
                    color: tertiary
                  }

                  #picked_up_at_row: Txt {
                    text: copy.delivery.my_tasks.card.picked_up_at(time: $task.pickup_at_display)
                    size: xs
                    color: tertiary
                    visible_when: $task.pickup_at.exists
                  }
                }
              }
            }
          }

          #card_action_row: HStack {
            in: #task_card
            align: main:end cross:center
            gap: sm
            size: w:fill h:hug

            children {
              #action_hint: Txt {
                text: $task.task_status == ASSIGNED
                  ? copy.delivery.my_tasks.action_row.assigned
                  : copy.delivery.my_tasks.action_row.picked_up
                size: xs
                color: secondary
              }

              #arrow_icon: Icon {
                icon: "chevron_right"
                size: xs
                color: secondary
              }
            }
          }
        }

        a11y: "Task {$task.task_reference}, {$task.task_status_label}, order {$task.order_no}, {$task.outlet_name}"
      }
    }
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
    allowed_actions: [tapCard, refreshTasks, navTaskQueue]
  }

  @empty {
    trigger: data.loaded && $is_empty
    ui: show #empty_state, hide #skeleton_list and #task_list
    allowed_actions: [navTaskQueue, refreshTasks]
  }

  @error {
    trigger: api.failure
    ui: show #error_banner, hide #skeleton_list
    allowed_actions: [refreshTasks]
  }
}

BUSINESS_RULES {
  BR-MT-01: Only tasks with status ASSIGNED or PICKED_UP are shown.
    Terminal tasks (DELIVERED, FAILED, CANCELLED) are excluded.

  BR-MT-02: Tasks are sorted server-side by creation time descending
    (newest first). Client does not re-sort.

  BR-MT-03: The status badge color follows components.status-badge
    conventions: ASSIGNED = amber, PICKED_UP = purple.

  BR-MT-04: Cursor-based pagination. "has_more" from response determines
    $has_next_page. Append on next page fetch.

  BR-MT-05: Agent must have an ACTIVE DeliveryAgentProfile. If the profile
    is INACTIVE, the API returns an empty list rather than an error.
    The screen should show the empty state normally.
}

ACTIONS {
  onScreenView() {
    set @loading
    $is_loading := true
    $error_msg := null

    emit my_tasks_viewed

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
    response = await DeliveryTaskAPI.getMyTasks({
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
        $is_loaded := true
        $error_msg := null
      }
      else => {
        $error_msg := response.body.message || copy.common.error.generic
        $error_code := response.body.error_code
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

  on tap #queue_btn do nav TaskQueue { outlet_id: $outlet_id? }

  on tap #task_card do nav TaskDetail { task_id: $task.task_id }

  on scroll.near_end #content when $has_next_page do loadNextPage()

  on pull_refresh #content do refreshTasks()
}

API {
  DeliveryTaskAPI.getMyTasks {
    request: GET /delivery/tasks/my
    query: {
      cursor?: String
    }

    success 200: {
      tasks: Array({
        task_id: ID
        task_status: Enum(ASSIGNED, PICKED_UP)
        task_reference: String
        outlet_id: ID
        outlet_name: String
        order_id: ID
        order_no: String
        item_count: Integer
        currency: String
        total_minor: Integer
        area_summary: String
        assigned_at: DateTime
        pickup_at?: DateTime
      })
      next_cursor?: String
      has_more: Boolean
    }

    errors: {
      403: insufficient_permissions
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

  on tap #queue_btn -> TaskQueue {
    route: /delivery/ready
    params: { outlet_id: $outlet_id? }
    presentation: push
  }

  on tap #task_card -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: { task_id: $task.task_id }
    presentation: push
  }

  on tap #empty_action_btn -> TaskQueue {
    route: /delivery/ready
    params: { outlet_id: $outlet_id? }
    presentation: push
  }

  back_behavior {
    default: pop
  }
}

ANALYTICS {
  my_tasks_viewed {
    trigger: screen.view
    props: {
      count: count($tasks)
    }
  }

  my_task_tapped {
    trigger: tap #task_card
    props: {
      task_id: $task.task_id,
      task_status: $task.task_status
    }
  }

  my_tasks_refreshed {
    trigger: pull_refresh or refreshTasks
    props: {
      count: count($tasks)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [auth_token]
  user_id: allowed_after_auth
}

A11Y {
  screen_title: "My Tasks"

  focus_order: [
    #back_btn,
    #queue_btn,
    #task_list (first card first)
  ]

  screen_reader {
    #title: "My Tasks"
    #status_badge: "{$task.task_status_label}"
    #task_ref: "Task {$task.task_reference}"
    #empty_state: announce_when_visible
    #error_banner: announce_when_visible
    #action_hint: "Double tap to view task details"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  reduced_motion: no_required_motion

  keyboard {
    no_keyboard_input: this_screen_is_list_only
  }
}

ERRORS {
  ERR-MT-500 {
    when: server error on fetch
    ui: show #error_banner with copy.common.error.server
    recovery: pull-to-refresh retries the request
  }

  ERR-MT-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry via pull-to-refresh
  }

  ERR-MT-TIMEOUT {
    when: API request times out
    ui: show #error_banner with copy.common.error.generic
    recovery: retry via pull-to-refresh
  }
}

ACCEPTANCE {
  AC-MT-01:
    Given user navigates to /delivery/my-tasks
    Then the header shows "My Tasks"
    And a list of ASSIGNED and PICKED_UP task cards loads

  AC-MT-02:
    Given agent has no in-progress tasks
    Then "No in-progress tasks." is shown
    And a button navigates to the Task Queue

  AC-MT-03:
    Given tasks exist
    Then each card shows: task_reference, status badge (ASSIGNED amber /
      PICKED_UP purple), outlet_name, order_no, item_count, total,
      area_summary, assigned_at, and pickup_at (if PICKED_UP)

  AC-MT-04:
    Given an ASSIGNED task card
    Then the action row shows "Confirm Pickup"

  AC-MT-05:
    Given a PICKED_UP task card
    Then the action row shows "Out for Delivery"

  AC-MT-06:
    Given user taps a task card
    Then user is navigated to Task Detail for that task

  AC-MT-07:
    Given user pulls down on the list
    Then the list refreshes with latest tasks

  AC-MT-08:
    Given screen reader is enabled
    Then cards announce task reference, status, order number, and outlet
}
