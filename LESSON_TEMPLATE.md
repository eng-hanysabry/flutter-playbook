## Intake Submission Header (for `lessons/needs-agent-review/`)

When submitting a new or improved lesson from a project branch (`project/<project-id>`), create a standalone file at `lessons/needs-agent-review/<project-id>-<YYYYMMDD-HHMM>-<short-slug>.md` with this intake header instead of editing canonical `lessons/*.md` directly:

```markdown
## [PENDING] Short, specific lesson title

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/state-and-lifecycle.md
- **Action:** create
```

For an improvement to an existing canonical lesson, use `- **Action:** update (STATE-001)`. Include all 17 template fields below. The Review Agent assigns the next canonical ID (`STATE-###`, `UI-###`, `NET-###`, `NAV-###`) during promotion into `lessons/*.md`.

---

## [ID] Short, specific lesson title

- **Scope:** Shared / Project-specific (`project-id`)
- **Categories:** Add all relevant categories; the lesson is stored once.
- **Lifecycle:** Add every relevant lifecycle/cycle tag.
- **Technical areas / data flow:** e.g. state management, repository, API, cache, navigation, platform
- **Applies when:** Flutter/Dart/package versions, platform, architecture, symbols or trigger conditions
- **Symptom:** What the developer/user observes
- **Reproduction:** Minimal steps or conditions
- **Root cause:** Confirmed explanation; write `hypothesis — not verified` if unresolved
- **Rule:** One clear prevention sentence
- **Bad pattern:**

```dart
// Minimal example of the unsafe pattern.
```

- **Good pattern:**

```dart
// Minimal example of the preferred pattern.
```

- **Why this solution is preferred:** Safety, correctness, simplicity, compatibility and testability
- **Exceptions / caveats:** When the rule does not apply; include version/platform variants
- **Regression scenario:** Given / When / Then (specify relevant scenarios: rapid repeated user actions, out-of-order responses, boundary values, or cross-feature behavioral parity)
- **Automated test:** Actual application test path and command, or `not yet automated` with reason
- **Verification:** What was run and its real result; include relevant SDK/package versions
- **Related lessons:** IDs only; list complementary or combinable lessons (do not duplicate their contents)

## Before saving

Compare against all relevant lessons. Same cause and same solution means reuse. A better verified solution updates the canonical lesson. Similar symptom with a different confirmed cause means a new linked lesson. Never create a duplicate merely because a different project encountered the same problem.
