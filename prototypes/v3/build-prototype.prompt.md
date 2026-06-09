# Nyange Mobile — V2 Interactive Prototype Build Prompt

You are a senior mobile UI/UX engineer. Build a self-contained, browser-rendered interactive prototype of the **Nyange** gas cylinder distribution mobile app from the SSDL screen specifications in `docs/screens/v2/`. No build step. Open in Chrome.

> **CRITICAL — source discipline:**
> - Read **only** files under `docs/screens/v2/`. Do NOT read any file under `docs/screens/v1/`, `prototypes/v1/`, or any other version directory.
> - Derive all screen structure, state, actions, copy, and navigation from the v2 SSDL files.
> - Write output to `prototypes/v3/` only.

---

## 1 — DOMAIN OVERVIEW

Nyange is a gas cylinder distribution platform. Customers place Cash-on-Delivery (COD) orders online. Outlet operators claim orders and prepare stock. Delivery agents pick up and deliver cylinders, collect cash, and return empties. Outlets also sell directly to walk-in customers. The MVP tracks cylinder counts by outlet × vendor × size × condition (FULL/EMPTY) — not individual serial numbers.

**Currency:** KES. Amounts stored in minor units (100 = KES 1.00). Display as "KES X.XX".

**Cylinder sizes (exactly 4, immutable):** 6KG, 12KG, 13KG, 20KG

---

## 2 — SSDL SOURCE FILES

Read every file in `docs/screens/v2/` before generating any output. The canonical list is:

**Shared definitions (read first):**
- `shared.models.ssdl.md` — reusable model fragments ($pagination, $outlet_status, $user_profile, etc.)
- `shared.navigation.ssdl.md` — tab stacks per actor role, auth flow, modal routes, back behavior
- `shared.layout.ssdl.md` — DefaultShell, AuthShell, TabShell layout definitions
- `shared.components.ssdl.md` — SkeletonList, EmptyState, ErrorBanner, StatusBadge, ConfirmationDialog, PrimaryButton
- `shared.copy-keys.ssdl.md` — all user-facing string keys and their English values

**Auth screens:**
- `screen.auth.phone-entry.ssdl.md`
- `screen.auth.otp-verify.ssdl.md`

**Home:**
- `screen.home.dashboard.ssdl.md`

**Catalog screens:**
- `screen.catalog.product-list.ssdl.md`
- `screen.catalog.product-detail.ssdl.md`

**Order screens:**
- `screen.orders.cart.ssdl.md`
- `screen.orders.checkout.ssdl.md`
- `screen.orders.confirmation.ssdl.md`
- `screen.orders.my-orders.ssdl.md`
- `screen.orders.customer-detail.ssdl.md`
- `screen.orders.pending-pool.ssdl.md`
- `screen.orders.pending-preview.ssdl.md`
- `screen.orders.claimed-list.ssdl.md`
- `screen.orders.claimed-detail.ssdl.md`

**Delivery screens:**
- `screen.delivery.my-tasks.ssdl.md`
- `screen.delivery.task-queue.ssdl.md`
- `screen.delivery.task-detail.ssdl.md`
- `screen.delivery.pickup-confirm.ssdl.md`
- `screen.delivery.complete.ssdl.md`
- `screen.delivery.failure.ssdl.md`

**Inventory screens:**
- `screen.inventory.stock-levels.ssdl.md`
- `screen.inventory.movement-history.ssdl.md`
- `screen.inventory.stock-adjustment.ssdl.md`

**Sales screens:**
- `screen.sales.walk-in.ssdl.md`
- `screen.sales.walk-in-confirmation.ssdl.md`
- `screen.sales.walk-in-history.ssdl.md`

**Cash screens:**
- `screen.cash.receipts-list.ssdl.md`
- `screen.cash.receipt-detail.ssdl.md`
- `screen.cash.ledger.ssdl.md`
- `screen.cash.reports-list.ssdl.md`
- `screen.cash.report-new.ssdl.md`
- `screen.cash.report-submitted.ssdl.md`
- `screen.cash.report-accept.ssdl.md`
- `screen.cash.reconcile-empties.ssdl.md`

**Notifications:**
- `screen.notifications.inbox.ssdl.md`
- `screen.notifications.detail.ssdl.md`

