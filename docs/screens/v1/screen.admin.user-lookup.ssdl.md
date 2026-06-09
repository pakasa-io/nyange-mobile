# screen.admin.user-lookup.ssdl.md — User Lookup
#
# Permission admin: look up a user by user_id (ULID) or cognito_sub.
# On found: show basic info + "View Details" button. On not found: error.
# Does NOT provision missing users.

SCREEN UserLookup v1

META {
  feature: Admin / Users & Permissions
  owner: Permission Admin Team
  platform: all
  priority: P1
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Allow permission administrators to look up a user by user_id (ULID) or
  cognito_sub before granting permissions. Returns basic user info on match.
  Does not provision users that don't exist in the system.
}

SCOPE {
  in:
    - Search input: user_id (ULID) OR cognito_sub
    - "Search" button -> GET /users/lookup?user_id= OR ?cognito_sub=
    - On found: basic user info + "View Details" -> User Detail
    - On not found: "User not found" error
    - States: idle, searching, result, not_found, error
    - Exactly one of user_id or cognito_sub required

  out:
    - Provisioning new users (users must already exist in system)
    - Listing or searching by name/phone
    - Granting permissions directly from this screen
}

ROUTE {
  path: /admin/users/lookup
  type: screen
  auth: required
  params: {}
}

uses: shared.copy-keys.ssdl.md
uses: components.error-banner.ssdl.md
uses: layout.default

ACTORS {
  primary: PermissionAdmin (with identity.permission.read Cedar permission)
  secondary: UserService
  systems: [AnalyticsService]
}

ENTRY {
  - from: TabShell (admin tab / permissions section)
    when: user has identity.permission.read permission
}

EXIT {
  - to: UserDetail
    when: user found, tap "View Details"
    params: { user_id: $found_user.user_id }
}

MODEL {
  $search_type: Enum(USER_ID, COGNITO_SUB) := USER_ID
  $search_value!: String := ""
  $search_valid ==> length(trim($search_value)) >= 1
  $is_searching: Boolean := false
  $error_msg?: String
  $not_found: Boolean := false

  $found_user?: UserLookupResult
}

STRUCT UserLookupResult {
  $user_id: ID
  $cognito_sub: String
  $display_name?: String
  $phone?: String
  $phone_verified: Boolean
  $user_status: Enum(ACTIVE, SUSPENDED, DELETED)
  $created_at: DateTime
}

DATA {
  source: remote
  read:
    - remote: GET /users/lookup?user_id= or ?cognito_sub=
  write:
    - analytics: user_lookup events
}

COPY {
  user.lookup.title: copy.admin.user.lookup.title
  user.lookup.search: copy.admin.user.lookup.search
  user.lookup.not_found: copy.admin.user.lookup.not_found
  user.lookup.search_btn: copy.common.search
  user.lookup.view_details: "View Details"
  user.lookup.user_id_tab: "User ID"
  user.lookup.cognito_tab: "Cognito Sub"
  user.lookup.user_id_placeholder: "Enter User ID (ULID)"
  user.lookup.cognito_placeholder: "Enter Cognito Sub"
  user.lookup.found_title: "User Found"
}

