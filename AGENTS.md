# AGENTS.md

## Source-of-Truth Relationship

`docs/core/` in this repo is a **derived projection** of the backend system model. The canonical source of truth lives in
`../nyange/docs/`. The two must agree at all times on every concept they share. Any change to a mobile doc section that touches
system behaviour, API contracts, domain entities, permissions, or state transitions must be traced back to the backend source files
and applied there too — before the task is considered done.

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

A single change may match multiple rows — patch all matching backend files.

### What does NOT require backend sync

The following content lives exclusively in the mobile knowledge base. Changes here need no backend update.

- Screen inventory — screen names, layouts, component structure
- Navigation architecture — tab bars, stack routes, deep-link paths
- Actor flow maps (Section 9) — entry points and navigation paths between screens
- UI state patterns — loading, empty, error, and offline states; NetworkBanner; stale-data timestamps
- Screen-level copy — button labels, placeholder text, error message wording surfaced to the user
- Pull-to-refresh and retry UX behaviour
- Client-side caching TTLs and refresh triggers
- Post-MVP notes and future considerations

If you are unsure whether a change is system-model or mobile-only, default to checking the backend.

---

## Patching Protocol

Apply every cross-repo change exhaustively. When done, there must be no file in either repo that still describes the superseded
behaviour, no cross-file contradiction, and no ambiguity about how the system works.

1. **Identify the blast radius across both repos.** Before editing anything, list every mobile section and every backend source file
   that references the changed concept. Use the table above as the starting point; do not skip files that clearly reference the
   concept even if they are not listed.

2. **Mobile docs first, then backend.** Since mobile docs are the derived projection, start edits here — they capture the
   mobile-facing view of the change. Then propagate to the backend source files using the canonical vocabulary those files define.

3. **Backend vocabulary is authoritative.** Field names, status values, event names, Cedar action IDs, and
   precondition/postcondition statements in the backend source files are the canonical terms. The mobile docs must mirror them
   exactly — no paraphrasing that diverges from the authoritative term.

4. **Eliminate contradictions.** If a file previously stated X and the change says not-X, rewrite that file completely. No
   superseded statement may remain unless it is explicitly marked deprecated with a reason.

5. **Resolve ambiguities explicitly.** If the change leaves a detail unspecified, decide what it should be, state the decision
   inline, and apply it consistently across both repos. Do not leave anything open to interpretation.

6. **Verify before closing.** Re-read every file you touched in both repos. If any sentence still implies the old behaviour, fix it
   before reporting done.

**Output format:** patches file by file across both repos, each with a one-line note stating what changed and why.