**Profile:**
- `screen.profile.my.ssdl.md`

**Admin screens:**
- `screen.admin.outlets-list.ssdl.md`
- `screen.admin.outlet-detail.ssdl.md`
- `screen.admin.outlet-edit.ssdl.md`
- `screen.admin.outlet-create.ssdl.md`
- `screen.admin.catalog-vendors.ssdl.md`
- `screen.admin.catalog-vendor-edit.ssdl.md`
- `screen.admin.catalog-products.ssdl.md`
- `screen.admin.catalog-product-edit.ssdl.md`
- `screen.admin.user-lookup.ssdl.md`
- `screen.admin.user-detail.ssdl.md`
- `screen.admin.permission-grants.ssdl.md`
- `screen.admin.effective-permissions.ssdl.md`
- `screen.admin.grant-permission.ssdl.md`

---

## 3 — TECH STACK

```html
<!-- DaisyUI + Tailwind CSS -->
<link href="https://cdn.jsdelivr.net/npm/daisyui@5" rel="stylesheet" type="text/css" />
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>

<!-- Mithril.js SPA framework -->
<script src="https://unpkg.com/mithril/mithril.min.js"></script>
```

**Constraints:**
- CDN-only dependencies — zero build step
- No React, Vue, Alpine, jQuery, or other frameworks
- All reactivity via Mithril `m.redraw()` and component state
- No TypeScript — vanilla JS only
- No bundler — plain `<script>` and `<script type="module">` tags

---

## 4 — FILE STRUCTURE

Output to `prototypes/v3/`. Split into logical files:

```
prototypes/v3/
├── index.html              # Entry point: CDN tags, phone shell markup, mounts app
├── css/
│   └── app.css             # Phone frame, status bar, nav chrome, custom tokens
├── js/
│   ├── app.js              # Root mount: m.mount(phoneShell, App)
│   ├── store.js            # Global state (session grants, cart, nav stack, mock data)
│   ├── router.js           # Screen registry, push/pop/replace, tab management
│   ├── mock-data.js        # All mock data constants (PRODUCTS, ORDERS, TASKS, etc.)
│   ├── components/
│   │   ├── DevPanel.js     # Role preset switcher (outside phone frame)
│   │   ├── PhoneFrame.js   # Shell chrome: status bar, home indicator
│   │   ├── BottomNav.js    # Permission-gated tab bar
│   │   ├── TopBar.js       # Screen app bar with back button
│   │   └── shared/
│   │       ├── StatusBadge.js
│   │       ├── EmptyState.js
│   │       ├── SkeletonList.js
│   │       ├── ErrorBanner.js
│   │       └── ConfirmDialog.js
│   └── screens/
│       ├── auth/
│       │   ├── PhoneEntry.js
│       │   └── OTPVerify.js
│       ├── home/
│       │   └── Dashboard.js
│       ├── catalog/
│       │   ├── ProductList.js
│       │   └── ProductDetail.js
│       ├── orders/
│       │   ├── Cart.js
│       │   ├── Checkout.js
│       │   ├── Confirmation.js
│       │   ├── MyOrders.js
│       │   ├── CustomerDetail.js
│       │   ├── PendingPool.js
│       │   ├── PendingPreview.js
│       │   ├── ClaimedList.js
│       │   └── ClaimedDetail.js
│       ├── delivery/
│       │   ├── MyTasks.js
│       │   ├── TaskQueue.js
│       │   ├── TaskDetail.js
│       │   ├── PickupConfirm.js
│       │   ├── DeliveryComplete.js
│       │   └── DeliveryFailure.js
│       ├── inventory/
│       │   ├── StockLevels.js
│       │   ├── MovementHistory.js
│       │   └── StockAdjustment.js
│       ├── sales/
│       │   ├── WalkIn.js
│       │   ├── WalkInConfirmation.js
│       │   └── WalkInHistory.js
│       ├── cash/
│       │   ├── ReceiptsList.js
│       │   ├── ReceiptDetail.js
│       │   ├── Ledger.js
│       │   ├── ReportsList.js
│       │   ├── ReportNew.js
│       │   ├── ReportSubmitted.js
│       │   ├── ReportAccept.js
│       │   └── ReconcileEmpties.js
│       ├── notifications/
│       │   ├── Inbox.js
│       │   └── NotificationDetail.js
│       ├── profile/
│       │   └── MyProfile.js
│       └── admin/
│           ├── OutletsList.js
│           ├── OutletDetail.js
│           ├── OutletEdit.js
│           ├── OutletCreate.js
│           ├── CatalogVendors.js
│           ├── CatalogVendorEdit.js
│           ├── CatalogProducts.js
│           ├── CatalogProductEdit.js
│           ├── UserLookup.js
│           ├── UserDetail.js
│           ├── PermissionGrants.js
│           ├── EffectivePermissions.js
│           └── GrantPermission.js
```

