# Network and API lessons

Add verified lessons about REST/GraphQL, Dio, repositories, DTO/entity mapping, pagination, search, cache, retries, token refresh and concurrent requests. Before adding, compare existing lessons by root cause and solution. Use `LESSON_TEMPLATE.md`.

---

## [NET-001] Model transaction polarity from API direction field and avoid defaulting unknown types to debit in fintech entities

- **Scope:** Shared (`panda-m`)
- **Categories:** payments, API/data, architecture/state, dashboards, detail views
- **Lifecycle:** initial-load, refresh-reload, pagination
- **Technical areas / data flow:** DTO/entity mapping, fintech models, transaction feed, polarity styling
- **Applies when:** Parsing transaction histories and wallet feeds where APIs provide transaction types and explicit credit/debit directions
- **Symptom:** Credit transactions (such as order refunds or incoming adjustments) display with negative amounts (`-`), red debit styling, and wrong action icons because the transaction type was unknown and defaulted to a debit enum (e.g. `sendMoney`).
- **Reproduction:** Call wallet/transactions endpoint returning a new transaction type (e.g. `order_refund`, `order_payment`) with `direction: "credit"`. If `TransactionType.fromString` does not map the type and defaults to `sendMoney`, the UI computes `isDebit = true` and renders `- 110` in red.
- **Root cause:** The domain model relied solely on a hardcoded `TransactionType` enum to infer financial polarity (`isCredit`/`isDebit`) and used a debit enum as the parser fallback, ignoring the explicit server-side `direction` field (`credit` / `debit`).
- **Rule:** Always capture the server-provided transaction `direction` (`credit` / `debit`) in models and entities, use `direction` as the primary decider for transaction polarity, return `null` (not `debit`) for unrecognized direction strings, and never silently default unknown transaction types to a business-specific debit type.
- **Bad pattern:**

```dart
// Entity relying strictly on local type enum with a debit fallback
enum TransactionType {
  sendMoney('send_money'),
  receiveMoney('receive_money');

  static TransactionType fromString(String? val) {
    // Unsafe: New backend types silently turn into sendMoney (debit)
    return TransactionType.sendMoney;
  }
}

class TransactionEntity {
  final TransactionType type;
  bool get isCredit => type == TransactionType.receiveMoney;
}
```

- **Good pattern:**

```dart
enum TransactionDirection {
  credit('credit'),
  debit('debit');

  final String value;
  const TransactionDirection(this.value);

  static TransactionDirection? fromString(String? val) {
    final normalized = val?.trim().toLowerCase();
    if (normalized == null || normalized.isEmpty) return null;
    for (final dir in TransactionDirection.values) {
      if (dir.value == normalized) return dir;
    }
    // Unknown direction returns null instead of silently defaulting to debit
    return null;
  }
}

class TransactionEntity {
  final TransactionType type;
  final TransactionDirection? direction;

  // Polarity decider favors explicit server direction
  bool get isCredit =>
      direction == TransactionDirection.credit ||
      (direction == null && type.isCredit);

  bool get isDebit =>
      direction == TransactionDirection.debit ||
      (direction == null && type.isDebit);
}
```

- **Why this solution is preferred:** Resilient to new transaction types added by the backend: even before a client update maps a new transaction type enum, the transaction displays with the correct sign (`+`/`-`) and color (green/red) based on the server-provided `direction`, and unknown direction strings safely return `null` instead of misclassifying entries as debits.
- **Exceptions / caveats:** For legacy backend endpoints that do not return a `direction` property (or return an unrecognized value), the entity gracefully falls back to the type's `isCredit`/`isDebit` properties.
- **Regression scenario:**
  - **Given** a wallet transaction feed containing an `order_refund` item with `direction: "credit"`
  - **When** the transaction is deserialized and rendered in `RecentTransactionsWidget` or `AllTransactionsPage`
  - **Then** the amount is formatted with a `+` prefix and green color (`0xFF00C853`), and the leading icon displays an `Icons.add` badge
