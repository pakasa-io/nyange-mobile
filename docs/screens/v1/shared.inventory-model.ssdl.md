# shared.inventory-model.ssdl.md — Shared Inventory Model Fields
#
# Common model fields for inventory lots, movements, and adjustments.

SHARED_MODEL Inventory v1

META {
  feature: Inventory
  owner: Inventory Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

MODEL {
  # InventoryLot
  $lot_id: ID
  $lot_outlet_id: ID
  $lot_size_category_id: ID
  $lot_size_code: String
  $lot_vendor_id: ID
  $lot_vendor_name: String
  $lot_condition_state: Enum(FULL, EMPTY)
  $lot_quantity_on_hand: Integer := 0
  $lot_quantity_reserved: Integer := 0
  $lot_quantity_available ==> $lot_quantity_on_hand - $lot_quantity_reserved
  $lot_version: Integer

  # InventoryMovement
  $movement_id: ID
  $movement_outlet_id: ID
  $movement_size_code: String
  $movement_vendor_name: String
  $movement_condition_state: Enum(FULL, EMPTY)
  $movement_quantity_delta: Integer
  $movement_type: Enum(ADJUSTMENT, SALE_ISSUE_FULL, SALE_RETURN_EMPTY, RESERVATION_CONSUME_FULL, DELIVERY_RETURN_EMPTY, DELIVERY_FAILED_RETURN_FULL)
  $movement_source_module: String
  $movement_source_type: String
  $movement_source_id: ID
  $movement_actor_user_id?: ID
  $movement_created_at: DateTime

  # Stock Adjustment
  $adj_size_category_id?: ID
  $adj_vendor_id?: ID
  $adj_condition_state: Enum(FULL, EMPTY) := FULL
  $adj_quantity_delta?: Integer
  $adj_reason_code?: Enum(OPENING_BALANCE, RESTOCK, CORRECTION, DAMAGE_LOSS, FOUND)
  $adj_reason_note?: String
  $adj_is_positive: Boolean ==> $adj_quantity_delta > 0
  $adj_delta_valid_direction ==> (
    ($adj_reason_code in [OPENING_BALANCE, RESTOCK, FOUND] && $adj_is_positive) or
    ($adj_reason_code == DAMAGE_LOSS && !$adj_is_positive) or
    ($adj_reason_code == CORRECTION)
  )
  $adj_delta_nonzero ==> $adj_quantity_delta != 0
  $adj_form_valid ==> $adj_size_category_id.exists && $adj_vendor_id.exists && $adj_delta_nonzero && $adj_reason_code.exists && $adj_delta_valid_direction

  # Selectors
  $available_sizes: Array(SizeOption)
  $available_vendors: Array(VendorOption)
  $reason_codes: Array(ReasonCode)
}

STRUCT SizeOption {
  $id: ID
  $code: String
  $label: String
  $weight_kg: Integer
}

STRUCT VendorOption {
  $id: ID
  $name: String
}

STRUCT ReasonCode {
  $code: String
  $label: String
  $allowed_sign: Enum(positive, negative, either)
}

VALIDATION {
  VAL-INV-01: $adj_quantity_delta == null => "Quantity is required"
  VAL-INV-02: $adj_quantity_delta == 0 => "Quantity cannot be zero"
  VAL-INV-03: !$adj_delta_valid_direction => "This reason requires a $adj_reason_code.allowed_sign quantity"
  VAL-INV-04: !$adj_size_category_id.exists => "Size category is required"
  VAL-INV-05: !$adj_vendor_id.exists => "Vendor is required"
  VAL-INV-06: !$adj_reason_code.exists => "Reason is required"
}
