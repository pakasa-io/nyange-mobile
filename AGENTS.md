# AGENTS.md

## Source-of-Truth Relationship

`docs/core/` in this repo is a **derived projection** of the backend system model. The canonical source of truth lives in
`../nyange/docs/`. The two must agree at all times on every concept they share. Any change to a mobile doc section that touches
system behaviour, API contracts, domain entities, permissions, or state transitions must be traced back to the backend source files
and applied there too — before the task is considered done.

---

## Repo-Wide Rule: Accessibility (A11Y) Is Out of Scope

This app deliberately does **not** target accessibility compliance. That is a product decision, not an oversight or a gap. The rule
applies to every file in this repo and to all agent work — docs, screen specs, prompts, reviews, and future app code.

- **Do not add accessibility content anywhere.** No `A11Y` sections, `screen_reader` labels, `announce_when_visible` behaviours,
  focus-order specs, touch-target (`>=44pt`) or contrast (WCAG) requirements, or reduced-motion alternatives — in `docs/core/`,
  `docs/screens/`, prompts, or code.
- **Do not flag missing accessibility as a gap or finding.** Reviews, sweeps, and coverage tables record it as
  "out of scope per AGENTS.md", nothing more.
- **Do not strip platform defaults.** Whatever accessibility behaviour UI frameworks emit by default may remain; just do not
  specify, extend, or document it.
- The SSDL notation (`.specs/ssdl/`) defines an `A11Y` section and its example (`examples/login.ssdl`) demonstrates it. Those files
  document the notation, not this project — leave them as they are, and do not use that section in generated screen specs.
- Reversing this decision requires updating this section first, then reintroducing A11Y via the Patching Protocol.

---

## Repo-Wide Rule: MVP Scope Holds

The following are deliberately on hold for the MVP, with the same handling as the A11Y rule above: do not add content for them in
docs, screen specs, prompts, or code; do not flag their absence as a gap or finding. Coverage tables and reviews record them as
"on hold per AGENTS.md". Reversing a hold means updating this table first, then applying the Patching Protocol.

| On hold | MVP does instead | Note |
|---|---|---|
| Animations / motion design | Platform-default transitions only | SSDL `ANIMATION` section stays unused |
| Per-screen analytics | Crash reporting only | No event taxonomy; no `ANALYTICS` sections in screen specs |
| i18n / localization | English copy only | Centralize all user-facing strings in one module from day one so this stays cheap to reverse |
| Dark mode / theming | Light theme only | Status colours stay on design-system theme tokens (`05` §12) |
| Biometric login / remember-me | Phone + OTP via Cognito, nothing more | — |
| Real-time transport (WebSocket, polling) | FCM-push-triggered refresh (OP-24) + pull-to-refresh + 409 auto-refresh | Clarification resolved in `06-completeness-sweep.md` |
| Tablet / landscape layouts | Portrait phone only | — |
| Designed cache-TTL policy | Refetch-on-focus with data-library defaults | No custom TTL matrix |

**Settings/About screen: explicitly undecided** — an open product question, not a hold. Neither add one nor document its exclusion
until the decision lands; reviews may legitimately surface it as open.

---

## Required Working Loop

1. **Check `git status`** — avoid overwriting user changes.
2. **Read `docs/core/README.md`** — orient on the knowledge base structure and the system summary before touching any file.
3. **For system-model changes, read the relevant backend source files in `../nyange/docs/` first** — this establishes the canonical
   vocabulary before you write anything. Field names, status values, event names, and Cedar action IDs are set by the backend; do
   not invent them from the mobile side.
4. **Make the smallest change that satisfies the request** and preserves consistency with the backend source of truth.
5. **For screen-level work, read the relevant `docs/screens/` SSDL file alongside `05-screens-states-transitions.md`** before
   editing — screen specs must not introduce state transitions, permission gates, or API calls that are not already documented in
   `docs/core/`.
6. **After any structural change** (new entity, new operation, new screen added or removed), update
   `docs/core/06-completeness-sweep.md` to keep the coverage tables current.
7. **Apply cross-repo sync** per the protocol below whenever the change touches system-model content.

---

## Cross-Repo Doc Sync: Mobile ↔ Backend

### What requires backend sync

Not every mobile doc change needs a backend update. Use this table to decide. If the changed content falls under a row below, the
corresponding backend files must also be patched.

