# screen.cash.receipt-detail.ssdl.md — Cash Receipt Detail Screen
#
# Read-only view of a single cash receipt.
# Re-uses shared cash model, status badge component, and copy keys.

SCREEN CashReceiptDetail v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  Display full details of a single cash receipt. Read-only view used by outlet staff, delivery agents, and supervisors to verify receipt information. Cash receipts follow the lifecycle RECORDED → REPORTED → ACCEPTED.
}

SCOPE {
  in:
    - Display receipt_no, source_type badge, source reference (order_no or sale_no)
    - Display amount in integer minor units formatted as currency
    - Display status badge with colour mapping
    - Display collected_by user name, created_at, updated_at timestamps
    - Read-only: no edit or action controls

  out:
    - Editing receipt data
    - Reporting or accepting receipts (handled by report screens)
    - Ledger entry display (handled by ledger screen)
}

ROUTE {
  path: /cash/receipts/:receipt_id
  type: screen
  auth: required
  params: {
    receipt_id!: ID
  }
}

uses: shared.cash-model.ssdl.md
uses: shared.copy-keys.ssdl.md
uses: components.status-badge.ssdl.md
uses: layout.default

MODEL {
  $receipt!: CashReceipt
  $source_label: String ==> match $receipt.source_type:
    ONLINE_COD => "Online COD"
    WALKIN_SALE => "Walk-In Sale"

  $status_label: String ==> match $receipt.status:
    RECORDED => "Recorded"
    REPORTED => "Reported"
    ACCEPTED => "Accepted"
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
        text: "Receipt {receipt_no}"
        bind: $receipt.receipt_no
        size: lg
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
      #detail_card: Card {
        in: #body
        pad: lg
        children: [#detail_stack]
      }

      #detail_stack: VStack {
        in: #detail_card
        gap: md
        align: stretch

        children {
          #receipt_no_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #receipt_no_label: Txt {
                text: "Receipt No"
                size: sm
              }
              #receipt_no_value: Txt {
                text: $receipt.receipt_no
                size: sm
              }
            }
          }

          #source_type_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #source_type_label: Txt {
                text: "Source"
                size: sm
              }
              #source_type_badge: Badge {
                in: #source_type_row
                size: xxs
                text: $source_label
                color: mapSourceTypeColor($receipt.source_type)
              }
            }
          }

          #source_ref_row: HStack {
            gap: sm
            align: main:space_between cross:center
            visible_when: $receipt.source_type == ONLINE_COD
            children {
              #source_ref_label: Txt {
                text: "Order"
                size: sm
              }
              #order_no_link: Link {
                text: $receipt.order_no?
                size: sm
                on_tap: nav OrderDetail { params: { order_id: $receipt.source_id } }
              }
            }
          }

          #sale_no_row: HStack {
            gap: sm
            align: main:space_between cross:center
            visible_when: $receipt.source_type == WALKIN_SALE
            children {
              #sale_no_label: Txt {
                text: "Sale No"
                size: sm
              }
              #sale_no_value: Txt {
                text: $receipt.order_no?
                size: sm
              }
            }
          }

          #amount_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #amount_label: Txt {
                text: "Amount"
                size: sm
              }
              #amount_value: Txt {
                text: $receipt.receipt_amount_display
                size: sm
              }
            }
          }

          #status_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #status_label: Txt {
                text: "Status"
                size: sm
              }
              #status_badge: StatusBadge {
                $status_value: $receipt.status
                $status_label: $status_label
              }
            }
          }

          #collected_by_row: HStack {
            gap: sm
            align: main:space_between cross:center
            children {
              #collected_by_label: Txt {
                text: "Collected By"
                size: sm
              }
              #collected_by_value: Txt {
                text: $receipt.collected_by_name?
                size: sm
              }
            }
          }

          #divider_1: Divider

          #timestamps_section: VStack {
            gap: sm
            children {
              #created_at_row: HStack {
                gap: sm
                align: main:space_between cross:center
                children {
                  #created_at_label: Txt {
                    text: "Recorded"
                    size: xs
                  }
                  #created_at_value: Txt {
                    text: formatDateTime($receipt.created_at)
                    size: xs
                  }
                }
              }

              #updated_at_row: HStack {
                gap: sm
                align: main:space_between cross:center
                visible_when: $receipt.updated_at.exists
                children {
                  #updated_at_label: Txt {
                    text: "Last Updated"
                    size: xs
                  }
                  #updated_at_value: Txt {
                    text: formatDateTime($receipt.updated_at)
                    size: xs
                  }
                }
              }
            }
          }
        }
      }

      #error_banner: Banner {
        in: #body
        text: $error_msg?
        visible_when: $error_msg.exists
        a11y: announce_when_visible
      }
    }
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
    trigger: api.success
    ui: show #detail_card, hide #loading_skeleton, hide #error_banner
    allowed_actions: [navigateBack, tapSourceRef]
  }

  @error {
    trigger: api.failure
    ui: show #error_banner, hide #loading_skeleton, hide #detail_card
    allowed_actions: [retry, navigateBack]
  }
}