Use `<script src="...">` (not `type="module"`) for Mithril-based screen files so Mithril is available in global scope before components load. Load files in dependency order in `index.html`: mock-data → store → router → components → screens → app.

---

## 5 — VIEWPORT / PHONE FRAME

```css
/* Page background */
body { background: #111; display: flex; justify-content: center; align-items: flex-start; min-height: 100vh; padding: 32px 16px; }

/* Phone shell */
.phone-shell {
  position: relative;
  width: 390px;
  height: 844px;
  border-radius: 48px;
  background: #fff;
  overflow: hidden;
  box-shadow: 0 32px 80px rgba(0,0,0,.6), 0 0 0 2px #333;
}

/* Decorative status bar */
.status-bar {
  height: 44px;
  background: inherit;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

/* App viewport (scrollable content area) */
.app-viewport {
  position: absolute;
  inset: 44px 0 34px 0; /* below status bar, above home indicator */
  overflow: hidden;
}

/* Home indicator */
.home-indicator {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  width: 134px;
  height: 5px;
  background: #333;
  border-radius: 3px;
}
```

On viewports ≤ 430 px: shell fills edge-to-edge (responsive fallback for real devices).

---

## 6 — DESIGN SYSTEM — DaisyUI + Tailwind CSS

Use DaisyUI component classes with Tailwind CSS utilities throughout. Do not hand-write button, input, card, or badge CSS — use DaisyUI class names. Key mappings:

| SSDL concept | DaisyUI + Tailwind |
|---|---|
| PrimaryButton | `<button class="btn btn-primary">` |
| OutlinedButton | `<button class="btn btn-outline btn-primary">` |
| TextButton | `<button class="btn btn-ghost">` |
| TextField (outlined) | `<input class="input input-bordered">` or `<textarea class="textarea textarea-bordered">` |
| Card / Surface | `<div class="card bg-base-100 shadow-sm">` |
| StatusBadge | `<span class="badge badge-warning">` etc. (see color mapping below) |
| Tab bar (top) | `<div class="tabs">` with `<a class="tab">` |
| Bottom navigation | custom — use Tailwind flex utilities |
| Divider | `<div class="divider">` |
| Alert / ErrorBanner | `<div class="alert alert-error">` |
| Dialog | `<dialog class="modal">` |
| Skeleton loader | `<div class="skeleton h-4 w-full">` |
| Progress (spinner) | `<span class="loading loading-spinner">` |
| Icon | inline SVG (Heroicons recommended) or emoji |
| Avatar | `<div class="avatar"><div class="w-10 rounded-full"><img/></div></div>` |
| Checkbox | `<input type="checkbox" class="checkbox">` |
| Radio | `<input type="radio" class="radio">` inside `<div class="form-control">` |
| Select / Dropdown | `<select class="select select-bordered">` |
| Switch | `<input type="checkbox" class="toggle">` |

**Theming:** DaisyUI 5 uses `data-theme` attributes on `<html>` or any container. Set `data-theme="light"` for the app shell (mobile-friendly). Override CSS variables via `:root` for custom accent colors.

**Color tokens:** Use Tailwind CSS utility classes (`text-primary`, `bg-base-100`, `text-error`, `bg-success`, etc.) for DaisyUI theme-aware colors. The Tailwind `@tailwindcss/browser@4` CDN build includes DaisyUI 5's theme tokens.

**Typography:** Use Tailwind's built-in font stack (system-ui) — no external fonts needed. Apply DaisyUI's `prose` class for rich text blocks.

**Status badge color mapping:**