| Changed mobile section | Backend source files to patch |
|---|---|
| `01-domain-and-rules.md` — entity definitions, business rules, invariants, glossary terms | `00-start-here/glossary.yml`, `01-business/**`, `04-modules/*/domain/*.yml`, `04-modules/*/invariants.yml` |
| `02-access-and-workflows.md` — auth lifecycle, Cedar grants, actor permission boundaries, workflow steps | `04-modules/*/workflows/*.yml`, `04-modules/*/authorization-matrix.yml`, `03-platform/authorization-action-catalog.yml`, `identity-access/operational-access-recipes.yml` |
| `03-api-surface.md` — endpoint shapes, request/response fields, error codes, UX contracts | `04-modules/*/openapi.yml`, `02-engineering/api-standards.yml`, `02-engineering/error-catalog.yml` |
| `04-mobile-constraints-and-operations.md` — **system-behaviour content only**: idempotency rules, pagination contracts, rate-limit headers, operation catalog entries, entity operation matrix | `02-engineering/idempotency-and-concurrency.yml`, `02-engineering/request-guardrails.yml`, `04-modules/*/openapi.yml` |
| `05-screens-states-transitions.md` — **state/transition content only**: state transition catalog (Section 12), entity lifecycle steps | `04-modules/*/state-catalog.yml`, `04-modules/*/state-transitions.yml`, `04-modules/*/lifecycles.yml` |
| `06-completeness-sweep.md` — entity/workflow/screen coverage tables | All files relevant to the added or removed concept (use rows above to determine which) |

A single change may match multiple rows — patch all matching backend files. When `docs/core/` gains new files or changes scope,
update this correspondence map.

### What does NOT require backend sync

The following content lives exclusively in the mobile knowledge base. Changes here need no backend update.

- Screen inventory — screen names, layouts, component structure
- Navigation architecture — tab bars, stack routes, deep-link paths
- Actor flow maps (Section 9) — **screen entry points and navigation paths only**; any permission references or workflow entry
  conditions within Section 9 DO require backend sync if they diverge from documented Cedar grants or workflow preconditions
- UI state patterns — loading, empty, error, and offline states; NetworkBanner; stale-data timestamps
- Screen-level copy — button labels, placeholder text, error message wording surfaced to the user
- Pull-to-refresh and retry UX behaviour
- Client-side caching TTLs and refresh triggers
- Post-MVP notes and future considerations

**If you are unsure whether a change is system-model or mobile-only, default to checking the backend before writing.**

---

## Screen Specs and `docs/core/` Relationship

Screen specs under `docs/screens/` are the implementation-level surface; `docs/core/` is the authority they reference. The
hierarchy is: backend source docs → `docs/core/` → `docs/screens/`.

- A screen spec must not define a state transition not present in `05-screens-states-transitions.md` (Section 12).
- A screen spec must not reference a Cedar action, API endpoint, or field name not documented in `docs/core/`.
- When a screen spec is added or updated, verify that the operations it invokes are listed in `04-mobile-constraints-and-operations.md`
  and that any new screen is recorded in the screen inventory in `05-screens-states-transitions.md`.

---

## Patching Protocol

Apply every cross-repo change exhaustively. When done, there must be no file in either repo that still describes the superseded
behaviour, no cross-file contradiction, and no ambiguity about how the system works.

1. **Identify the blast radius across both repos.** Before editing anything, list every mobile section and every backend source file
   that references the changed concept. Use the table above as the starting point; do not skip files that clearly reference the
   concept even if they are not listed. Include `06-completeness-sweep.md` if the change adds or removes an entity, operation, or
   screen.

2. **Check backend vocabulary before writing.** Read the relevant backend source files to establish canonical terms — field names,
   status values, event names, Cedar action IDs, precondition/postcondition language. The backend defines the vocabulary; do not
   introduce terms from the mobile side.

3. **Apply to mobile docs using canonical vocabulary.** Write the mobile doc changes using the terms established in step 2. No
   paraphrasing that diverges from the authoritative term, no stale field names, no superseded workflow steps.

4. **Patch backend docs if they need updating.** If the change reveals that a backend source file is also missing, wrong, or
   incomplete, patch it now — but do not introduce new canonical terms originating from the mobile side.

5. **Eliminate contradictions.** If a file previously stated X and the change says not-X, rewrite that file completely. No
   superseded statement may remain unless it is explicitly marked deprecated with a reason.

6. **Resolve ambiguities explicitly.** If the change leaves a detail unspecified, decide what it should be, state the decision
   inline, and apply it consistently across both repos. Do not leave anything open to interpretation.

7. **Verify before closing.** Re-read every file you touched in both repos. If any sentence still implies the old behaviour, fix it
   before reporting done.

**Output format:** patches file by file across both repos, each with a one-line note stating what changed and why.
