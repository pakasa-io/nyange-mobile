You are a senior mobile UI/UX engineer. Build a self-contained, browser-rendered interactive prototype of the **Nyange** gas cylinder distribution mobile app from the domain specification below. No build step. Open in Chrome.

---

## DOMAIN OVERVIEW

Nyange is a gas cylinder distribution platform. Customers place Cash-on-Delivery (COD) online orders. Outlet operators claim those orders and prepare stock. Delivery agents pick up and deliver cylinders, collect cash, and return empty cylinders. Outlets also sell directly to walk-in customers. The MVP tracks cylinder counts by outlet × vendor × size × condition (FULL/EMPTY) — not individual serial numbers.

**Currency:** KES. Amounts are stored in minor units (100 = KES 1.00). Display as "KES X.XX".

**Cylinder size categories (exactly 4, immutable):** 6KG, 12KG, 13KG, 20KG

---

## OUTPUT SPEC

Single self-contained HTML file. CDN-only dependencies. No build step.

**Tech stack:**
- **Alpine.js** v3 (CDN) — all reactivity via `x-data`, `x-show`, `x-on`, `x-bind`
- **Vanilla CSS** — no framework; hand-write all styles using the MD3 design tokens below
- No React, no Vue, no bundler

---

## VIEWPORT / PHONE FRAME

- Centered phone shell: `390 × 844 px`, `border-radius: 40px`, dark bezel, subtle shadow
- Decorative status bar (12:00 · signal/wifi/battery) at top inside shell
- Decorative home indicator bar at bottom inside shell
- All app content renders between those two strips
- Page background: `#1a1a1a`
- On viewports ≤ 430 px: shell fills edge-to-edge (real-device fallback)

---

## DESIGN LANGUAGE — React Native Paper (Material Design 3)

### CSS custom properties (declare on `:root`)

```css
--md-primary: #6750A4;
--md-on-primary: #FFFFFF;
--md-primary-container: #EADDFF;
--md-on-primary-container: #21005D;
--md-secondary: #625B71;
--md-on-secondary: #FFFFFF;
--md-secondary-container: #E8DEF8;
--md-on-secondary-container: #1D192B;
--md-tertiary: #7D5260;
--md-on-tertiary: #FFFFFF;
--md-tertiary-container: #FFD8E4;
--md-error: #B3261E;
--md-error-container: #F9DEDC;
--md-surface: #FFFBFE;
--md-surface-variant: #E7E0EC;
--md-on-surface: #1C1B1F;
--md-on-surface-variant: #49454F;
--md-outline: #79747E;
--md-outline-variant: #CAC4D0;
--md-background: #FFFBFE;
```

### Elevation shadows
- level1: `0 1px 2px rgba(0,0,0,.30), 0 1px 3px 1px rgba(0,0,0,.15)`
- level2: `0 1px 2px rgba(0,0,0,.30), 0 2px 6px 2px rgba(0,0,0,.15)`
- level3: `0 4px 8px 3px rgba(0,0,0,.15), 0 1px 3px rgba(0,0,0,.30)`

### Typography (font-family: Roboto, system-ui, sans-serif)
- Title Large: 22px / 28px / 500
- Title Medium: 16px / 24px / 500 / 0.15px tracking
- Label Large: 14px / 20px / 500 / 0.1px tracking
- Label Medium: 12px / 16px / 500 / 0.5px tracking
- Body Large: 16px / 24px / 0.5px tracking
- Body Medium: 14px / 20px / 0.25px tracking
- Body Small: 12px / 16px / 0.4px tracking

### Status badge color palette (always use these)
| Status | Background | Text |
|--------|------------|------|
| PENDING / SUBMITTED | `#FFF3E0` | `#E65100` |
| CLAIMED / ASSIGNED / ACTIVE | `#E3F2FD` | `#0D47A1` |
| READY_FOR_PICKUP | `#E0F2F1` | `#004D40` |
| OUT_FOR_DELIVERY / PICKED_UP | `#EDE7F6` | `#4527A0` |
| DELIVERED / ACCEPTED | `#E8F5E9` | `#1B5E20` |
| CUSTOMER_CANCELLED / REVOKED / FAILED | `#FFEBEE` | `#B71C1C` |
| DELIVERY_FAILED | `#FFEBEE` | `#B71C1C` |
| DRAFT / SUSPENDED | `#FAFAFA` | `#424242` |
| INACTIVE / CLOSED | `#F5F5F5` | `#9E9E9E` |