UI {
  #screen: SafeArea {
    size: w:screen h:screen
    behavior: safe_area_aware
    children: [#content]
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
    children: [#title, #subtitle]
  }

  #title: Txt {
    in: #header
    text: copy.admin.user.lookup.title
    size: xl
  }

  #subtitle: Txt {
    in: #header
    text: copy.admin.user.lookup.search
    size: sm
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: md
    children: [
      #error_banner, #search_type_tabs, #search_input,
      #search_btn, #searching_indicator, #result_card, #not_found_msg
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

  #search_type_tabs: HStack {
    in: #body
    align: main:start cross:center
    gap: sm
    children {
      #user_id_tab: Btn {
        text: copy.user.lookup.user_id_tab
        size: w:hug h:sm
        selected: $search_type == USER_ID
        on_tap: $search_type := USER_ID; $search_value := ""; resetSearch()
      }
      #cognito_tab: Btn {
        text: copy.user.lookup.cognito_tab
        size: w:hug h:sm
        selected: $search_type == COGNITO_SUB
        on_tap: $search_type := COGNITO_SUB; $search_value := ""; resetSearch()
      }
    }
  }

  #search_input: Input {
    in: #body
    label: $search_type == USER_ID ? "User ID" : "Cognito Sub"
    placeholder: $search_type == USER_ID
      ? copy.user.lookup.user_id_placeholder
      : copy.user.lookup.cognito_placeholder
    bind: $search_value
    size: w:fill h:lg
    autocapitalize: none
    on_change: resetSearch()
    on_submit: lookupUser() when $search_valid && !$is_searching
  }

  #search_btn: Btn {
    in: #body
    text: copy.common.search
    size: w:fill h:lg
    align: center
    enabled_when: $search_valid && !$is_searching
    loading_when: $is_searching
    on_tap: lookupUser()
  }

  #searching_indicator: Spinner {
    in: #body
    pos: parent.center
    size: md
    visible_when: $is_searching
  }

  #result_card: Card {
    in: #body
    visible_when: $found_user.exists && !$is_searching
    size: w:fill h:hug
    pad: md
    gap: sm
    children {
      #found_title: Txt {
        text: copy.user.lookup.found_title
        size: md
      }

      #user_info: VStack {
        gap: xxs
        children {
          #user_id_text: Txt {
            text: "User ID: " + $found_user.user_id
            size: xs
          }
          #display_name_text: Txt {
            text: $found_user.display_name?
            size: md
            visible_when: $found_user.display_name.exists
          }
          #phone_text: Txt {
            text: $found_user.phone?
            size: sm
            visible_when: $found_user.phone.exists
          }
          #status_text: Txt {
            text: $found_user.user_status
            size: xs
          }
        }
      }

      #view_details_btn: Btn {
        text: copy.user.lookup.view_details
        size: w:fill h:lg
        align: center
        on_tap: nav UserDetail { user_id: $found_user.user_id }
      }
    }
  }

  #not_found_msg: VStack {
    in: #body
    pos: parent.center
    visible_when: $not_found
    align: center
    gap: md
    pad: xl
    children {
      #not_found_text: Txt {
        text: copy.admin.user.lookup.not_found
        size: md
        align: center
      }
    }
  }
}

STATES {
  @idle {
    trigger: screen.view
    ui: show search inputs, hide results
    allowed_actions: [editSearch, switchTab, tapSearch]
  }

  @searching {
    trigger: lookupUser.started
    ui: show #searching_indicator, disable search inputs
    allowed_actions: []
  }

  @result {
    trigger: lookupUser found user
    ui: show #result_card, hide #not_found_msg
    allowed_actions: [tapViewDetails]
  }

  @not_found {
    trigger: lookupUser returns 404
    ui: show #not_found_msg, hide #result_card
    allowed_actions: [editSearch, switchTab, retry]
  }

  @error {
    trigger: lookupUser fails (network/server)
    ui: show #error_banner
    allowed_actions: [editSearch, switchTab, retry]
  }
}

BUSINESS_RULES {
  BR-UL-01: Exactly one of user_id or cognito_sub must be provided.
  BR-UL-02: Does not provision missing users. Only finds existing users in the system.
  BR-UL-03: Found user info is minimal: user_id, cognito_sub, display_name, phone, phone_verified, status, created_at.
  BR-UL-04: Search type toggle (User ID / Cognito Sub) determines which query param is sent.
}

FLOW {
  on screen.view do set @idle

  on tap #search_btn when $search_valid && !$is_searching do lookupUser()

  on keyboard.submit #search_input when $search_valid && !$is_searching do lookupUser()

  on tap #view_details_btn do nav UserDetail { user_id: $found_user.user_id }

  on tap #user_id_tab do $search_type := USER_ID; resetSearch()
  on tap #cognito_tab do $search_type := COGNITO_SUB; resetSearch()
}

