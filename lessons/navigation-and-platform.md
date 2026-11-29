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
- **Related lessons:** `[STATE-002]`, `[STATE-003]`