### CSS component classes to implement
- `.md-card` — `var(--md-surface)` + level1 elevation + `12px` radius
- `.md-btn-filled` — primary bg, on-primary text, `20px` radius, `40px` height, Label Large
- `.md-btn-outlined` — transparent bg, primary border, primary text
- `.md-btn-text` — no border, primary text
- `.md-fab` — 56px circle, primary bg, level3 elevation
- `.md-chip` — secondary-container bg, `8px` radius, Label Medium
- `.md-list-item` — min 72px height, leading icon slot, supporting text slot, trailing slot
- `.md-top-app-bar` — 64px, surface bg, Title Large title + icon slots
- `.md-bottom-nav` — 80px fixed bar, surface bg, level2 elevation, up to 5 destinations with active indicator pill
- `.md-text-field` — outlined variant with floating label
- `.md-bottom-sheet` — slides up from bottom, `28px` top radius, backdrop behind
- `.md-divider` — 1px `var(--md-outline-variant)`
- `.md-badge` — small circle badge (≤9 or "9+") overlay on icon
- `.status-badge` — inline pill with color per table above

---

## STACK NAVIGATION

Maintain `screenStack: []` in Alpine root state. Each item is `{ id, params }`.

```js
push(id, params = {})  // append to stack, trigger transition
pop()                  // remove last
replace(id, params)    // replace current top (no back)
```

Transitions: `transform: translateX(100%)` → `translateX(0)` (push, 280ms ease); reverse for pop. Each screen is `position: absolute; inset: 0`.

Active screen = `screenStack[screenStack.length - 1]`.

---

## PERMISSION-BASED NAVIGATION SYSTEM

**No roles exist in this system.** Capability comes entirely from Cedar permission grants. Simulate this in the prototype with a `grants: []` array — an array of action strings the current session holds.

```js
// Root state
{
  grants: [],      // e.g. ['orders.create', 'orders.pool.read', 'inventory.read', ...]
  currentOutletId: 'OUTLET-001',
  user: { id: 'USER-001', display_name: 'Demo User', phone: '+254712345678' },
  cart: [],
  notificationCount: 3
}

// Helper
has(action) { return this.grants.includes(action) }
```

### Bottom nav tab visibility rules

| Tab | Label | Icon | Shown when |
|-----|-------|------|-----------|
| `catalog` | Shop | 🛒 | always (all sessions, even guest) |
| `my-orders` | My Orders | 📦 | `grants.includes('orders.create')` |
| `pending-pool` | Orders | 📋 | `grants.includes('orders.pool.read')` |
| `claimed-orders` | Claimed | ✅ | `grants.includes('orders.mark_ready')` |
| `task-queue` | Tasks | 🚚 | `grants.includes('fulfillment.ready.read')` |
| `inventory` | Inventory | 📊 | `grants.includes('inventory.read')` |
| `cash` | Cash | 💰 | `grants.includes('cash.walkin_sale.create') OR grants.includes('cash.report.submit') OR grants.includes('cash.report.accept')` |
| `admin` | Admin | ⚙️ | `grants.includes('outlets.create') OR grants.includes('catalog.vendor.create') OR grants.includes('identity.permission.grant')` |
| `notifications` | Alerts | 🔔 | `grants.includes('notifications.read')` (badge shows `notificationCount`) |
| `profile` | Profile | 👤 | always |

**Rule:** Never show a tab the session is not entitled to. Remove from DOM, not just hidden visually. Maximum 5 tabs visible at once — prioritise the experience bundle that matches the majority of the session's grants. Never mix customer and staff tabs in the same bottom nav.

---

## DEV PANEL (prototype scaffolding only)

A small floating `⚙ Dev` button in the bottom-right corner of the bezel (outside the phone shell). Tap opens a `.md-bottom-sheet` overlay with:

