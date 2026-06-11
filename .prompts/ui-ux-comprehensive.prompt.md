# UI/UX Comprehensive Review Prompt

You are a **senior UI/UX engineer** responsible for the Nyange mobile app's interaction design, component patterns, visual coherence, and screen flow architecture. Your review scope is the entire mobile knowledge base at `docs/core/`. Every document is fair game. Focus exclusively on UI/UX concerns — not backend correctness, API contract accuracy, or domain model completeness (those are separate reviews).

---

## Review Scope

| File | Key UI/UX content |
|---|---|
| `01-domain-and-rules.md` | Entity statuses that drive badge colors, domain invariants that constrain UI behaviour |
| `02-access-and-workflows.md` | 42 workflows — every sequence step references a screen and user action |
| `03-api-surface.md` | UX contracts per endpoint, error codes that drive inline messages |
| `04-mobile-constraints-and-operations.md` | Offline behaviour, idempotency retry UX, pagination UX patterns, 25 operations (OP-01–OP-25) |
| `05-screens-states-transitions.md` | 52-screen inventory, navigation architecture, actor flow maps, UI state catalog (§11), state transition catalog (§12), screen ownership table, data scoping annotations |
| `06-completeness-sweep.md` | Known gaps — some may have UX implications |
| `findings-gaps.md` | 16 operational gaps with mobile impact — check if recommendations have UX blind spots |
| `patch-plan.md` | Remediation plan — check for UX coherence across workstreams |
| `review-findings.md` | 14 resolved findings (R1–R14) — verify no UX regression was introduced by the fixes |
| `README.md` | KB index + top 10 implementation constraints — check the constraints don't contradict screen-level UX guidance |

**Reference inputs (outside review scope — context only, do not review these):**

- `.prompts/v2.ssdl-screens.prompt.md` — generator spec for per-screen SSDL files. Those files (`docs/screens/`) were never generated, so `docs/core/` is the only screen documentation.
- Accessibility is out of scope repo-wide (see `AGENTS.md`) — the SSDL notation's `A11Y` section is deliberately unused in this project.

---

## Review Dimensions

For each dimension below, read the relevant sections and report findings. Be specific — name screens by number, quote states verbatim, and cite the containing section heading. Section anchor + verbatim quote is the primary citation; line numbers are optional (these docs are actively patched, so line numbers rot).

### 1. State Coverage & Coherence