| Status | DaisyUI badge class |
|---|---|
| PENDING / SUBMITTED | `badge badge-warning` |
| CLAIMED / ASSIGNED / ACTIVE | `badge badge-primary` |
| READY_FOR_PICKUP / READY | `badge badge-success` |
| OUT_FOR_DELIVERY / PICKED_UP | `badge badge-info` |
| DELIVERED / ACCEPTED | `badge badge-success` |
| CANCELLED / REVOKED / FAILED | `badge badge-error` |
| DRAFT / SUSPENDED / INACTIVE | `badge badge-neutral` |

---

## 7 — MITHRIL COMPONENT CONVENTIONS

### Component shape

```js
// All screen components follow this shape
const ScreenName = {
  // Local state as plain object fields
  oninit(vnode) {
    this.items = []
    this.isLoading = false
    this.error = null
    // Call load function
    this.load()
  },

  load() {
    this.isLoading = true
    m.redraw()
    // Simulate async with setTimeout
    setTimeout(() => {
      this.items = MockData.someList()
      this.isLoading = false
      m.redraw()
    }, 400)
  },

  view(vnode) {
    return m('.screen', [
      m(TopBar, { title: 'Screen Title', onBack: () => Router.pop() }),
      this.isLoading
        ? m(SkeletonList)
        : m('.screen-body', this.items.map(item => m(ItemRow, { item })))
    ])
  }
}
```

### Navigation (Router)

```js
// js/router.js
const Router = {
  stack: [],          // [{ id, params, component }]
  activeTab: null,    // current tab id

  push(id, params = {}) { /* append to stack, trigger m.redraw() */ },
  pop()               { /* remove last */ },
  replace(id, params) { /* replace top — no back */ },
  setTab(tabId)       { /* clear stack to tab root */ },

  current()           { return this.stack[this.stack.length - 1] },
}
```

Screen transitions: CSS `transform: translateX(...)` transition (280ms ease-out) — push slides in from right, pop slides out to right.

### Store (global state)

```js
// js/store.js
const Store = {
  session: {
    userId: 'USER-001',
    displayName: 'Demo User',
    phone: '+254712345678',
    outletId: 'OUTLET-001',
    grants: [],
  },
  cart: [],
  notificationCount: 3,

  has(action) { return this.session.grants.includes(action) },

  setPreset(name) {
    this.session.grants = GRANT_PRESETS[name]
    Router.replace('home', {})
    m.redraw()
  },
}
```

---

## 8 — PERMISSION-BASED NAVIGATION

**No role field exists in this system.** Capability is entirely derived from Cedar permission grants. Simulate with `Store.session.grants` (array of action strings).

### Grant presets

```js
const GRANT_PRESETS = {
  customer:     ['orders.create', 'notifications.read', 'notifications.mark_read', 'identity.me.read'],
  operator:     ['orders.pool.read','orders.claim','orders.mark_ready','orders.claim.cancel',
                 'inventory.read','inventory.adjust','inventory.movement.read',
                 'cash.walkin_sale.create','cash.receipt.read','cash.ledger.read','notifications.read'],
  delivery:     ['fulfillment.ready.read','fulfillment.task.assign','fulfillment.task.pickup',
                 'fulfillment.task.deliver','fulfillment.task.fail','fulfillment.task.read',
                 'cash.report.submit','notifications.read'],
  cash_super:   ['cash.report.accept','cash.receipt.read','cash.ledger.read',
                 'fulfillment.custody.reconcile','notifications.read'],
  catalog_admin:['catalog.vendor.create','catalog.vendor.update','catalog.product.create',
                 'catalog.product.update','catalog.price.update','notifications.read'],
  outlet_admin: ['outlets.create','outlets.update','outlets.activate','outlets.suspend',
                 'outlets.close','outlets.read','notifications.read'],
  perm_admin:   ['identity.permission.grant','identity.permission.revoke',
                 'identity.permission.read','identity.user.read','notifications.read'],
}
```

### Tab visibility rules

