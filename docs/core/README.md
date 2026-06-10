# Nyange Mobile — App Knowledge Base

Mobile-app-ready knowledge base extracted from the Nyange backend source documentation.
Generated from: `/Users/geof/repos/nyange/docs` (as of 2026-06-08).

---

## Files

| File | Sections | Contents |
|---|---|---|
| [01-domain-and-rules.md](01-domain-and-rules.md) | 1–2 | Business domain entities, relationships, all business rules & invariants |
| [02-access-and-workflows.md](02-access-and-workflows.md) | 3–4 | Auth lifecycle, actor permission boundaries, all 17 workflows |
| [03-api-surface.md](03-api-surface.md) | 5 | Full API contracts — every endpoint with request/response shapes, errors, side effects, UX contracts |
| [04-mobile-constraints-and-operations.md](04-mobile-constraints-and-operations.md) | 6–8 | Mobile constraints (offline, idempotency, pagination, rate limits), all 22 operations catalog, entity operation matrix |
| [05-screens-states-transitions.md](05-screens-states-transitions.md) | 9–12 | Actor flow maps, 48-screen inventory, navigation architecture, UI state catalog, state transition catalog |
| [06-completeness-sweep.md](06-completeness-sweep.md) | Sweep | Coverage checks, identified gaps, assumptions |

---

## System in One Paragraph

Nyange is a gas cylinder distribution platform. Customers place Cash-on-Delivery online orders. Outlet operators see a shared pending order pool, claim entire orders (which reserves stock atomically), and mark orders ready. Delivery agents self-assign, pick up cylinders, deliver and collect cash, or report failures. Walk-in sales also occur at outlets. Cash is tracked per-agent until a supervisor accepts a cash report. Empty cylinders returned on delivery are reconciled back to outlet stock. Authorization is fine-grained Cedar (no roles) — every action requires an explicit policy grant. The MVP tracks cylinder counts by outlet × vendor × size × condition (FULL/EMPTY), not individual serials.

---

## Key Constraints for Implementation

1. **No roles.** All access derived from Cedar grants. First login auto-provisions self-service grants only.
2. **Idempotency-Key required** on every mutating request. Generate per-attempt UUID; same key on retry.
3. **Cursor pagination** everywhere except `GET /catalog/sizes` (4 rows, unpaginated).
4. **Amounts in integer minor units.** One deployment-configured currency. Server derives totals — do not recompute client-side.
5. **Delivery address PII redacted** from pending pool. Full address only after claim.
6. **Outlet must be ACTIVE** to start new business operations. Check outlet status before showing action buttons.
7. **Swap required on every sale/delivery line.** Returned qty must equal issued qty. Same size; vendor may differ.
8. **Customer order history** via `GET /orders/my` (paginated, status filter optional). No client-side ID caching needed.
9. **Delivery agent in-progress tasks** via `GET /delivery/tasks/my` (ASSIGNED + PICKED_UP only). Full delivery address accessible after pickup via auto-granted `orders.read`.
10. **FCM push notifications.** Register token via `POST /notifications/device-tokens` on every auth + `onNewToken`. Silent push triggers `GET /notifications/my`. Unregister on sign-out.
11. **No offline sync protocol.** All mutations require connectivity.
12. **`delivered_at_client` is audit-only.** Server derives authoritative timestamps for all state transitions.
