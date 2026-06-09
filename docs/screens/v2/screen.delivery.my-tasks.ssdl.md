// @import shared.layout.ssdl.md#ListShell
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN MyTasks v1

META {
  feature: Delivery / Fulfillment
  owner: Fulfillment Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
  changelog: { v1: "Initial production spec" }
}

PURPOSE {
  Delivery agent sees their own in-progress tasks: ASSIGNED and PICKED_UP.
  Uses GET /v1/delivery/tasks/my (auto-granted fulfillment.my_tasks.read on first login).
  This is the agent's primary action screen — the first tab after login.
}

SCOPE {
  in:
    - In-progress tasks (ASSIGNED, PICKED_UP) via GET /v1/delivery/tasks/my
    - Status badge per task
    - Navigate to TaskDetail for pickup/deliver/fail actions

  out:
    - Unassigned queue (TaskQueue screen)
    - Terminal tasks (DELIVERED, FAILED, CANCELLED) — not shown here
}

ROUTE {
  path: /delivery/my-tasks
  type: screen
  auth: required
  params: {}
}

ACTORS {
  primary: Delivery Agent
  systems: [FulfillmentAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard (My Tasks tile/tab — first tab for delivery agents)
}

EXIT {
  - to: TaskDetail when task tapped
}

MODEL {
  $tasks: Array(DeliveryTask) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - remote: GET /v1/delivery/tasks/my
        cache: none
  write:
    - analytics: my tasks viewed
}

COPY {
  my_tasks.title: "My Tasks"
  my_tasks.empty: "No active tasks. Check the Task Queue for available deliveries."
  my_tasks.go_to_queue: "View Task Queue"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #tasks_list, #overlay]
  }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.my_tasks.title style: heading_lg }

  #tasks_list: List {
    in: #screen
    pos: below(#list_header, none)
    size: w:fill h:fill
    data: $tasks
    item: #task_row
    pagination: endless_scroll
    empty_state: #empty_state
    on_scroll_end: loadNextPage() when $has_next_page
    behavior: [pull_to_refresh, preserve_scroll_position]
    on_refresh: refreshList()
  }

  #task_row: ListItem {
    repeat_for: $tasks as $task
    children: [#task_ref, #task_status, #task_time]
    on_tap: nav TaskDetail { task_id: $task.id }
  }

  #task_ref: Txt { in: #task_row text: "Task #" + $task.id.substr(0,8) style: body_lg }
  #task_status: Badge { in: #task_row text: localizeStatus($task.status) style: label_sm }
  #task_time: Txt { in: #task_row text: formatRelativeTime($task.updated_at) style: body_sm }

  #empty_state: VStack { pos: parent.center align: center gap: lg pad: xl children: [#empty_txt, #queue_btn] }
  #empty_txt: Txt { in: #empty_state text: copy.my_tasks.empty style: body_md align: center }
  #queue_btn: Btn { in: #empty_state text: copy.my_tasks.go_to_queue on_tap: nav TaskQueue size: w:hug h:md style: label_md }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $tasks.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $tasks.not_empty }
  @empty { trigger: refreshList.succeeded when $tasks.empty }
  @error { trigger: refreshList.failed }
}

STATE_TRANSITIONS {
  @loading + api.success when $tasks.not_empty -> @loaded
  @loading + api.success when $tasks.empty -> @empty
  @loading + api.failure -> @error
  @loaded + pull_to_refresh -> @loading
  @empty + pull_to_refresh -> @loading
}

LIFECYCLE {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
}

ANIMATION {
  screen { enter: slide_from_right(md) exit: slide_to_left(md) reduced_motion: instant }
}

BUSINESS_RULES {
  BR-01: GET /v1/delivery/tasks/my returns only ASSIGNED and PICKED_UP tasks for the authenticated agent.
  BR-02: Sorted newest-first.
  BR-03: If agent has no active tasks, guide them to Task Queue.
  BR-04: Call on app.foreground to catch status changes (e.g., after completing a delivery in background).
}

ACTIONS {
  refreshList() {
    set @loading
    response = await FulfillmentAPI.listMyTasks({ limit: 50 })
    match response.status:
      200 => {
        $tasks := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $tasks.empty ? @empty : @loaded
        emit my_tasks_viewed { count: $tasks.count }
      }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await FulfillmentAPI.listMyTasks({ limit: 50, cursor: $next_cursor })
    $is_loading_next_page := false
    if response.status == 200:
      $tasks := $tasks.concat(response.body.data.items)
      $next_cursor := response.body.data.next_cursor
  }
}

FLOW {
  on screen.appear do refreshList()
  on app.foreground do refreshList()
  on pull_to_refresh do refreshList()
  on scroll.near_end when $has_next_page do loadNextPage()
  on tap #task_row do nav TaskDetail { task_id: $task.id }
  on tap #queue_btn do nav TaskQueue
}

API {
  FulfillmentAPI.listMyTasks {
    request: GET /v1/delivery/tasks/my
    auth: bearer
    params: { limit: Integer, cursor?: String }
    success 200: { data: { items: [DeliveryTask], next_cursor: String|null } }
    errors: {
      401: session_expired  // handled: globally
      403: access_denied    // handled: globally
      500: server_error     // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  on task_row.tap -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: { task_id: $task.id }
  }
  on queue_btn.tap -> TaskQueue { route: /delivery/ready }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  my_tasks_viewed { trigger: screen.view; props: { count: $tasks.count } }
  task_tapped { trigger: tap #task_row; props: { task_id: $task.id, status: $task.status } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "My Tasks"
  focus_order: [#tasks_list]
  screen_reader {
    #task_row: "Task {id}, status {status}, updated {time}"
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-500 { when: 5xx; ui: show error; recovery: pull to refresh }
}

ACCEPTANCE {
  AC-01:
    Given agent has ASSIGNED and PICKED_UP tasks
    Then both are listed with status badge

  AC-02:
    Given agent has no active tasks
    Then empty state with link to Task Queue is shown

  AC-03:
    Given user taps task
    Then TaskDetail opens

  AC-04:
    Given app returns from background
    Then task list refreshes
