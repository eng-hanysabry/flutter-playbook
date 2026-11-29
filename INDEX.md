# Company Flutter Bug Playbook Index

## Mandatory Pre-Investigation Knowledge Retrieval Protocol (Strict Gate)

For every Flutter engineering task, before investigating, reading, or modifying application code:
1. **Verify Worktree & Read Foundation:** Verify project registration and branch `project/<project-id>`, then read `GLOBAL_AGENT_RULES.md` and this `INDEX.md`.
2. **Search Lessons by Topic & Pattern:** Identify matching topic file(s) from the table below. Search for existing lessons related to the reported issue, including relevant concepts, architectural components, symptom keywords, implementation mechanisms, and previous bug patterns.
3. **Read Lessons Completely:** Read all identified relevant lessons completely from beginning to end. If a relevant lesson cannot be found or read, report that explicitly before proceeding.
4. **Internal Relevance Evaluation & Multi-Lesson Combination (Visible Preflight):**
   - Identify which previous lessons apply and explain their relevance before inspecting or modifying application code.
   - Combine multiple lessons when evidence supports their relevance to different facets of the problem.
   - Treat lessons as investigation guidance rather than predetermined diagnoses.
   - Emit the mandatory visible preflight block before inspecting any application source code:
     ```
     PLAYBOOK PREFLIGHT
     - Project ID: <project-id>
     - Worktree and branch: <path> (<branch>)
     - Relevant lessons found: <lesson-ids or 'None'>
     - Why each lesson is relevant: <brief explanation per lesson>
     - Investigation areas suggested by the lessons: <suggested focus areas>
     - Knowledge retrieval completed.
     ```
5. **Only Then Proceed:** Only after steps 1-4 are verified in execution order and the visible preflight is shown may application code investigation and implementation begin.

> [!IMPORTANT]
> **Integrity Requirement:** Never claim a lesson was applied if it was read after application investigation or implementation started. Never claim pre-investigation reads occurred unless the execution order in the tool trace explicitly proves it.

## Multi-Layer Investigation & Cross-Feature Consistency
- **Multi-layer root-cause analysis:** Select investigation categories based on evidence (business logic, state management, event ordering, API synchronization, widget lifecycle, shared caches, navigation, recovery). See `GLOBAL_AGENT_RULES.md` Section 3.
- **Cross-feature behavioral consistency:** Different features may use different state-management architectures, but when implementing the same business operation, they must satisfy the same expected business behavior without forcing identical architecture. See `GLOBAL_AGENT_RULES.md` Section 4.
- **Prioritized scenario coverage:** Test selection must prioritize scenarios relevant to failure and regression risk (rapid repeated actions, out-of-order responses, boundary values, state clobbering, cross-feature parity). See `GLOBAL_AGENT_RULES.md` Section 6.

| Work area / category | Read | Includes | Current IDs |
|---|---|---|---|
| State management, Cubit, BLoC, Riverpod, Provider, `flutter_modular` DI, async state, controllers, streams, disposal, role switching | `lessons/state-and-lifecycle.md` | optimistic counters, `copyWith` zero reset, `Modular.get` child DI, error alert spam, same-mode role switch isolation, emit after close, stale async results | `STATE-001` – `STATE-004` |
| Screens, widgets, forms, responsive layout, themes, ScreenUtil, RTL/localization, typography, HTML/WebView, accessibility, shared components | `lessons/ui-and-widgets.md` | `VoidCallback` tear-off bug, scaffold ambient layers, disabled product variants, WebView Base64 images, schedule sorting/chips, persistent upload slots, zero-rating analytics, CMS HTML/FAQ height, Arabic descender clipping (buttons & micro-badges), translucent `SliverAppBar` double-alpha & parallax squish, form keep-alive persistence, `ScreenUtil` test `physicalSize` & `Row` overflow, RTL `Row` ordering & `BorderRadiusDirectional` | `UI-001` – `UI-014` |
| REST/GraphQL, Dio, repositories, DTO/entity mapping, pagination, search, cache, retry, offline handling, auth refresh | `lessons/network-and-api.md` | transaction direction polarity, covariant `List<Model>` / `firstWhere` `TypeError`, global Dio no-internet interceptor, synthetic offline write fallbacks & cache invalidation | `NET-001` – `NET-004` |
| Navigation, `flutter_modular` routes, deep links, app lifecycle, notifications, maps/location, uploads, native Android/iOS, build/release | `lessons/navigation-and-platform.md` | Modular `r.child` trailing slash, `analysis_options.yaml` `analyzer.exclude` performance, route disposal, async context, permissions, plugin lifecycle, Podfile/Gradle and platform differences | `NAV-001` – `NAV-002` |
| **Needs Agent Review (Unreviewed Intake Queue)** | `lessons/needs-agent-review/` | New/updated candidate lessons auto-merged from `project/*` branches awaiting Playbook Agent Review and canonical ID assignment | `PENDING` |

