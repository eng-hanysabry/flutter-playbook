## [PENDING] Switch Active Role and Target Tab Before Navigating to Shared Shell Route from Cross-Role Flows

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/navigation-and-platform.md
- **Action:** create

- **Scope:** Shared
- **Categories:** navigation, multitenancy, payments
- **Lifecycle:** navigation-dispose, tenant-switch
- **Technical areas / data flow:** `flutter_modular` routing, role/mode notifiers, bottom-navigation shell cubit
- **Applies when:** Multi-role Flutter apps (e.g. Client / Provider / Owner) sharing a single `/layout/` shell route where a user can enter a payment or renewal flow from a different active role (such as Switch Role → Renew)
- **Symptom:** Tapping a post-payment CTA labeled "Back to My Subscriptions" navigates to the Client Home screen instead of the Provider's My Subscriptions tab.
- **Reproduction:**
  1. Start in Client role while the user's Provider subscription is expired.
  2. Open Switch Role → tap Renew Subscription → complete payment.
  3. On the success screen, tap "Back to My Subscriptions".
  4. The app lands on Client Home.
- **Root cause:** The success screen called `Modular.to.navigate('/layout/')` without updating the active role notifier to Provider or selecting the Subscriptions tab index, so `/layout/` mounted with the previously active Client role and default tab `0`.
- **Rule:** When a post-action button navigates to a role-specific tab inside a shared shell route, explicitly switch the active role state and set the target tab index before navigating to the shell route.
- **Bad pattern:**

```dart
onTap: () {
  Modular.to.navigate('/layout/'); // Stays in Client role, tab 0!
}
```

- **Good pattern:**

```dart
onTap: () async {
  await UserModeNotifier.instance.setMode(UserMode.provider);
  Modular.to.navigate('/layout/');
  WidgetsBinding.instance.addPostFrameCallback((_) {
    Modular.get<LayoutCubit>().setTab(ProviderLayoutTab.subscriptions.index);
  });
}
```

- **Why this solution is preferred:** Guarantees deterministic landing on the promised role and tab regardless of which role or route the user entered the flow from.
- **Exceptions / caveats:** If the target role is not yet active on the backend (e.g. payment still pending), do not switch the role prematurely; navigate back to the status screen instead.
- **Regression scenario:** Given a user currently in Client mode who completes a Provider subscription renewal via Switch Role, when they tap "Back to My Subscriptions", then the app switches to Provider mode and opens the My Subscriptions tab.
- **Automated test:** not yet automated (triaged from code audit of GEEXAR-10096; add navigation widget test when implementing fix)
- **Verification:** Confirmed via static code audit of `RenewalSuccessPage` on Flutter 3.35.1 / Dart 3.9.0.
- **Related lessons:** STATE-004, NAV-001