BUSINESS_RULES {
  BR-01: when screen.view => load receipt from GET /cash/receipts/:receipt_id
  BR-02: when $receipt.source_type == WALKIN_SALE => show sale_no, no link to order
  BR-03: when $receipt.source_type == ONLINE_COD => show order_no as tappable link to order detail
  BR-04: when screen enters @populated => emit receipt_detail_viewed
}

ACTIONS {
  loadReceipt(receipt_id) {
    set @loading

    response = await CashAPI.getReceipt({
      receipt_id: receipt_id
    })

    match response.status:
      200 => handleLoadSuccess(response)
      404 => handleNotFound()
      else => handleLoadError(response)
  }

  handleLoadSuccess(response) {
    $receipt := response.body
    set @populated
  }

  handleNotFound() {
    $error_msg := "Receipt not found."
    set @error
  }

  handleLoadError(response) {
    $error_msg := copy.common.error.generic
    set @error
  }
}

FLOW {
  on screen.view do loadReceipt($receipt_id)
  on api.success do set @populated
  on api.failure when response.status == 404 do {
    $error_msg := "Receipt not found."
    set @error
  }
  on api.failure else do {
    $error_msg := copy.common.error.generic
    set @error
  }
  on tap #order_no_link do nav OrderDetail { params: { order_id: $receipt.source_id } }
}

API {
  CashAPI.getReceipt {
    request: GET /cash/receipts/:receipt_id

    params: {
      receipt_id: ID
    }

    headers: {
      Authorization: Bearer <token>
    }

    success 200: {
      id: ID
      receipt_no: String
      source_type: Enum(WALKIN_SALE, ONLINE_COD)
      source_id: ID
      outlet_id: ID
      collected_by_user_id: ID
      collected_by_name: String
      payer_user_id?: ID
      currency: String
      amount_minor: Integer
      status: Enum(RECORDED, REPORTED, ACCEPTED)
      order_no?: String
      created_at: DateTime
      updated_at?: DateTime
    }

    errors: {
      401: unauthorized
      403: forbidden
      404: RESOURCE_NOT_FOUND
      500: server_error
    }

    timeout_ms: 10000
    retry: none
    auth: Bearer
  }
}

NAVIGATION {
  back_behavior: previous_screen

  on tap #order_no_link -> OrderDetail {
    route: /orders/:order_id
    params: { order_id: $receipt.source_id }
    presentation: push
  }
}

ANALYTICS {
  receipt_detail_viewed {
    trigger: @populated
    props: {
      receipt_id: $receipt.id
      source_type: $receipt.source_type
      status: $receipt.status
    }
  }

  receipt_detail_load_failed {
    trigger: @error
    props: {
      receipt_id: $receipt_id
      error_status: response.status
    }
  }
}

ANALYTICS_PRIVACY {
  never_send: [payer_user_id]
}

A11Y {
  screen_title: "Receipt Detail"

  focus_order: [
    #title,
    #order_no_link,
    #status_badge
  ]

  screen_reader {
    #title: "Receipt detail, {receipt.receipt_no}"
    #status_badge: "Status: {status_label}"
    #order_no_link: "View order, {receipt.order_no}"
    #error_banner: announce_when_visible
  }

  touch_targets: >=44pt
  dynamic_type: supported up_to 200%
}

ERRORS {
  ERR-NOT-FOUND {
    when: CashAPI.getReceipt returns 404
    ui: show "Receipt not found."
    recovery: user navigates back
  }

  ERR-NETWORK {
    when: network unavailable
    ui: show #error_banner with copy.common.error.network
    recovery: retry after network returns
  }

  ERR-SERVER {
    when: CashAPI.getReceipt returns 5xx
    ui: show #error_banner with copy.common.error.server
    recovery: retry
  }
}

ACCEPTANCE {
  AC-01:
    Given user navigates to /cash/receipts/:receipt_id
    Then #loading_skeleton is visible

  AC-02:
    Given CashAPI.getReceipt returns 200
    Then receipt_no, source_type badge, amount, status badge, collected_by, and timestamps are visible

  AC-03:
    Given receipt.source_type is ONLINE_COD
    Then order_no is shown as a tappable link

  AC-04:
    Given receipt.source_type is WALKIN_SALE
    Then sale_no is shown as plain text (not tappable)

  AC-05:
    Given CashAPI.getReceipt returns 404
    Then user sees "Receipt not found." error

  AC-06:
    Given user taps order_no_link
    Then user navigates to OrderDetail for the linked order
}