| Tab | Label | Icon | Shown when |
|---|---|---|---|
| `catalog` | Shop | shopping-cart | always |
| `my-orders` | My Orders | box | `orders.create` |
| `pending-pool` | Orders | clipboard | `orders.pool.read` |
| `claimed-orders` | Claimed | check-circle | `orders.mark_ready` |
| `task-queue` | Tasks | truck | `fulfillment.ready.read` |
| `inventory` | Inventory | chart-bar | `inventory.read` |
| `cash` | Cash | banknotes | any of `cash.walkin_sale.create`, `cash.report.submit`, `cash.report.accept` |
| `admin` | Admin | cog-6-tooth | any of `outlets.create`, `catalog.vendor.create`, `identity.permission.grant` |
| `notifications` | Alerts | bell | `notifications.read` (badge = `Store.notificationCount`) |
| `profile` | Profile | user | always |

**Rules:**
- Never show a tab the session is not entitled to — remove from DOM entirely.
- Max 5 tabs visible at once. Prioritise the bundle that matches the session's grant majority. Never mix customer and staff tabs in the same bottom nav.
- Switching presets immediately recalculates visible tabs and navigates to that bundle's home screen.

---

## 9 — AUTH FLOW

```
PhoneEntry → OTPVerify → HomeDashboard (replace_stack)
```

On prototype load with no grants: show `PhoneEntry`. After "login", jump to `HomeDashboard` and compute tabs from grants.

In PhoneEntry, accept any phone in E.164 format. In OTPVerify, accept any 6-digit code. Both screens use the `AuthShell` layout from `shared.layout.ssdl.md`.

---

## 10 — MOCK DATA

Use realistic Kenyan data throughout — never lorem ipsum.

