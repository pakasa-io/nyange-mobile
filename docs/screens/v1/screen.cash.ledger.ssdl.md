# screen.cash.ledger.ssdl.md — Cash Ledger Screen
#
# Append-only cash ledger view for an outlet. Paginated, newest-first, cursor-based.
# Re-uses shared cash model and copy keys.

SCREEN CashLedger v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display the append-only cash ledger for a given outlet. Each entry records a monetary movement (cash in from walk-in sales or COD, agent debits, outlet credits, cash over/short from report acceptance). Read-only with cursor pagination, newest first.
}

SCOPE {
  in:
    - Paginated list of cash ledger entries (newest-first, cursor)
    - Each row: timestamp, entry_type label, amount_delta (signed), source reference, receipt_no
    - Entries include: WALKIN_CASH_IN, COD_CASH_IN, CASH_REPORT_AGENT_DEBIT, CASH_REPORT_OUTLET_CREDIT, CASH_OVER_SHORT
    - Empty state when no ledger entries exist
    - Read-only: no editing

  out:
    - Creating or modifying ledger entries (system-only, append-only)
    - Filtering/searching ledger entries
    - Cash report creation or acceptance
}

ROUTE {
  path: /cash/ledger
  type: screen
  auth: required
  params: {
    outlet_id!: ID
  }
}

uses: shared.cash-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: components.empty-state.ssdl.md
uses: layout.default

MODEL {
  $ledger_entries: Array(CashLedgerEntry) := []
  $cursor?: String
  $has_next_page: Boolean := false
  $is_loading_more: Boolean := false

  $entry_type_label: String ==> match $ledger_entry_type:
    WALKIN_CASH_IN => "Walk-In Sale"
    COD_CASH_IN => "COD Collection"
    CASH_REPORT_AGENT_DEBIT => "Report — Agent Debit"
    CASH_REPORT_OUTLET_CREDIT => "Report — Outlet Credit"
    CASH_OVER_SHORT => "Variance (Over/Short)"

  $amount_is_positive ==> $ledger_amount_delta_minor > 0
  $amount_prefix ==> if $amount_is_positive: "+" else: ""
}

UI {
  in: #screen (from layout.default)

  #header: VStack {
    in: #content
    pos: top
    align: center
    gap: xs
    children {
      #title: Txt {
        text: copy.cash.ledger.title
        size: lg
        align: center
      }
    }
  }

  #body: VStack {
    in: #content
    pos: below(#header, lg)
    align: stretch
    gap: none

    children {
      #ledger_list: List {
        in: #body
        data: $ledger_entries
        behavior: preserve_scroll_position
        on_scroll_end: loadNextPage() when $has_next_page && !$is_loading_more

        item: #ledger_row
      }

      #empty_state: EmptyState {
        in: #body
        visible_when: $ledger_entries.empty && !@loading
        $empty_title: copy.cash.ledger.empty
      }

      #loading_more: Spinner {
        in: #body
        size: sm
        align: center
        visible_when: $is_loading_more
      }
    }
  }
}

# Ledger row — defined at screen level so List can repeat it

#ledger_row: ListItem {
  pad: top:sm bottom:sm left:none right:none
  children: [#ledger_row_content]
}

#ledger_row_content: VStack {
  gap: xxs
  align: stretch

  children {
    #ledger_top_row: HStack {
      align: main:space_between cross:center
      children {
        #entry_type_label: Txt {
          text: $entry_type_label
          size: sm
        }

        #amount_delta: Txt {
          text: "{amount_prefix}{ledger_amount_display}"
          size: sm
          color: mapAmountColor($amount_is_positive)
        }
      }
    }

    #ledger_bottom_row: HStack {
      align: main:space_between cross:center
      children {
        #source_ref: Txt {
          text: $ledger_source_type ? "{ledger_source_type} #" + $ledger_source_id : ""
          size: xs
        }

        #timestamp: Txt {
          text: formatDateTime($ledger_created_at)
          size: xs
        }
      }
    }

    #receipt_no_row: HStack {
      visible_when: $ledger_cash_receipt_id.exists
      children {
        #receipt_no_label: Txt {
          text: "Receipt: "
          size: xs
        }
        #receipt_no_value: Txt {
          text: $ledger_cash_receipt_id
          size: xs
        }
      }
    }
  }
}

