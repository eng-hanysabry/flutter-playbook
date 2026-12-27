## [PENDING] Parameterize Copy and Fields When Reusing Renewal Checkout and Success Screens for Initial Activation Payment

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/ui-and-widgets.md
- **Action:** create

- **Scope:** Shared
- **Categories:** payments, shared components, detail views
- **Lifecycle:** initial-load, submit
- **Technical areas / data flow:** Presentation pages, localization copy, shared checkout/success widgets
- **Applies when:** Reusing the same payment screen and payment-success screen for both initial subscription activation (`waiting_for_payment`) and subsequent renewals (`active` / `expired`)
- **Symptom:** During a provider's first-ever subscription payment, the checkout card displays empty "Renewal Start Date" / "Renewal End Date" rows and the confirmation screen reads "Subscription Renewed Successfully".
- **Reproduction:**
  1. Approve a brand-new provider application so its status becomes `waiting_for_payment`.
  2. Tap "Complete Payment" and finish checkout.
  3. Observe empty renewal period rows on the checkout summary card and "Renewed Successfully" copy on the success screen.
- **Root cause:** The shared payment and success pages hardcoded renewal localization keys and always rendered renewal date rows without branching on whether the flow is an initial activation (`isRenewal == false`) or a renewal (`isRenewal == true`).
- **Rule:** Pass an explicit `isRenewal` (or `PaymentFlowMode`) argument into shared checkout and success screens to select activation vs. renewal copy and hide renewal-only date rows when no dates exist.
- **Bad pattern:**

```dart
// Always shows renewal copy and empty renewal date rows even on first activation:
CustomText('subscription.renewal_success_title'.tr());
_DateRow(label: 'subscription.renewal_start'.tr(), value: subscription.renewalStartDate);
```

- **Good pattern:**

```dart
// Branch copy and hide empty date rows based on explicit flow mode:
final titleKey = isRenewal
    ? 'subscription.renewal_success_title'
    : 'subscription.activation_success_title';
CustomText(titleKey.tr());

if (displayStart.isNotEmpty)
  _DateRow(label: 'subscription.period_start'.tr(), value: displayStart);
```

- **Why this solution is preferred:** Eliminates confusing "renewed" wording on first activation and prevents blank key-value rows without duplicating the entire payment flow.
- **Exceptions / caveats:** Ensure route arguments for the success screen default safely to a sensible mode if deep-linked without arguments.
- **Regression scenario:** Given a newly approved application (`isWaitingPayment == true`), when the user opens payment and completes checkout, then no empty renewal date rows are rendered and the success screen displays activation copy rather than renewal copy.
- **Automated test:** not yet automated (triaged from code audit of GEEXAR-10095; add widget tests for both `isRenewal: false` and `isRenewal: true` when implementing fix)
- **Verification:** Confirmed via static code audit of `RenewSubscriptionPage`, `RenewSubscriptionSummaryCard`, and `RenewalSuccessPage` on Flutter 3.35.1 / Dart 3.9.0.
- **Related lessons:** UI-006, UI-013