## Needs Agent Review intake & promotion

- **App agents:** Write new verified lessons or proposed improvements to `lessons/needs-agent-review/<project-id>-<YYYYMMDD-HHMM>-<short-slug>.md` on `project/<project-id>` (never edit canonical `lessons/*.md` directly from app branches). GitHub Actions validates (`scripts/validate_playbook.mjs`) and auto-merges safe intake PRs into `main`, then syncs `main` back into all `project/*` branches.
- **Preflight check:** Read canonical `lessons/*.md` first, and scan `lessons/needs-agent-review/` for any fresh unreviewed candidates matching the task (treat unreviewed entries with caution until promoted).
- **Review Agent (Fixed Mandatory Rule):** Reviews all pending `lessons/needs-agent-review/*.md` and any unmerged `project/*` branch commits, deduplicates, assigns canonical IDs, promotes approved lessons into `lessons/*.md`, updates this `INDEX.md`, deletes processed intake files, validates with `node scripts/validate_playbook.mjs` (`ERRORS=0`), merges/pushes to `main`, and **mandatorily merges `main` back into every `project/*` branch** (local worktrees + remote) confirming all branches are clean and synced.

## Deduplication (mandatory)

Compare confirmed root cause, trigger/reproduction conditions, affected lifecycle, category/data-flow tags, package/platform/version applicability, unsafe pattern, preferred solution, exceptions and regression behavior—not just title/error text.

- Same root cause + materially same solution: reuse; no duplicate lesson, commit, or push.
- Same root cause + better verified solution: improve the existing canonical lesson once.
- Same symptom + different confirmed cause: create a separate linked lesson.
- Same general issue + unique non-sensitive project context: retain one general lesson and add only unique project notes.
- Unclear cause or unverified fix: keep as a candidate; do not publish as an approved rule.
- Multiple solutions valid for different SDK/platform/architecture conditions: preserve explicit variants.

## Scope and privacy

- Shared lessons are reusable engineering principles.
- Project-specific notes describe only unique, non-sensitive API or architecture context.
- Project branches are contribution lanes, not access-control boundaries. Anything merged to `main` is visible to all repository readers. Do not store secrets, customer data, private endpoints or confidential business rules.

## Project branches & ID allocation

- Use one persistent external branch per registered application: `project/<project-id>`. This branch belongs to `flutter-playbook`, never to the application repository.
- Before assigning a new lesson ID, sync with `origin/main` and choose the next unused sequential ID in the target topic file (`STATE-###`, `UI-###`, `NET-###`, `NAV-###`). When merging concurrent project branches into `main`, renumber any colliding IDs and update all `Related lessons` cross-references so every lesson ID remains globally unique.

## Suggested classification tags

Categories: forms, lists/pagination, detail views, dashboards, authentication, permissions, navigation, search, maps, realtime, payments, media, profile/settings, onboarding, multitenancy, shared components, responsive UI, background tasks, build/release, architecture/state, API/data, performance/memory, security, testing, other.

Lifecycle: initial-load, refresh-reload, pagination, search-debounce, submit, update-save, delete, navigation-dispose, background-resume, offline-reconnect, retry-timeout-cancel, concurrent-race, cache-invalidation, realtime-events, notification-deeplink, permission-change, auth-refresh, tenant-switch, upload-cancel-retry, resize-rotation, localization, build-install-release.