- **Automated test:** `packages/services/panda_pay/test/data/order_transaction_regression_test.dart` (`flutter test packages/services/panda_pay/test/data/order_transaction_regression_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — `00:00 +3: All tests passed!`
- **Related lessons:** `[NET-002]`

---

## [NET-002] Avoid covariant `List<Model>` leaks across repository boundaries and `firstWhere(..., orElse: ...)` on entity lists

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** API/data, architecture/state, forms, shared components
- **Lifecycle:** initial-load
- **Technical areas / data flow:** Repository implementations, remote data sources, Dart covariant `List<T>`, `Iterable.firstWhere(..., orElse: ...)`
- **Applies when:** Dart 3.x / Flutter 3.x Clean Architecture where `Model extends Entity` and a data source returns `List<Model>` that is forwarded as `List<Entity>` to domain/presentation layers
- **Symptom:** Calling `items.firstWhere(predicate, orElse: () => fallbackEntity)` throws a runtime gesture/UI `TypeError`: `type '() => SomeEntity' is not a subtype of type '(() => SomeModel)?' of 'orElse'`.
- **Reproduction:**
  1. Return `List<EquipmentCategoryModel>` directly from a repository method declared as `Future<List<EquipmentCategoryEntity>>`.
  2. In a UI widget typed with `List<EquipmentCategoryEntity> categories`, invoke `categories.firstWhere((c) => c.id == selectedId, orElse: () => categories.first)`.
  3. Trigger the tap/confirm callback; Dart's runtime covariant parameter check rejects the `() => EquipmentCategoryEntity` closure against `(() => EquipmentCategoryModel)?`.
- **Root cause:** In Dart, `List<T>` is covariant in `T`, so a runtime `List<Model>` can be assigned to a variable statically typed as `List<Entity>`. However, `Iterable<T>.firstWhere`'s `orElse` parameter has runtime type `T Function()?` (`Model Function()?`). A closure written against the static supertype (`() => categories.first`, runtime type `() => Entity`) fails the runtime subtype check even when the element is found and `orElse` is never executed.
- **Rule:**
  1. At repository/data-source boundaries, materialize domain lists with the exact entity type (`List<Entity>.from(models)` or `.map<Entity>(Model.fromJson).toList()`) so a runtime `List<Model>` never leaks into domain/presentation layers.
  2. In presentation/domain code, prefer `items.where(predicate).firstOrNull ?? fallback` instead of `items.firstWhere(predicate, orElse: () => fallback)` to stay immune to covariant list subtypes.
- **Bad pattern:**

```dart
// Repository leaks runtime List<EquipmentCategoryModel> as List<EquipmentCategoryEntity>
@override
Future<List<EquipmentCategoryEntity>> getEquipmentCategories() async {
  return await remoteDataSource.getEquipmentCategories();
}

// UI throws runtime TypeError on covariant List<EquipmentCategoryModel>
final match = categories.firstWhere(
  (c) => c.id == selected.first,
  orElse: () => categories.first,
);
```

- **Good pattern:**

```dart
// Repository returns a true runtime List<EquipmentCategoryEntity>
@override
Future<List<EquipmentCategoryEntity>> getEquipmentCategories() async {
  final models = await remoteDataSource.getEquipmentCategories();
  return List<EquipmentCategoryEntity>.from(models);
}

// UI uses where(...).firstOrNull ?? fallback (no covariant orElse closure)
final match =
    categories.where((c) => c.id == selected.first).firstOrNull ??
    categories.first;
```

- **Why this solution is preferred:** Fixes the bug at both the data boundary (preventing covariant `List<Model>` leaks everywhere) and the call site (eliminating fragile `orElse` runtime type checks).
- **Exceptions / caveats:** `firstWhere` with `orElse` is safe only when the runtime list type is guaranteed to match or be a supertype of the `orElse` return type (e.g. `Enum.values`).
- **Regression scenario:**
  - **Given** `EquipmentTypeDropdownField` receives a runtime `List<EquipmentCategoryModel>` typed as `List<EquipmentCategoryEntity>`
  - **When** the user opens the selector sheet, picks an item, and taps Confirm
  - **Then** `onCategoryChanged` receives the selected item with zero `TypeError` exceptions
- **Automated test:** `test/features/equipment_owner/add_equipment/presentation/pages/add_equipment_page_test.dart` (`flutter test test/features/equipment_owner/add_equipment/presentation/pages/add_equipment_page_test.dart`)
- **Verification:** Verified on Flutter / Dart 3 — `00:02 +2: All tests passed!` and `dart analyze` reported `No issues found!`.
- **Related lessons:** `[NET-001]`

---

## [NET-003] Handle no-internet errors inside Dio `InterceptorsWrapper.onError` so direct `dio.*` callers never leak raw `Failed host lookup` exceptions

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** API/data, shared components, architecture/state
- **Lifecycle:** initial-load, refresh-reload, submit, offline-reconnect, localization
- **Technical areas / data flow:** `NetworkingService`, Dio `InterceptorsWrapper.onError`, `ConnectivityService`, `OfflineAwareWrapper`, `ActionAlert` deduplication
- **Applies when:** Flutter 3.x / Dart 3.x apps using `dio` where feature data sources call `networkingService.dio.get/post(...)` directly alongside wrapper methods
- **Symptom:** When the device has no internet or DNS fails, requests throw raw English Dio errors (`The connection errored: Failed host lookup: '...' This indicates an error which most likely cannot be solved by the library.`) into BLoCs/UI with no global offline banner or localized alert.
- **Reproduction:** Disable internet/DNS and trigger a data source that calls `_networkingService.dio.get(ApiConfigurations.cities)` directly. `NetworkingService._handleDioError` is skipped because only wrapper methods (`_request`) call it.
- **Root cause:** Connectivity error localization, `ConnectivityService` status synchronization, and global alert triggering only lived in wrapper-method `_handleDioError`, while `InterceptorsWrapper.onError` forwarded `DioExceptionType.connectionError` / `SocketException` untouched. Meanwhile `OfflineAwareWrapper` was not mounted in `AppWidget.builder`.
- **Rule:** Intercept `DioExceptionType.connectionError`, `SocketException`, `Failed host lookup`, and timeout errors inside Dio's `InterceptorsWrapper.onError` to rewrite `dioError.message` to a localized user-facing string, sync `ConnectivityService`, and emit a cooldown-deduplicated global alert; mount `OfflineAwareWrapper` globally in `AppWidget.builder` with optional service lookups safely guarded.
- **Bad pattern:**

```dart
// Wrapper handles connectionError, but direct dio.get() callers bypass it completely.
Future<NetworkResponse<T>> _request<T>(...) async {
  try {
    final res = await _dio.request(...);
    return _handleResponse(res, responseType);
  } on DioException catch (e) {
    return _handleDioError(e, responseType); // Never reached by _networkingService.dio.get(...)
  }
}
```

- **Good pattern:**

```dart
// Inside Dio InterceptorsWrapper.onError:
if (isNoInternetError(dioError) || isTimeoutError(dioError)) {
  final localizedMsg = resolveConnectionErrorMessage(dioError);
  if (isNoInternetError(dioError)) {
    _notifyConnectivityStatus(false);
  }
  _showDeduplicatedConnectionAlert(localizedMsg);
  return handler.next(dioError.copyWith(message: localizedMsg));
}
```

- **Why this solution is preferred:** Guarantees consistent, localized no-internet handling across every endpoint regardless of whether a data source uses wrapper methods or `dio.*` directly, keeps the global offline banner in sync on DNS/host-lookup failures, and prevents toast spam on parallel request failures.
- **Exceptions / caveats:** Do not synthesize fake success responses on offline writes (`[NET-004]`); always propagate the rewritten `DioException` so BLoCs can transition cleanly to their error/retry states. Coordinate with page-level BLoC listeners (`[STATE-001]`, `[STATE-003]`) so connectivity errors are not alerted twice.
- **Regression scenario:**
  - **Given** a `NetworkingService` whose `dio.get('/api/v1/cities')` fails with `SocketException("Failed host lookup")`
  - **When** the request executes
  - **Then** the thrown `DioException.message` is rewritten to the localized offline message and never contains raw `Failed host lookup`
- **Automated test:** `test/core/services/networking_no_internet_test.dart` (`flutter test test/core/services/networking_no_internet_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — `00:09 +44: All tests passed!` and `dart analyze lib test` reported `No issues found!`.
- **Related lessons:** `[NET-004]`, `[STATE-001]`, `[STATE-003]`

---

## [NET-004] Synthetic Offline Fallbacks in Write Operations Masking API Failures and Causing Data Loss on App Restart

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** API/data, architecture/state, media, testing
- **Lifecycle:** submit, upload-cancel-retry, cache-invalidation, initial-load, offline-reconnect
- **Technical areas / data flow:** repository, offline queue/cache, Dio multipart upload, BLoC state synchronization
- **Applies when:** Any Flutter Clean Architecture repository utilizing offline-first mixins or optimistic local fallback results for mutating writes/uploads.
- **Symptom:** The user uploads or adds an entity (e.g. portfolio image, document). The UI displays a success alert and shows the newly added item in the current session. However, upon app restart, the newly added item disappears and the list is empty.
- **Reproduction:**
  1. Add an item or image while connectivity check or offline wrapper defaults to offline/uninitialized state.
  2. The repository invokes an `offlineFallback` returning a synthetic model (e.g. `temp_${timestamp}`) wrapped in `Result.success`.
  3. BLoC receives `Result.success` and adds the item to the in-memory state.
  4. Terminate and restart the application.
  5. The initial GET query fetches data from the live backend, where the item was never uploaded, resulting in empty data.
- **Root cause:**
  1. The repository wrapped write operations in an offline fallback mechanism (`BaseOfflineRepositoryMixin.executeWrite`) that returned synthetic fake models with `Result.success` when offline detection was uninitialized or false. The network write (`POST` multipart) was never actually dispatched to the remote API.
  2. HTTP GET responses were aggressively cached without invalidation on mutation, masking remote updates.
- **Rule:** Write operations (`POST`, `PUT`, `PATCH`, `DELETE`, multipart uploads) in production features must execute live remote network requests directly, never report synthetic success for unsynced writes, and immediately invalidate cached GET responses on mutation.
- **Bad pattern:**

```dart
@override
Future<Result<PortfolioItemModel>> addPortfolioImage(String imagePath) {
  return executeWrite(
    onlineAction: () => remoteDataSource.addPortfolioImage(imagePath),
    offlineFallback: () => PortfolioItemModel(
      id: 'temp_${DateTime.now().millisecondsSinceEpoch}',
      imageUrl: imagePath,
      isPendingSync: true,
    ),
  );
}
```

- **Good pattern:**

```dart
@override
Future<Result<PortfolioItemModel>> addPortfolioImage(String imagePath) async {
  try {
    final model = await remoteDataSource.addPortfolioImage(imagePath);
    await networkingService.clearCache(); // Invalidate cached GET responses immediately
    return Result.success(model);
  } on ServerException catch (e) {
    return Result.failure(ServerFailure(e.message));
  } catch (e) {
    return Result.failure(ServerFailure(e.toString()));
  }
}
```

- **Why this solution is preferred:** Ensures genuine data integrity. The UI only indicates success when the backend has persisted the entity. Network caches are explicitly cleared upon mutation, ensuring subsequent GET queries reflect true server state across app restarts.
- **Exceptions / caveats:** Dedicated offline-first features with robust sync engines and persistent local databases (e.g., Hive/Isar with a background queue worker) may queue operations locally, but must clearly mark items as pending sync in UI rather than returning fake permanent IDs as genuine success.
- **Regression scenario:**
  - **Given** an active provider adding a portfolio image
  - **When** the upload is triggered
  - **Then** the genuine multipart API request is executed, HTTP cache is cleared, and only genuine server-persisted models are returned
- **Automated test:** `test/features/provider/portfolio_live_contract_test.dart`
- **Verification:** Ran `flutter test test/features/provider/portfolio_live_contract_test.dart` (all 6 tests passed) and full suite `flutter test test/features/provider/` (all 142 tests passed).
- **Related lessons:** `[NET-003]`, `[STATE-004]`
