// @import shared.layout.ssdl.md#ListShell
// @import shared.components.ssdl.md#OutletNotActiveBanner
// @import shared.models.ssdl.md#pagination
// @import shared.copy-keys.ssdl.md

SCREEN TaskQueue v1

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
  Delivery agent sees the queue of unassigned READY_FOR_PICKUP tasks for their outlet.
  These are tasks where assigned_agent_user_id is null. Agent can tap a task to view
  TaskDetail and self-assign.
}

SCOPE {
  in:
    - Paginated unassigned READY_FOR_PICKUP tasks (GET /v1/delivery/ready-orders?outlet_id=)
    - Outlet status guard
    - Navigate to TaskDetail for assign/pickup

  out:
    - In-progress tasks (ASSIGNED/PICKED_UP) — those are in MyTasks screen
    - Terminal tasks (DELIVERED, FAILED, CANCELLED)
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
  primary: Delivery Agent
  systems: [FulfillmentAPI, AnalyticsService]
}

ENTRY {
  - from: HomeDashboard (Task Queue tile/tab)
}

EXIT {
  - to: TaskDetail when task row tapped
}

MODEL {
  $outlet_id!: ID
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"
  $tasks: Array(DeliveryTask) := []
  $next_cursor?: String
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $error_msg?: String
}

DATA {
  source: remote
  read:
    - route_param: outlet_id
    - remote: GET /v1/delivery/ready-orders?outlet_id=$outlet_id
        cache: none
  write:
    - analytics: task queue viewed
}

COPY {
  task_queue.title: "Task Queue"
  task_queue.empty: "No tasks available right now."
  task_queue.created_at: "Created {time}"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#list_header, #outlet_banner, #tasks_list, #overlay]
  }

  #list_header: VStack { in: #screen pos: safe.top size: w:fill h:hug pad: md children: [#screen_title] }
  #screen_title: Txt { in: #list_header text: copy.task_queue.title style: heading_lg }

  #outlet_banner: Banner {
    in: #screen
    pos: below(#list_header, none)
    type: warning
    text: copy.common.outlet_not_active
    visible_when: !$outlet_is_active
    size: w:fill h:hug
  }

  #tasks_list: List {
    in: #screen
    pos: below(#outlet_banner, none)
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
    children: [#task_id_txt, #task_order_ref, #task_time, #task_status_badge]
    on_tap: nav TaskDetail { task_id: $task.id, outlet_id: $outlet_id }
  }

  #task_id_txt: Txt { in: #task_row text: "Task #" + $task.id.substr(0,8) style: body_lg }
  #task_order_ref: Txt { in: #task_row text: "Order ref: " + $task.order_id.substr(0,8) style: body_sm }
  #task_time: Txt { in: #task_row text: copy.task_queue.created_at { time: formatRelativeTime($task.created_at) } style: body_sm }
  #task_status_badge: Badge { in: #task_row text: copy.common.status.ready_for_pickup style: label_sm }

  #empty_state: VStack { pos: parent.center align: center pad: xl children: [#empty_txt] }
  #empty_txt: Txt { in: #empty_state text: copy.task_queue.empty style: body_md align: center }

  #overlay: Overlay { in: #screen layer: z:overlay visible_when: @loading && $tasks.empty children: [#skeleton_list] }
  #skeleton_list: VStack { in: #overlay gap: sm pad: md }
}

STATES {
  @loading { trigger: screen.appear }
  @loaded { trigger: refreshList.succeeded when $tasks.not_empty }
  @empty { trigger: refreshList.succeeded when $tasks.empty }
  @error { trigger: refreshList.failed }
  @outlet_inactive { trigger: outlet_not_active }
}

STATE_TRANSITIONS {
  @loading + api.success when $tasks.not_empty -> @loaded
  @loading + api.success when $tasks.empty -> @empty
  @loading + api.failure when OUTLET_NOT_ACTIVE -> @outlet_inactive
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
  BR-01: Only unassigned READY_FOR_PICKUP tasks shown (assigned_agent_user_id is null).
  BR-02: Outlet must be ACTIVE — OUTLET_NOT_ACTIVE (409) shows banner.
  BR-03: ASSIGNED and PICKED_UP tasks are in MyTasks, not this screen.
  BR-04: High-frequency screen — no cache; refresh on appear and foreground.
}

ACTIONS {
  refreshList() {
    set @loading
    $error_msg := null
    response = await FulfillmentAPI.listReadyTasks({ outlet_id: $outlet_id, limit: 50 })
    match response.status:
      200 => {
        $tasks := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set $tasks.empty ? @empty : @loaded
        emit task_queue_viewed { count: $tasks.count }
      }
      409 OUTLET_NOT_ACTIVE => { $outlet_status := "SUSPENDED"; set @outlet_inactive }
      else => { $error_msg := copy.common.error.generic; set @error }
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await FulfillmentAPI.listReadyTasks({ outlet_id: $outlet_id, limit: 50, cursor: $next_cursor })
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
  on tap #task_row do nav TaskDetail { task_id: $task.id, outlet_id: $outlet_id }
}

API {
  FulfillmentAPI.listReadyTasks {
    request: GET /v1/delivery/ready-orders
    auth: bearer
    params: { outlet_id: ID, limit: Integer, cursor?: String }
    success 200: { data: { items: [DeliveryTask], next_cursor: String|null } }
    errors: {
      401: session_expired      // handled: globally
      403: access_denied        // handled: globally
      409: outlet_not_active    // handled: ERR-409
      500: server_error         // handled: ERR-500
    }
    timeout_ms: 10000
    retry: once
    cache: none
  }
}

NAVIGATION {
  on task_row.tap -> TaskDetail {
    route: /delivery/tasks/:task_id
    params: { task_id: $task.id, outlet_id: $outlet_id }
  }
  back_behavior { default: previous_screen }
}

ANALYTICS {
  task_queue_viewed { trigger: screen.view; props: { outlet_id: $outlet_id, count: $tasks.count } }
  task_tapped { trigger: tap #task_row; props: { task_id: $task.id } }
  privacy { never_send: [] }
}

A11Y {
  screen_title: "Task Queue"
  focus_order: [#outlet_banner, #tasks_list]
  screen_reader {
    #task_row: "Task {id}, ready for pickup, created {time}"
    #outlet_banner: announce_when_visible
  }
  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
  contrast: wcag_aa
  reduced_motion: no_required_motion
}

ERRORS {
  ERR-409 { when: OUTLET_NOT_ACTIVE; ui: show outlet banner; recovery: contact admin }
  ERR-500 { when: 5xx; ui: show error; recovery: pull to refresh }
}

ACCEPTANCE {
  AC-01:
    Given outlet ACTIVE and tasks exist
    Then unassigned READY_FOR_PICKUP tasks are listed

  AC-02:
    Given outlet is SUSPENDED
    Then outlet inactive banner shown and list not loaded

  AC-03:
    Given no available tasks
    Then empty state shown

  AC-04:
    Given user taps task row
    Then TaskDetail opens

  AC-05:
    Given user pulls to refresh
    Then list reloads; claimed-by-others tasks have disappeared
