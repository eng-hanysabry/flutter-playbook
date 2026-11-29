# Needs Agent Review — Lesson Intake Queue

This directory holds **unreviewed candidate lessons** submitted automatically from project branches (`project/<project-id>`).

Using one file per submission eliminates Git merge conflicts and lesson ID collisions when multiple Flutter projects contribute concurrently.

## How Intake Works (App Agents)

When a verified bug fix produces a genuinely new lesson or a material improvement to an existing canonical lesson:

1. Create a new file in this directory on `project/<project-id>`:
   - Filename format: `<project-id>-<YYYYMMDD-HHMM>-<short-slug>.md` (lowercase ASCII, hyphens only; e.g. `moaleg-m-20261129-1630-cubit-emit-after-close.md`).
2. Start the file with the intake header (do **not** assign a canonical numeric ID like `UI-011` yet):

```markdown
## [PENDING] Short, specific lesson title

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/state-and-lifecycle.md
- **Action:** create
```

   - For an improvement to an existing canonical lesson, set `- **Action:** update (STATE-001)`.
   - Valid `Target topic` values:
     - `lessons/state-and-lifecycle.md`
     - `lessons/ui-and-widgets.md`
     - `lessons/network-and-api.md`
     - `lessons/navigation-and-platform.md`
3. Include all standard `LESSON_TEMPLATE.md` fields below the intake header.
4. Commit and push `project/<project-id>`.
5. GitHub Actions (`playbook-intake-automerge.yml`) validates the file and auto-merges safe intake PRs (`lessons/needs-agent-review/**` and `projects/registry/*.json`) into `main`, then syncs `main` back into all `project/*` branches.

## How Promotion Works (Review Agent)

When reviewing pending files in `lessons/needs-agent-review/` (manually or on a schedule):

1. Read every pending `.md` file in `lessons/needs-agent-review/` (excluding this `README.md`) and compare against canonical `lessons/*.md`.
2. For each file:
   - **Duplicate root cause + equivalent solution:** delete the pending file (no canonical change needed).
   - **Same root cause + materially better verified solution:** merge the improvement into the existing canonical lesson in `lessons/*.md` and delete the pending file.
   - **New confirmed root cause:** assign the next sequential ID in the target topic file (`STATE-###`, `UI-###`, `NET-###`, `NAV-###`), strip project-specific bleed (hardcoded fonts, brand colors, private endpoints, opaque internal rule numbers), verify all 17 `LESSON_TEMPLATE.md` fields and `Related lessons` cross-references, append to the target `lessons/*.md`, update `INDEX.md`, and delete the pending file.
3. Run `node scripts/validate_playbook.mjs` and confirm `ERRORS=0`.
4. Commit and push to `main` (or merge the review PR into `main`).
5. GitHub Actions (`playbook-sync-project-branches.yml`) automatically merges `main` back into every active `project/*` branch.