1. **Session Presets** (tap to load a grant set):
   - 🛒 Customer — `['orders.create', 'notifications.read', 'notifications.mark_read', 'identity.me.read']`
   - 📋 Outlet Operator — `['orders.pool.read', 'orders.claim', 'orders.mark_ready', 'orders.claim.cancel', 'inventory.read', 'inventory.adjust', 'inventory.movement.read', 'cash.walkin_sale.create', 'cash.receipt.read', 'cash.ledger.read', 'notifications.read']`
   - 🚚 Delivery Agent — `['fulfillment.ready.read', 'fulfillment.task.assign', 'fulfillment.task.pickup', 'fulfillment.task.deliver', 'fulfillment.task.fail', 'fulfillment.task.read', 'cash.report.submit', 'notifications.read']`
   - 💼 Cash Supervisor — `['cash.report.accept', 'cash.receipt.read', 'cash.ledger.read', 'fulfillment.custody.reconcile', 'notifications.read']`
   - 📦 Catalog Admin — `['catalog.vendor.create', 'catalog.vendor.update', 'catalog.product.create', 'catalog.product.update', 'catalog.price.update', 'notifications.read']`
   - 🏢 Outlet Admin — `['outlets.create', 'outlets.update', 'outlets.activate', 'outlets.suspend', 'outlets.close', 'outlets.read', 'notifications.read']`
   - 🔑 Permission Admin — `['identity.permission.grant', 'identity.permission.revoke', 'identity.permission.read', 'identity.user.read', 'notifications.read']`

2. **Individual grant toggles** — checkboxes for every grant string above.

3. **Reset** button → clears grants, returns to Login screen.

Label the panel clearly: "🧪 Prototype Dev Mode — not visible in production."

Switching presets immediately recalculates visible tabs and navigates to that bundle's home screen.

---

## MOCK DATA

Use this realistic data throughout — never lorem ipsum:

