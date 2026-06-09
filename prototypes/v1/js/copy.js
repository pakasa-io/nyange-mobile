window.App = window.App || {};

window.App.COPY = {
  // Common
  common: {
    ok: "OK",
    cancel: "Cancel",
    confirm: "Confirm",
    retry: "Retry",
    save: "Save",
    delete: "Delete",
    close: "Close",
    back: "Back",
    next: "Next",
    done: "Done",
    loading: "Loading\u2026",
    copied: "Copied",
    search: "Search",
    no_results: "No results found",
    error: {
      generic: "Something went wrong. Please try again.",
      network: "No connection. Please try again when connected.",
      server: "Server error. Please try again later.",
      unauthorized: "Access denied. You do not have permission."
    },
    label: { required: "Required" }
  },

  // Auth
  auth: {
    phone: {
      title: "Welcome to Nyange",
      subtitle: "Enter your phone number to sign in",
      label: "Phone number",
      placeholder: "+254 712 345 678",
      send_otp: "Send Code",
      sending: "Sending code\u2026"
    },
    otp: {
      title: "Verify Phone",
      subtitle: "Enter the 6-digit code sent to",
      label: "Verification code",
      verify: "Verify",
      verifying: "Verifying\u2026",
      resend: "Resend Code",
      resend_cooldown: "Resend in {seconds}s"
    },
    error: {
      invalid_code: "Incorrect code. Please try again.",
      expired_code: "Code expired. Request a new one.",
      too_many_attempts: "Too many attempts. Please try again later.",
      user_not_active: "Your account is unavailable. Please contact support.",
      alias_conflict: "Phone number already associated with another account."
    }
  },

  // Home / Dashboard
  home: {
    greeting: "Hello, {name}",
    tile: {
      catalog: "Browse Products",
      my_orders: "My Orders",
      pending_pool: "Pending Orders",
      claimed_orders: "Claimed Orders",
      task_queue: "Task Queue",
      my_tasks: "My Tasks",
      inventory: "Inventory",
      cash: "Cash",
      reports: "Cash Reports",
      notifications: "Notifications",
      profile: "My Profile"
    }
  },

  // Orders
  orders: {
    pending_pool: { title: "Pending Orders", empty: "No pending orders right now.", claim: "Claim", delivery_area: "{locality}, {city}" },
    claimed: { title: "Claimed Orders", empty: "No claimed orders.", mark_ready: "Mark Ready", cancel_claim: "Cancel Claim", awaiting_pickup: "Awaiting Pickup" },
    my: { title: "My Orders", empty: "No orders yet. Start browsing to place your first order." },
    detail: {
      status: "Status", items: "Items", total: "Total", cod: "Cash on Delivery",
      delivery_address: "Delivery Address", order_no: "Order", cancel: "Cancel Order",
      cancel_confirmation: { title: "Cancel Order", message: "Are you sure? This cannot be undone." },
      cancelled: "This order has been cancelled.",
      not_cancellable: "Order is already out for delivery and cannot be cancelled."
    },
    confirmation: { title: "Order Placed!", message: "Your order {order_no} has been placed. You'll be notified when an outlet accepts it." }
  },

  // Cart / Checkout
  cart: { title: "Cart", empty: "Your cart is empty", item_count: "{count} items", remove: "Remove", quantity: "Qty", total: "Total" },
  checkout: {
    title: "Delivery Address", recipient_name: "Recipient Name", phone: "Recipient Phone",
    address_line1: "Address", address_line2: "Address (optional)", locality: "Neighborhood / Area",
    city: "City", region: "County / Region (optional)", country: "Country",
    instructions: "Delivery Instructions (optional)", note: "Order Note (optional)",
    review: { title: "Review Order" }, confirm: "Confirm Order", placing: "Placing order\u2026",
    error: { not_sellable: "Some items are no longer available. Please update your cart." }
  },

  // Delivery
  delivery: {
    queue: { title: "Ready for Pickup", empty: "No tasks available.", assign: "Assign to Me", pickup: "Pick Up" },
    my_tasks: { title: "My Tasks", empty: "No in-progress tasks." },
    task: {
      assign_title: "Assign Task", assign_message: "Assign this delivery to yourself?",
      pickup_confirm: "Confirm Pickup", pickup_message: "I confirm I have collected all cylinders for this order.",
      out_for_delivery: "Out for Delivery", complete: "Complete Delivery", fail: "Report Failure", reconcile: "Reconcile Empty Returns"
    },
    complete: {
      title: "Complete Delivery", cod_amount: "Amount to Collect", cash_ack: "I confirm I collected cash for this order",
      swap_title: "Returned Cylinders", returned_vendor: "Returned Brand", returned_quantity: "Returned",
      issued_info: "Issued: {vendor} {size} \u00d7 {qty}", timestamp: "Delivery Time (optional)",
      submit: "Confirm Delivery", success: "Delivery Complete"
    },
    failure: {
      title: "Report Delivery Failure", reason: "Select failure reason", reason_required: "Please select a reason",
      submit: "Confirm Failure", success: "Delivery Failure Reported",
      reasons: {
        customer_unavailable: "Customer Unavailable", customer_refused: "Customer Refused",
        address_inaccessible: "Address Inaccessible", safety_risk: "Safety Risk",
        vehicle_issue: "Vehicle or Agent Issue", other: "Other Operational"
      }
    },
    error: { agent_not_active: "Your delivery profile is not active.", outlet_not_active: "Outlet is not active.", reservation_inactive: "Order is no longer active." }
  },

  // Walk-In Sale
  sale: {
    title: "Walk-In Sale", new: "New Sale", product_select: "Select Product", quantity: "Quantity",
    cash_received: "Cash Received", cash_must_match: "Must equal sale total",
    swap_title: "Empty Cylinder Returns", submit: "Record Sale",
    confirmation: { title: "Sale Recorded", message: "Sale {sale_no} recorded successfully." },
    history: { title: "Sale History", empty: "No sales recorded yet." }
  },

  // Inventory
  inventory: {
    title: "Stock Levels", empty: "No inventory recorded yet.",
    on_hand: "On Hand", reserved: "Reserved", available: "Available", adjust: "Adjust Stock",
    movements: { title: "Movement History", empty: "No movements recorded." },
    adjust: {
      title: "Stock Adjustment", size: "Cylinder Size", vendor: "Vendor / Brand",
      condition: "Condition", condition_full: "Full", condition_empty: "Empty",
      delta: "Quantity Change", reason: "Reason", note: "Note (optional)",
      current_stock: "Current stock: {on_hand}", negative_warning: "Adjustment would result in negative stock",
      sign_hint: "This reason requires a {sign} quantity", submit: "Save Adjustment", success: "Stock adjusted successfully."
    }
  },

  // Cash
  cash: {
    receipts: { title: "Cash Receipts", empty: "No receipts." },
    ledger: { title: "Cash Ledger", empty: "No ledger entries." },
    report: {
      new: { title: "New Cash Report", select: "Select receipts to include", empty: "No receipts available.", selected_count: "{count} receipts selected", total: "Report Total", submit: "Submit Report", already_reported: "Receipts already reported. Please refresh." },
      submitted: { title: "Report Submitted", message: "Report {report_no} submitted. Hand over cash to your supervisor." },
      list: { title: "Cash Reports", empty: "No cash reports." },
      accept: { title: "Accept Cash Report", counted: "Counted Cash", submit: "Accept Report", success: "Report Accepted", variance: "Variance: {amount}", no_variance: "No variance" }
    },
    reconcile: { title: "Reconcile Empty Returns", message: "Confirm all returned empty cylinders have been counted and are back in stock.", success: "Empty returns reconciled." }
  },

  // Catalog
  catalog: {
    title: "Products", empty: "No products available.",
    detail: { price: "Price", vendor: "Brand", size: "Size", add_to_cart: "Add to Cart" },
    filter: { size: "Filter by Size", vendor: "Filter by Brand" }
  },

  // Notifications
  notifications: { title: "Notifications", empty: "No notifications yet.", mark_read: "Mark as read" },

  // Profile
  profile: {
    title: "My Profile", display_name: "Display Name", phone: "Phone Number",
    phone_verified: "Verified", status: "Account Status", edit: "Edit Profile",
    save: "Save Changes", sign_out: "Sign Out",
    version_conflict: "Profile updated by another session. Please refresh."
  },

  // Outlet
  outlet: {
    list: { title: "Outlets", empty: "No outlets." },
    detail: { code: "Outlet Code", name: "Name", phone: "Phone", address: "Address", city: "City", region: "Region", country: "Country", activate: "Activate", suspend: "Suspend", close: "Close Outlet", close_blocked: "Cannot close: outstanding obligations remain." },
    create: { title: "New Outlet", code: "Outlet Code", name: "Outlet Name", success: "Outlet created (DRAFT)." },
    error: { code_exists: "This outlet code already exists.", not_active: "Your outlet is not active.", closure_blocked: "Outstanding claims, tasks, or cash must be resolved before closing." }
  },

  // Admin - Catalog
  admin: {
    catalog: {
      vendors: { title: "Vendors", create: "New Vendor", edit: "Edit Vendor", name: "Vendor Name", status: "Status", empty: "No vendors." },
      products: { title: "Products", create: "New Product", edit: "Edit Product", sku: "SKU", name: "Product Name", vendor: "Vendor", size: "Size Category", price: "Initial Price", update_price: "Update Price", new_price: "New Price", empty: "No products." },
      error: { in_use: "Cannot inactivate: active products reference this vendor.", sku_exists: "A product with this SKU already exists.", not_sellable: "Product cannot be activated." }
    },
    user: {
      lookup: { title: "User Lookup", search: "Search by User ID", not_found: "User not found." },
      detail: { title: "User Detail", permissions: "Current Permissions", grant: "Grant Permission", no_permissions: "No active permissions." }
    },
    perm: {
      grants: { title: "Permission Grants", empty: "No grants configured yet.", revoke: "Revoke", revoke_confirm: "Revoke this permission grant? This cannot be undone." },
      grant: { title: "Grant Permission", principal: "Principal User ID", action: "Action", resource_type: "Resource Type", resource_id: "Resource ID", submit: "Grant", duplicate: "This permission is already granted." },
      effective: { title: "Effective Permissions", empty: "No effective permissions." }
    }
  }
};
