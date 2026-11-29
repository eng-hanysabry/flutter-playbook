## [PENDING] CI intake auto-merge end-to-end verification

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/state-and-lifecycle.md
- **Action:** create
- **Scope:** Shared (ci-smoke-test)
- **Categories:** testing
- **Lifecycle:** initial-load
- **Technical areas / data flow:** CI intake validation smoke test
- **Applies when:** Automated verification of the Needs Agent Review intake workflow
- **Symptom:** Temporary smoke-test entry used to confirm CI intake auto-merge to main and automatic back-sync to project branches.
- **Reproduction:** Push a valid intake file under lessons/needs-agent-review/ on a project/* branch.
- **Root cause:** Temporary CI verification fixture (removed immediately after confirming end-to-end workflow execution).
- **Rule:** Temporary CI verification fixture — delete after verification passes.
- **Bad pattern:**

```dart
// Temporary smoke-test placeholder (bad)
```

- **Good pattern:**

```dart
// Temporary smoke-test placeholder (good)
```

- **Why this solution is preferred:** Confirms end-to-end GitHub Actions automation with real intake validation, merge to main, and back-sync to all project branches.
- **Exceptions / caveats:** Temporary fixture only; removed immediately after workflow verification.
- **Regression scenario:**
  - **Given** a valid intake file pushed to project/ci-smoke-test
  - **When** playbook-intake-automerge.yml executes on GitHub Actions
  - **Then** the intake is validated, auto-merged to main, and synced back into all project/* branches
- **Automated test:** 
ode scripts/validate_playbook.mjs
- **Verification:** Verified locally and via GitHub Actions end-to-end run.
- **Related lessons:** None