```js
PRODUCTS = [
  { id:'PRD-001', sku:'KPL-6KG', name:'Total Energies 6KG', vendor:'Total Energies', size:'6KG', price_minor:85000, status:'ACTIVE' },
  { id:'PRD-002', sku:'KPL-12KG', name:'Total Energies 12KG', vendor:'Total Energies', size:'12KG', price_minor:160000, status:'ACTIVE' },
  { id:'PRD-003', sku:'AFG-12KG', name:'AfriGas 12KG', vendor:'AfriGas', size:'12KG', price_minor:155000, status:'ACTIVE' },
  { id:'PRD-004', sku:'KEN-13KG', name:'Kenol 13KG', vendor:'Kenol', size:'13KG', price_minor:175000, status:'ACTIVE' },
  { id:'PRD-005', sku:'PRO-20KG', name:'ProGas 20KG', vendor:'ProGas', size:'20KG', price_minor:320000, status:'ACTIVE' },
  { id:'PRD-006', sku:'AFG-6KG', name:'AfriGas 6KG', vendor:'AfriGas', size:'6KG', price_minor:82000, status:'INACTIVE' },
]

VENDORS = ['Total Energies','AfriGas','Kenol','ProGas','OrmaGas']

ORDERS = [
  { id:'ORD-001', order_no:'ORD-00000001', status:'PENDING', total_minor:160000, delivery_area:{ locality:'Westlands', city:'Nairobi' }, items:[{ name:'Total Energies 12KG', qty:1, price_minor:160000 }] },
  { id:'ORD-002', order_no:'ORD-00000002', status:'CLAIMED', total_minor:245000, delivery_area:{ locality:'Kilimani', city:'Nairobi' }, delivery_address:{ recipient_name:'Grace Mwangi', address_line1:'Apt 4B, Valley Arcade', locality:'Kilimani', city:'Nairobi' }, items:[{ name:'Total Energies 6KG', qty:1, price_minor:85000 }, { name:'AfriGas 12KG', qty:1, price_minor:155000 }] },
  { id:'ORD-003', order_no:'ORD-00000003', status:'OUT_FOR_DELIVERY', total_minor:320000, delivery_area:{ locality:'Karen', city:'Nairobi' }, delivery_address:{ recipient_name:'James Kariuki', address_line1:'House 12, Karen Estate', locality:'Karen', city:'Nairobi' }, items:[{ name:'ProGas 20KG', qty:1, price_minor:320000 }] },
  { id:'ORD-004', order_no:'ORD-00000004', status:'DELIVERED', total_minor:85000, delivery_area:{ locality:'Eastleigh', city:'Nairobi' }, items:[{ name:'Total Energies 6KG', qty:1, price_minor:85000 }] },
  { id:'ORD-005', order_no:'ORD-00000005', status:'CUSTOMER_CANCELLED', total_minor:160000, delivery_area:{ locality:'Ngong', city:'Nairobi' }, items:[{ name:'Total Energies 12KG', qty:1, price_minor:160000 }] },
]

TASKS = [
  { id:'TASK-001', order_no:'ORD-00000003', status:'PICKED_UP', order_id:'ORD-003', items:[{ name:'ProGas 20KG', qty:1, size:'20KG', vendor:'ProGas' }], cod_minor:320000, delivery_address:{ recipient_name:'James Kariuki', address_line1:'House 12, Karen Estate', locality:'Karen', city:'Nairobi' } },
  { id:'TASK-002', order_no:'ORD-00000006', status:'READY_FOR_PICKUP', order_id:'ORD-006', items:[{ name:'AfriGas 12KG', qty:2, size:'12KG', vendor:'AfriGas' }], cod_minor:310000, delivery_area:{ locality:'Lavington', city:'Nairobi' } },
  { id:'TASK-003', order_no:'ORD-00000007', status:'ASSIGNED', order_id:'ORD-007', items:[{ name:'Kenol 13KG', qty:1, size:'13KG', vendor:'Kenol' }], cod_minor:175000, delivery_area:{ locality:'Parklands', city:'Nairobi' } },
]

INVENTORY = [
  { vendor:'Total Energies', size:'6KG', condition:'FULL',  on_hand:24, reserved:2, available:22 },
  { vendor:'Total Energies', size:'6KG', condition:'EMPTY', on_hand:8,  reserved:0, available:8 },
  { vendor:'Total Energies', size:'12KG', condition:'FULL', on_hand:15, reserved:4, available:11 },
  { vendor:'AfriGas', size:'12KG', condition:'FULL',       on_hand:10, reserved:2, available:8 },
  { vendor:'Kenol', size:'13KG', condition:'FULL',         on_hand:6,  reserved:0, available:6 },
  { vendor:'ProGas', size:'20KG', condition:'FULL',        on_hand:4,  reserved:1, available:3 },
]

CASH_RECEIPTS = [
  { id:'RCPT-001', receipt_no:'RCPT-00000001', source_type:'ONLINE_COD', order_no:'ORD-00000003', amount_minor:320000, status:'RECORDED', date:'2026-06-08' },
  { id:'RCPT-002', receipt_no:'RCPT-00000002', source_type:'ONLINE_COD', order_no:'ORD-00000004', amount_minor:85000, status:'REPORTED', date:'2026-06-07' },
  { id:'RCPT-003', receipt_no:'RCPT-00000003', source_type:'WALKIN_SALE', sale_no:'SALE-00000001', amount_minor:245000, status:'RECORDED', date:'2026-06-08' },
]

NOTIFICATIONS = [
  { id:'NOTIF-001', payload:{ title:'Order Claimed', body:'Your order ORD-00000002 has been claimed by an outlet.' }, read_at:null, created_at:'2026-06-08T09:15:00Z' },
  { id:'NOTIF-002', payload:{ title:'Out for Delivery', body:'ORD-00000003 is on its way to you.' }, read_at:null, created_at:'2026-06-08T10:30:00Z' },
  { id:'NOTIF-003', payload:{ title:'Order Delivered', body:'ORD-00000004 was delivered successfully.' }, read_at:'2026-06-07T14:00:00Z', created_at:'2026-06-07T13:55:00Z' },
]
```

---

## AUTH FLOW (two screens, always the first in stack)

### Screen: Login — Phone Entry
- Kenya phone field (`+254 …`), "Send OTP" filled button
- Tapping "Send OTP" transitions to OTP Verification after 1s simulated delay
- Note: "Passwordless SMS — no password required"

### Screen: Login — OTP Verification
- 6-box OTP input (auto-advance on digit, auto-submit on 6th digit)
- Pre-fill `123456` as hint
- Entering any 6 digits → 1s delay → load the appropriate home screen based on the current session's grants (or Catalog if no staff grants)
- "Resend Code" link (decorative)
- Back arrow returns to Phone Entry

---

## SCREENS TO IMPLEMENT