STATES {
  @loading {
    trigger: screen.view
    ui: show skeleton in #ledger_list, hide #empty_state
    allowed_actions: []
  }

  @populated {
    trigger: api.success on first page
    ui: show #ledger_list, hide skeleton
    allowed_actions: [scroll, loadNextPage]
  }

  @empty {
    trigger: api.success with zero entries
    ui: show #empty_state, hide #ledger_list
    allowed_actions: [navigateBack]
  }

  @error {
    trigger: api.failure on first page
    ui: show #error_banner, hide #ledger_list
    allowed_actions: [retry, navigateBack]
  }

  @loading_more {
    trigger: loadNextPage.started
    ui: show #loading_more spinner at bottom
    allowed_actions: []
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load first page newest-first via cursor pagination
  BR-02: when $ledger_amount_delta_minor > 0 => amount displayed with "+" prefix in green
  BR-03: when $ledger_amount_delta_minor < 0 => amount displayed with negative sign in red
  BR-04: when $ledger_cash_receipt_id.exists => show receipt_no reference
  BR-05: when scroll reaches near end of #ledger_list && $has_next_page => load next page
  BR-06: ledger is append-only — entries cannot be edited or deleted
}

ACTIONS {
  loadLedger() {
    set @loading

    response = await CashAPI.getCashLedger({
      outlet_id: $outlet_id,
      limit: 20
    })

    match response.status:
      200 => handleFirstPage(response)
      else => handleLoadError(response)
  }

  handleFirstPage(response) {
    $ledger_entries := response.body.entries
    $cursor := response.body.next_cursor?
    $has_next_page := response.body.has_next_page

    if $ledger_entries.empty:
      set @empty
    else:
      set @populated
  }

  loadNextPage() {
    if !$has_next_page || $is_loading_more:
      return

    $is_loading_more := true
    set @loading_more

    response = await CashAPI.getCashLedger({
      outlet_id: $outlet_id,
      cursor: $cursor,
      limit: 20
    })

    $is_loading_more := false

    match response.status:
      200 => {
        append response.body.entries into $ledger_entries
        $cursor := response.body.next_cursor?
        $has_next_page := response.body.has_next_page
        set @populated
      }
      else => handleLoadMoreError()
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }

  handleLoadMoreError() {
    $error_msg := copy.common.error.generic
    show Toast "Failed to load more entries." duration: 3s
    set @populated
  }
}

FLOW {
  on screen.view do loadLedger()
  on scroll.near_end #ledger_list when $has_next_page && !$is_loading_more do loadNextPage()
  on api.success first_page with entries do set @populated
  on api.success first_page with no entries do set @empty
  on api.failure first_page do set @error
}

API {
  CashAPI.getCashLedger {
    request: GET /outlets/:outlet_id/cash-ledger

    params: {
      outlet_id: ID
      cursor?: String
      limit: Integer
    }

    headers: {
      Authorization: Bearer <token>
      Idempotency-Key: <uuid>
    }

    success 200: {
      entries: [
        {
          id: ID
          owner_type: Enum(OUTLET, DELIVERY_AGENT, PLATFORM)
          owner_id: ID
          entry_type: Enum(WALKIN_CASH_IN, COD_CASH_IN, CASH_REPORT_AGENT_DEBIT, CASH_REPORT_OUTLET_CREDIT, CASH_OVER_SHORT)
          currency: String
          amount_delta_minor: Integer
          source_type: Enum(WALKIN_SALE, ONLINE_COD, CASH_REPORT)
          source_id: ID
          cash_receipt_id?: ID
          receipt_no?: String
          created_at: DateTime
        }
      ]
      next_cursor?: String
      has_next_page: Boolean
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
}

NAVIGATION {
  back_behavior: previous_screen
}

ANALYTICS {
  cash_ledger_viewed {
    trigger: screen.view
    props: {
      outlet_id: $outlet_id
    }
  }

  cash_ledger_page_loaded {
    trigger: loadNextPage
    props: {
      outlet_id: $outlet_id
      entry_count: count($ledger_entries)
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [receipt_no]
}

A11Y {
  screen_title: "Cash Ledger"

  focus_order: [
    #ledger_list
  ]

  screen_reader {
    #title: "Cash Ledger"
    #ledger_list: "Cash ledger entries list"
    #empty_state: "No ledger entries"
    #loading_more: "Loading more entries"
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-NETWORK {
    when: network unavailable on first page
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: CashAPI.getCashLedger returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }

  ERR-OUTLET-NOT-FOUND {
    when: CashAPI.getCashLedger returns 404
    ui: show #error_banner with "Outlet not found."
    recovery: navigate back
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /cash/ledger
    Then loading skeleton is visible

  AC-02:
    Given CashAPI.getCashLedger returns entries
    Then ledger list shows entries with timestamp, entry_type label, amount_delta, source reference

  AC-03:
    Given a WALKIN_CASH_IN entry
    Then amount is displayed with "+" prefix in green

  AC-04:
    Given a CASH_REPORT_AGENT_DEBIT entry
    Then amount is displayed with negative sign in red

  AC-05:
    Given CashAPI.getCashLedger returns empty entries
    Then empty state with copy.cash.ledger.empty is shown

  AC-06:
    Given $has_next_page is true
    When user scrolls to end of list
    Then next page is loaded and appended

  AC-07:
    Given an entry has $ledger_cash_receipt_id
    Then receipt_no reference is shown
}
