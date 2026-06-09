# Build Prompt: Nyange Mobile Prototype v1

## Task
Build a fully functional web-based mobile prototype from the SSDL (Screen Specification Definition Language) files in `docs/screens/v1/`. Output a single self-contained HTML file to `prototypes/v1/index.html`.

## Tech Stack
- `<link rel="stylesheet" href="https://ka-f.webawesome.com/webawesome@3.8.0/styles/webawesome.css" />` for UI components/styling
- `<script type="module" src="https://ka-f.webawesome.com/webawesome@3.8.0/webawesome.loader.js"></script>` for WebAwesome custom elements
- `<script src="https://unpkg.com/mithril/mithril.min.js"></script>` for SPA framework (routing, state, rendering, lifecycle)

## Design Constraints
- The prototype must mimic a **mobile device**:
  - Viewport constrained to **375px × 812px** (iPhone X dimensions), centered on screen with a subtle phone-frame border
  - Rounded corners on the viewport
  - Use `--wa-font-family` and CSS custom properties from WebAwesome for theming
  - Color scheme: use WebAwesome's default tokens; primary accent `#0052CC` (blue), background white, surface card white with subtle shadow
  - Font sizes should be mobile-appropriate (use WebAwesome's built-in sizing scale)
  - Touch targets >= 44px
  - Bottom tab bar at the bottom of the viewport, icons + labels
  - Page transitions: simple slide-left on push navigation

## Architecture
Build as a **multi-file Mithril.js SPA** loaded via `<script>` tags (no bundler, no build step):
- `m.route` for client-side routing
- `m.request` stubbed with `localStorage`-backed mock data
- All screens as Mithril route components
- Shared components rendered as reusable functions returning `m()` vnodes
- State managed per-screen via closures; app-level state in a shared module
- All copy strings in a `COPY` dictionary derived from `shared.copy-keys.ssdl.md`
- Each file attaches its exports to `window.App` (a shared namespace) so modules can reference each other without an import system

## Source Files (62 files in `docs/screens/v1/`)

### Layouts (2)
- `layout.default.ssdl.md` — DefaultMobileLayout: SafeArea > Scroll > Content (#header, #body) > Footer > Overlay
- `layout.tab-shell.ssdl.md` — TabShell: bottom tab bar with role-based tab visibility, navigates between main sections

### Components (6)
- `components.primary-btn.ssdl.md` — PrimaryBtn: full-width button with enabled/disabled/loading states
- `components.error-banner.ssdl.md` — ErrorBanner: inline error message with dismiss and retry
- `components.empty-state.ssdl.md` — EmptyState: illustration, title, subtitle, optional action button
- `components.skeleton-loader.ssdl.md` — SkeletonLoader: shimmer loading placeholders
- `components.confirmation-dialog.ssdl.md`
- `components.status-badge.ssdl.md`

### Shared Models (5)
- `shared.copy-keys.ssdl.md` — All user-facing strings organized by domain (common, auth, home, orders, cart/checkout, delivery, sale, inventory, cash, catalog, notifications, profile, outlet, admin)
- `shared.auth-model.ssdl.md` — Phone, OTP, auth state fields
- `shared.order-model.ssdl.md` — Order, OrderItem, CartItem structures, status enums
- `shared.cash-model.ssdl.md`
- `shared.delivery-model.ssdl.md`
- `shared.inventory-model.ssdl.md`

### Screens (49)
- **Auth**: `screen.auth.phone-entry.ssdl.md`, `screen.auth.otp-verify.ssdl.md`
- **Home**: `screen.home.dashboard.ssdl.md`
- **Catalog**: `screen.catalog.product-list.ssdl.md`, `screen.catalog.product-detail.ssdl.md`
- **Orders**: `screen.orders.cart.ssdl.md`, `screen.orders.checkout.ssdl.md`, `screen.orders.confirmation.ssdl.md`, `screen.orders.my-orders.ssdl.md`, `screen.orders.customer-detail.ssdl.md`, `screen.orders.pending-pool.ssdl.md`, `screen.orders.pending-preview.ssdl.md`, `screen.orders.claimed-list.ssdl.md`, `screen.orders.claimed-detail.ssdl.md`
- **Delivery**: `screen.delivery.task-queue.ssdl.md`, `screen.delivery.my-tasks.ssdl.md`, `screen.delivery.task-detail.ssdl.md`, `screen.delivery.pickup-confirm.ssdl.md`, `screen.delivery.complete.ssdl.md`, `screen.delivery.failure.ssdl.md`
- **Sales**: `screen.sales.walk-in.ssdl.md`, `screen.sales.walk-in-confirmation.ssdl.md`, `screen.sales.walk-in-history.ssdl.md`
- **Inventory**: `screen.inventory.stock-levels.ssdl.md`, `screen.inventory.stock-adjustment.ssdl.md`, `screen.inventory.movement-history.ssdl.md`
- **Cash**: `screen.cash.receipt-detail.ssdl.md`, `screen.cash.ledger.ssdl.md`, `screen.cash.reports-list.ssdl.md`, `screen.cash.report-new.ssdl.md`, `screen.cash.report-submitted.ssdl.md`, `screen.cash.report-accept.ssdl.md`, `screen.cash.reconcile-empties.ssdl.md`
- **Notifications**: `screen.notifications.inbox.ssdl.md`, `screen.notifications.detail.ssdl.md`
- **Profile**: `screen.profile.my.ssdl.md`
- **Admin**: `screen.admin.outlets-list.ssdl.md`, `screen.admin.outlet-create.ssdl.md`, `screen.admin.outlet-detail.ssdl.md`, `screen.admin.catalog-vendors.ssdl.md`, `screen.admin.catalog-vendor-edit.ssdl.md`, `screen.admin.catalog-products.ssdl.md`, `screen.admin.catalog-product-edit.ssdl.md`, `screen.admin.user-lookup.ssdl.md`, `screen.admin.user-detail.ssdl.md`, `screen.admin.permission-grants.ssdl.md`, `screen.admin.grant-permission.ssdl.md`, `screen.admin.effective-permissions.ssdl.md`

## SSDL Format Reference

Each SSDL file defines a SCREEN, LAYOUT, COMPONENT, or SHARED_MODEL. Key sections:

- **META**: metadata (feature, owner, priority, status)
- **PURPOSE**: description of what this screen does
- **SCOPE**: what's in/out of scope
- **ROUTE**: `path`, `type` (screen/fullscreen), `auth` (required/not_required), `params`
- **uses**: references to layouts, components, shared models, copy keys
- **MODEL**: field declarations with types, defaults, and computed fields (`==>`)
- **STRUCT**: nested data structures
- **DATA**: data sources (remote/local/mixed) with read/write operations
- **UI**: tree-based widget hierarchy. Each widget has:
  - `#id: WidgetType { ... children { ... } }`
  - Positioning: `pos: top|below(#ref)|parent.center|sticky(bottom.safe)`
  - Sizing: `w:fill|screen|hug h:fill|screen|hug|lg|md|sm`  
  - `visible_when: condition`
  - `enabled_when: condition`
  - `loading_when: condition`
  - `on_tap: action()|nav ScreenName`
  - `bind: $variable`
  - `repeat_for: $array as $item`
- **STATES**: named UI states with triggers, visible/hidden elements, allowed actions
- **STATE_TRANSITIONS**: state machine transitions
- **VALIDATION**: field validation rules
- **BUSINESS_RULES**: BR-XX numbered rules
- **ACTIONS**: imperative logic (load data, handle responses, mutate state, navigate)
- **FLOW**: event handlers binding widget events to actions
- **API**: endpoint definitions (method, path, request/response shapes, error codes)
- **NAVIGATION**: route mappings and params
- **ANALYTICS**: analytics events
- **A11Y**: accessibility specs
- **ERRORS**: error conditions and recovery
- **ACCEPTANCE**: BDD acceptance criteria (Given/When/Then)

### Widget Types
`SafeArea`, `Scroll`, `VStack`, `HStack`, `Grid`, `Card`, `Container`, `Footer`, `Banner`, `Overlay`, `Txt`, `Btn`, `IconBtn`, `Icon`, `Img`, `Input`, `TextArea`, `Select`, `Badge`, `Divider`, `Skeleton`, `Spinner`, `Link`

### Key SSDL Conventions
- `$variable` = reactive state field  
- `$variable?` = optional field
- `$variable!` = required field
- `$variable := value` = assignment
- `$variable ==> expression` = computed/derived field
- `copy.section.key` = copy key lookup
- `$variable.exists` = null check
- `pos: below(#ref, spacing)` = layout below another widget
- `in: #container` = placed inside a named container
- `pad: lg|md|sm|xl|xxs` = padding scale
- `gap: sm|md|lg|xs` = spacing between children
- `align: start|center|end|stretch` and `main:start|space_between|center cross:center`

## Implementation Requirements

### 1. Route Table
Build a complete `m.route` mapping from all ROUTE + NAVIGATION sections:

| Route | Screen | Auth |
|---|---|---|
| `/login` | PhoneEntry | no |
| `/verify-otp` | OTPVerification | no |
| `/home` | HomeDashboard | yes |
| `/catalog` | CatalogProductList | yes |
| `/catalog/:product_id` | ProductDetail | yes |
| `/cart` | Cart | yes |
| `/checkout` | Checkout | yes |
| `/orders/:order_id/confirmed` | OrderConfirmation | yes |
| `/orders/my` | MyOrders | yes |
| `/orders/:order_id` | CustomerOrderDetail (customer) / ClaimedOrderDetail (operator) | yes |
| `/orders/pool` | PendingPool | yes |
| `/orders/pool/:order_id` | PendingPreview | yes |
| `/orders/claimed` | ClaimedList | yes |
| `/orders/claimed/:order_id` | ClaimedDetail | yes |
| `/delivery/queue` | TaskQueue | yes |
| `/delivery/my-tasks` | MyTasks | yes |
| `/delivery/tasks/:task_id` | TaskDetail | yes |
| `/delivery/tasks/:task_id/pickup` | PickupConfirm | yes |
| `/delivery/tasks/:task_id/complete` | DeliveryComplete | yes |
| `/delivery/tasks/:task_id/failure` | DeliveryFailure | yes |
| `/sales/walk-in` | WalkInSale | yes |
| `/sales/walk-in/:sale_id/confirmed` | WalkInConfirmation | yes |
| `/sales/history` | WalkInHistory | yes |
| `/inventory` | StockLevels | yes |
| `/inventory/adjust` | StockAdjustment | yes |
| `/inventory/movements` | MovementHistory | yes |
| `/cash/receipts` | CashReceiptDetail (list) / CashLedger | yes |
| `/cash/ledger` | CashLedger | yes |
| `/cash/reports` | CashReportsList | yes |
| `/cash/reports/new` | CashReportNew | yes |
| `/cash/reports/:report_id/submitted` | CashReportSubmitted | yes |
| `/cash/reports/:report_id/accept` | CashReportAccept | yes |
| `/cash/reconcile-empties` | ReconcileEmpties | yes |
| `/notifications` | NotificationsInbox | yes |
| `/notifications/:notif_id` | NotificationDetail | yes |
| `/profile` | MyProfile | yes |
| `/outlets` | OutletList | yes |
| `/outlets/create` | OutletCreate | yes |
| `/outlets/:outlet_id` | OutletDetail | yes |
| `/admin/catalog/vendors` | CatalogVendors | yes |
| `/admin/catalog/vendors/:vendor_id/edit` | CatalogVendorEdit | yes |
| `/admin/catalog/products` | CatalogProducts (admin) | yes |
| `/admin/catalog/products/:product_id/edit` | CatalogProductEdit | yes |
| `/admin/users` | UserLookup | yes |
| `/admin/users/:user_id` | UserDetail | yes |
| `/admin/permissions` | PermissionGrants | yes |
| `/admin/permissions/grant` | GrantPermission | yes |
| `/admin/permissions/effective` | EffectivePermissions | yes |

### 2. Auth Guard
- If `auth: required` and no `auth_token` in localStorage, redirect to `/login`
- On successful OTP verify, store mock `auth_token` and redirect to `/home`
- On sign out, clear token and redirect to `/login`

### 3. Layout System
- `layout.default`: renders a scrollable container with `#header` and `#body` slots. Screens using `uses: layout.default` render their content into these slots.
- `layout.tab-shell`: renders a bottom tab bar. Visible tabs depend on user permissions (stored in mock data). Active tab highlighted.

### 4. Mock Data & API Stubs
Since there's no backend, build a comprehensive mock data layer:
- Use `localStorage` to persist state between page loads (cart, auth token, user profile)
- Seed realistic mock data on first load:
  - **Products**: 20+ LPG cylinder products (names like "ProGas 6KG", "TotalGas 12KG", "K-Gas 13KG", "Afrigas 20KG") across 4-5 vendors, with Kenyan Shilling prices (e.g., 1200 KES for 6KG)
  - **User profile**: display name, phone, status
  - **Orders**: sample pending, claimed, in-progress orders
  - **Notifications**: sample read/unread notifications
  - **Inventory**: stock levels per outlet
  - **Outlets**: 3-5 outlets with names, codes, addresses in Nairobi
- All `await API.call()` in actions should resolve after a simulated delay (300-800ms random) to show loading states
- Stub responses should match the shapes defined in API > success sections

### 5. State Management
Each screen component manages its own state via closure variables. Follow the SSDL MODEL sections exactly:
- Initialize fields with declared defaults
- Implement computed fields as getter functions
- Validate on input change (debounced recomputation)
- Follow STATE_TRANSITIONS for state machine logic

### 6. UI Widget Mapping (SSDL → HTML/WebAwesome)

| SSDL Widget | HTML / WebAwesome Element |
|---|---|
| `SafeArea` | `<div>` with safe-area padding |
| `Scroll` | `<div>` with `overflow-y: auto; -webkit-overflow-scrolling: touch` |
| `VStack` | `<div>` with `display: flex; flex-direction: column` |
| `HStack` | `<div>` with `display: flex; flex-direction: row` |
| `Grid` | `<div>` with CSS grid, 2 columns |
| `Card` | `<wa-card>` |
| `Container` | `<div>` |
| `Footer` | `<div>` with `position: sticky; bottom: 0` |
| `Banner` | `<wa-alert variant="warning">` or custom banner `<div>` |
| `Overlay` | `<div>` with fixed positioning, semi-transparent background |
| `Txt` | `<p>` or `<span>` with appropriate font size class |
| `Btn` (primary, full-width) | `<wa-button variant="primary" block>` |
| `Btn` (loading) | `<wa-button loading>` |
| `Btn` (disabled) | `<wa-button disabled>` |
| `IconBtn` | `<wa-icon-button>` |
| `Icon` | `<wa-icon>` |
| `Img` | `<img>` or inline SVG placeholder |
| `Input` | `<wa-input>` |
| `TextArea` | `<wa-textarea>` |
| `Select` | `<wa-select>` |
| `Badge` | `<wa-badge>` |
| `Divider` | `<wa-divider>` |
| `Skeleton` | `<wa-skeleton>` |
| `Spinner` | `<wa-spinner>` |
| `Link` | `<a>` or `<wa-button variant="text">` |

### 7. Navigation
- Tab bar: `<wa-tab-group>` at the bottom of the viewport
- Page transitions: `m.route.set()` with slide animation (CSS transform)
- Back button: `history.back()` equivalent via `m.route.set(previousRoute)`
- Deep links: parse route params with `m.route.param()`

### 8. Copy String Dictionary
Implement the full COPY dictionary from `shared.copy-keys.ssdl.md`. Every user-facing string must use these keys. Format references like `copy.auth.phone.title` → `COPY.auth.phone.title`.

### 9. Permission-Based UI
Role visibility from `screen.home.dashboard.ssdl.md` MODEL section:
- `$is_customer` → can see catalog, my orders
- `$is_outlet_operator` → can see pending pool, claimed orders, inventory, cash
- `$is_delivery_agent` → can see task queue, my tasks, cash reports
- `$is_cash_supervisor` → can see cash, reports, accept reports
- `$is_catalog_admin` → can see manage catalog
- `$is_outlet_admin` → can see outlets management
- `$is_permission_admin` → can see user management, permissions

Include a **role switcher** (floating button or top menu) that lets the prototype user switch between roles at runtime to test all screens. When a role is selected, update the mock permissions and re-render the dashboard/tab bar.

### 10. File Structure & Build Order

Output the prototype as multiple files under `prototypes/v1/`. Each file is a plain `.js` or `.css` file with no imports/exports — modules communicate through a shared `window.App` namespace. Files must be created in dependency order (each subsequent file can assume prior files' modules are available on `window.App`).

```
prototypes/v1/
├── index.html                     # Entry point — loads all CSS/JS in correct order
├── css/
│   └── app.css                    # Mobile frame, theme, layout utilities, transitions
└── js/
    ├── copy.js                    # COPY string dictionary (~300 keys)
    ├── data.js                    # Mock data seeds, localStorage helpers, API stubs
    ├── state.js                   # App-level state: auth, permissions, role switcher
    ├── components.js              # Reusable UI components (6 components)
    ├── layouts.js                 # DefaultMobileLayout + TabShell layout
    ├── app.js                     # Route table, auth guard, m.route(), m.mount()
    ├── screens-auth.js            # PhoneEntry, OTPVerification
    ├── screens-home.js            # HomeDashboard
    ├── screens-catalog.js         # CatalogProductList, ProductDetail
    ├── screens-orders.js          # Cart, Checkout, OrderConfirmation, MyOrders, CustomerOrderDetail
    ├── screens-orders-operator.js # PendingPool, PendingPreview, ClaimedList, ClaimedDetail
    ├── screens-delivery.js        # TaskQueue, MyTasks, TaskDetail, PickupConfirm, DeliveryComplete, DeliveryFailure
    ├── screens-sales.js           # WalkInSale, WalkInConfirmation, WalkInHistory
    ├── screens-inventory.js       # StockLevels, StockAdjustment, MovementHistory
    ├── screens-cash.js            # CashReceiptDetail, CashLedger, CashReportsList, ReportNew, ReportSubmitted, ReportAccept, ReconcileEmpties
    ├── screens-notifications.js   # NotificationsInbox, NotificationDetail
    ├── screens-profile.js         # MyProfile
    └── screens-admin.js           # Outlets, Catalog admin, Users, Permissions (12 admin screens)
```

#### File Dependency Order (loading order in `index.html`)

| Order | File | Depends On | Provides |
|-------|------|-----------|----------|
| 1 | `css/app.css` | nothing | All styles |
| 2 | `js/copy.js` | nothing | `window.App.COPY` |
| 3 | `js/data.js` | `App.COPY` | `window.App.Data` (seed data, localStorage read/write, API stub helpers) |
| 4 | `js/state.js` | `App.Data` | `window.App.State` (auth token, current user, permissions, role switcher) |
| 5 | `js/components.js` | `App.COPY` | `window.App.Components` (ErrorBanner, EmptyState, PrimaryBtn, SkeletonLoader, StatusBadge, ConfirmationDialog) |
| 6 | `js/layouts.js` | `App.Components`, `App.State` | `window.App.Layouts` (DefaultMobileLayout, TabShell) |
| 7 | `js/app.js` | all above + screen files (8-17) | Router config, auth guard, `m.mount()` |
| 8 | `js/screens-auth.js` | `App.Layouts`, `App.Components`, `App.State`, `App.COPY`, `App.Data` | `window.App.ScreensAuth` |
| 9 | `js/screens-home.js` | above + `App.ScreensAuth` | `window.App.ScreensHome` |
| 10 | `js/screens-catalog.js` | above | `window.App.ScreensCatalog` |
| 11 | `js/screens-orders.js` | above (Cart, Checkout use `App.Data.CartStore`) | `window.App.ScreensOrders` |
| 12 | `js/screens-orders-operator.js` | above | `window.App.ScreensOrdersOperator` |
| 13 | `js/screens-delivery.js` | above | `window.App.ScreensDelivery` |
| 14 | `js/screens-sales.js` | above | `window.App.ScreensSales` |
| 15 | `js/screens-inventory.js` | above | `window.App.ScreensInventory` |
| 16 | `js/screens-cash.js` | above | `window.App.ScreensCash` |
| 17 | `js/screens-notifications.js` | above | `window.App.ScreensNotifications` |
| 18 | `js/screens-profile.js` | above | `window.App.ScreensProfile` |
| 19 | `js/screens-admin.js` | above | `window.App.ScreensAdmin` |

**Important**: `app.js` (file 7) defines the route table and mounts the app, but it references screen components from files 8-19. Therefore `app.js` must be loaded *last* (after all screen files), or the route definitions must be deferred. The pragmatic approach: load `app.js` last, after all screen modules are registered on `window.App`.

#### `index.html` Structure

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nyange Mobile — Prototype v1</title>
  <link rel="stylesheet" href="https://ka-f.webawesome.com/webawesome@3.8.0/styles/webawesome.css" />
  <link rel="stylesheet" href="css/app.css" />
</head>
<body>
  <div id="app"></div>

  <script src="https://unpkg.com/mithril/mithril.min.js"></script>
  <script type="module" src="https://ka-f.webawesome.com/webawesome@3.8.0/webawesome.loader.js"></script>

  <!-- Load in dependency order (see table above) -->
  <script src="js/copy.js"></script>
  <script src="js/data.js"></script>
  <script src="js/state.js"></script>
  <script src="js/components.js"></script>
  <script src="js/layouts.js"></script>
  <script src="js/screens-auth.js"></script>
  <script src="js/screens-home.js"></script>
  <script src="js/screens-catalog.js"></script>
  <script src="js/screens-orders.js"></script>
  <script src="js/screens-orders-operator.js"></script>
  <script src="js/screens-delivery.js"></script>
  <script src="js/screens-sales.js"></script>
  <script src="js/screens-inventory.js"></script>
  <script src="js/screens-cash.js"></script>
  <script src="js/screens-notifications.js"></script>
  <script src="js/screens-profile.js"></script>
  <script src="js/screens-admin.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

#### Namespace Pattern

Every `.js` file follows this pattern:

```javascript
// js/screens-catalog.js
window.App = window.App || {};

window.App.ScreensCatalog = (function() {
  var COPY = window.App.COPY;
  var Data = window.App.Data;
  var State = window.App.State;
  var Components = window.App.Components;
  var Layouts = window.App.Layouts;

  function CatalogProductList() {
    // ... closure state, Mithril view
    return { view: function() { /* ... */ } };
  }

  function ProductDetail() {
    // ...
    return { view: function() { /* ... */ } };
  }

  return {
    CatalogProductList: CatalogProductList,
    ProductDetail: ProductDetail
  };
})();
```

### 11. File Responsibilities

#### `css/app.css`
- Mobile phone frame: centered `.phone-frame` wrapper (375×812px), border-radius, subtle shadow
- Viewport background fill, scrollable content area
- Safe-area padding for notch/home indicator
- Page transition animations (slide-left on push, slide-right on back)
- Layout utilities: `.vstack`, `.hstack`, `.grid-2col`, `.pad-md`, `.gap-sm`, etc.
- Text sizing scale mapped to SSDL sizes (`xs`→11px, `sm`→13px, `md`→15px, `lg`→17px, `xl`→20px)
- Sticky footer with `position: sticky; bottom: 0; background: white`
- Bottom tab bar styling (active/inactive states)
- Loading shimmer animation for skeletons
- Overlay: fixed full-cover with semi-transparent backdrop
- Role switcher floating button styling

#### `js/copy.js`
The full COPY dictionary from `shared.copy-keys.ssdl.md` (317 lines). Every user-facing string in the prototype must reference `App.COPY.auth.phone.title` etc. Never inline strings.

#### `js/data.js`
- `seedData()` — called once if localStorage is empty; creates realistic mock data
- `CartStore` — `getItems()`, `addItem(product, quantity)`, `updateItem(productId, quantity)`, `removeItem(productId)`, `clear()` — all backed by `localStorage`
- `apiStub(endpoint, params)` — simulates API calls: returns a Promise that resolves after 300-800ms delay with mock response matching the SSDL API > success shapes. Supports: `GET /me`, `GET /authorization/effective-permissions`, `POST /auth/send-otp`, `POST /auth/verify-otp`, `GET /catalog/sizes`, `GET /catalog/vendors`, `GET /catalog/products`, `GET /catalog/products/:id`, `POST /orders`, `GET /orders/my`, `GET /orders/:id`, `GET /orders/pool`, `POST /orders/:id/claim`, `POST /orders/:id/mark-ready`, etc.
- Seed data shapes follow the SSDL STRUCT definitions exactly

#### `js/state.js`
- `getAuthToken()` / `setAuthToken(token)` / `clearAuth()`
- `getCurrentUser()` / `setCurrentUser(user)`
- `getPermissions()` — returns array of permission strings
- `getRoles()` — computes boolean flags: `isCustomer`, `isOutletOperator`, `isDeliveryAgent`, `isCashSupervisor`, `isCatalogAdmin`, `isOutletAdmin`, `isPermissionAdmin`
- Role switcher: `switchRole(roleName)` — overrides permissions with a preset for that role, persists to localStorage, triggers `m.redraw()`

#### `js/components.js`
Each component is a pure function taking a config object, returning a Mithril component `{ view: function() { ... } }`:
- `ErrorBanner({ message, retryAction, retryLabel, dismissable })` — maps to `<wa-alert>` or custom banner
- `EmptyState({ title, subtitle, actionLabel, actionFn })` — centered illustration + text + optional button
- `PrimaryBtn({ label, enabled, loading, icon, onclick })` — `<wa-button variant="primary" block>`
- `SkeletonLoader({ count, type })` — `<wa-skeleton>` rows
- `StatusBadge({ status, label })` — colored `<wa-badge>` 
- `ConfirmationDialog({ title, message, confirmLabel, cancelLabel, onConfirm, onCancel, open })` — modal overlay

#### `js/layouts.js`
- `DefaultMobileLayout(attrs)` — wraps content in SafeArea > Scroll > Content. Exposes `header()` and `body()` view functions as children. Optionally renders `footer()` and `overlay()`.
- `TabShell()` — renders the bottom tab bar based on `App.State.getRoles()`. Active tab state via `m.route.get()`. Tabs: Catalog, Orders, Pending, Claimed, Tasks, Stock, Cash, Reports, Inbox, Profile, Outlets, Users, Catalog Admin. Each tab is a `<wa-icon-button>` with label.

#### `js/app.js` (loaded LAST)
- Imports all screen components from `App.ScreensAuth`, `App.ScreensHome`, etc.
- Builds the `m.route(document.getElementById("app"), "/login", { ... })` route table
- Auth guard: wraps each route component to check `App.State.getAuthToken()` and redirect to `/login` if missing
- The root layout wraps every screen in the phone-frame `<div class="phone-frame">` and conditionally shows `TabShell` when authenticated

### 12. Completeness
Every screen listed above must be implemented with:
- Its full UI from the SSDL UI section
- All defined states (loading, empty, error, populated, etc.)
- State transitions between states
- Business rules enforced
- Navigation to/from connected screens
- Accessibility basics (labels, alt text, focus order)

### 13. Stub Screens
For screens with complex logic (delivery complete, cash report accept, permissions), implement the full UI and basic interactions. Advanced validation is optional — focus on getting the visual flow right.

## Example: How to Interpret SSDL → Mithril

Given this SSDL UI snippet from `screen.catalog.product-list.ssdl.md`:

```
#product_card: Card {
  size: w:fill h:hug
  pad: md
  on_tap: nav ProductDetail { params: { product_id: $product.product_id } }

  children {
    #product_name: Txt { text: $product.product_name size: md align: start }
    #product_price: Txt { text: $product.price_display size: lg align: end }
  }
}
```

Render as:

```javascript
m("wa-card", { 
  class: "product-card",
  onclick: function() { m.route.set("/catalog/" + product.product_id); }
}, [
  m("p", { class: "text-md text-start" }, product.product_name),
  m("p", { class: "text-lg text-end" }, product.price_display)
])
```

## Deliverable
19 files under `prototypes/v1/`:
- `index.html` — entry point loading all resources
- `css/app.css` — all styles
- `js/copy.js` — copy strings
- `js/data.js` — mock data & API stubs
- `js/state.js` — app state & role switcher
- `js/components.js` — reusable components
- `js/layouts.js` — screen layouts
- `js/app.js` — router & mount
- `js/screens-auth.js` through `js/screens-admin.js` (11 screen modules)

The prototype must work by opening `index.html` directly in a browser. No build step, no server required. All mock data is in localStorage.