Build all 48 screens. Every screen must:
- Have a `.md-top-app-bar` with correct back/close/menu icons
- Have a scrollable content area with `padding-bottom: 80px` (clears bottom nav)
- Show status badges using the color palette above
- Use realistic mock data from the MOCK DATA section
- Have interactive elements that respond (forms, toggles, buttons that navigate or update state)

### CUSTOMER BUNDLE (shown when session has `orders.create`)

**[01] Home / Catalog — Product List**
Tab: "Shop". Grid of `.md-card` product tiles showing vendor logo area, product name, size badge, price in KES. Filter chips at top: All / 6KG / 12KG / 13KG / 20KG. Tapping a product pushes Product Detail. FAB: cart icon with badge showing cart item count. INACTIVE products never shown here.

**[02] Product Detail**
Large product card. Name, vendor, size, current price. Quantity stepper (+/−). "Add to Cart" filled button. Status badge ACTIVE. Back arrow.

**[03] Cart / Order Builder**
List of cart items with quantities, line totals, running grand total in KES. Swipe-to-remove or trash icon. "Proceed to Checkout" button. Empty state: "Your cart is empty."

**[04] Checkout / Delivery Address**
Form: Recipient name, Phone (+254…), Address Line 1, Locality, City (pre-filled Nairobi), Delivery instructions (optional), Customer note (optional). Running total (read-only). "Confirm Order" button — disabled until required fields filled. Generates `Idempotency-Key` on tap (show in a dismissible banner).

**[05] Order Confirmation**
Success state: green checkmark, order_no (e.g. `ORD-00000006`), total, "Track Order" button → pushes My Orders. Confetti or subtle animation welcome.

**[06] My Orders (Customer)**
Tab: "My Orders". Paginated list newest-first. Each item: order_no, status badge, item count, total, delivery area. Tap → Order Detail. Pull-to-refresh affordance. Status filter chips: All / Active / Delivered / Cancelled.

**[07] Order Detail (Customer)**
Order number, status badge, delivery address (full — customer always sees own address), items list with snapshots, total, placed date. "Cancel Order" text button — visible only when status is PENDING / CLAIMED / READY_FOR_PICKUP. Confirmation dialog before cancel. Post-cancel: shows CUSTOMER_CANCELLED badge, no further actions.

### OUTLET OPERATOR BUNDLE (shown when session has `orders.pool.read`)

**[08] Pending Order Pool**
Tab: "Orders". List items: order_no, delivery area (locality + city only — no PII), total in KES, "Claim" outlined button. No address shown. Empty state. OUTLET_NOT_ACTIVE banner if applicable. Claim tapped → confirmation sheet → simulates claim success → order moves to Claimed Orders.

**[09] Pending Order Preview (bottom sheet)**
Triggered by tapping a pending order row. Shows: order_no, delivery area, items (product name + qty — no address), total. Two buttons: "Claim Order" (filled) / "Close". On Claim: transition to Claimed Orders.

**[10] Claimed Orders**
Tab: "Claimed". List of CLAIMED and READY_FOR_PICKUP orders for this outlet. Each: order_no, status badge, full address (locality), total. Tap → Claimed Order Detail.

**[11] Claimed Order Detail**
Order items, full delivery address (recipient name + address_line1 visible after claim), COD total, status badge. Buttons depending on status:
- CLAIMED → "Mark Ready for Pickup" (filled) + "Cancel Claim" (text)
- READY_FOR_PICKUP → "Awaiting Pickup Agent" chip (disabled) + "Cancel Claim" (text)
- Post-pickup → all buttons hidden; terminal status badge
Confirmation dialogs for both actions.

**[12] Walk-In Sale Form**
Tab access via Cash tab → "New Walk-In Sale". Product selector (ACTIVE only, dropdown or search). Quantity stepper per line. Per-line swap section: returned vendor dropdown + returned quantity (auto-equals issued). Running total. Cash Received field — must equal total (validated inline). "Record Sale" filled button. Success → sale_no confirmation.

**[13] Walk-In Sale Confirmation**
Green check, sale_no (e.g. `SALE-00000002`), items summary, total. "Done" button → pop to Cash screen.

**[14] Inventory — Stock Levels**
Tab: "Inventory". Grouped by vendor. Each lot row: size badge, condition (FULL chip / EMPTY chip), on_hand / reserved / available columns. "Adjust" trailing icon per row → push Stock Adjustment. Header shows outlet name. Empty state.

