# components.status-badge.ssdl.md — Status Badge Component
#
# Reusable status badge for order, task, outlet, and entity states.

COMPONENT StatusBadge v1

META {
  feature: Core
  owner: Design System
  platform: all
  priority: P0
  status: ready
  last_updated: 2026-06-08
}

PURPOSE {
  A small coloured badge displaying an entity's current status. Used across order lists, task cards, outlet detail, and inventory views. Colour is derived from status value following standard conventions.
}

MODEL {
  $status_value!: String
  $status_label!: String
  $status_color: String ==> mapStatusColor($status_value)
}

SCOPE {
  in:
    - Order statuses: PENDING, CLAIMED, READY_FOR_PICKUP, OUT_FOR_DELIVERY, DELIVERED, CUSTOMER_CANCELLED, DELIVERY_FAILED
    - Task statuses: READY_FOR_PICKUP, ASSIGNED, PICKED_UP, DELIVERED, FAILED, CANCELLED
    - Outlet statuses: DRAFT, ACTIVE, SUSPENDED, CLOSED
    - Product/Vendor statuses: ACTIVE, INACTIVE
    - CashReceipt statuses: RECORDED, REPORTED, ACCEPTED
    - CashReport statuses: SUBMITTED, ACCEPTED
    - User status: ACTIVE, SUSPENDED, DELETED
}

BUSINESS_RULES {
  BR-BADGE-01: Color convention —
    green: DELIVERED, ACTIVE, ACCEPTED, COMPLETED
    amber: PENDING, ASSIGNED, SUBMITTED
    blue: CLAIMED, RECORDED
    teal: READY_FOR_PICKUP
    purple: OUT_FOR_DELIVERY, PICKED_UP
    red: DELIVERY_FAILED, FAILED, SUSPENDED, REVOKED
    gray: CUSTOMER_CANCELLED, CANCELLED, CLOSED, INACTIVE, DELETED, SUPERSEDED, DRAFT
}

UI {
  #status_badge: Badge {
    text: $status_label
    size: xxs
    pad: xxs
    color: $status_color
  }
}