```js
// js/mock-data.js

const PRODUCTS = [
  { id:'PRD-001', sku:'TOT-6KG',  name:'Total Energies 6KG',  vendor:'Total Energies', size:'6KG',  price_minor:85000,  status:'ACTIVE'   },
  { id:'PRD-002', sku:'TOT-12KG', name:'Total Energies 12KG', vendor:'Total Energies', size:'12KG', price_minor:160000, status:'ACTIVE'   },
  { id:'PRD-003', sku:'AFG-12KG', name:'AfriGas 12KG',        vendor:'AfriGas',        size:'12KG', price_minor:155000, status:'ACTIVE'   },
  { id:'PRD-004', sku:'KEN-13KG', name:'Kenol 13KG',          vendor:'Kenol',          size:'13KG', price_minor:175000, status:'ACTIVE'   },
  { id:'PRD-005', sku:'PRO-20KG', name:'ProGas 20KG',         vendor:'ProGas',         size:'20KG', price_minor:320000, status:'ACTIVE'   },
  { id:'PRD-006', sku:'AFG-6KG',  name:'AfriGas 6KG',         vendor:'AfriGas',        size:'6KG',  price_minor:82000,  status:'INACTIVE' },
]

const VENDORS = [
  { id:'VND-001', name:'Total Energies', contact_email:'ke@totalenergies.com', status:'ACTIVE' },
  { id:'VND-002', name:'AfriGas',        contact_email:'info@afrigas.co.ke',   status:'ACTIVE' },
  { id:'VND-003', name:'Kenol',          contact_email:'trade@kenol.co.ke',    status:'ACTIVE' },
  { id:'VND-004', name:'ProGas',         contact_email:'sales@progas.co.ke',   status:'ACTIVE' },
  { id:'VND-005', name:'OrmaGas',        contact_email:'info@ormagas.co.ke',   status:'INACTIVE' },
]

const OUTLETS = [
  { id:'OUTLET-001', name:'Westlands Depot',    region:'Nairobi',  status:'ACTIVE'    },
  { id:'OUTLET-002', name:'Kilimani Branch',    region:'Nairobi',  status:'ACTIVE'    },
  { id:'OUTLET-003', name:'Mombasa Road Store', region:'Nairobi',  status:'SUSPENDED' },
]

const ORDERS = [
  { id:'ORD-1001', customer_name:'Amina Ochieng',   phone:'+254711001001', status:'PENDING',  items:[{product_id:'PRD-001',qty:2}], total_minor:170000, address:'Westlands, Nairobi', created_at:'2026-06-08T08:15:00Z' },
  { id:'ORD-1002', customer_name:'James Kariuki',   phone:'+254722002002', status:'CLAIMED',  items:[{product_id:'PRD-002',qty:1}], total_minor:160000, address:'Kilimani, Nairobi',  created_at:'2026-06-08T09:00:00Z' },
  { id:'ORD-1003', customer_name:'Fatuma Hassan',   phone:'+254733003003', status:'READY_FOR_PICKUP', items:[{product_id:'PRD-003',qty:3}], total_minor:465000, address:'Parklands, Nairobi', created_at:'2026-06-08T07:30:00Z' },
  { id:'ORD-1004', customer_name:'Peter Mutua',     phone:'+254744004004', status:'DELIVERED', items:[{product_id:'PRD-004',qty:1}], total_minor:175000, address:'South B, Nairobi',   created_at:'2026-06-07T14:00:00Z' },
]

const TASKS = [
  { id:'TASK-001', order_id:'ORD-1003', customer_name:'Fatuma Hassan', address:'Parklands, Nairobi', phone:'+254733003003', status:'READY_FOR_PICKUP', assigned_agent_id:'USER-002', items:[{name:'AfriGas 12KG', qty:3}], cash_to_collect_minor:465000, empties_to_return:2, created_at:'2026-06-08T07:30:00Z' },
  { id:'TASK-002', order_id:'ORD-1005', customer_name:'Grace Wanjiru', address:'Karen, Nairobi',     phone:'+254755005005', status:'ASSIGNED',          assigned_agent_id:'USER-002', items:[{name:'ProGas 20KG', qty:1}],  cash_to_collect_minor:320000, empties_to_return:1, created_at:'2026-06-08T10:00:00Z' },
]

const INVENTORY = [
  { outlet_id:'OUTLET-001', vendor:'Total Energies', size:'6KG',  full:24, empty:8  },
  { outlet_id:'OUTLET-001', vendor:'Total Energies', size:'12KG', full:12, empty:4  },
  { outlet_id:'OUTLET-001', vendor:'AfriGas',        size:'12KG', full:18, empty:6  },
  { outlet_id:'OUTLET-001', vendor:'Kenol',          size:'13KG', full:6,  empty:2  },
  { outlet_id:'OUTLET-001', vendor:'ProGas',         size:'20KG', full:4,  empty:1  },
]

const CASH_REPORTS = [
  { id:'RPT-001', agent_id:'USER-002', agent_name:'David Kamau', outlet_id:'OUTLET-001', amount_minor:935000, status:'SUBMITTED', submitted_at:'2026-06-07T18:00:00Z', accepted_at:null, notes:'End of day report' },
  { id:'RPT-002', agent_id:'USER-002', agent_name:'David Kamau', outlet_id:'OUTLET-001', amount_minor:480000, status:'ACCEPTED',  submitted_at:'2026-06-06T17:30:00Z', accepted_at:'2026-06-06T19:00:00Z', notes:'' },
]

const CASH_RECEIPTS = [
  { id:'RCP-001', type:'ORDER_COLLECTION', order_id:'ORD-1004', amount_minor:175000, collected_by:'USER-002', outlet_id:'OUTLET-001', created_at:'2026-06-07T14:30:00Z' },
  { id:'RCP-002', type:'WALKIN_SALE',      order_id:null,        amount_minor:85000,  collected_by:'USER-003', outlet_id:'OUTLET-001', created_at:'2026-06-07T11:00:00Z' },
]

const NOTIFICATIONS = [
  { id:'NOTIF-001', type:'ORDER_STATUS', title:'Order Ready for Pickup', body:'ORD-1003 is ready. 3× AfriGas 12KG awaiting collection.', read:false, created_at:'2026-06-08T09:45:00Z' },
  { id:'NOTIF-002', type:'CASH_REPORT',  title:'Cash Report Accepted',   body:'Your report RPT-002 of KES 4,800.00 was accepted.',         read:false, created_at:'2026-06-06T19:05:00Z' },
  { id:'NOTIF-003', type:'SYSTEM',       title:'App Updated',            body:'Nyange v2.0 is live. New cash reconciliation features.',    read:true,  created_at:'2026-06-05T08:00:00Z' },
]

const USERS = [
  { id:'USER-001', display_name:'Amina Ochieng',  phone:'+254711001001', status:'ACTIVE' },
  { id:'USER-002', display_name:'David Kamau',    phone:'+254722002002', status:'ACTIVE' },
  { id:'USER-003', display_name:'Grace Wanjiru',  phone:'+254755005005', status:'ACTIVE' },
  { id:'USER-004', display_name:'James Kariuki',  phone:'+254733004004', status:'INACTIVE' },
]
```

