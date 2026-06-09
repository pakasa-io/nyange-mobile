# shared.order-model.ssdl.md — Shared Order Model Fields
#
# Common model fields for online orders, order items, and claims used across order screens.

SHARED_MODEL Order v1

META {
  feature: Orders
  owner: Orders Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

MODEL {
  # Order
  $order_id: ID
  $order_no: String
  $order_status: Enum(PENDING, CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED)
  $order_currency: String
  $order_total_minor: Integer
  $order_subtotal_minor: Integer
  $payment_method: String := "CASH_ON_DELIVERY"
  $customer_note?: String
  $order_created_at: DateTime
  $order_updated_at: DateTime
  $order_version: Integer

  # Items
  $order_items: Array(OrderItem)
  $order_item_count: Integer ==> count($order_items)

  # Delivery
  $delivery_recipient_name?: String
  $delivery_address_line1?: String
  $delivery_address_line2?: String
  $delivery_locality?: String
  $delivery_city?: String
  $delivery_area_summary: String
  $delivery_full_address_visible: Boolean

  # Claim
  $claimed_outlet_id?: ID
  $claimed_outlet_name?: String
  $active_claim_id?: ID
  $claim_cancel_reason?: String

  # Cart
  $cart_items: Array(CartItem)
  $cart_total_minor ==> sum($cart_items, line_total)
  $cart_count ==> count($cart_items)
  $cart_empty ==> $cart_count == 0
  $cart_valid ==> $cart_count > 0

  # Derived
  $can_cancel_customer ==> $order_status in [PENDING, CLAIMED, READY_FOR_PICKUP]
  $can_claim ==> $order_status == PENDING
  $can_mark_ready ==> $order_status == CLAIMED
  $can_cancel_claim ==> $order_status in [CLAIMED, READY_FOR_PICKUP]
  $is_terminal ==> $order_status in [DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED]
  $total_display ==> formatMoney($order_total_minor, $order_currency)
}

# --- OrderItem (snapshot) ---
STRUCT OrderItem {
  $item_id: ID
  $product_id: ID
  $product_name: String
  $vendor_id: ID
  $vendor_name: String
  $size_category_id: ID
  $size_code: String
  $quantity: Integer
  $unit_price_minor: Integer
  $line_total_minor: Integer
}

# --- CartItem (pre-order, client-side) ---
STRUCT CartItem {
  $product_id!: ID
  $product_name: String
  $vendor_name: String
  $size_code: String
  $quantity!: Integer := 1
  $unit_price_minor: Integer
  $line_total_minor ==> $unit_price_minor * $quantity
}
