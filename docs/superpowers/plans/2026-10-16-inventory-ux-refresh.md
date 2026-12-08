# Inventory UX Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a compact, keyboard-safe inventory mobile UI with profile context, one-day sales selection, richer sales cards, automatic article suggestions, size steppers, and camera/multi-photo input.

**Architecture:** Preserve the existing Expo Router screens and API client. Add small pure domain helpers for independently testable behavior, reusable mobile UI controls in focused files, and screen-level composition in the existing routes; use local product data for article suggestions while documenting an optional backend endpoint.

**Tech Stack:** Expo 57, React Native 0.86, TypeScript 6, Expo Router, Expo Image Picker, Expo Image Manipulator, `@react-native-community/datetimepicker`, Node test runner, Playwright smoke QA.

**Spec:** `docs/superpowers/specs/2026-10-16-inventory-ux-refresh-design.md`

## Global Constraints

- Preserve current API compatibility; backend implementation and database migrations are out of scope.
- Keep Uzbek Latin and Russian translations.
- Preserve whole-number UZS behavior, permissions, loading/error states, and array order for primary images.
- Select exactly one sales date; date and time ranges are out of scope.
- Keep controls touch-friendly and accessible on Android, iOS, and web preview.
- Install native packages only with Expo's version-compatible installer.

## Review Focus

- Empty or whitespace article queries return no suggestions; mixed-case partial queries return stable, deduplicated variants.
- Decrementing zero never creates negative inventory; malformed direct entry still reaches existing validation instead of crashing.
- Moving dates across month/year and daylight-saving boundaries retains local calendar semantics.
- Cancelling or denying camera/gallery access leaves existing photos unchanged and shows an actionable error only for denial.
- Adding multiple photos never exceeds four and preserves selection order, with the first request item remaining primary.

---

### Task 1: Tested interaction helpers

**Files:**
- Modify: `mobile/src/domain.ts`
- Modify: `mobile/tests/domain.test.ts`

**Interfaces:**
- Produces: `shiftLocalDate(value: string, days: number): string`, `productSuggestions(products: Product[], query: string, limit?: number): Product[]`, `adjustQuantity(value: string, delta: -1 | 1): string`, and `initials(fname: string, lname: string): string`.

- [ ] **Step 1: Add failing helper tests**

Add assertions for local date rollover, whitespace/case-insensitive article and metadata matching with deduplication and limit, zero-clamped stepper behavior, invalid-entry recovery, and Unicode-safe two-letter initials.

- [ ] **Step 2: Run the focused test and verify failure**

Run: `npm test -- --test-name-pattern="interaction helpers"`
Expected: FAIL because the four helpers are not exported.

- [ ] **Step 3: Implement the four pure helpers**

Keep date parsing local, rank article prefix matches before other substring matches, key suggestions by `variantId`, clamp numeric decrements at zero, and derive initials from trimmed names.

- [ ] **Step 4: Run tests and verify success**

Run: `npm test`
Expected: all tests PASS.

- [ ] **Step 5: Commit**

Commit `src/domain.ts` and `tests/domain.test.ts` with message `feat: add inventory interaction helpers`.

### Task 2: Shared inventory UI and keyboard-safe authentication

**Files:**
- Modify: `mobile/src/ui.tsx`
- Modify: `mobile/src/app/auth.tsx`
- Modify: `mobile/src/i18n.ts`

**Interfaces:**
- Consumes: `initials(fname, lname)` from Task 1.
- Produces: `IconButton`, `AppHeader`, `QuantityStepper`, and a `Page` that scrolls focused inputs above the keyboard.

- [ ] **Step 1: Add shared controls and theme tokens**

Implement accessible icon buttons, compact profile header, focus-aware fields, password visibility support, quantity stepper, emerald/navy inventory colors, card shadows, and minimum 44-point touch targets.

- [ ] **Step 2: Recompose authentication**

Use a compact brand block and login/signup segmented control, keyboard-aware scroll behavior on Android and iOS, return-key flow, and password visibility without changing auth request bodies.

- [ ] **Step 3: Add translations**

Add Uzbek/Russian labels for app profile details, password visibility, camera, gallery, main image, date navigation, sale cost, and permission errors.

- [ ] **Step 4: Verify types and lint**

Run: `npm run typecheck` then `npm run lint`
Expected: both exit 0.

- [ ] **Step 5: Commit**

Commit shared UI, auth, and translations with message `feat: refresh auth and shared inventory UI`.

### Task 3: Inventory identity header

**Files:**
- Modify: `mobile/src/app/(tabs)/index.tsx`

**Interfaces:**
- Consumes: `AppHeader` and `IconButton` from Task 2.
- Produces: inventory header with app/store/user identity and manager-only compact add action.

- [ ] **Step 1: Replace the current website header**

Remove `Tahlil` and `Sotilgan`, render app name, store name, user full name, translated role, initials avatar, and compact manager-only plus action.

- [ ] **Step 2: Compact inventory cards and search**

Apply the shared theme and preserve product image ordering, search behavior, empty state, permissions, and navigation.

- [ ] **Step 3: Verify types and lint**

Run: `npm run typecheck` then `npm run lint`
Expected: both exit 0.

- [ ] **Step 4: Commit**

Commit the inventory route with message `feat: add inventory profile header`.

