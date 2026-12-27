## [PENDING] Do Not Collapse Rejected or Suspended Backend States into Pending or Expired Fallbacks

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/state-and-lifecycle.md
- **Action:** create

- **Scope:** Shared
- **Categories:** architecture/state, dashboards, detail views, API/data
- **Lifecycle:** initial-load, refresh-reload, update-save
- **Technical areas / data flow:** DTO parsing, domain enums, state management, conditional UI rendering
- **Applies when:** Any Flutter app mapping backend lifecycle string statuses (e.g. `pending`, `waiting_for_payment`, `active`, `expired`, `rejected`, `suspended`, `cancelled`) into Dart enums and UI badges/banners
- **Symptom:** A rejected application or suspended account displays "Under Review" on the dashboard, or an active subscription shows "Expired" in the subscriptions list whenever the account is suspended.
- **Reproduction:**
  1. Admin rejects a pending application (with a `rejection_reason`) or suspends an active role/account.
  2. Backend returns `state: "rejected"` or `state: "suspended"`.
  3. Open or refresh Home or Subscriptions screen.
  4. The app displays "Under Review" or "Expired" instead of the actual status.
- **Root cause:** The domain enum's `fromString` parser lacked `rejected` and `suspended` values and used `default: return Status.pending`, while the card badge widget used a binary `if (active) ... else { expired }` chain that mapped every non-active status to `expired`.
- **Rule:** Model every backend lifecycle status explicitly in the domain enum (including `rejected`, `suspended`, and an `unknown` fallback), and use exhaustive `switch` expressions in UI widgets so new or terminal states can never silently fall into `pending` or `expired`.
- **Bad pattern:**

```dart
enum AccountStatus { active, pending, waitingForPayment }

AccountStatus parseStatus(String? raw) {
  switch (raw?.toLowerCase()) {
    case 'active':
      return AccountStatus.active;
    case 'waiting_for_payment':
      return AccountStatus.waitingForPayment;
    default:
      return AccountStatus.pending; // Masks rejected and suspended as pending!
  }
}

// In UI widget:
final label = isActive ? 'Active' : 'Expired'; // Masks suspended as expired!
```

- **Good pattern:**

```dart
enum AccountStatus {
  pending,
  waitingForPayment,
  active,
  expired,
  rejected,
  suspended,
  cancelled,
  unknown,
}

AccountStatus parseStatus(String? raw) => switch (raw?.toLowerCase()) {
  'pending' || 'under_review' => AccountStatus.pending,
  'waiting_for_payment' || 'awaiting_payment' => AccountStatus.waitingForPayment,
  'active' => AccountStatus.active,
  'expired' => AccountStatus.expired,
  'rejected' => AccountStatus.rejected,
  'suspended' => AccountStatus.suspended,
  'cancelled' => AccountStatus.cancelled,
  _ => AccountStatus.unknown,
};
```

- **Why this solution is preferred:** Dart 3 exhaustive `switch` expressions turn unhandled statuses into compile-time errors, prevent misleading user copy (like telling a suspended or rejected user their request is under review), and preserve backend `rejection_reason` and `can_reapply` actions.
- **Exceptions / caveats:** If the backend also sends a localized `status_label`, display it for `unknown` states rather than inventing a hardcoded status label.
- **Regression scenario:** Given a backend response with `state: "rejected"` + `rejection_reason` or `state: "suspended"`, when Home and Subscriptions load or refresh, then the UI displays the exact rejected (with reason/reapply CTA) or suspended state and never shows `pending` or `expired`.
- **Automated test:** not yet automated (triaged from code audit of GEEXAR-10085, GEEXAR-10087, GEEXAR-10090; add enum + widget tests when implementing fixes)
- **Verification:** Confirmed via static code audit against live backend responses (`state=rejected`, `state=suspended`) on Flutter 3.35.1 / Dart 3.9.0.
- **Related lessons:** STATE-003, NET-001