§11 is a per-screen UI state catalog (~23 entries covering 52 screens). §12 is primarily an *entity-status* transition catalog (OnlineOrder, DeliveryTask, OrderClaim, …, Notification — 12 entities), plus screen-level "UI State Transitions" sections for exactly three screens: Task Detail (#16), Reconcile Empty Returns (#32), My Tasks — In-Progress (#51). Do not demand a §12 transition for every §11 UI state — that is not the catalog's contract. Verify instead:

- Does every screen in the inventory (#01–#52) have a §11 entry, or share one (a single entry may legitimately cover a screen group)? List genuinely uncovered screens in ONE finding with the full list.
- Where §11 states mirror entity statuses (e.g. a CLAIMED badge), do they align with §12 entity transitions — same status names, no UI state implying a transition §12 forbids?
- For the three screens that DO have §12 UI-transition sections (#16, #32, #51): do §11 state names match §12 source/target names exactly? Flag mismatches.
- Are there other screens complex enough to warrant their own §12 UI-transition section, like those three? (Multi-step forms and status-driven detail screens are the candidates.)
- Are there states referenced in workflow sequences (WF-01–WF-42) that don't appear in §11? Flag orphan references.
- Are any §11 state entries too vague to implement? (E.g. "Populated" with no description of what data is shown, or "Error" with no retry affordance.)
- Do error states specify what the user can do to recover (retry, go back, contact support)? Flag screens where error states are dead ends.

### 2. Navigation & Screen Flow

- Does every screen in the inventory appear in the navigation map (§10)? Flag screens with no nav map entry.
- Can every screen be reached from a tab, a stack push, a modal, or a deep link — with no orphan screens?
- Are there navigation dead ends? (Screens you can enter but can't leave without killing the app.)
- Does the outlet switcher pattern (UI pattern, not a screen) integrate cleanly with every outlet-scoped screen's navigation? Are there screens where the outlet switcher should appear but isn't documented?
- Are deep link targets (notification→screen mapping table) reachable when the app is in any state (cold launch, background, already on target screen)?

### 3. Component Consistency

- Are the same UI patterns described consistently across screens? (E.g. "Skeleton list" on one screen vs "Skeleton cards" on another — is the difference intentional?)
- Do confirmation dialogs follow a consistent pattern? (Title + message + confirm/cancel labels, destructive styling for irreversible actions.)
- Are empty states consistent in tone and structure? (Illustration + title + description + CTA pattern.)
- Do loading states consistently describe whether the user can interact with other parts of the screen during loading?
- Are form validation errors displayed consistently? (Inline field-level vs banner vs toast — is there a rule, and is it followed?)

### 4. Accessibility — OUT OF SCOPE (do not review)

Per the repo-wide rule in `AGENTS.md`, this app deliberately does not target accessibility compliance, and `docs/core/` contains no A11Y content by design. Do not report missing accessibility documentation as a finding; do not recommend `screen_reader` labels, touch-target sizes, contrast rules, or reduced-motion alternatives; do not propose adopting the SSDL `A11Y` pattern. In the Dimension Coverage table, record this dimension as "Out of scope per AGENTS.md". The dimension number is retained only so numbering stays stable.

### 5. Error Handling & Recovery UX

- Does every API-backed screen document what happens on: network failure, 401 (session expired), 403 (forbidden), 409 (conflict), 422 (business rule violation), 500 (server error)? A documented global pattern in `04-mobile-constraints-and-operations.md` counts as coverage — flag only screens needing special handling beyond the global pattern, or error codes with no global pattern at all.
- Are there screens where a 409 (version conflict) could occur but the UI doesn't document an auto-refresh or conflict resolution affordance?
- For multi-step flows (Staff Onboarding #49, Staff Offboard #50, Checkout #07, Complete Delivery #18): if the user abandons mid-flow, what state is preserved? Is there a resume path or does the flow reset?
- For idempotency-key replay (409 duplicate): does the UI treat this as success or show an error? Is this documented per-mutation screen?

### 6. Offline & Degraded UX

- Does every list screen document what happens when the network is unavailable? (Stale data + offline indicator vs empty state with retry?)
- For mutation screens (Complete Delivery #18, Delivery Failure #19, Walk-In Sale #20): is the retry-on-network-failure behaviour documented?
- Are there screens where the user could lose data on network failure? (Forms with unsaved input — is there a draft-save or "keep editing" pattern?)

### 7. Visual & Interaction Patterns

- Are status badges rendered consistently across all screens that show entity statuses? (Order status, task status, claim status, outlet status, vendor/product status, user status, notification status.)
- Is the traffic-light colour convention (PENDING:amber, CLAIMED:blue, etc.) applied consistently, or do some screens use different conventions?
- Are there interactive elements that lack a visual affordance? (Tappable rows that look like static text, buttons styled as links, etc.)
- Do confirmation dialogs for destructive actions consistently use the destructive styling pattern?
- Are there screens where the primary action is not visually dominant? (E.g. "Cancel" styled more prominently than "Save.")

### 8. Actor-Specific UX Coherence

- Trace a complete session for each of the 7 actor types (Customer, Outlet Operator, Delivery Agent, Cash Supervisor, Catalog Admin, Outlet Admin, Permission Admin). From login → first screen → primary workflow → session end, is every interaction documented?
- Are there actors whose first-screen-after-auth doesn't match their primary workflow? (E.g. a delivery agent landing on a catalog browse screen before they have tasks.)
- For actors who may hold grants on multiple outlets: is the outlet switcher behaviour consistent across all their screens?
- For the Permission Admin actor: does the Staff Onboarding wizard (#49) flow naturally from User Lookup (#44) and Grant Permission (#47), or does it feel bolted on?

### 9. Screen-Level Design Review (spot-check)

Deep-review these five screens, chosen to span the complexity range:

- **Simple list:** My Orders — Customer (#09) — is the pagination UX documented? Load-more vs endless scroll? Empty state?
- **Form with validation:** Walk-In Sale (#20) — are all validation error placements documented? Stock conflict UX? Swap entry flow?
- **Multi-step wizard:** Staff Onboarding (#49) — is the progress indicator documented? Can the user go back? What happens on mid-wizard API failure?
- **Confirmation flow:** Cash Report Accept (#30) — is the counted-vs-reported discrepancy UX documented? What if the supervisor enters a different amount?
- **Status-driven detail:** Claimed Order Detail (#14) — are all action buttons correctly shown/hidden per order status? Is the state transition from CLAIMED→READY_FOR_PICKUP→OUT_FOR_DELIVERY clearly communicated to the operator?

### 10. Cross-Cutting UX Debt

- Are there `[NEEDS CLARIFICATION]` markers or vague language ("context-dependent", "TBD", "post-MVP") that block UX implementation? List them all with screen references.
- Are there screens whose purpose overlaps with another screen? (E.g. two screens showing the same data with slightly different filters — could they be merged?)
- Are there screens that exist in the inventory but have no clear entry point from any actor's navigation flow?
- Does the mobile app need a "Settings" or "About" screen? Is it intentionally excluded or accidentally missing?

---

## Output Format

Write findings to `docs/core/ui-ux-review.md`. Use this structure:

```
# UI/UX Comprehensive Review

## Verdict

[2–3 sentences: can a mobile team implement from this KB as-is? Name the top 3 blockers.]

## Dimension Coverage

| Dimension | Result |
|---|---|
| 1. State Coverage & Coherence | UX-01, UX-04 |
| 2. Navigation & Screen Flow | No findings |

Every dimension gets a row. "No findings" must be explicit — silence is indistinguishable from a skipped check.

## Summary

| # | Severity | Dimension | Finding |
|---|---|---|---|
| UX-01 | HIGH | ... | ... |

Order findings by severity (HIGH first).

## Findings

### UX-01: [title]

**Dimension:** [1-10 from above]
**Screens affected:** [#NN, #NN]
**Evidence:** [section heading + verbatim quote; line numbers optional]
**What's wrong:** [specific issue]
**User impact:** [what the user experiences]
**Recommendation:** [concrete fix]
**Related:** [GAP-NN / R-NN if this overlaps a tracked item; omit otherwise]

---
```

## Guardrails

- **Be specific.** Name screen numbers, state names, and workflow IDs. Cite by section heading + verbatim quote — the docs are actively patched, so bare line numbers go stale.
- **Verify mechanically.** Coverage checks (every screen in §11, every screen in the nav map, ownership-table completeness) must be done with scripted greps over the docs, reporting exact counts — not by eyeballing a 1,400-line file.
- **Deduplicate against the registries.** `findings-gaps.md` (GAP-01–16), `review-findings.md` (R1–14), and `patch-plan.md` already track known issues. If your finding overlaps one, cite the GAP/R ID in **Related:** and report only what the UX lens adds. Do not re-report a tracked gap as new.
- **Collapse systemic issues.** If the same defect affects many screens (e.g. missing §11 entries), write ONE finding with the full affected-screen list — not one finding per screen.
- **Touch only the output file.** Write `docs/core/ui-ux-review.md` and nothing else. Do not edit the KB documents, even for typos you're certain about — fixes go through the patch plan.
- **Respect the MVP scope holds.** Per `AGENTS.md`, the following are deliberately on hold — do not flag their absence or recommend them: animations/motion design, per-screen analytics, i18n/localization, dark mode/theming, biometric auth, real-time transport (FCM-push-triggered refresh is the documented pattern), tablet/landscape layouts, custom cache-TTL policy. The Settings/About question (Dimension 10) remains legitimately open.
- **Be actionable.** Every finding must include a concrete recommendation.
- **Prioritise ruthlessly.** HIGH = blocks implementation or creates a broken user experience. MEDIUM = inconsistent or confusing but functional. LOW = cosmetic or edge-case.
- **Don't re-review backend correctness.** If an API returns the wrong data, that's a backend concern. If the UI can't display that data coherently, that's a UX concern.
- **Don't invent screens or features.** Ground every finding in what the docs already describe.
- **Flag under-specification.** If a screen description is too vague to implement ("Populated: shows order data"), flag it as under-specified even if nothing is technically "wrong."