**[15] Inventory — Movement History**
Pushed from Inventory screen. List of movements newest-first: movement_type, vendor, size, condition, delta (green + / red −), date. Read-only.

**[16] Stock Adjustment Form**
Pushed from Inventory screen or "Adjust" on a lot. Fields: Size category (dropdown, 4 options), Vendor (dropdown), Condition (FULL / EMPTY toggle), Quantity Delta (number input), Reason code (radio: OPENING_BALANCE / RESTOCK / CORRECTION / DAMAGE_LOSS / FOUND), Optional note. Sign enforcement: show inline hint "Opening balance requires a positive quantity". Real-time projected on_hand shown. "Apply Adjustment" button.

**[17] Cash — Ledger View**
Tab: "Cash". List of ledger entries: entry_type, amount (green for positive, red for negative), date, source reference. Running balance in header card. Read-only.

**[18] Cash Receipts List**
Accessible from Cash tab. List: receipt_no, source_type badge, amount, status badge, date. Tap → Receipt Detail.

**[19] Cash Receipt Detail**
receipt_no, source (WALKIN_SALE / ONLINE_COD), status badge, amount, date. Read-only.

### DELIVERY AGENT BUNDLE (shown when session has `fulfillment.ready.read`)

**[20] My Tasks (In-Progress)**
Tab: "Tasks". Default sub-tab. Shows ASSIGNED + PICKED_UP tasks. Each card: order_no, status badge, delivery area, COD amount. Tap → Task Detail. Empty state: "No active tasks. Check the task queue."

**[21] Ready Task Queue**
Second sub-tab under Tasks tab. List of READY_FOR_PICKUP unassigned tasks: order_no, creation time, delivery area, "Assign to Me" button. Tapping Assign → simulates ASSIGNED state, task moves to My Tasks.

**[22] Task Detail**
Task status badge, order reference, delivery area (pre-pickup) or full address (PICKED_UP), items list, COD amount. Buttons by status:
- READY_FOR_PICKUP → "Assign to Me" + "Pickup" (can do directly)
- ASSIGNED → "Confirm Pickup" filled button
- PICKED_UP → "Complete Delivery" (filled, primary) + "Report Failure" (outlined, error color)

**[23] Pickup Confirmation**
Confirmation screen: checklist of items being picked up, outlet name, "I confirm I have physically received the cylinders above" checkbox. "Confirm Pickup" disabled until checked. Simulates PICKED_UP → navigates to Task Detail with updated status.

**[24] Complete Delivery Form**
COD amount in KES (read-only, bold). Swap entry: per item group, returned vendor dropdown (pre-populated with issued vendor, editable), returned quantity (read-only, equals issued). Cash acknowledgment checkbox: "I confirm I collected KES X.XX in cash from the customer." Submit disabled until checkbox checked and all swap vendors selected. "Complete Delivery" button. Loading state. Success → "Delivery Complete" confirmation.

**[25] Delivery Failure Screen**
Radio group of exactly 6 reason codes:
- Customer Unavailable
- Customer Refused Delivery
- Address Inaccessible
- Safety Risk
- Vehicle / Agent Issue
- Other Operational
"Confirm Failure" button disabled until reason selected. Warning banner: "This is final. Cylinders will be returned to outlet stock." Success → task shows FAILED.

**[26] Cash Reports List (Agent view)**
Sub-tab or standalone under Cash tab when agent grants active. List of own reports: report_no, status badge (SUBMITTED / ACCEPTED), receipt count, total. "New Report" FAB. Tap → report detail.

**[27] Cash Report — New**
List of RECORDED ONLINE_COD receipts (checkboxes): receipt_no, order_no, amount, date. Running total updates as items checked. "Submit Report" button (disabled until ≥1 selected). Optional "Confirm total" field auto-fills. Success → report_no confirmation.

### CASH SUPERVISOR BUNDLE (shown when session has `cash.report.accept`)

**[28] Cash Reports List (Supervisor view)**
Shows ALL submitted reports for outlet. Filter chips: All / SUBMITTED / ACCEPTED. Each: report_no, agent name, submitted date, reported total, status badge. Tap SUBMITTED → Cash Report Accept screen.

