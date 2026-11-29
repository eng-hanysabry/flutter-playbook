# Navigation and platform lessons

Add verified lessons about navigation, deep links, app lifecycle, notifications, maps/location, uploads, native Android/iOS, plugins, Podfile/Gradle and build/release. Before adding, compare existing lessons by root cause and solution. Use `LESSON_TEMPLATE.md`.

---

## [NAV-001] Never append a trailing slash when navigating to a Flutter Modular `r.child` route

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** navigation, authentication, shared components
- **Lifecycle:** submit, navigation-dispose
- **Technical areas / data flow:** Flutter Modular (`flutter_modular`), `RouteManager.child`, `Modular.to.navigate`, BLoC navigation listeners
- **Applies when:** Flutter 3.x / Dart 3.x using `flutter_modular` (`r.module('/auth', ...)` with `r.child('/login', ...)`)
- **Symptom:** After a BLoC/Cubit emits a terminal success state (e.g. registration OTP verified), the success toast displays normally, but the app stays stuck on the current screen indefinitely and never transitions to the target screen.
- **Reproduction:** Register a child route with `r.child('/login', child: ...)` inside a module mounted at `/auth`, then invoke `Modular.to.navigate('/auth/login/', arguments: false)` (with a trailing slash) from a sibling route such as `/auth/otp`.
- **Root cause:** In Flutter Modular, a trailing slash (`/auth/login/`) is only matched by a module root child (`r.child('/')`, e.g. `/auth/`). A named child route registered as `r.child('/login', ...)` does not match `/auth/login/`, causing `Modular.to.navigate` to fail silently and leave the user on the previous screen.
- **Rule:** Always match the exact registered path without a trailing slash when navigating to a `r.child('/name', ...)` route (e.g. `Modular.to.navigate('/auth/login')`), reserving trailing slashes strictly for module roots (`r.child('/')`, e.g. `/auth/`).
- **Bad pattern:**

```dart
// AuthModule registers r.child('/login', ...)
Modular.to.navigate('/auth/login/', arguments: false); // BUG: trailing slash fails to match /login
```

- **Good pattern:**

```dart
// Exact child route path without trailing slash
Modular.to.navigate('/auth/login', arguments: false);
```

- **Why this solution is preferred:** Matches Flutter Modular's exact route-tree resolution, prevents silent navigation no-ops on post-submit transitions, and is directly verifiable via `ModularApp` widget navigation tests.
- **Exceptions / caveats:** Navigating to a module's root `r.child('/', ...)` route (such as `'/auth/'` or `'/home/'`) intentionally uses the trailing slash.
- **Regression scenario:**
  - **Given** an authenticated/registration OTP screen mounted at `/auth/otp` inside a module defining `r.child('/login', ...)`
  - **When** OTP verification succeeds and emits `AuthStatus.registrationOtpVerified`
  - **Then** the screen displays the success alert and navigates cleanly to `/auth/login`, unmounting `OtpPage`
