## [PENDING] Do Not Silently Strip Numeric Characters or Omit Zero/Invalid Numbers in Form Payloads

- **Status:** NEEDS_AGENT_REVIEW
- **Target topic:** lessons/ui-and-widgets.md
- **Action:** create

- **Scope:** Shared
- **Categories:** forms, API/data, shared components
- **Lifecycle:** submit, update-save
- **Technical areas / data flow:** `TextFormField`, `TextInputFormatter`, form validation, multipart/JSON request serialization
- **Applies when:** Flutter forms accepting numeric fields (e.g. years of experience, quantities, counts) where `0` is valid and negative or fractional inputs must be explicitly rejected with a clear validation message
- **Symptom:** Typing `2.5` silently becomes `25` and `-1` becomes `1` without any error message on registration forms; or entering `-3` / `1.5` / `0` on an edit form triggers a server error saying "Field is required" even though the field is filled.
- **Reproduction:**
  1. Enter `2.5` or `-1` into a numeric field restricted by `RegExp(r'^\d*$')` in `TextInputFormatter` → `.` and `-` are silently dropped, submitting `25` or `1`.
  2. Enter `-3`, `1.5`, or `0` into an edit form whose serializer checks `if (model.years > 0)` → the field is omitted from the payload and the backend rejects it as "required".
- **Root cause:** Two anti-patterns: (1) using `TextInputFormatter` to silently swallow `.` and `-` mutates user input without feedback instead of letting `validator` report an invalid number; (2) gating payload inclusion on `value > 0` drops valid `0` and silently omits unparsed/negative values so the backend reports "required" instead of "invalid".
- **Rule:** Validate numeric input in `FormField.validator` with an explicit invalid-value error instead of silently mutating digits in an `inputFormatter`, and serialize non-negative integer fields whenever valid (`>= 0`), never guarded by `> 0`.
- **Bad pattern:**

```dart
// 1. Silently turns "2.5" into "25" and "-1" into "1":
TextInputFormatter.withFunction((oldVal, newVal) =>
    RegExp(r'^\d*$').hasMatch(newVal.text) ? newVal : oldVal);

// 2. Drops valid 0 and masks invalid/negative input as "required":
if (model.yearsOfExperience > 0) {
  map['experience_years'] = model.yearsOfExperience.toString();
}
```

- **Good pattern:**

```dart
// 1. Validate raw trimmed text in FormField.validator:
String? validateExperience(String? raw) {
  final text = raw?.trim() ?? '';
  if (text.isEmpty) return 'validation.required'.tr();
  final parsed = int.tryParse(text);
  if (parsed == null || parsed < 0) return 'validation.invalid_number'.tr();
  return null;
}

// 2. Include valid non-negative values (including 0) in payload:
if (model.yearsOfExperience != null && model.yearsOfExperience! >= 0) {
  map['experience_years'] = model.yearsOfExperience.toString();
}
```

- **Why this solution is preferred:** Prevents silent data corruption (`2.5` → `25`), gives users immediate client-side feedback distinguishing "required" from "invalid value", and preserves legitimate `0` boundary values.
- **Exceptions / caveats:** If product requirements allow decimal values (e.g. `2.5`), use `double.tryParse` with a regex like `^\d+(\.\d)?$` in `validator` rather than stripping the decimal point.
- **Regression scenario:** Given a numeric form field, when the user enters `-3`, `1.5`, or `0` and taps Save, then `-3` and `1.5` show an invalid-value validation error (never "required" and never silently mutated to `3`/`15`), while `0` passes validation and is sent as `"0"`.
- **Automated test:** not yet automated (triaged from code audit of GEEXAR-10093 and GEEXAR-10094; add form widget + serializer unit tests when implementing fixes)
- **Verification:** Confirmed via static code audit of `ExperienceFieldWidget` and `ProfileRemoteDataSourceImpl` on Flutter 3.35.1 / Dart 3.9.0.
- **Related lessons:** STATE-002, UI-012
