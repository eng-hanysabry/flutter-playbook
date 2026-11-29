# UI and widget lessons

Add verified lessons about screens, widgets, forms, responsive layout, themes, ScreenUtil, accessibility, keyboard/scroll behavior, rebuilds and shared components. Before adding, compare existing lessons by root cause and solution. Use `LESSON_TEMPLATE.md`.

---

## [UI-001] Never wrap a function tear-off inside a VoidCallback arrow closure without invoking it

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** shared components, navigation
- **Lifecycle:** navigation-dispose
- **Technical areas / data flow:** Widget callbacks (`VoidCallback` / `void Function()`), static/helper navigation handlers, Dart function tear-offs
- **Applies when:** Dart 3.x / Flutter 3.x whenever wiring a zero-argument method or static helper to a `VoidCallback?` (`void Function()?`) widget property
- **Symptom:** Tapping an interactive header/button widget plays the InkWell ripple animation, but silently performs no action or route transition and throws no error.
- **Reproduction:** Pass an arrow function returning a method tear-off without trailing parentheses (`onNotificationTap: () => NotificationNavigationHelper.openNotifications`) to a `VoidCallback?` property and trigger the tap handler.
- **Root cause:** In Dart, an arrow function `() => expr` typed as `void Function()` (`VoidCallback`) is allowed to evaluate any expression `expr` and discard its value. When `expr` is a function tear-off (`ClassName.staticMethod` without `()`), invoking the closure merely evaluates the function object reference and discards it rather than executing the function.
- **Rule:** Either pass a compatible zero-argument tear-off directly (`onTap: Helper.open`) or include invocation parentheses inside the closure (`onTap: () => Helper.open()`); never write `() => Helper.open`.
- **Bad pattern:**

```dart
AppHeader(
  title: 'Profile',
  // BUG: Returns the function tear-off to a void callback without calling it.
  onNotificationTap: () => NotificationNavigationHelper.openNotifications,
)
```

- **Good pattern:**

```dart
AppHeader(
  title: 'Profile',
  // Pass the tear-off directly (or call openNotifications() with parentheses).
  onNotificationTap: NotificationNavigationHelper.openNotifications,
)
```

- **Why this solution is preferred:** Passing the tear-off directly avoids allocating an unnecessary wrapper closure, eliminates the silent no-op bug, and makes the callback reference directly inspectable and testable.
- **Exceptions / caveats:** Use a wrapper closure `() => helper.open(arg)` only when passing arguments or deferring evaluation of a receiver that may change; in that case, always include the trailing invocation parentheses `(arg)`.
- **Regression scenario:**
  - **Given** a screen header wired to a single-flight navigation helper via `onNotificationTap`
  - **When** the notification callback is triggered
  - **Then** the navigation helper must execute and transition its navigation state rather than returning an uninvoked function reference