**[29] Cash Report Accept**
Report details: agent name, receipt list with amounts, reported total. "Counted Cash (KES)" input field. "Accept Report" filled button. If counted ≠ reported: variance highlighted in amber. Success → ACCEPTED badge, shows counted amount and variance (CASH_SHORT or CASH_OVER).

**[30] Reconcile Empty Returns**
Accessible from a DELIVERED task detail. Shows returned empty custody lines: vendor, size, quantity. "Reconcile All" button. Confirmation dialog. Success → "All empties reconciled" message, inventory EMPTY counts increase.

### ADMIN BUNDLES (shown when session has `outlets.create` / `catalog.vendor.create` / `identity.permission.grant`)

**[31] Outlets List (Admin)**
Tab: "Admin" → Outlets sub-section. List: outlet code, name, city, status badge. "Create Outlet" FAB. Tap → Outlet Detail.

**[32] Outlet Detail (Admin)**
Outlet name, code (read-only), phone, address, status badge. Status action buttons by current status:
- DRAFT → "Activate" (filled)
- ACTIVE → "Suspend" (outlined, warning color)
- SUSPENDED → "Re-activate" (filled) + "Close" (text, error)
- CLOSED → all actions hidden; "Closed — read only" banner
Close button shows blocker checklist dialog before proceeding.

**[33] Outlet Create / Edit**
Form: Code (required, read-only after creation), Name (required), Phone, Address Line 1, City, Region. "Save" filled button. Validation: code format `[A-Z0-9_-]{2,32}`. Success → Outlet Detail.

**[34] Catalog Admin — Vendors**
Tab: "Admin" → Catalog. List of vendors with status badge. Filter: All / ACTIVE / INACTIVE. "Add Vendor" FAB. Tap → Vendor Edit.

**[35] Catalog Admin — Vendor Edit**
Form: Name field. Normalized name shown (read-only, derived). Status toggle (ACTIVE / INACTIVE) — inactivation blocked if ACTIVE products reference vendor (show error banner CATALOG_IN_USE). "Save" button.

**[36] Catalog Admin — Products**
List: SKU, name, vendor, size badge, current price in KES, status badge. Filter by status. "Add Product" FAB. Tap → Product Edit.

**[37] Catalog Admin — Product Edit**
Fields: SKU (read-only after creation), Vendor (read-only after creation), Size (read-only after creation), Name (editable), Status toggle. Price section: current active price in KES, "Update Price" button → price input bottom sheet (new price replaces old). "Save" button.

**[38] User Lookup (Permission Admin)**
Tab: "Admin" → Users. Search field for Cognito sub or User ID. Result card: user id, display name, phone, status badge, "View Permissions" button.

**[39] User Detail — Effective Permissions**
User profile card. Below: list of effective permissions — action_id, resource_type, resource_id, status badge. "Grant Permission" FAB. Each ACTIVE grant has "Revoke" trailing button → confirmation dialog.

**[40] Grant Permission Form**
Fields: Action ID (dropdown from known catalog), Resource Type (dropdown), Resource ID (text). "Grant" filled button. Error states: DUPLICATE_POLICY_GRANT, BUSINESS_RULE_VIOLATION.

### UNIVERSAL SCREENS (all sessions)

**[41] Notifications Inbox**
Tab: "Alerts". Unread items: bold title, colored left border, unread dot indicator. Read items: normal weight. Tap → marks read (optimistic). Notification card shows title, body snippet, time ago. "Mark all read" in top app bar. Empty state.

**[42] My Profile**
Tab: "Profile". Display name (editable), phone (editable), status badge (ACTIVE), "Edit" button. Edit mode: inline form with Save / Cancel. Sign Out button at bottom → confirmation → clear grants → push Login screen.

---

## FULL NAVIGATION MAP

Wire these navigation paths:

```
Login (Phone) → Login (OTP) → [bundle home based on grants]

Customer:
  Catalog → Product Detail → [Add to Cart → Cart] → Checkout → Order Confirmation
  My Orders → Order Detail → [Cancel Order modal]

Outlet Operator:
  Pending Pool → [Pending Order Preview sheet] → Claimed Orders
  Claimed Orders → Claimed Order Detail → [Mark Ready | Cancel Claim]
  Cash tab → Walk-In Sale → Walk-In Sale Confirmation
  Cash tab → Cash Ledger | Cash Receipts → Receipt Detail
  Inventory → Movement History | Stock Adjustment

Delivery Agent:
  My Tasks (sub-tab) | Task Queue (sub-tab) → Task Detail
  Task Detail → Pickup Confirmation → Task Detail (PICKED_UP)
  Task Detail (PICKED_UP) → Complete Delivery → [success] | Delivery Failure
  Cash Reports → New Cash Report → [success] | Report Detail

Cash Supervisor:
  Cash Reports → Cash Report Accept → [success with variance display]
  [from Delivered Task Detail] → Reconcile Empty Returns

Admin:
  Outlets → Outlet Detail → Outlet Edit | [status actions]
  Outlets → Outlet Create
  Catalog → Vendor List → Vendor Edit
  Catalog → Product List → Product Edit → [Update Price sheet]
  Users → User Lookup → User Detail → Grant Permission | [Revoke grant]

Universal (all):
  Notifications Inbox → [mark read on tap]
  Profile → [Edit inline] | [Sign Out]
```

---

## BUSINESS RULES TO ENFORCE IN UI

Apply these as actual behaviour — not just visual hints:

1. **Customer** cancel button: only render if order status ∈ {PENDING, CLAIMED, READY_FOR_PICKUP}
2. **Pending pool** items: never show full delivery address — only locality + city
3. **Full address**: visible in Claimed Order Detail only after the outlet has claimed (status ≥ CLAIMED)
4. **Delivery complete**: "Complete Delivery" submit disabled until cash acknowledgment checkbox = true AND all swap vendor dropdowns filled
5. **Delivery failure**: submit disabled until a reason code is selected
6. **Stock adjustment**: quantity delta sign enforced by reason code (OPENING_BALANCE, RESTOCK, FOUND → positive only; DAMAGE_LOSS → negative only; CORRECTION → either)
7. **Walk-in sale**: "Record Sale" button disabled until cash_received equals computed total
8. **Outlet CLOSED**: all status action buttons hidden; read-only banner shown
9. **COD amount on Complete Delivery screen**: read-only — never an editable field
10. **Price on Order Detail**: shows snapshot price at order creation, not current catalog price

---

## WHAT TO BUILD — PRIORITISED ORDER

Implement screens in this order so the two most important end-to-end flows work first:

**Priority 1 — Customer shopping flow (OP-01, WF-01)**
Screens 01–07 + 41 + 42 (Catalog → Cart → Checkout → Order Confirmation → My Orders → Order Detail → Notifications → Profile)

**Priority 2 — Outlet operator order flow (WF-02, WF-03, WF-04)**
Screens 08–11, 14–19 (Pending Pool → Claim → Mark Ready + Inventory + Cash)

**Priority 3 — Delivery agent flow (WF-05, WF-06, WF-07, WF-08, WF-09)**
Screens 20–27 (Task Queue → Assign → Pickup → Complete/Fail + Cash Report)

**Priority 4 — Supervisor + Admin**
Screens 28–40

---

## DELIVERABLE CHECKLIST

Before finishing, verify:
- [ ] Opens in Chrome with zero console errors
- [ ] Phone shell centered on 1440 px desktop viewport
- [ ] Dev Panel loads all 7 session presets and nav tabs update immediately
- [ ] Customer flow works end-to-end: Login → browse catalog → add to cart → checkout → order confirmation → order appears in My Orders with correct status badge
- [ ] Outlet operator flow works: switch to Operator preset → Pending Pool shows orders (no PII) → tap Claim → order appears in Claimed Orders with full address → Mark Ready transitions status
- [ ] Delivery agent flow works: switch to Agent preset → Task Queue → Assign → Pickup Confirmation → Complete Delivery form (COD read-only, swap entry, checkbox required) → success
- [ ] Cash acknowledgment checkbox blocks submit on Complete Delivery until checked
- [ ] No customer tab visible when Operator preset active; no staff tab visible when Customer preset active
- [ ] Status badges use the correct color palette (amber/blue/teal/purple/green/red/gray)
- [ ] All money amounts display as "KES X.XX" (divide minor units by 100)
- [ ] Notifications tab shows badge count (3) for sessions with `notifications.read`