---

## 11 — SSDL STATE MACHINE CONVENTIONS

Map SSDL lifecycle states to Mithril component state:

| SSDL state | Mithril equivalent |
|---|---|
| `@loading` | `this.isLoading = true` → show `<span class="loading loading-spinner">` or `SkeletonList` |
| `@loaded` | `this.isLoading = false`, data populated |
| `@error` | `this.error = msg` → show `<div class="alert alert-error">` |
| `@empty` | `items.length === 0` → show `EmptyState` component |
| SSDL `$computed ==>` | Mithril getter: `get canSubmit() { return ... }` or plain function |
| SSDL `ACTIONS { fn() }` | Plain component method called from `onclick:` |
| SSDL `navigate_to(Screen, params)` | `Router.push('screen-id', params)` |
| SSDL `replace_stack` | `Router.replace('screen-id', params)` |
| SSDL `modal` | Rendered inline with CSS absolute overlay, or `<dialog class="modal">` |

For async actions: simulate API latency with `setTimeout(fn, 300–600)`. Calls always succeed (happy path first). A `[Fail]` dev button on relevant screens can trigger the error state for testing.

---

## 12 — SCREEN IMPLEMENTATION REQUIREMENTS

Implement every screen from the SSDL files. For each screen:

1. **Header / TopBar** — match the screen's `ROUTE` and navigation context (back arrow when in a stack; no back on tab roots)
2. **State** — initialise all MODEL fields listed in the SSDL
3. **UI** — render the UI tree defined in the screen's UI block, using DaisyUI component classes
4. **Actions** — wire all ACTIONS to buttons/inputs
5. **Navigation** — implement all EXIT transitions exactly as specified in the SSDL
6. **Loading / error / empty states** — implement all three for every list screen

Modals (claim preview, confirm dialog, delivery failure reason picker, etc.) use `<dialog class="modal">` with `open` attribute toggled by Mithril state.

---

## 13 — DEV PANEL (prototype scaffolding only)

A floating `⚙ Dev` button fixed to the bottom-right corner of the viewport (outside the phone frame). Clicking opens a panel (use `<dialog class="modal">` or a fixed sidebar) with:

1. **Session Presets** — tap to instantly load grant set and navigate to that role's home:
   - 🛒 Customer
   - 📋 Outlet Operator
   - 🚚 Delivery Agent
   - 💼 Cash Supervisor
   - 📦 Catalog Admin
   - 🏢 Outlet Admin
   - 🔑 Permission Admin

2. **Individual grant toggles** — `<input type="checkbox" class="checkbox">` for every grant string in `GRANT_PRESETS`, grouped by domain prefix.

3. **Reset** button → `Store.session.grants = []`, navigate to PhoneEntry.

Label: "🧪 Prototype Dev Mode — not visible in production."

Switching presets immediately recalculates visible tabs and navigates to that role's primary tab.

---

## 14 — COPY KEYS

Read `shared.copy-keys.ssdl.md` and use the English values for all user-facing strings. Do not hard-code arbitrary strings — pull from the SSDL copy key definitions.

---

## 15 — OUTPUT QUALITY CHECKLIST

Before finishing, verify:

- [ ] All 55+ screens are implemented and reachable via navigation
- [ ] Bottom nav correctly shows/hides tabs per grant
- [ ] Dev panel presets all work and nav resets correctly
- [ ] Every list screen has loading (skeleton), empty, and error states
- [ ] Every form validates inputs before enabling submit (per SSDL MODEL computed fields)
- [ ] Modals use `<dialog class="modal">`, not custom CSS overlays
- [ ] No `lorem ipsum` text anywhere — all data from MOCK DATA section or SSDL copy keys
- [ ] No references to `docs/screens/v1/` or `prototypes/v1/` files
- [ ] Currency always displayed as "KES X.XX" (from minor units)
- [ ] Screen transitions animate (push/pop slide)
- [ ] Phone frame renders correctly in Chrome at 100% zoom
- [ ] `index.html` opens without a server (file:// protocol works)