### Task 4: One-day sales selector and compact sale cards

**Files:**
- Modify: `mobile/package.json`
- Modify: `mobile/package-lock.json`
- Modify: `mobile/src/app/(tabs)/sales.tsx`

**Interfaces:**
- Consumes: `shiftLocalDate` from Task 1, shared `IconButton`, `Photo`, and theme from Task 2.
- Produces: platform date picker with previous/next-day controls and compact sale rows.

- [ ] **Step 1: Install the Expo-compatible date picker**

Run: `npx expo install @react-native-community/datetimepicker`
Expected: package manifest and lockfile contain the SDK-compatible version.

- [ ] **Step 2: Replace freeform date entry**

Add previous-day, calendar, and next-day controls; use native picker on mobile and a compact HTML date input on web; load automatically only when the selected local date changes.

- [ ] **Step 3: Redesign sale cards**

Render `imagePath`, product identity, attributes, quantity/time, `soldBy`, selling price, permission-gated `landingPrice`, cancelled state, and a small accessible red `×` cancellation action with existing confirmation.

- [ ] **Step 4: Verify helper and screen checks**

Run: `npm test`, `npm run typecheck`, and `npm run lint`
Expected: all exit 0.

- [ ] **Step 5: Commit**

Commit dependencies and sales route with message `feat: improve daily sales history`.

### Task 5: Automatic article matching and size steppers

**Files:**
- Modify: `mobile/src/app/form.tsx`

**Interfaces:**
- Consumes: `productSuggestions` and `adjustQuantity` from Task 1; `QuantityStepper` from Task 2.
- Produces: local live product suggestions/autofill and stepper-based size entry using existing save payloads.

- [ ] **Step 1: Replace explicit lookup with live suggestions**

Render up to six local matches below the article field while it is focused and non-empty; include article, name, color, and material; selecting a result fills all matching product metadata and prices.

- [ ] **Step 2: Replace quantity cells with steppers**

Use one `QuantityStepper` per metadata size for pair and per-box entry while preserving direct input and current payload validation.

- [ ] **Step 3: Verify behavior**

Run: `npm test`, `npm run typecheck`, and `npm run lint`
Expected: all exit 0.

- [ ] **Step 4: Commit**

Commit the form route with message `feat: streamline product stock entry`.

### Task 6: Camera and ordered multi-image selection

**Files:**
- Modify: `mobile/src/photos.ts`
- Modify: `mobile/src/app/form.tsx`
- Modify: `mobile/app.json`

**Interfaces:**
- Produces: `takePhoto(): Promise<Photo | null>` and `pickPhotos(remaining: number): Promise<Photo[]>`; form sends returned photos in visible order.

- [ ] **Step 1: Extract reusable photo processing**

Process every camera/library asset through the current 1400px JPEG compression and 5 MB validation, assigning collision-safe names while retaining picker order.

- [ ] **Step 2: Implement camera and multi-gallery functions**

Request camera permission on demand, launch the camera for one photo, and launch gallery selection with `allowsMultipleSelection` and `selectionLimit` equal to remaining capacity; cancellation returns no changes.

- [ ] **Step 3: Update configuration and form UI**

Enable a bilingual camera permission string in `app.json`; add Camera and Gallery actions, ordered thumbnails, numeric ordering, a main-image badge on index zero, and compact remove controls.

- [ ] **Step 4: Verify types, lint, and Expo configuration**

Run: `npm test`, `npm run typecheck`, `npm run lint`, and `npx expo config --type public`
Expected: all exit 0 and generated config includes camera/photo permissions.

- [ ] **Step 5: Commit**

Commit photo functions, form, and app config with message `feat: add camera and multi-photo product input`.

### Task 7: Browser smoke coverage and backend prompt

**Files:**
- Modify: `mobile/qa/smoke.cjs`
- Create: `mobile/docs/backend-api-refresh-prompt.md`

**Interfaces:**
- Consumes: completed UI flows and existing API request shapes.
- Produces: updated end-to-end regression coverage and a standalone backend-AI prompt.

- [ ] **Step 1: Expand smoke fixtures and assertions**

Include a primary image, product name in sale data, seller/cost fields, inventory identity assertions, absence of old header actions, one-day date controls, article suggestion selection, size stepper behavior, and main-image ordering where web picker limitations allow.

- [ ] **Step 2: Write the backend AI prompt**

Specify authenticated store-scoped product suggestions, response fields and examples, sales response enrichment and permissions, primary-image ordering, validation, local date semantics, indexes, tests, and backward compatibility without asking the backend agent to change frontend files.

- [ ] **Step 3: Build the web preview**

Run: `npx expo export --platform web --output-dir dist`
Expected: static export succeeds.

- [ ] **Step 4: Run preview and smoke QA**

Run `node scripts/preview.cjs`, then `node qa/smoke.cjs` in a second process.
Expected: PASS with no runtime errors and updated screenshots in `artifacts/`.

- [ ] **Step 5: Run the complete verification suite**

Run: `npm test`, `npm run typecheck`, `npm run lint`, and `npx expo-doctor`
Expected: tests, types, and lint pass; Expo Doctor reports no project issues.

- [ ] **Step 6: Commit**

Commit smoke QA and backend prompt with message `test: verify inventory UX refresh`.