- **Automated test:** `test/features/shared/auth/presentation/pages/register_otp_flow_test.dart` (`flutter test test/features/shared/auth/presentation/pages/register_otp_flow_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all 57 auth/phone/validator tests passed and `dart analyze lib test` reported `No issues found!`.
- **Related lessons:** `[STATE-002]`

---

## [NAV-002] Exclude generated Dart files, build/SDK caches, and non-Dart tooling folders in `analysis_options.yaml` to speed up `flutter analyze` and the IDE Analysis Server

- **Scope:** Shared (`moaleg-m`)
- **Categories:** build/release, performance/memory, shared components
- **Lifecycle:** build-install-release
- **Technical areas / data flow:** `analysis_options.yaml`, Dart Analysis Server, `flutter analyze`, `dart analyze`, `build_runner` generated files (`*.g.dart`, `*.freezed.dart`, `*.gr.dart`, `*.mocks.dart`, `*.config.dart`)
- **Applies when:** Any Flutter 3.x / Dart 3.x application or monorepo using code generation (`drift`, `freezed`, `json_serializable`, `auto_route`, `mockito`, `injectable`), FVM/Gradle caches, or large non-Dart workspace folders (`docs/`, `node_modules/`, IDE/scratch/spec directories)
- **Symptom:** `flutter analyze`, `dart analyze`, CI gates, and IDE autocomplete/diagnostics become slow (often tens of seconds to minutes) and flood analyzer output with hundreds of noisy lint infos from generated files (such as `unnecessary_const`, `unnecessary_this`, or `library_private_types_in_public_api` inside `*.g.dart`) or unrelated tooling folders.
- **Reproduction:** Run `flutter analyze` in a Flutter workspace containing `build_runner` output (`**/*.g.dart`, `**/*.freezed.dart`), `.fvm/`, `.gradle_cache/`, `build/`, `.dart_tool/`, or large documentation/spec directories when `analysis_options.yaml` lacks a comprehensive `analyzer.exclude` block.
- **Root cause:** Without explicit `analyzer.exclude` globs, the Dart Analysis Server watches, indexes, and runs lint rules across generated Dart files, cached SDK/build artifacts, and non-Dart workspace folders, wasting CPU/memory on every analysis pass and polluting real developer diagnostics with generated-code noise.
- **Rule:** Configure `analyzer.exclude` in `analysis_options.yaml` to exclude generated Dart outputs (`**/*.g.dart`, `**/*.freezed.dart`, `**/*.gr.dart`, `**/*.mocks.dart`, `**/*.config.dart`, `lib/generated/**`, `lib/l10n/generated/**`), build/SDK/cache directories (`build/**`, `.dart_tool/**`, `.fvm/**`, `.gradle_cache/**`), and non-Dart tooling/docs directories (`.cursor/**`, `.vscode/**`, `docs/**`, `node_modules/**`, `scratch/**`, `bricks/**`, `pipeline/**`, spec/delivery folders) while preserving `package:flutter_lints/flutter.yaml` for Flutter apps.
- **Bad pattern:**

```yaml
include: package:flutter_lints/flutter.yaml

# BAD: No analyzer.exclude for generated files, build/SDK caches, or non-Dart tooling folders.
# Every flutter analyze run indexes *.g.dart / *.freezed.dart / .fvm / docs / scratch and emits
# hundreds of generated-file lint infos while slowing down the IDE Analysis Server.
```

- **Good pattern:**

```yaml
include: package:flutter_lints/flutter.yaml # Use package:lints/recommended.yaml for pure Dart packages

analyzer:
  exclude:
    # Build, SDK, and cache folders
    - build/**
    - .dart_tool/**
    - .fvm/**
    - .gradle_cache/**

    # Non-Flutter / tooling / documentation folders
    - .cursor/**
    - .vscode/**
    - docs/**
    - node_modules/**
    - scratch/**
    - bricks/**
    - pipeline/**
    - ai-specs/**
    - AI-Specs/**

    # Generated Dart files (still importable; skips noisy lint analysis)
    - '**/*.g.dart'
    - '**/*.freezed.dart'
    - '**/*.gr.dart'
    - '**/*.mocks.dart'
    - '**/*.config.dart'
    - lib/generated/**
    - lib/l10n/generated/**
```

- **Why this solution is preferred:** Cuts local and CI `flutter analyze` execution time, reduces IDE Analysis Server RAM/CPU usage, and eliminates generated-code lint noise so real warnings and errors stand out immediately.
- **Exceptions / caveats:**
  - Excluding `**/*.g.dart` / `**/*.freezed.dart` suppresses diagnostics *inside* those generated files while keeping them fully visible to type resolution when imported by handwritten Dart code.
  - Preserve `include: package:flutter_lints/flutter.yaml` in Flutter applications (only use `package:lints/recommended.yaml` in pure Dart packages that do not depend on `flutter_lints`).
  - **Never** add handwritten application directories (`lib/features/**`, `test/**`) to `analyzer.exclude` to hide real analyzer errors or warnings.
  - Keep project-specific temporary delivery/artifact folder names (if any) in that project's own `analysis_options.yaml` rather than assuming every repository shares those folder names.
- **Regression scenario:**
  - **Given** a Flutter workspace with Drift/Freezed/Mockito generated files (`*.g.dart`, `*.freezed.dart`, `*.mocks.dart`), `.fvm`/build caches, and documentation folders
  - **When** `flutter analyze --no-pub` runs after configuring `analyzer.exclude`
  - **Then** analyzer skips generated files and non-Dart folders, completes faster with zero generated-code lint noise, and still catches every real error and warning in handwritten `lib/` and `test/` code
- **Automated test:** Verified via `flutter analyze --no-pub` / `tool/verify.ps1 -Fast` (CI/CLI check rather than a Dart unit test; `analysis_options.yaml` is static analyzer configuration).
- **Verification:** Observed in `moaleg-m` on Flutter 3.35.1 / Dart 3.9.0 where missing `**/*.g.dart` exclusion caused `flutter analyze --no-pub` to report ~120 generated lint infos inside `lib/core/services/networking/database/app_database.g.dart` on every verification run.
- **Related lessons:** None
