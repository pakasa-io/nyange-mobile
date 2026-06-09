# Shared Model Fragments

> Paste these fragments into each screen's MODEL section as needed.
> Prefix fields with screen context when multiple fragments share field names.

---

## $pagination — Cursor pagination state for all list screens

```ssdl
// @import shared.models.ssdl.md#pagination
MODEL {
  $next_cursor?: String                    // opaque server cursor; null = no more pages
  $has_next_page ==> $next_cursor.exists
  $is_loading_next_page: Boolean := false
  $items: Array := []
}

ACTIONS {
  loadNextPage() {
    if !$has_next_page || $is_loading_next_page: return
    $is_loading_next_page := true
    response = await <ListAPI> { cursor: $next_cursor, limit: 50 }
    $is_loading_next_page := false
    match response.status:
      200 => {
        $items := $items.concat(response.body.data.items)
        $next_cursor := response.body.data.next_cursor
      }
      else => set @error
  }

  refreshList() {
    $next_cursor := null
    $items := []
    set @loading
    response = await <ListAPI> { limit: 50 }
    match response.status:
      200 => {
        $items := response.body.data.items
        $next_cursor := response.body.data.next_cursor
        set @loaded
      }
      else => set @error
  }
}
```

---

## $outlet_status — Outlet status guard

```ssdl
// @import shared.models.ssdl.md#outlet_status
MODEL {
  $outlet_status: Enum(DRAFT, ACTIVE, SUSPENDED, CLOSED) := "ACTIVE"
  $outlet_is_active ==> $outlet_status == "ACTIVE"
  $outlet_not_active ==> $outlet_status != "ACTIVE"
}

BUSINESS_RULES {
  // BR-OUTLET-01: All new business operations require ACTIVE outlet.
  // Guard all write action buttons with enabled_when: $outlet_is_active.
  // Show #outlet_inactive_banner when $outlet_not_active.
}
```

---

## $order_status — OnlineOrder status model

```ssdl
// @import shared.models.ssdl.md#order_status
MODEL {
  $order_status: Enum(PENDING,CLAIMED,READY_FOR_PICKUP,OUT_FOR_DELIVERY,DELIVERED,CUSTOMER_CANCELLED,DELIVERY_FAILED)
  $order_is_cancellable ==> $order_status in [PENDING, CLAIMED, READY_FOR_PICKUP]
  $order_pre_pickup ==> $order_status in [PENDING, CLAIMED, READY_FOR_PICKUP]
  $order_terminal ==> $order_status in [DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED]
}
```

---

## $task_status — DeliveryTask status model

```ssdl
// @import shared.models.ssdl.md#task_status
MODEL {
  $task_status: Enum(READY_FOR_PICKUP, ASSIGNED, PICKED_UP, DELIVERED, FAILED, CANCELLED)
  $task_actionable ==> $task_status in [READY_FOR_PICKUP, ASSIGNED, PICKED_UP]
  $task_terminal ==> $task_status in [DELIVERED, FAILED, CANCELLED]
  $task_is_picked_up ==> $task_status == "PICKED_UP"
  $task_is_assigned ==> $task_status == "ASSIGNED"
  $task_is_ready ==> $task_status == "READY_FOR_PICKUP"
}
```

---

## $loading — Async loading state

```ssdl
// @import shared.models.ssdl.md#loading
MODEL {
  $is_loading: Boolean := false
  $is_saving: Boolean := false
  $is_offline: Boolean := false  // derived from network reachability
}
```

---

## $error_msg — Error message state

```ssdl
// @import shared.models.ssdl.md#error_msg
MODEL {
  $error_msg?: String                  // null = no error shown
  $has_error ==> $error_msg.exists
}
```

---

## $idempotency_key — Idempotency key for mutations

```ssdl
// @import shared.models.ssdl.md#idempotency_key
// Every mutating operation generates and stores a UUID v4 key before sending.
// On retry (same operation, same entity), the same key is reused.
// On DUPLICATE_IDEMPOTENCY_KEY (409), generate a new key and retry.
MODEL {
  $idempotency_key?: String   // generated per mutation attempt; persisted in local storage
}

ACTIONS {
  generateIdempotencyKey() {
    $idempotency_key := uuid_v4()
    localStore("idem_key_<operation_id>", $idempotency_key)
  }

  resolveIdempotencyKey(operation_id: String) {
    existing = localLoad("idem_key_" + operation_id)
    $idempotency_key := existing ?? uuid_v4()
    localStore("idem_key_" + operation_id, $idempotency_key)
  }
}
```

---

## $user_profile — Authenticated user identity (minimal)

```ssdl
// @import shared.models.ssdl.md#user_profile
MODEL {
  $user_id!: ID
  $user_display_name?: String
  $user_phone?: String
  $user_status: Enum(ACTIVE, SUSPENDED, DELETED) := "ACTIVE"
}
```

---

## $money — Money display helper (integer minor units)

```ssdl
// @import shared.models.ssdl.md#money
// Server is authoritative for all totals. Client NEVER computes order/sale totals.
// Display only: format amount_minor as local currency string.
// Example: KES 100 minor units = KES 1.00
MODEL {
  $currency!: String   // ISO 4217, deployment-configured
}

BUSINESS_RULES {
  // BR-MONEY-01: Amounts in integer minor units. Never recompute totals client-side.
  // BR-MONEY-02: No taxes, delivery fees, discounts, deposits, refunds, or partial payments in MVP.
  // Display: format(amount_minor, $currency) — delegate to intl formatter.
}
```

---

## $swap_item — Cylinder swap line (per product group)

```ssdl
// @import shared.models.ssdl.md#swap_item
// Used by CompleteDelivery and WalkInSale screens.
MODEL {
  $swap_items: Array(SwapItem) := []
  // SwapItem shape:
  // { size_category_id: ID, issued_vendor_id: ID, issued_quantity: Int,
  //   returned_vendor_id: ID, returned_quantity: Int }
  $swap_valid ==> $swap_items.all(item => item.returned_quantity == item.issued_quantity)
}

BUSINESS_RULES {
  // BR-SWAP-01: returned_quantity must equal issued_quantity per swap line.
  // BR-SWAP-02: Same size required; vendor may differ.
  // BR-SWAP-03: Swap lines must exactly match PICKUP_FULL custody aggregates
  //             (for delivery) or sale items (for walk-in).
  // BR-SWAP-04: INVALID_SWAP_SIZE (422) if returned size ≠ issued size — server enforces.
}
```