ACTIONS {
  resetSearch() {
    $found_user := null
    $not_found := false
    $error_msg := null
  }

  lookupUser() {
    if !$search_valid: return

    set @searching
    $is_searching := true
    $error_msg := null
    $not_found := false
    $found_user := null

    emit user_lookup_submitted { search_type: $search_type }

    response = await GET /users/lookup {
      params: {
        $search_type == USER_ID ? ("user_id", $search_value) : ("cognito_sub", $search_value)
      }
    }

    $is_searching := false

    match response.status:
      200 => {
        $found_user := response.data
        emit user_lookup_success { user_id: response.data.user_id, search_type: $search_type }
        set @result
      }
      404 => {
        $not_found := true
        emit user_lookup_not_found { search_type: $search_type }
        set @not_found
      }
      else => {
        $error_msg := copy.common.error.generic
        emit user_lookup_failed { search_type: $search_type, error_code: response.status }
        set @error
      }
  }
}

API {
  LookupUser {
    request: GET /users/lookup

    params: {
      user_id?: ID
      cognito_sub?: String
    }

    headers: {
      Authorization: Bearer {token}
    }

    success 200: {
      user_id: ID
      cognito_sub: String
      display_name?: String
      phone?: String
      phone_verified: Boolean
      status: Enum(ACTIVE, SUSPENDED, DELETED)
      created_at: DateTime
    }

    errors: {
      400: invalid_request (provide exactly one of user_id or cognito_sub)
      401: unauthorized
      403: permission_denied
      404: user_not_found
      500: server_error
    }

    timeout_ms: 10000
    retry: none
  }
}

NAVIGATION {
  on tap #view_details_btn -> UserDetail {
    route: /admin/users/:user_id
    params: { user_id: $found_user.user_id }
    presentation: push
  }

  back_behavior { default: previous_screen }
}

ANALYTICS {
  user_lookup_viewed { trigger: screen.view }
  user_lookup_submitted { trigger: tap #search_btn; props: { search_type: $search_type } }
  user_lookup_success { trigger: 200; props: { user_id: response.data.user_id; search_type: $search_type } }
  user_lookup_not_found { trigger: 404; props: { search_type: $search_type } }
  user_lookup_failed { trigger: error; props: { search_type: $search_type; error_code: response.status } }
}

A11Y {
  screen_title: copy.admin.user.lookup.title

  focus_order: [
    #user_id_tab, #cognito_tab,
    #search_input,
    #search_btn,
    #view_details_btn (when result shown)
  ]

  screen_reader {
    #search_input: $search_type == USER_ID ? "User ID input" : "Cognito Sub input"
    #search_btn: "Search button"
    #not_found_msg: announce_when_visible
    #result_card: "User found: {display_name}"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%

  keyboard {
    search_input_return: lookupUser when $search_valid
  }
}

ERRORS {
  ERR-UL-404 {
    when: LookupUser returns 404
    ui: show #not_found_msg
    recovery: user modifies search value or search type and retries
  }

  ERR-UL-400 {
    when: LookupUser returns 400
    ui: show #error_banner with "Provide exactly one of User ID or Cognito Sub"
    recovery: ensure search value is entered
  }

  ERR-UL-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }
}

ACCEPTANCE {
  AC-01:
    Given permission admin opens User Lookup screen
    Then search type tabs (User ID, Cognito Sub) and search input are shown
    And #search_btn is disabled

  AC-02:
    Given search value is empty
    Then #search_btn is disabled

  AC-03:
    Given search value entered
    When user taps Search
    Then GET /users/lookup is called with the appropriate query param

  AC-04:
    Given lookup returns 200
    Then #result_card shows basic user info and "View Details" button

  AC-05:
    Given lookup returns 404
    Then #not_found_msg shows "User not found"

  AC-06:
    Given result shown
    When user taps "View Details"
    Then navigates to UserDetail with user_id param

  AC-07:
    Given User ID tab selected
    When user switches to Cognito Sub tab
    Then search value is cleared, result is cleared

  AC-08:
    Given search in progress
    Then #search_btn shows spinner and inputs are disabled
}