- **Automated test:** `test/features/shared/notifications/notifications_routing_and_design_test.dart` (`flutter test test/features/shared/notifications/notifications_routing_and_design_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — `00:01 +6: All tests passed!`
- **Related lessons:** None

---

## [UI-002] Disable ambient scaffold background layers when using top App Bar gradients and unify header widgets across domain screens

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** responsive UI, shared components
- **Lifecycle:** initial-load
- **Technical areas / data flow:** `AppScaffold`, `FourEllipsesLayer`, `MainAppHeader`, `PreferredSizeWidget`
- **Applies when:** Flutter 3.x / Dart 3.x with design system scaffolds supporting ambient body background layers (e.g. `FourEllipsesLayer` / background image) and pinned App Bar gradients
- **Symptom:** Unintended background image or blurred colored blobs bleed through the body of screens where the header gradient is already handled, and domain tab screens display mismatched header icon sizing, brand logo aspect ratios, or divider styles.
- **Reproduction:** Mount an `AppScaffold` with `showAppBarGradient: true` without explicitly disabling default ambient body layers (`showFourEllipses: false`), and create separate ad-hoc header widgets instead of reusing `MainAppHeader`.
- **Root cause:** `AppScaffold` defaulted `showFourEllipses` to `true`, causing blurred ellipse layers to render behind the entire body surface. Simultaneously, `ProviderHomeHeaderWidget` maintained custom dimensions (`140.w` logo width, custom icon buttons, plain divider) divergent from `MainAppHeader` (`48.w` logo width, design token divider, standardized touch targets).
- **Rule:** When a scaffold uses a top App Bar gradient, explicitly disable default ambient body layers (e.g. `showFourEllipses: false` with the project's clean surface background), and implement domain screen headers by delegating to the project's single shared header widget rather than ad-hoc duplicates.
- **Bad pattern:**

```dart
// Ad-hoc header with divergent logo sizing and scaffold body with default ambient layer
AppScaffold(
  showAppBarGradient: true,
  // showFourEllipses defaults to true, causing blurred color blobs in the body
  body: Column(
    children: [
      AdHocHeaderWidget(...), // Divergent icons, logo width 140, custom divider
      Expanded(child: ContentWidget()),
    ],
  ),
)
```

- **Good pattern:**

```dart
// Clean scaffold body with unified MainAppHeader as preferredSize appBar
AppScaffold(
  showAppBarGradient: true,
  showFourEllipses: false,
  backgroundColor: context.appColors.white,
  appBarGradientHeight: 116,
  appBar: MainAppHeader(
    title: title,
    onOpenDrawer: onOpenDrawer,
    onNotificationTap: onNotificationTap,
    hasNotificationBadge: hasUnread,
  ),
  body: ContentWidget(),
)
```

- **Why this solution is preferred:** Eliminates visual noise and GPU blur overhead in body scroll areas, establishes identical branding across all tabs, and ensures uniform touch targets and accessibility.
- **Exceptions / caveats:** Ambient layers (`showFourEllipses: true`) remain appropriate only for dedicated cards (e.g., user identity cards, wallet balance cards) or decorative marketing screens that explicitly request full-screen ambient blur.
- **Regression scenario:**
  - **Given** Provider Home and My Works screens with top App Bar gradients
  - **When** both screens render
  - **Then** the body background must contain no ambient ellipse or image layers, and both app bars must display identical icons, logo dimensions (`48.w x 36.h`), and gradient dividers
- **Automated test:** `test/features/provider/home/presentation/pages/home_page_test.dart` and `test/features/provider/portfolio/presentation/pages/portfolio_page_test.dart` (`flutter test test/features/provider/home/presentation/pages/home_page_test.dart test/features/provider/portfolio/presentation/pages/portfolio_page_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — `00:02 +8: All tests passed!`
- **Related lessons:** `[UI-001]`

---

## [UI-003] Never filter out unavailable product variants at DTO parsing or presentation layers; display with disabled styling and guard selection

- **Scope:** Shared (`panda-m`)
- **Categories:** API/data, detail views, shared components
- **Lifecycle:** initial-load
- **Technical areas / data flow:** `ProductVariantModel.fromJson`, `VariantsWidget`, `_VariantOptionRow`, `VariantController`
- **Applies when:** Flutter 3.x / Dart 3.x with product variant models having option availability flags (`is_available`)
- **Symptom:** Unavailable options (e.g. sizes or meal volumes out of stock) vanish completely from the UI instead of rendering in a disabled, unselectable state with disabled typography tokens.
- **Reproduction:** Parse an API response containing variant options with `"is_available": false` when `ProductVariantModel.fromJson` or UI widget build methods filter options via `.where((o) => o.isAvailable)`.
- **Root cause:** Pre-filtering options at the DTO deserialization level (`.where((o) => o.isAvailable)` in `fromJson`) or at UI list rendering stripped unavailable items before the presentation layer could inspect or render them in an inactive state.
- **Rule:** Retain all options during model deserialization and pass them to UI widgets. In the UI, render unavailable options with the project's disabled text styling, set interaction handlers (`InkWell.onTap`, `Radio.onChanged`) to `null`, and constrain auto-default selection to available options only.
- **Bad pattern:**

```dart
// DTO parsing stripping unavailable items prematurely
factory ProductVariantModel.fromJson(Map<String, dynamic> json) {
  return ProductVariantModel(
    name: json['name'] ?? '',
    isColor: _toBool(json['is_color']),
    options: (json['options'] as List?)
        ?.map((e) => VariantOptionModel.fromJson(e))
        .where((o) => o.isAvailable) // BUG: strips unavailable options from model
        .toList() ?? [],
  );
}

// UI hiding unavailable options
final availableOptions = group.options.where((o) => o.isAvailable).toList();
```

- **Good pattern:**

```dart
// DTO parses all options, preserving isAvailable
options: (json['options'] as List?)
    ?.map((e) => VariantOptionModel.fromJson(e))
    .toList() ?? [],

// UI renders all options, styling and disabling unavailable ones
final isAvailable = option.isAvailable;
final disabledColor = context.appColors.gray.c40;

InkWell(
  onTap: isAvailable ? onTap : null,
  child: Row(
    children: [
      Radio<String>(
        value: option.id.toString(),
        groupValue: groupValue,
        onChanged: isAvailable ? (_) => onTap() : null,
      ),
      Expanded(
        child: Text(
          option.name,
          style: baseStyle?.copyWith(
            color: isAvailable ? null : disabledColor,
          ),
        ),
      ),
    ],
  ),
);
```

- **Why this solution is preferred:** Users can see all offered choices while immediately recognizing out-of-stock options through disabled styling, and state controllers prevent invalid selection.
- **Exceptions / caveats:** If a product category or business requirement strictly dictates hiding deprecated or deleted variants completely, ensure the backend suppresses them rather than client-side availability flags confusing stock availability with catalog visibility.
- **Regression scenario:**
  - **Given** a dish or product with 1 available option ("كبير") and 2 unavailable options ("وسط", "صغير")
  - **When** the variant section renders
  - **Then** all 3 options must be present in the UI, unavailable options must have `onTap: null` and `onChanged: null` with disabled color styling, and default selection must only pick "كبير"
- **Automated test:** `packages/services/resturant_home/test/restaurant_dish_variant_availability_test.dart` (`flutter test packages/services/resturant_home/test/restaurant_dish_variant_availability_test.dart`)
- **Verification:** Verified on Flutter 3.32+ / Dart 3.8+ — `00:01 +4: All tests passed!`
- **Related lessons:** `[STATE-001]`

---

## [UI-004] Render binary image API responses in WebView using in-memory Base64 HTML strings instead of direct loadRequest URLs

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** media, API/data, shared components
- **Lifecycle:** initial-load
- **Technical areas / data flow:** `webview_flutter` (`WebViewController`), binary response streams, Base64 data URLs, HTML rendering
- **Applies when:** Flutter 3.x / Dart 3.x using `webview_flutter` to preview images or files retrieved from authenticated REST endpoints returning binary byte streams (`Content-Type: image/jpeg`, `application/octet-stream`)
- **Symptom:** Opening a document preview dialog displays an indefinite loading spinner while the console logs raw response bytes (`147, 92, 22, 88...`), and the WebView never displays the image or invokes `onPageFinished`.
- **Reproduction:** Call `WebViewController.loadRequest(uri, headers: ...)` directly with an API endpoint that returns a binary stream (or attachment headers). Android WebView treats the response as an unhandled download rather than a renderable HTML document, hanging navigation indefinitely.
- **Root cause:** Android's internal WebView engine does not automatically render arbitrary raw binary byte streams received from HTTP GET requests without a standard HTML wrapper or native mime handling. Because navigation never completes as a web page, `onPageFinished` is never triggered and the UI loading indicator spins forever.
- **Rule:** When previewing binary images inside a WebView, retrieve the bytes via the authenticated data layer (BLoC/use case), embed the Base64 data URL inside a responsive HTML `<img>` template with pinch-to-zoom viewport meta tags, and render via `WebViewController.loadHtmlString(...)`.
- **Bad pattern:**

```dart
// BUG: Android WebView cannot render raw binary octet streams directly via loadRequest; hangs forever
_controller.loadRequest(
  Uri.parse('https://api.example.com/documents/69'),
  headers: {'Authorization': 'Bearer $token'},
);
```

- **Good pattern:**

```dart
// 1. Fetch bytes via clean architecture (BLoC / Use Case)
final bytes = await file.readAsBytes();
final mimeType = isPng ? 'image/png' : 'image/jpeg';
final base64String = base64Encode(bytes);

// 2. Embed into responsive HTML with pinch-to-zoom and render via loadHtmlString
final html = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes"><style>html,body{margin:0;padding:12px;display:flex;justify-content:center;align-items:center;min-height:100vh;background-color:#f7f9fa;box-sizing:border-box;}img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,0.1);}</style></head><body><img src="data:$mimeType;base64,$base64String" alt="Preview"/></body></html>';
await _controller.loadHtmlString(html);
_isLoadingNotifier.value = false;
```

- **Why this solution is preferred:** Guarantees instantaneous, 100% reliable rendering on both Android and iOS WebView, provides pinch-to-zoom accessibility, prevents download dialogs or external app opening when the user merely wants a quick preview, and eliminates infinite loading states.
- **Exceptions / caveats:**
  - If the screen only previews standalone images and does not need a unified HTML/WebView container, prefer native Flutter `InteractiveViewer(child: Image.memory(bytes))` to avoid Base64 memory overhead on very large images.
  - For multi-page PDF documents on Android (where WebView does not natively render PDFs without PDF.js or a viewer), pass the file to a dedicated PDF viewer widget or fallback to `loadFile` / platform view.
- **Regression scenario:**
  - **Given** a provider document returned from an API endpoint as raw binary image bytes
  - **When** the user taps the "معاينة" (Preview) action on the document tile
  - **Then** the image must render immediately inside the preview dialog WebView with zero external app opening, no download notification, and the loading indicator dismissed promptly
- **Automated test:** `test/features/provider/profile/presentation/bloc/profile_details_bloc_test.dart` and `test/features/provider/profile/presentation/pages/profile_details_page_test.dart` (`flutter test test/features/provider/profile/`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all 19 profile tests passed cleanly.
- **Related lessons:** `[UI-008]`

---

## [UI-005] Sort and format localized working day schedules with unclipped flex banner rows

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** responsive UI, profile/settings, shared components
- **Lifecycle:** initial-load, localization
- **Technical areas / data flow:** `ProviderWorkingScheduleCard`, day normalization, canonical week ordering (Saturday to Friday), consecutive range collapsing, flex rows
- **Applies when:** Flutter 3.x / Dart 3.x displaying localized working schedule banners containing both variable-length day lists and formatted time period strings
- **Symptom:** In summary schedule banners, hours text is truncated with ellipsis (`08:00 صباحًا — 05...`), and day lists appear unsorted or separated by plain dashes instead of canonical ranges or locale-appropriate commas (`، ` in Arabic, `, ` in English).
- **Reproduction:** Wrap both the days label and the hours label in `Flexible(child: CustomText(..., overflow: TextOverflow.ellipsis))` inside a `Row`. When the days string grows (multiple days joined with commas), it shrinks the hours label until its descenders or trailing period are clipped.
- **Root cause:** Simultaneous use of `Flexible` with `TextOverflow.ellipsis` on both sides of a horizontal `Row` causes competing flex space allocation. Without sorting days by standard calendar order (Saturday = 0 through Friday = 6), arbitrary incoming API array orders produce chaotic day displays.
- **Rule:** Order incoming days strictly by canonical week order (Saturday to Friday). If the sorted days form an unbroken consecutive sequence, collapse them into a range (`startDay - endDay`); otherwise join them with locale-specific commas (`، ` in Arabic, `, ` in English). In the summary row, allocate remaining width to days via `Expanded` while allowing the formatted time period to size to its natural width without clipping.
- **Bad pattern:**

```dart
// BUG: Arbitrary day order, plain dashes for non-continuous days, and hours truncated with ellipsis
final daysStr = rawDays.join(' — ');
Row(
  children: [
    Flexible(child: CustomText(daysStr, overflow: TextOverflow.ellipsis)),
    Flexible(child: CustomText(hoursStr, overflow: TextOverflow.ellipsis)),
  ],
)
```

- **Good pattern:**

```dart
// 1. Sort by canonical week order (Saturday to Friday)
final sortedOrders = ProviderScheduleFormatter.getSortedDayOrders(workingDays);

// 2. Collapse continuous sequences into range (Sat - Mon) or join with localized comma
final daysStr = ProviderScheduleFormatter.formatGroupedDays(
  sortedOrders,
  languageCode: locale.languageCode,
);

// 3. Format hours without clipping
Row(
  children: [
    Expanded(child: CustomText(daysStr, fontSize: 13.sp, fontWeight: FontWeight.w700)),
    SizedBox(width: 8.w),
    CustomText(hoursStr, fontSize: 13.sp, fontWeight: FontWeight.w700, textAlign: TextAlign.end),
  ],
)
```

- **Why this solution is preferred:** Guarantees predictable, professional RTL/LTR day order, produces readable day ranges (e.g. "السبت - الإثنين") or comma lists ("السبت، الإثنين، الأربعاء"), and ensures time periods are never truncated.
- **Exceptions / caveats:** In individual child rows where width is constrained, use `Expanded` on the day label and natural sizing on the trailing clock icon/time row. On very narrow viewports or high accessibility text scaling (`MediaQuery.textScaler`), allow `Wrap` fallback if the natural-width hours text cannot fit beside the day summary.
- **Regression scenario:**
  - **Given** working schedule data with continuous and non-continuous days
  - **When** the profile schedule card renders in Arabic or English
  - **Then** consecutive days must collapse into a dash range ("السبت - الإثنين"), non-consecutive days must display localized commas ("السبت، الإثنين، الأربعاء"), days must be ordered Saturday to Friday, and hours must display full unclipped text
- **Automated test:** `test/features/provider/profile/presentation/widgets/provider_schedule_formatter_test.dart` and `test/features/provider/profile/presentation/pages/profile_details_page_test.dart` (`flutter test test/features/provider/profile/`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all 31 tests passed cleanly.
- **Related lessons:** `[UI-009]`, `[UI-010]`

---

## [UI-006] Preserve persistent document upload slots on deletion during edit flows with register-matching validation

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** forms, profile/settings, shared components
- **Lifecycle:** update-save, delete, submit
- **Technical areas / data flow:** Document management, slot-based UI state (`ProfileEditDocumentSlot`), multipart uploads, client-side validation toasts
- **Applies when:** Flutter 3.x / Dart 3.x applications with edit flows for professional profiles or documents where mandatory verification attachments can be replaced
- **Symptom:** In profile edit forms, deleting an existing attachment removes the entire widget tile from the tree, shrinking or hiding the card and leaving the user with no UI placeholder to upload a replacement document, while allowing form submission without mandatory documents.
- **Reproduction:** Call `.removeWhere((doc) => doc.id == id)` on the documents list when the user taps delete, causing the document card to vanish, and tap save without enforcing that every required document category is satisfied.
- **Root cause:** Treating editable document attachments as an ephemeral list of existing items rather than a fixed set of required category slots (`certificate`, `health_certificate`, `commercial_front`, `commercial_back`, `activity_license`). When an existing document was deleted, the slot was erased from the UI rather than transitioning to an empty upload placeholder.
- **Rule:** Model documents in edit flows as category-bound slots (`ProfileEditDocumentSlot`) tracking original document, deletion flag, and replacement file. When an attachment is deleted, retain its position in the UI and render the empty upload placeholder card (with dashed border, category title, and file picker) matching the registration step. Block form save and alert the user with localized error toasts if any required document slot is missing an attachment.
- **Bad pattern:**

```dart
// BUG: Removing the document erases the slot from the UI and allows saving without required doc
void _onRemoveDocument(String docId) {
  _documentsNotifier.value = List.from(_documentsNotifier.value)
    ..removeWhere((doc) => doc.id == docId);
}
```

- **Good pattern:**

```dart
// Slot remains in place as replacement upload placeholder
void _onRemoveDocument(String slotId) {
  _slotsNotifier.value = _slotsNotifier.value
      .map((s) => s.id == slotId ? s.copyWith(isDeleted: true, clearNewFile: true) : s)
      .toList();
}

// Validation enforces all required slots are satisfied before submit
final missingSlot = ProfileEditDocumentHelper.findMissingDocumentSlot(_slotsNotifier.value);
if (missingSlot != null) {
  context.showErrorAlert(ProfileEditDocumentHelper.getMissingDocumentMessage(missingSlot));
  return;
}
```

- **Why this solution is preferred:** Maintains a clear, persistent visual affordance for the user to upload replacement documents without navigating away, guarantees that required verification documents are never accidentally bypassed on profile update, and mirrors the exact UX and error messages of the registration wizard.
- **Exceptions / caveats:** Optional document types (if configured by backend metadata) should allow empty states; required document types must strictly block form submission when empty.
- **Regression scenario:**
  - **Given** a provider profile edit screen with an existing uploaded certificate
  - **When** the user taps the delete icon on the certificate tile
  - **Then** the card must not disappear; it must transition to the empty upload card placeholder, and tapping save must show an error alert ("يرجى رفع الشهادة المهنية") until a replacement file is picked
- **Automated test:** `test/features/provider/profile/presentation/pages/profile_edit_page_test.dart` (`flutter test test/features/provider/profile/presentation/pages/profile_edit_page_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all 42 tests passed cleanly.
- **Related lessons:** `[UI-009]`

---

## [UI-007] Display normalized 1-5 rating distribution rows on zero-rating analytics states instead of hiding cards, with unified subtle surface shadows

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** dashboards, responsive UI, shared components
- **Lifecycle:** initial-load, localization
- **Technical areas / data flow:** Ratings breakdown card, rating summary header, empty state management, BoxShadow elevation consistency, RTL row directionality
- **Applies when:** Flutter 3.x / Dart 3.x applications presenting user/provider performance metrics, rating distributions, or customer reviews lists
- **Symptom:** When an entity has zero ratings, the entire ratings breakdown component or the full ratings page is hidden behind an empty-state illustration (`AppEmptyState`), hiding the expected dashboard UI structure. In addition, cards across related screens (e.g. statistics vs. ratings) display inconsistent elevation or missing shadows, and RTL progress bars invert the position of the star label and linear indicators.
- **Reproduction:** Return null or an empty distribution array `[]` from the repository, causing `ProviderRatingsContentWidget` to return `AppEmptyState`, or mapping over an empty `distribution` list producing 0 indicator rows, leaving the user with an empty screen rather than the structured 5-star dashboard breakdown.
- **Root cause:** Relying directly on raw API distribution arrays (`distribution.map(...)`) without normalization, and triggering full-screen empty state guards when metric counts are zero instead of rendering the standard zero-state metrics card.
- **Rule:** Always normalize star distributions to exactly 5 rows (stars 5 down to 1) using `List.generate(5, ...)` with a fallback percentage of `0.0` when zero ratings exist. Keep the summary card and header visible on the screen so the user sees the expected UI structure, reuse the project's unified card shadow/elevation token consistently across sibling metric and review cards, and place leading elements (score, star label) before trailing elements (progress bar, pill) so Flutter's RTL `Directionality` lays them out naturally.
- **Bad pattern:**

```dart
// BUG: Hides entire screen behind empty state when ratings are null or 0
if (ratings == null) {
  return AppEmptyState(...);
}

// BUG: Only renders rows returned by API, disappearing completely on empty ratings
Column(
  children: distribution.map((item) => ...).toList(),
)
```

- **Good pattern:**

```dart
// Normalize to 5 rows (5 down to 1) with 0.0 fallback
final rows = List.generate(5, (index) {
  final star = 5 - index;
  final found = distribution.where((e) => e.stars == star);
  return found.isNotEmpty
      ? found.first
      : RatingDistributionEntity(stars: star, percentage: 0.0);
});

// Render ratings card with unified project shadow token and persistent UI structure
Container(
  decoration: BoxDecoration(
    color: context.appColors.white,
    borderRadius: BorderRadius.circular(16.r),
    border: Border.all(
      color: context.appColors.primary.c20.withValues(alpha: 0.6),
      width: 1.w,
    ),
    boxShadow: [
      BoxShadow(
        color: context.appColors.primary.c100.withValues(alpha: 0.04),
        blurRadius: 10.r,
        offset: Offset(0, 4.h),
      ),
    ],
  ),
  child: ...,
)
```

- **Why this solution is preferred:** Preserves predictable dashboard and reviews screen layouts regardless of new-user vs. established-user status, eliminates layout jarring when receiving a first review, aligns RTL reading direction correctly, and creates visual harmony through unified card shadows.
- **Exceptions / caveats:** For child list collections (such as actual user review comments), show a localized empty notice (`provider_statistics.no_reviews_yet`) beneath the persistent summary card rather than hiding the entire page. Use each project's own design-system shadow/color tokens rather than hardcoding another project's palette.
- **Regression scenario:**
  - **Given** a service provider with zero reviews and zero ratings
  - **When** the provider navigates to the ratings page (`/provider_statistics/ratings`)
  - **Then** the page must NOT hide behind `AppEmptyState`; it must display the summary card with 0.0 average and 5 visible star distribution rows (5 to 1) at 0% with consistent card shadows, followed by the empty reviews notice
- **Automated test:** `test/features/provider/statistics/presentation/pages/ratings_page_test.dart` (`flutter test test/features/provider/statistics/presentation/pages/ratings_page_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all 16 statistics and ratings tests passed cleanly with 0 analyzer issues.
- **Related lessons:** None

---

## [UI-008] Parsing CMS multilingual pseudo-tags and enforcing design token collapsed tile heights on ExpansionTile

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** shared components, responsive UI, API/data
- **Lifecycle:** initial-load, localization
- **Technical areas / data flow:** CMS content rendering, `flutter_widget_from_html_core` (`HtmlWidget`), `ExpansionTile`, `minTileHeight`, `BoxConstraints`, regex multilingual extraction
- **Applies when:** Flutter 3.x / Dart 3.x applications consuming CMS or admin-panel rich text APIs containing embedded language tags (e.g. `<p>&lt;ar&gt;</p>...<p>&lt;/ar&gt;</p><p>&lt;cs-CZ&gt;</p>...`) and rendering accordion FAQ lists matching design-token collapsed heights.
- **Symptom:**
  1. Static pages (e.g., Contact Us, About, Terms) display a massive dump of unparsed foreign language blocks and raw metadata tags (`<ar>`, `</ar>`, `<cs-CZ>`, `&lt;ar&gt;`) as plain text on the screen instead of clean native HTML in the user's selected language.
  2. Accordion FAQ tiles expand or shrink to arbitrary heights dictated by default `ListTile` vertical padding instead of matching the design token specification (e.g., `62.h`).
- **Reproduction:**
  1. Query a static page endpoint (e.g. `GET /api/v1/pages/<slug>`) returning multilingual body HTML with `<p>&lt;ar&gt;</p>...<p>&lt;/ar&gt;</p><p>&lt;cs-CZ&gt;</p>...`.
  2. Pass the raw string directly to `HtmlWidget(html)`. The widget renders all language blocks sequentially and displays the pseudo-tags as literal text.
  3. Render an `ExpansionTile` with `tilePadding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 6.h)` without `minTileHeight`. The tile measures outside the design-spec height.
- **Root cause:**
  1. The backend stores localized translations inside pseudo-tags (`<ar>`, `<en>`, `<cs-CZ>`) that are escaped by rich text editors (`&lt;ar&gt;`). Because `<ar>` is not a standard HTML element, HTML parsers treat it and all foreign language blocks as visible text nodes.
  2. In Flutter `ExpansionTile`, the header is built upon `ListTile`, which defaults to `minTileHeight: 56.0` and applies internal vertical padding unless explicitly overridden with `minTileHeight` and constrained.
- **Rule:**
  1. Always parse and extract the target locale block using a dedicated parser (`HtmlContentParser.parse(html, languageCode: code)`), strip foreign language pseudo-tags while strictly preserving standard HTML elements (`(?!li|ul|ol|tr|td|th|hr|br|em|h[1-6]|b|p|a|i\b)`), and decode entity-escaped HTML tags (`&lt;` -> `<`) so `HtmlWidget` renders authentic native HTML using the project's theme typography.
  2. Enforce explicit accordion collapsed heights matching the project's design token (e.g. `minTileHeight: 62.h`), zero out vertical tile padding (`tilePadding: EdgeInsets.symmetric(horizontal: 16.w)`), and wrap with `BoxConstraints(minHeight: ...)` so tiles never shrink below spec while still expanding cleanly for multi-line questions.
- **Bad pattern:**

```dart
// BUG: Dumps all language blocks and raw tags onto the screen as text
HtmlWidget(
  page.content,
  textStyle: TextStyle(fontFamily: 'WrongFont'),
)

// BUG: Height fluctuates with default ListTile padding, not adhering to design token height
ExpansionTile(
  tilePadding: EdgeInsets.symmetric(horizontal: 16.w, vertical: 6.h),
  title: CustomText(question),
)
```

- **Good pattern:**

```dart
// Parse and isolate current locale's content, decoding HTML entities
final languageCode = Localizations.maybeLocaleOf(context)?.languageCode ?? 'ar';
final parsedHtml = HtmlContentParser.parse(html, languageCode: languageCode);

if (parsedHtml.isNotEmpty) {
  HtmlWidget(
    parsedHtml,
    renderMode: RenderMode.column,
    textStyle: DefaultTextStyle.of(context).style.copyWith(
      fontSize: 14.sp,
      height: 1.6,
      color: context.appColors.text.secondary,
    ),
  );
}

// Enforce design-token minimum collapsed height (e.g. 62.h) for FAQ accordion tiles
Container(
  constraints: BoxConstraints(minHeight: 62.h),
  child: ExpansionTile(
    minTileHeight: 62.h,
    tilePadding: EdgeInsets.symmetric(horizontal: 16.w),
    childrenPadding: EdgeInsets.fromLTRB(16.w, 0, 16.w, 16.h),
    title: CustomText(
      widget.question,
      fontSize: 14.sp,
      fontWeight: FontWeight.w600,
      color: context.appColors.black.c90,
    ),
    children: [
      FaqAnswerWidget(html: widget.answer),
    ],
  ),
)
```

- **Why this solution is preferred:** Isolates localized content cleanly without showing confusing foreign text or technical tags, ensures standard HTML markup (`<p>`, `<b>`, `<li>`) renders properly with the active project's theme typography, and guarantees consistent height conformity to design specifications.
- **Exceptions / caveats:** When parsing language blocks, ensure the regex negative lookahead excludes all valid short HTML tags (`li`, `ul`, `ol`, `tr`, `td`, `th`, `hr`, `br`, `em`, `p`, `b`, `a`, `i`, `h1`-`h6`) so list items or table tags are never stripped. Inherit the project's configured `DefaultTextStyle` / `ThemeData.textTheme` font family rather than hardcoding another project's font name.
- **Regression scenario:**
  - **Given** a static page with multilingual CMS content (`<p>&lt;ar&gt;</p><p>نص عربي</p><p>&lt;/ar&gt;</p><p>&lt;cs-CZ&gt;</p>...`) and an FAQ list
  - **When** the page and FAQ accordion render
  - **Then** only the Arabic content displays without foreign text or raw tags, and the collapsed FAQ tile measures at least `62.h`
- **Automated test:** `test/features/shared/static_pages/html_content_parser_test.dart` (`flutter test test/features/shared/static_pages/html_content_parser_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all 8 parser/widget tests and all 26 static page tests passed cleanly.
- **Related lessons:** `[UI-004]`, `[UI-010]`

---

## [UI-009] Canonical day chip mapping for structured schedule arrays and technical document title localization

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** profile/settings, forms, API/data
- **Lifecycle:** initial-load, update-save, localization
- **Technical areas / data flow:** DTO/model schedule parsing, multi-day selection chips (`Wrap`, `FilterChip`), form initialization, document metadata localization
- **Applies when:** Flutter 3.x / Dart 3.x forms initialized from structured 7-day REST `working_hours` arrays and displaying backend document metadata whose `title` may contain raw snake_case/English technical identifiers
- **Symptom:**
  1. Opening the edit profile screen displays 0 selected days (or fake default fallback chips) even though the API returned a full 7-day `working_hours` array with active operating days (`"from": "09:00", "to": "17:00"`) and inactive days (`"from": null, "to": null`).
  2. Document attachments whose type or title is a technical English string (`"health_certificate"`) display raw text in UI cards, tiles, and preview sheets instead of the localized Arabic string ("الشهادة الصحية").
- **Reproduction:**
  1. Deserialize a 7-day `working_hours` array without filtering entries where `"from"` is `null`, store raw localized/English day labels (`"Sunday"`, `"الأحد"`), and compare them against canonical chip keys (`'sat'..'fri'`).
  2. Display `doc.title` directly whenever `doc.title.isNotEmpty`, even when the backend populates `title` with a technical key such as `"health_certificate"`.
- **Root cause:**
  1. The backend returns 7 day objects where inactive days have `"from": null`. The model parser did not filter out null days and added raw backend strings (`"Sunday"`, `"الأحد"`) directly to `workingDays`. In the UI, day chips were keyed by canonical short strings (`'sat'`, `'sun'`, `'mon'`, `'tue'`, `'wed'`, `'thu'`, `'fri'`). Because `'Sunday' != 'sun'`, chip selection checks failed. Additionally, the form controller fell back to synthetic dummy defaults (`['sun', 'mon']`) instead of reflecting actual API data.
  2. Document tile and slot helpers prioritized non-empty raw `doc.title` over type-based localization. When the backend returned `title: "health_certificate"`, the technical identifier was displayed as-is rather than resolving to `'provider_profile.doc_health_certificate'.tr()`.
- **Rule:** Filter structured `working_hours` entries to active days (`from != null && from.isNotEmpty && from != 'null'`), normalize all incoming day strings into canonical UI chip keys (`'sat'..'fri'`) with no synthetic default fallback, and intercept known technical document keys in title helpers so they always resolve through localization.
- **Bad pattern:**

```dart
// BAD: Adding raw strings directly to workingDays without checking for null "from"
if (hoursRaw is List) {
  for (final item in hoursRaw) {
    final dayLabel = (item['label'] ?? item['day'] ?? '').toString();
    days.add(dayLabel); // "الأحد" or "Sunday"
  }
}

// BAD: Initializing UI chips directly with raw strings and fake default fallback
selectedDaysNotifier = ValueNotifier<List<String>>(
  d?.workingDays.isNotEmpty == true ? List.from(d!.workingDays) : ['sun', 'mon'],
);

// BAD: Bypassing localization when title is non-empty even if technical
final title = doc.title.isNotEmpty ? doc.title : resolveDefaultTitle(type);
```

- **Good pattern:**

```dart
// 1. In DTO/Model: Filter active days from working_hours where from != null
final hoursRaw = specProfile['working_hours'] ?? json['working_hours'];
if (hoursRaw is List) {
  final List<String> activeHoursDays = [];
  for (final item in hoursRaw) {
    if (item is Map<String, dynamic>) {
      final f = item['from']?.toString();
      final t = item['to']?.toString();
      if (f != null && f.isNotEmpty && f != 'null') {
        final dayLabel = (item['label'] ?? item['day'] ?? '').toString();
        if (dayLabel.isNotEmpty) activeHoursDays.add(dayLabel);
        if (fromTime.isEmpty) fromTime = f;
        if (toTime.isEmpty && t != null && t != 'null') toTime = t;
      }
    }
  }
  if (activeHoursDays.isNotEmpty) {
    days.clear();
    days.addAll(activeHoursDays);
  }
}

// 2. In Form Controllers: Normalize raw strings to canonical day chip keys ('sat'..'fri')
final initialDays = <String>[];
if (d?.workingDays != null && d!.workingDays.isNotEmpty) {
  for (final raw in d.workingDays) {
    final order = ProviderScheduleFormatter.getDayOrder(raw);
    if (order != null && order >= 0 && order < ProviderScheduleFormatter.allDays.length) {
      final key = ProviderScheduleFormatter.allDays[order].key;
      if (!initialDays.contains(key)) initialDays.add(key);
    }
  }
}
selectedDaysNotifier = ValueNotifier<List<String>>(initialDays);

// 3. In Document Helpers: Intercept technical identifiers and resolve localization
static String resolveDocumentTitle(ProviderDocumentEntity doc) {
  final type = resolveDocumentType(doc);
  final raw = doc.title.trim().toLowerCase();
  const technical = {
    '',
    'health_certificate',
    'health certificate',
    'health-certificate',
    'certificate',
    'commercial_front',
    'commercial_back',
    'activity_license',
  };
  final isTech = technical.contains(raw) || raw == type.toLowerCase();
  return isTech ? resolveDefaultTitle(type) : doc.title;
}
```

- **Why this solution is preferred:** Normalizes heterogeneous backend day representations (Arabic text, English names, canonical keys) into canonical UI keys for reliable selection state, avoids fabricating synthetic fallback defaults when the API returns empty data, and ensures all technical document IDs consistently translate into user-facing localized labels.
- **Exceptions / caveats:** When submitting profile edits back to the backend, map canonical UI keys back to the backend's expected day format (e.g. `'sun'` -> `'Sunday'`).
- **Regression scenario:**
  - **Given** a provider profile with `working_hours` array (Sunday, Monday, Saturday active; Tuesday-Friday null) and a `health_certificate` document
  - **When** Edit Profile loads
  - **Then** Sunday, Monday, and Saturday chips are selected while Tuesday-Friday remain unselected, time inputs show `"09:00 AM"` / `"05:00 PM"`, and the document displays `"الشهادة الصحية"`
- **Automated test:** `test/features/provider/profile_live_contract_test.dart`
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 with `flutter test test/features/provider/profile_live_contract_test.dart` and `tool/verify.ps1 -Fast`.
- **Related lessons:** `[UI-005]`, `[UI-006]`

---

## [UI-010] Never combine tight explicit vertical padding with fixed height on buttons displaying localized text with descenders

- **Scope:** Shared (`benaaamen-m`)
- **Categories:** responsive UI, shared components
- **Lifecycle:** initial-load, localization
- **Technical areas / data flow:** Button widgets (`Container`, `AppButton`, `CustomText`), Arabic/non-Latin font metrics (e.g. `Noto Sans Arabic`, `Cairo`, `IBM Plex Sans Arabic`), vertical alignment and clipping
- **Applies when:** Flutter 3.x / Dart 3.x with fixed-height button containers (`height: 46.h` / `48.h`) displaying Arabic or other non-Latin typography with glyphs extending below the baseline (e.g. `تسجيل الخروج`)
- **Symptom:** The bottom portion of Arabic letters with bottom descenders (such as `ج` in `الخروج` or `ر`) is visibly clipped off at the bottom border of the button.
- **Reproduction:** Set a fixed button container height (`height: 46.h`), add explicit vertical padding (`padding: EdgeInsets.symmetric(vertical: 12.h, horizontal: 20.w)`), and render Arabic text with rigid line height (`height: 20 / 14`). The available inner height becomes `46 - 24 = 22.h`, clipping bottom glyph descenders.
- **Root cause:** Combining a rigid container `height` with explicit `vertical` padding severely constrains the inner vertical layout space (`inner_height = height - (2 * vertical_padding)`). Because Arabic font metrics allocate additional descent space for letters like `ج`, `ح`, `خ`, `ع`, `غ`, `ر`, `ز`, the text overflows the inner bounds and clips at the container edge.
- **Rule:** On fixed-height action buttons, omit explicit vertical padding (use horizontal padding only, e.g. `EdgeInsets.symmetric(horizontal: 20.w)`) and center the text with `alignment: Alignment.center` within an adequate height (`>= 48.h`), allowing the text widget to use the full container vertical span without descender clipping.
- **Bad pattern:**

```dart
Container(
  width: double.infinity,
  height: 46.h,
  // BUG: 12.h * 2 leaves only 22.h for 14.sp Arabic text with descenders, clipping the bottom.
  padding: EdgeInsets.symmetric(vertical: 12.h, horizontal: 20.w),
  alignment: Alignment.center,
  child: CustomText(
    'profile.logout'.tr(), // "تسجيل الخروج"
    fontSize: 14.sp,
    height: 20 / 14,
  ),
)
```

- **Good pattern:**

```dart
Container(
  width: double.infinity,
  constraints: BoxConstraints(minHeight: 48.h),
  // Omit vertical padding; let alignment: Alignment.center use the full vertical span.
  padding: EdgeInsets.symmetric(horizontal: 20.w),
  alignment: Alignment.center,
  child: CustomText(
    'profile.logout'.tr(),
    fontSize: 14.sp,
    fontWeight: FontWeight.w700,
  ),
)
```

- **Why this solution is preferred:** Centers text cleanly without clipping descenders or diacritics across varying localized strings, ScreenUtil scaling factors, and dynamic system text scaling.
- **Exceptions / caveats:** When a button's height is determined dynamically by its content (no fixed `height:`), symmetric vertical padding is appropriate and necessary. Using `BoxConstraints(minHeight: 48.h)` instead of a rigid `height: 48.h` also keeps buttons accessible under large system font scaling (`MediaQuery.textScaler`). The exact same root cause also affects compact fixed-height micro-badges (`height < 24.h`, e.g. rating pills displaying digits or Arabic status tags): center content with `alignment: Alignment.center`, use a controlled tight line height (`height: 1.0` to `1.1`), and keep vertical padding minimal (`<= 2.h`) or zero so descenders (`ج`, `ر`, `ز`, `ي`) and digits never clip.
- **Regression scenario:**
  - **Given** Client Profile and Provider Profile screens with dangerous action logout buttons
  - **When** the page renders in Arabic
  - **Then** the text "تسجيل الخروج" must render with full descenders visible and zero bottom border clipping
- **Automated test:** `test/features/provider/profile/presentation/pages/profile_details_page_test.dart` (`flutter test test/features/provider/profile/presentation/pages/profile_details_page_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — all profile tests passed cleanly.
- **Related lessons:** `[UI-005]`, `[UI-008]`, `[UI-013]`

---

## [UI-011] Prevent double-alpha tint stacking, transparency loss, and parallax image distortion in translucent SliverAppBar headers

- **Scope:** Shared (`moaleg-m`)
- **Categories:** detail views, media, responsive UI, shared components
- **Lifecycle:** initial-load, resize-rotation
- **Technical areas / data flow:** `SliverAppBar`, `FlexibleSpaceBar`, `CollapseMode`, `forceMaterialTransparency`, `RepaintBoundary`, `IndexedStack`, `SystemUiOverlayStyle`
- **Applies when:** Flutter 3.x / Dart 3.x detail screens using a pinned translucent `SliverAppBar` over a hero image or multi-image gallery
- **Symptom:**
  1. The expanded header appears noticeably darker than the Figma translucent tint (stacked alpha) and abruptly lightens when scrolled to its collapsed/pinned state—or turns completely transparent (`0%` opacity) when pinned.
  2. Scrolling squishes the hero image's aspect ratio, and switching gallery thumbnails causes visible image re-decoding flicker.
- **Reproduction:**
  1. Apply a translucent `backgroundColor` (e.g., 10% alpha) on BOTH `SliverAppBar.backgroundColor` and a child `Container` inside `FlexibleSpaceBar.background`, and/or set `forceMaterialTransparency: true`.
  2. Leave `FlexibleSpaceBar.collapseMode` at its default (`CollapseMode.parallax`) and rebuild a single `Image` widget on thumbnail tap instead of keeping decoded images mounted.
- **Root cause:**
  1. Painting a translucent color on both `SliverAppBar.backgroundColor` and `FlexibleSpaceBar.background` alpha-composites two translucent layers (`1 - (1 - 0.1)^2 = 19%` opacity when expanded) that collapses to one layer when pinned.
  2. `forceMaterialTransparency: true` suppresses `SliverAppBar.backgroundColor` once scrolled/pinned, dropping the translucent tint to `0%`.
  3. `CollapseMode.parallax` shifts and clips the hero layout during scroll, distorting focal framing, while swapping widget instances triggers full decode cycles on every gallery switch.
- **Rule:** Apply translucent tint strictly on `SliverAppBar.backgroundColor`, keep `FlexibleSpaceBar.background` transparent, omit `forceMaterialTransparency: true`, set `collapseMode: CollapseMode.pin`, match `SystemUiOverlayStyle` to the surface brightness, and wrap multi-image hero galleries in `RepaintBoundary` + `IndexedStack`.
- **Bad pattern:**

```dart
SliverAppBar(
  pinned: true,
  backgroundColor: colorScheme.primary.withValues(alpha: 0.10),
  forceMaterialTransparency: true, // BUG: drops translucent tint to 0% when pinned!
  flexibleSpace: FlexibleSpaceBar(
    // Default CollapseMode.parallax distorts hero image during scroll
    background: Container(
      // BUG: double-alpha stacking (~19% expanded, then jumps on scroll)
      color: colorScheme.primary.withValues(alpha: 0.10),
      child: Image.network(images[activeIndex], fit: BoxFit.cover), // Re-decodes on switch
    ),
  ),
)
```

- **Good pattern:**

```dart
SliverAppBar(
  pinned: true,
  expandedHeight: 185,
  backgroundColor: colorScheme.primary.withValues(alpha: 0.10),
  elevation: 0,
  scrolledUnderElevation: 0,
  systemOverlayStyle: const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
    statusBarBrightness: Brightness.light,
  ),
  flexibleSpace: FlexibleSpaceBar(
    collapseMode: CollapseMode.pin,
    background: RepaintBoundary(
      child: IndexedStack(
        index: activeIndex,
        children: [
          for (final url in images)
            Image.network(url, key: ValueKey(url), fit: BoxFit.cover),
        ],
      ),
    ),
  ),
)
```

- **Why this solution is preferred:** Keeps header opacity mathematically identical across expanded, scrolling, and pinned states, ensures legible status-bar icons, prevents hero image squish, and eliminates gallery thumbnail flicker without third-party dependencies.
- **Exceptions / caveats:** `forceMaterialTransparency: true` is only appropriate when the app bar is intentionally 100% transparent in both expanded and pinned states. For galleries with dozens of very large images, prefer a `PageView.builder` with image caching rather than mounting every slide eagerly in an `IndexedStack`.
- **Regression scenario:**
  - **Given** a detail screen with a pinned translucent `SliverAppBar` and a 3-image hero gallery
  - **When** the user switches between gallery thumbnails and scrolls the body up and down
  - **Then** the header tint remains constant without double-alpha darkening or transparency loss, status bar icons remain readable, and the hero image does not squish or flicker
- **Automated test:** `not yet automated` (consolidated from confirmed Flutter `SliverAppBar` visual parity defects resolved across `benaaamen-m` detail screens; no standalone `SliverAppBar` widget test exists yet in `moaleg-m`)
- **Verification:** Confirmed via Flutter 3.x `SliverAppBar` / `FlexibleSpaceBar` source mechanics and resolved visual parity fixes (`docs/ui_workflow/reusable_ui_rules.md` #1–#2); marked as verified framework rule, pending dedicated widget test when a `SliverAppBar` screen is added in `moaleg-m`.
- **Related lessons:** `[UI-002]`

---

## [UI-012] Preserve TextFormField input across soft-keyboard dismissal and ListView scroll recycling with keep-alive and persistent controllers

- **Scope:** Shared (`moaleg-m`)
- **Categories:** forms, responsive UI, shared components
- **Lifecycle:** submit, update-save, resize-rotation
- **Technical areas / data flow:** `TextFormField`, `TextEditingController`, `AutomaticKeepAliveClientMixin`, `MediaQuery.viewInsets`, `ListView` recycling
- **Applies when:** Flutter 3.x / Dart 3.x scrollable forms (`ListView`, `CustomScrollView`, `PageView`, multi-step wizards) where users enter text, dismiss the soft keyboard, or scroll fields off-screen
- **Symptom:** Text typed into a form field silently disappears and resets to `''` or `initialValue` when the user closes the soft keyboard (`viewInsets.bottom -> 0`), taps another field, or scrolls the field out of the viewport and back.
- **Reproduction:**
  1. Place a `TextFormField(initialValue: state.name)` (or create a `TextEditingController` inside `build()`) inside a `ListView` without keep-alive or a persistent controller.
  2. Type text into the field, then dismiss the keyboard (`FocusManager.instance.primaryFocus?.unfocus()`) or scroll past `cacheExtent` and back.
  3. Flutter disposes and recreates the `FormFieldState`, wiping the user's unsaved text back to `initialValue`.
- **Root cause:** `ListView` unmounts off-screen children once they leave `cacheExtent`, and keyboard inset changes trigger ancestor layout rebuilds. When a field relies solely on `initialValue` or an ephemeral controller allocated during `build()`, unmounting or rebuilding discards the internal `EditableTextState` buffer. Static visual diffs never catch this because it only manifests during interactive focus/scroll lifecycles.
- **Rule:** Always back scrollable or multi-step form fields with a persistent `TextEditingController` owned outside `build()` (in a `State`, Cubit/BLoC, or a reusable field wrapper mixing in `AutomaticKeepAliveClientMixin` with `wantKeepAlive => true` and `super.build(context)`), and verify text survival in widget tests across keyboard unfocus and scrolling.
- **Bad pattern:**

```dart
// BUG: Controller recreated on every rebuild or relying solely on initialValue in a ListView
class ProfileNameField extends StatelessWidget {
  const ProfileNameField({super.key, required this.initialName});
  final String initialName;

  @override
  Widget build(BuildContext context) {
    // Recreating a controller here or omitting keep-alive wipes typed text on scroll/unfocus!
    return TextFormField(initialValue: initialName);
  }
}
```

- **Good pattern:**

```dart
class KeepAliveTextField extends StatefulWidget {
  const KeepAliveTextField({super.key, this.controller, this.initialValue});
  final TextEditingController? controller;
  final String? initialValue;

  @override
  State<KeepAliveTextField> createState() => _KeepAliveTextFieldState();
}

class _KeepAliveTextFieldState extends State<KeepAliveTextField>
    with AutomaticKeepAliveClientMixin {
  TextEditingController? _fallbackController;

  TextEditingController get _effectiveController =>
      widget.controller ??
      (_fallbackController ??= TextEditingController(text: widget.initialValue));

  @override
  bool get wantKeepAlive => true;

  @override
  void dispose() {
    _fallbackController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context); // Mandatory for AutomaticKeepAliveClientMixin
    return TextFormField(
      controller: _effectiveController,
      onTapOutside: (_) => FocusScope.of(context).unfocus(),
    );
  }
}
```

- **Why this solution is preferred:** Prevents catastrophic form data loss during normal mobile keyboard dismissal and scrolling, keeps controller lifecycles leak-free, and decouples input preservation from parent rebuilds.
- **Exceptions / caveats:** Always remember to call `super.build(context)` inside `build` when using `AutomaticKeepAliveClientMixin`, and dispose only controllers you created internally (never dispose an externally passed `widget.controller`). For huge forms (50+ fields), store draft values in a Cubit/BLoC state rather than keeping dozens of heavy subtrees alive simultaneously.
- **Regression scenario:**
  - **Given** a scrollable registration or edit form containing multiple text fields
  - **When** the user enters text into the first field, dismisses the soft keyboard (`FocusManager.instance.primaryFocus?.unfocus()`), and scrolls the field off-screen and back
  - **Then** the entered text remains intact in the field without resetting to `''` or `initialValue`
- **Automated test:** Shared widget-test assertion helper `expectInputPersistsAcrossUnfocus` in `test/helpers/pump_app.dart` (harness verified via `flutter test --no-pub test/helpers_pump_app_test.dart`)
- **Verification:** Harness verified on Flutter 3.35.1 / Dart 3.9.0 (`00:01 +1: All tests passed!`); root cause confirmed across multi-step registration forms in `benaaamen-m` and enforced in `moaleg-m`'s shared widget test harness.
- **Related lessons:** `[STATE-003]`, `[UI-013]`

---

## [UI-013] Set tester.view.physicalSize and devicePixelRatio in flutter_screenutil widget tests and constrain Row text and badges against RTL overflow

- **Scope:** Shared (`moaleg-m`)
- **Categories:** testing, responsive UI, shared components, forms
- **Lifecycle:** initial-load, localization, resize-rotation
- **Technical areas / data flow:** `flutter_test` (`TestFlutterView.physicalSize`, `devicePixelRatio`), `flutter_screenutil` (`ScreenUtilInit`), `Row`, `Flexible`, `Expanded`, `ConstrainedBox`
- **Applies when:** Flutter 3.x / Dart 3.x apps using `flutter_screenutil` and horizontal `Row` layouts (dual-column form fields, cards with badges, RTL Arabic labels) tested with `flutter_test`
- **Symptom:**
  1. Widget tests using only `tester.binding.setSurfaceSize(...)` compute wildly distorted `.w` / `.h` / `.sp` scales under `ScreenUtilInit`, causing false layout measurements or massive `RenderFlex overflowed by ... pixels` failures that diverge from real devices.
  2. Unconstrained `Text` widgets or dual-column form rows/badges inside a `Row` overflow horizontally on narrow viewports (`320–375dp`) or longer Arabic/localized strings.
- **Reproduction:**
  1. In a widget test wrapping a screen in `ScreenUtilInit`, call only `tester.binding.setSurfaceSize(const Size(375, 812))` without setting `tester.view.physicalSize` and `tester.view.devicePixelRatio = 1.0`.
  2. Place two text fields or a `Text` label + badge directly inside a `Row` without `Flexible`/`Expanded` or badge `ConstrainedBox`, then pump at `320dp`–`375dp` width in Arabic RTL.
- **Root cause:**
  1. `ScreenUtilInit` reads `View.of(context)` / `MediaQuery` derived from `tester.view.physicalSize` and `devicePixelRatio` (default test surface is `2400×1800` at `3.0` DPR = `800×600` logical px). Setting `setSurfaceSize` alone without updating `tester.view.physicalSize` and `devicePixelRatio` leaves `ScreenUtil` scaling against an unintended viewport ratio.
  2. `Row` passes unbounded horizontal constraints (`maxWidth: double.infinity`) to non-flex children, so any long localized text or unexpanded dual-column input overflows the screen width.
- **Rule:** In widget tests with `flutter_screenutil`, explicitly set `tester.view.physicalSize = Size(w, h)` and `tester.view.devicePixelRatio = 1.0` with `addTearDown` resets (testing narrow-to-tablet widths in both RTL and LTR); wrap every `Text` and side-by-side form column inside a `Row` in `Flexible`/`Expanded` (`maxLines` + `TextOverflow.ellipsis`) and cap sibling badges with `ConstrainedBox`. Treat a test-only `RenderFlex` overflow as a real UI bug—fix the widget, never the test.
- **Bad pattern:**

```dart
// BAD (test): setSurfaceSize alone leaves ScreenUtil scaling off default 800x600 test view
await tester.binding.setSurfaceSize(const Size(375, 812));

// BAD (widget): Unbounded Text and unexpanded dual columns overflow on narrow/RTL screens
Row(
  children: [
    Text(longLocalizedTitle), // Overflows!
    StatusBadge(label: statusLabel),
  ],
)
```

- **Good pattern:**

```dart
// GOOD (test): Configure tester.view.physicalSize + DPR 1.0 with teardown resets
tester.view.physicalSize = const Size(428, 926);
tester.view.devicePixelRatio = 1.0;
addTearDown(() {
  tester.view.resetPhysicalSize();
  tester.view.resetDevicePixelRatio();
});

// GOOD (widget): Constrain text and sibling badges cleanly inside Row
Row(
  children: [
    Expanded(
      child: Text(
        longLocalizedTitle,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
    ),
    const SizedBox(width: 8),
    ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 140),
      child: StatusBadge(label: statusLabel),
    ),
  ],
)
```

- **Why this solution is preferred:** Ensures `flutter_screenutil` widget tests match exact mobile/tablet viewport geometry across `320dp–768dp` in both Arabic (RTL) and English (LTR), catching real overflow bugs before they reach production devices.
- **Exceptions / caveats:** When testing high system text scaling (`MediaQuery.textScaler`), consider allowing `Wrap` or multi-line (`maxLines: 2`) layouts where a single truncated line would hide critical information. Always reset BOTH `physicalSize` and `devicePixelRatio` in `addTearDown` so subsequent tests in the same file are unaffected.
- **Regression scenario:**
  - **Given** a screen wrapped in `ScreenUtilInit` containing horizontal `Row` headers, cards, and dual-column form inputs
  - **When** pumped via `pumpMoalegApp` across widths `320, 428, 768` in both `Locale('ar')` (RTL) and `Locale('en')` (LTR) with `tester.view.physicalSize` and `devicePixelRatio = 1.0`
  - **Then** the screen renders with exact design scaling and zero `RenderFlex` overflow exceptions
- **Automated test:** `test/helpers/pump_app.dart` + `test/helpers_pump_app_test.dart` (`flutter test --no-pub test/helpers_pump_app_test.dart`)
- **Verification:** Verified on Flutter 3.35.1 / Dart 3.9.0 — `00:01 +1: All tests passed!` across widths `320`, `428`, and `768` in both `ar` (RTL) and `en` (LTR).
- **Related lessons:** `[UI-005]`, `[UI-010]`, `[UI-012]`, `[UI-014]`

---

## [UI-014] Order Row children logically for Flutter RTL (children[0] = physical right) and use BorderRadiusDirectional for edge-hugging segmented tab indicators

- **Scope:** Shared (`moaleg-m`)
- **Categories:** responsive UI, shared components, navigation
- **Lifecycle:** initial-load, localization
- **Technical areas / data flow:** `Directionality` (`TextDirection.rtl` / `TextDirection.ltr`), `Row`, `CrossAxisAlignment.start`, `TextAlign.start`, `BorderRadiusDirectional`
- **Applies when:** Flutter 3.x / Dart 3.x multi-locale apps supporting Arabic/Hebrew (RTL) alongside English (LTR) with horizontal cards, action buttons with trailing icons, selection/plan tiers, and rounded segmented tab bars
- **Symptom:**
  1. In Arabic RTL, trailing icons/chevrons appear on the physical right instead of the physical left, leading avatars/badges swap to the wrong edge, or the primary/default selection card appears on the left instead of the right.
  2. In rounded segmented tab containers, the active tab indicator renders a sharp square outer corner protruding past the rounded parent container in RTL.
- **Reproduction:**
  1. Under `TextDirection.rtl`, place a trailing chevron at `Row.children[0]` (thinking index `0` is physical left) and the title at `Row.children[1]`.
  2. Style the first tab's active indicator with physical `BorderRadius.only(bottomLeft: Radius.circular(10))` instead of `BorderRadiusDirectional.only(bottomStart: Radius.circular(10))`.
- **Root cause:** Flutter's `Row` lays out children along the active `TextDirection`: in `TextDirection.rtl`, `children[0]` is physical **RIGHT** (Start) and `children[last]` is physical **LEFT** (End). Similarly, `BorderRadius.only(bottomLeft: ...)` is locked to physical screen coordinates and does not flip in RTL, whereas `BorderRadiusDirectional` resolves `start`/`end` automatically against `Directionality.of(context)`.
- **Rule:** Always author `Row` children in logical Start-to-End order (`children[0]` = leading avatar/icon/primary option = physical right in RTL; `children[last]` = trailing chevron/action icon = physical left in RTL), use `CrossAxisAlignment.start` / `TextAlign.start`, and use `BorderRadiusDirectional` (or explicit `TextDirection.rtl` corner branching) for outer-edge tab indicators and asymmetric badges.
- **Bad pattern:**

```dart
// BAD: Inverted RTL button order (icon at children[0] appears on physical RIGHT in Arabic!)
Row(
  children: [
    IconWidget(),
    const SizedBox(width: 6),
    Text(label),
  ],
)

// BAD: Physical bottomLeft breaks the rounded bottom-right outer edge of Tab 0 in RTL
BoxDecoration(
  borderRadius: isFirstTab
      ? const BorderRadius.only(bottomLeft: Radius.circular(10))
      : BorderRadius.zero,
)
```

- **Good pattern:**

```dart
// GOOD: Logical Start -> End order (Text at physical RIGHT, trailing icon at physical LEFT in RTL)
Row(
  mainAxisAlignment: MainAxisAlignment.center,
  children: [
    Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis)),
    const SizedBox(width: 6),
    TrailingArrowIcon(),
  ],
)

// GOOD: Direction-aware outer corner radius flips cleanly between RTL and LTR
BoxDecoration(
  borderRadius: isFirstTab
      ? const BorderRadiusDirectional.only(bottomStart: Radius.circular(10))
      : isLastTab
          ? const BorderRadiusDirectional.only(bottomEnd: Radius.circular(10))
          : BorderRadius.zero,
)
```

- **Why this solution is preferred:** Eliminates manual RTL mirroring hacks, keeps both Arabic (RTL) and English (LTR) layouts visually accurate from a single widget tree, and aligns directly with Flutter's `Directionality` layout model.
- **Exceptions / caveats:** Only use physical `BorderRadius.only(left/right)` or `Directionality(textDirection: TextDirection.ltr, ...)` for inherently directional content such as international phone numbers (`+966 ...`), URLs, or numeric OTP digit inputs. In widget tests, assert physical coordinates (`tester.getTopLeft(primary).dx > tester.getTopLeft(secondary).dx` in RTL) to catch regressions automatically.
- **Regression scenario:**
  - **Given** a horizontal card, trailing-icon action button, or segmented tab bar rendered under `Locale('ar')` (RTL) and `Locale('en')` (LTR)
  - **When** the widget pumps in both locales
  - **Then** in RTL, `children[0]` renders at a greater `dx` (physical right) than `children[last]`, and the first tab's rounded outer corner aligns flush with the bottom-right container boundary (and bottom-left in LTR)
- **Automated test:** `test/helpers_pump_app_test.dart` verifies dual-locale RTL/LTR rendering (`flutter test --no-pub test/helpers_pump_app_test.dart`); feature screens assert RTL `dx` coordinates in widget tests.
- **Verification:** Dual-locale RTL/LTR harness verified on Flutter 3.35.1 / Dart 3.9.0 (`00:01 +1: All tests passed!`).
- **Related lessons:** `[UI-005]`, `[UI-007]`, `[UI-013]`
