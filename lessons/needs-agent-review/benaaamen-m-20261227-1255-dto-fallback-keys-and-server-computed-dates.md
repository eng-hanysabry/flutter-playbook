## [PENDING] Parse Server-Computed Dates and Canonical Metric Keys Directly Instead of Falling Back to Stale Values or Zero

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/network-and-api.md
- **Action:** create

- **Scope:** Shared
- **Categories:** API/data, dashboards, payments
- **Lifecycle:** initial-load, refresh-reload
- **Technical areas / data flow:** DTO `fromJson` parsing, REST API contracts, dashboard & checkout models
- **Applies when:** Flutter DTOs parsing response envelopes for renewal/checkout previews or dashboard summary cards across multiple endpoints
- **Symptom:** Expired subscription renewal screens display stale dates from the old expiry date instead of the server's new `starts_at`/`ends_at`, or dashboard metric cards render `0` / `0.0` while the API returns non-zero values under different key names.
- **Reproduction:**
  1. Fetch renewal options for an expired subscription where the API returns `starts_at` (today) and `ends_at`, but the DTO only parses `period` and `amount` → UI falls back to the old expired subscription's `endDate`.
  2. Fetch home dashboard where the API returns `whatsapp_contacts` / `phone_contacts` / `average_rating`, but the Home DTO only reads `whatsapp_clicks` / `call_clicks` / `rating.average` → cards display `0` and `0.0`.
- **Root cause:** DTOs omitted server-provided preview date fields (`starts_at`, `ends_at`) and used assumed key names instead of verifying the live endpoint contract, allowing silent fallback to stale entity values or `0`.
- **Rule:** Verify the exact live API response keys for every DTO, parse server-computed date/period fields directly (`starts_at`, `ends_at`), and never silently fall back to stale local dates or `0` when an endpoint uses different metric key aliases.
- **Bad pattern:**

```dart
// Drops starts_at/ends_at from renewal-options response:
RenewalPlanEntity(
  period: m['period'].toString(),
  amount: m['amount'].toString(),
);

// Only checks one guessed key name on Home dashboard:
final whatsapp = statistics?['whatsapp_clicks'];
final calls = statistics?['call_clicks'];
```

- **Good pattern:**

```dart
// Parse server-computed renewal window directly:
RenewalPlanEntity(
  period: m['period'].toString(),
  amount: m['amount'].toString(),
  startsAt: (m['starts_at'] ?? m['effective_start_date'] ?? '').toString(),
  endsAt: (m['ends_at'] ?? m['effective_end_date'] ?? '').toString(),
);

// Support confirmed backend metric keys consistently across Home & Statistics:
final whatsapp =
    statistics?['whatsapp_contacts'] ??
    statistics?['whatsapp_clicks'] ??
    statistics?['whatsapp_chats'] ??
    data['whatsapp_count'];
```

- **Why this solution is preferred:** Keeps the backend as the single source of truth for subscription period calculations (early vs. expired renewal) and ensures metric parity between Home summary cards and detailed Statistics screens.
- **Exceptions / caveats:** When an endpoint omits a field intentionally (e.g. unpaid applications with no start/end dates), represent it as `null` or empty and hide the row rather than inventing a date.
- **Regression scenario:** Given a live API fixture for an expired subscription renewal and an active dashboard with non-zero contacts/rating, when parsed by `fromJson`, then `startsAt`/`endsAt` match the API's renewal window and Home metrics match Statistics identically.
- **Automated test:** not yet automated (triaged from code audit of GEEXAR-10086 and GEEXAR-10088; add DTO contract unit tests using real response fixtures when implementing fixes)
- **Verification:** Confirmed via static code audit of `RenewalOptionsModel`, `ProviderHomeDashboardModel`, and `StatisticsModel` on Flutter 3.35.1 / Dart 3.9.0.
- **Related lessons:** NET-001, NET-004
