# shared.cash-model.ssdl.md — Shared Cash Model Fields
#
# Common model fields for cash receipts, reports, ledger entries, and walk-in sales.

SHARED_MODEL Cash v1

META {
  feature: Payments/Cash
  owner: Payments Team
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

MODEL {
  # CashReceipt
  $receipt_id: ID
  $receipt_no: String
  $receipt_source_type: Enum(WALKIN_SALE, ONLINE_COD)
  $receipt_source_id: ID
  $receipt_outlet_id: ID
  $receipt_collected_by_user_id: ID
  $receipt_payer_user_id?: ID
  $receipt_currency: String
  $receipt_amount_minor: Integer
  $receipt_status: Enum(RECORDED, REPORTED, ACCEPTED)
  $receipt_amount_display ==> formatMoney($receipt_amount_minor, $receipt_currency)

  # CashReport
  $report_id: ID
  $report_no: String
  $report_agent_user_id: ID
  $report_agent_name?: String
  $report_status: Enum(SUBMITTED, ACCEPTED)
  $report_currency: String
  $report_reported_total_minor: Integer
  $report_counted_cash_minor?: Integer
  $report_variance_reason_code?: Enum(CASH_OVER, CASH_SHORT)
  $report_accepted_by_user_id?: ID
  $report_receipt_ids: Array(ID)
  $report_receipts: Array(CashReceipt)
  $report_has_variance ==> $report_counted_cash_minor.exists && $report_counted_cash_minor != $report_reported_total_minor
  $report_variance_display ==> formatMoney($report_counted_cash_minor - $report_reported_total_minor, $report_currency)

  # Cash Report Submission
  $selected_receipt_ids: Array(ID)
  $selected_receipts_total_minor ==> server_derived from $selected_receipt_ids
  $num_selected: Integer ==> count($selected_receipt_ids)
  $can_submit_report ==> $num_selected >= 1 && $available_to_report
  $available_to_report: Boolean := true

  # Cash Report Acceptance
  $accept_counted_cash_minor?: Integer
  $accept_counted_valid ==> $accept_counted_cash_minor >= 0
  $can_accept_report ==> $report_status == SUBMITTED && $accept_counted_valid

  # CashLedgerEntry
  $ledger_entry_id: ID
  $ledger_owner_type: Enum(OUTLET, DELIVERY_AGENT, PLATFORM)
  $ledger_owner_id: ID
  $ledger_entry_type: Enum(WALKIN_CASH_IN, COD_CASH_IN, CASH_REPORT_AGENT_DEBIT, CASH_REPORT_OUTLET_CREDIT, CASH_OVER_SHORT)
  $ledger_currency: String
  $ledger_amount_delta_minor: Integer
  $ledger_source_type: Enum(WALKIN_SALE, ONLINE_COD, CASH_REPORT)
  $ledger_source_id: ID
  $ledger_cash_receipt_id?: ID
  $ledger_created_at: DateTime
  $ledger_amount_display ==> formatMoney($ledger_amount_delta_minor, $ledger_currency)

  # WalkInSale
  $sale_id: ID
  $sale_no: String
  $sale_outlet_id: ID
  $sale_sold_by_user_id: ID
  $sale_status: Enum(COMPLETED)
  $sale_currency: String
  $sale_cash_received_minor: Integer
  $sale_total_minor: Integer
  $sale_items: Array(SaleItem)
  $sale_swaps: Array(SwapLine)
  $sale_total_display ==> formatMoney($sale_total_minor, $sale_currency)
  $sale_cash_matches_total ==> $sale_cash_received_minor == $sale_total_minor
  $sale_form_valid ==> $sale_items.exists && count($sale_items) >= 1 && $sale_cash_matches_total
}

STRUCT CashReceipt {
  $id: ID
  $receipt_no: String
  $source_type: Enum(WALKIN_SALE, ONLINE_COD)
  $source_id: ID
  $amount_minor: Integer
  $status: Enum(RECORDED, REPORTED, ACCEPTED)
  $created_at: DateTime
  $order_no?: String
}

STRUCT SaleItem {
  $product_id!: ID
  $product_name: String
  $vendor_name: String
  $size_code: String
  $quantity!: Integer := 1
  $unit_price_minor: Integer
  $line_total_minor: Integer
}

STRUCT SwapLine {
  $product_id!: ID
  $issued_quantity!: Integer
  $returned_vendor_id?: ID
  $returned_quantity!: Integer
}
