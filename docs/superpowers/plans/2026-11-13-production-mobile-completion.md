# Production Mobile Completion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the existing Expo application against the authoritative `E:\AdminShoeStore` backend contract and deliver a tested, locally installable release APK.

**Architecture:** Preserve Expo Router, the existing application provider, SecureStore-backed session persistence, and screen-level orchestration. Stabilize typed API/session/permission boundaries first, then add authentication and onboarding routes, complete business workflows, apply the compact redesign language, and finish with live and Android release verification.

**Tech Stack:** Expo 57, React Native 0.86, React 19, TypeScript 6, Expo Router, Expo SecureStore, `expo/fetch`, Expo Image Picker/Manipulator, Node test runner, Playwright web smoke QA, EAS/local Android tooling.

**Spec:** `docs/superpowers/specs/2026-11-12-production-mobile-completion-design.md`

## Global Constraints

- Treat `E:\AdminShoeStore` branch `backend-api` runtime source and tests as authoritative; do not modify the backend.
- Production origin is `https://ombor.me`; development origin uses `EXPO_PUBLIC_API_ORIGIN` and release traffic is HTTPS-only.
- Authentication uses the signed HTTP-only `session` cookie; never add JWT, bearer tokens, passwords, OTPs, reset tokens, cookies, or signing secrets to logs or source control.
- Store membership permissions returned by `/api/auth/me`, never `user.role`, control UI capabilities.
- Use `variantId` for variant UI identity and endpoint-specific `id` values for mutations.
- Mutations are single-submit and never automatically retried after uncertain network failure; reads may expose explicit retry.
- Preserve Uzbek Latin and Russian and keep keyboard, safe-area, Android back, loading, empty, offline, validation, 401, 403, 409, 429, and 503 behavior usable.
- Android package remains `me.ombor.mobile`, minimum API 24, unless an existing production signing identity is supplied before the release task.
- The workspace currently has no Git metadata. At each task checkpoint update `docs/MOBILE_APP_PROGRESS.md`; make the listed commit only if Git metadata becomes available.

## Review Focus

- A stale protected request returning 401 after a new login must not clear the new cookie; Task 2 adds the regression test.
- Signup resend, invalid OTP, five-attempt lock, expiry, and 429 responses must retain safe form state without retaining the password after success; Task 3 covers state transitions and smoke assertions.
- A seller response containing an accidental landing price must still never render cost or derived profit; Tasks 1, 5, and 8 add permission and smoke checks.
- An inventory query with reordered, accented/case-varied tokens and a size token must return the same variants while blank input returns all inventory; Task 5 pins normalized token matching.
- A `requiresBoxOpen` sale may be resubmitted exactly once after confirmation, while every other 409 remains an error; Task 7 extends API and smoke coverage.

---

### Task 1: Typed Runtime Contract, Permissions, and Progress Ledger

**Files:**
- Create: `docs/MOBILE_APP_PROGRESS.md`
- Modify: `mobile/src/models.ts`
- Modify: `mobile/src/domain.ts`
- Modify: `mobile/tests/domain.test.ts`

**Interfaces:**
- Produces: `PermissionSet`, `StoreRole`, expanded `Session`, `Store`, `StoreMember`, `StoreInvitation`, `JoinRequest`, `can(session, permission)`, and `normalizeSearchTokens(value)`.
- Consumes: Runtime fields from `E:\AdminShoeStore\server.js` and `src/store/permissions.js`.

- [ ] **Step 1: Add failing contract and permission tests**

Add tests asserting that a seller with global `user.role="admin"` but seller membership cannot mutate inventory or view landing price; owner/manager/seller permission flags match backend `permissionsForRole`; `Session` fixtures include `onboardingRequired` and all ten effective permission booleans.

- [ ] **Step 2: Run the focused tests and verify failure**

Run: `npm.cmd test -- --test-name-pattern="runtime permissions|search normalization"`
Expected: FAIL because `can`, `PermissionSet`, and token normalization are absent.

- [ ] **Step 3: Implement contract types and pure permission helpers**

Replace `canManage(session)` with `can(session: Session | null, permission: keyof PermissionSet): boolean`. Add nullable email and verification fields, full store profile fields, onboarding state, effective permissions, and membership/invitation/request models using exact runtime names.

- [ ] **Step 4: Create the progress ledger**

Record the selected architecture, backend path/branch, clean mobile baseline of 15 passing tests, backend result of 45 passing tests, known OpenAPI Session mismatch, current task, and unchecked release acceptance list.

- [ ] **Step 5: Run the complete unit suite**

Run: `npm.cmd test`
Expected: all tests PASS and no test still grants access from global `user.role`.

- [ ] **Step 6: Checkpoint**

Update the progress ledger. If Git is available, commit with `feat: align mobile session permissions`.

### Task 2: Central Typed API and Cookie Lifecycle

**Files:**
- Modify: `mobile/src/api-core.ts`
- Modify: `mobile/src/state.tsx`
- Modify: `mobile/tests/api.test.ts`
- Test: `mobile/tests/api.test.ts`

**Interfaces:**
- Consumes: `Session` and `PermissionSet` from Task 1.
- Produces: `ApiMethod`, `ApiPayload`, `ApiErrorPayload`, `ApiClient.request<T>()`, `unwrapData<T>()`, `refreshSession()`, and `clearSession()`.

- [ ] **Step 1: Add failing response and session tests**

Cover enveloped and direct responses, empty 204, structured 409 payloads, public-auth 401 without global expiry, protected 401 clearing once, cookie replacement/removal, stale response isolation, malformed JSON, 429/503 preservation, and a write transport failure making exactly one call.

- [ ] **Step 2: Run the API tests and verify failure**

Run: `npm.cmd test -- --test-name-pattern="API client|public auth|unwrap"`
Expected: FAIL on missing typed helpers and outdated `/api/auth/signup` public-path behavior.

- [ ] **Step 3: Implement the centralized API behavior**

Use an explicit public-auth path set containing login, signup start/verify/resend, and password-reset endpoints. Type error payloads without `any`, preserve `requiresBoxOpen`, accept 204, and keep the generation guard that prevents stale 401 logout.

- [ ] **Step 4: Refactor application session operations**

Expose `refreshSession(): Promise<Session>` and make startup, onboarding completion, invitation acceptance, and profile changes use it. Do not load inventory until a store membership exists.

- [ ] **Step 5: Verify unit, type, and lint checks**

Run: `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`
Expected: all exit 0.

- [ ] **Step 6: Checkpoint**

Update the progress ledger. If Git is available, commit with `feat: harden typed cookie API client`.

### Task 3: OTP Authentication and Password Recovery

**Files:**
- Create: `mobile/src/auth-flow.tsx`
- Create: `mobile/src/app/verify-signup.tsx`
- Create: `mobile/src/app/password-reset.tsx`
- Create: `mobile/src/app/verify-reset.tsx`
- Create: `mobile/src/app/new-password.tsx`
- Modify: `mobile/src/app/_layout.tsx`
- Modify: `mobile/src/app/auth.tsx`
- Modify: `mobile/src/domain.ts`
- Modify: `mobile/src/i18n.ts`
- Modify: `mobile/tests/domain.test.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: `ApiClient`, `Session`, and `refreshSession()`.
- Produces: transient `AuthFlowProvider`, `useAuthFlow()`, signup `challengeId/expiresAt`, reset `challengeId`, and in-memory `resetToken`; no password, OTP, or reset token is persisted.

- [ ] **Step 1: Add failing validation/countdown tests**

Test canonical phone, unique email shape, password confirmation, six-digit code validation, resend availability at 60 seconds, expiry display, and clearing transient secrets after success.

- [ ] **Step 2: Run focused tests and verify failure**

Run: `npm.cmd test -- --test-name-pattern="verified signup|OTP|password reset"`
Expected: FAIL because the new validators and countdown helper do not exist.

- [ ] **Step 3: Implement login and signup-start screen**

Remove store name from signup. Submit `{fname,lname,email,phoneNumber,password,passwordConfirmation}` to `/api/auth/signup/start`, clear password fields after accepted response, store only challenge metadata in `AuthFlowProvider`, and route to verification.

- [ ] **Step 4: Implement signup verification and resend**

Submit `{challengeId,code}` to `/api/auth/signup/verify`, retain the returned cookie/session, enforce the visible 60-second countdown, and map expiry, invalid code, attempt lock, duplicate identity, delivery, and 429 states by status/structured error.

- [ ] **Step 5: Implement password-reset routes**

Start by email with a generic accepted state, verify the six-digit code, retain the one-use reset token only in provider memory, complete with password confirmation, clear transient state, and return to login.

- [ ] **Step 6: Expand web smoke authentication fixtures**

Assert keyboard focus order, signup-start request shape, OTP resend disabled/enabled state, successful verification routing, generic reset-start state, and no secret present in persisted web state or captured logs.

- [ ] **Step 7: Verify**

Run: `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`
Expected: all exit 0.

- [ ] **Step 8: Checkpoint**

Update the progress ledger. If Git is available, commit with `feat: add verified authentication flows`.

### Task 4: Startup Routing and Store Onboarding

**Files:**
- Create: `mobile/src/app/onboarding.tsx`
- Create: `mobile/src/app/create-store.tsx`
- Create: `mobile/src/app/join-store.tsx`
- Create: `mobile/src/app/store-invitations.tsx`
- Modify: `mobile/src/app/index.tsx`
- Modify: `mobile/src/app/(tabs)/_layout.tsx`
- Modify: `mobile/src/i18n.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: `Session.onboardingRequired`, `refreshSession()`, `StoreInvitation`, and typed API client.
- Produces: deterministic routing to `/auth`, `/onboarding`, or `/(tabs)` and completed create/join/invitation flows.

- [ ] **Step 1: Add smoke fixtures for every startup state**

Cover unauthenticated, authenticated without store, pending join request, pending invitation, and active-member startup responses.

- [ ] **Step 2: Verify the new smoke assertions fail**

Run the web export/preview smoke command from Task 10.
Expected: FAIL because onboarding routes do not exist.

- [ ] **Step 3: Implement the routing gate and onboarding choice**

Route only from restored `/api/auth/me` state. Prevent tab access without membership and avoid inventory requests while onboarding is required.

- [ ] **Step 4: Implement create and join flows**

Create store through `POST /api/store` with name and optional profile fields/image; submit entry code through `POST /api/store/join-requests`; show pending state and explicit refresh.

- [ ] **Step 5: Implement invitations**

List `/api/auth/store-invitations`, accept/reject by ID, refresh session after acceptance, and preserve no-access state until acceptance succeeds.

- [ ] **Step 6: Verify unit, type, lint, and smoke checks**

Expected: all startup fixtures reach exactly one correct route and no unauthorized inventory call occurs.

- [ ] **Step 7: Checkpoint**

Update progress. If Git is available, commit with `feat: add store onboarding routes`.

### Task 5: Permission-Safe Inventory and Product Detail

**Files:**
- Modify: `mobile/src/domain.ts`
- Modify: `mobile/tests/domain.test.ts`
- Modify: `mobile/src/app/(tabs)/index.tsx`
- Modify: `mobile/src/app/product/[id].tsx`
- Modify: `mobile/src/ui.tsx`
- Modify: `mobile/src/i18n.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: `can(session, permission)`, `Product`, `variantId`, origin-aware `Photo`.
- Produces: `filterInventory(products, query): Product[]` and `sizeRows(product): {size:string; quantity:number}[]` covering 33–44.

- [ ] **Step 1: Add failing inventory helper tests**

Assert unordered multi-token matching across article/name/colour/material/type/size, normalized case/whitespace, blank-query full list, stable variant order, and twelve size rows including zeros.

- [ ] **Step 2: Run focused tests and verify failure**

Run: `npm.cmd test -- --test-name-pattern="inventory tokens|sizes 33"`
Expected: FAIL on missing helpers.

- [ ] **Step 3: Implement inventory and product-detail behavior**

Use `variantId` keys, show image, full attributes, price, loose/box stock, all sizes, composition, and out-of-stock state. Resolve `/uploads` paths against `ORIGIN`. Gate landing cost, edit/delete/stock controls, and addition cancellation with effective permissions.

- [ ] **Step 4: Add seller leakage smoke assertions**

Feed a seller fixture that intentionally contains `landingPrice`; assert no cost/profit label or mutation control appears and a synthetic 403 is rendered safely.

- [ ] **Step 5: Verify**

Run unit, type, lint, export, and smoke checks; all must pass.

- [ ] **Step 6: Checkpoint**

Update progress. If Git is available, commit with `feat: secure inventory presentation`.

### Task 6: Product, Price, Pair, Box, and Image Management

**Files:**
- Modify: `mobile/src/app/form.tsx`
- Modify: `mobile/src/photos.ts`
- Modify: `mobile/src/operation.ts`
- Modify: `mobile/src/models.ts`
- Modify: `mobile/tests/operation.test.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: metadata, ordered retained `Photo.id`, temp upload endpoints, `can(..., "mutateInventory")`, and existing quantity/photo primitives.
- Produces: separate product details, price, pair replacement, box replacement/addition, open-box, and stock-addition cancellation operations.

- [ ] **Step 1: Add failing operation tests**

Assert one pending mutation per operation key, retained image order, explicit empty versus omitted image arrays, zero-clamped sizes, box composition preview, and replacement-warning acknowledgement.

- [ ] **Step 2: Run focused tests and verify failure**

Expected: FAIL for new payload builders and operation keys.

- [ ] **Step 3: Implement create/edit endpoint separation**

Use `POST /api/products` or `PUT /api/products/{id}` only for their supported fields, `/api/products/prices` for prices, pair/box endpoints for complete replacements, and clear replacement warnings before submit.

- [ ] **Step 4: Complete box and history operations**

Provide per-box size steppers, identical box count and composition preview, confirmed `/api/box-stock/{id}/open`, and allowed `/api/stock-additions/{id}/cancel`, followed by inventory invalidation.

- [ ] **Step 5: Complete image lifecycle**

Keep camera/gallery ordering and four-image maximum, upload through `/api/uploads/temp`, delete abandoned temporary uploads, preserve retained IDs, and prevent duplicate submit.

- [ ] **Step 6: Verify permissions and endpoint payloads in smoke QA**

Assert owner/manager controls and seller absence; inspect captured requests for exact endpoint separation and retained image order.

- [ ] **Step 7: Run full checks and checkpoint**

Run unit, type, lint, export, and smoke checks. Update progress; conditionally commit `feat: complete product and stock management`.

### Task 7: Sell Product Workflow

**Files:**
- Modify: `mobile/src/app/(tabs)/index.tsx`
- Modify: `mobile/src/app/sale/[id].tsx`
- Modify: `mobile/src/domain.ts`
- Modify: `mobile/tests/domain.test.ts`
- Modify: `mobile/tests/api.test.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: suggestions/match endpoints, `saleBody()`, permission `sellProducts`, and operation lock.
- Produces: prominent Sell Product entry, searchable variant selection, loose-size/box selection, price confirmation, and exactly-once box-open confirmation.

- [ ] **Step 1: Add failing sale payload and conflict tests**

Pin pair and box payload fields, available-stock selection, pending double-submit lock, one structured box-open resubmit, and zero resubmits for unrelated 409.

- [ ] **Step 2: Run focused tests and verify failure**

Expected: FAIL on conflict controller and availability helper.

- [ ] **Step 3: Implement variant search and selection**

Use server suggestions/match with stale-request cancellation and local fallback. Fill selected product details and show only available loose sizes and unopened boxes.

- [ ] **Step 4: Implement submission and refresh**

Disable submit while pending. On `requiresBoxOpen === true`, confirm once and resubmit with `open_box_if_needed:true`; otherwise show the structured error. Invalidate inventory and sales after success.

- [ ] **Step 5: Verify smoke request counts and full checks**

Assert two calls only for confirmed box-open flow and one call for all other outcomes. Run unit, type, lint, export, and smoke checks.

- [ ] **Step 6: Checkpoint**

Update progress; conditionally commit `feat: complete sell product workflow`.

### Task 8: Role-Safe Daily Sales

**Files:**
- Modify: `mobile/src/app/(tabs)/sales.tsx`
- Modify: `mobile/src/domain.ts`
- Modify: `mobile/tests/domain.test.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: Asia/Tashkent response date, `PermissionSet`, `Sale`, cancellation endpoint.
- Produces: newest-first day list, permission-safe totals, exact sale time, seller identity, cancellation state, and authorized cancellation.

- [ ] **Step 1: Add failing totals/ordering tests**

Assert cancelled exclusion, box total-cost semantics, newest-first timestamp/ID order, seller cost suppression even when payload leaks cost, and date shifts across month/year boundaries.

- [ ] **Step 2: Implement sales behavior**

Use one date selector, render all required fields, rely on `viewLandingPrice` and `viewAllSales`, expose cancellation only with server-authorized capability, confirm, then invalidate inventory and sales.

- [ ] **Step 3: Add owner/manager/seller smoke fixtures**

Assert all-sales/cost/cancel for authorized roles, own-sales/no-cost/no-cancel for seller, and usable 403/503 states.

- [ ] **Step 4: Run full checks and checkpoint**

Update progress; conditionally commit `feat: finalize role safe sales history`.

### Task 9: Store Profile and Membership Administration

**Files:**
- Replace: `mobile/src/app/(tabs)/settings.tsx`
- Create: `mobile/src/app/edit-store.tsx`
- Create: `mobile/src/app/members.tsx`
- Create: `mobile/src/app/join-requests.tsx`
- Modify: `mobile/src/i18n.ts`
- Modify: `mobile/qa/smoke.cjs`

**Interfaces:**
- Consumes: store/member/invitation/request models and `editStore`, `manageSellers`, `manageManagers`, `regenerateEntryCode` permissions.
- Produces: Store Profile tab, owner profile editor, one-time entry-code display, member role/remove actions, invitations, and join-request approval/rejection.

- [ ] **Step 1: Add failing smoke scenarios for role hierarchy**

Cover owner managing managers/sellers, manager managing sellers only, seller read-only profile, immutable owner, unknown invitation phone error, and no plaintext entry code before regeneration.

- [ ] **Step 2: Implement profile display and owner editing**

Render image, description, Telegram/Instagram fields and role. Gate edit strictly with `editStore`; refresh session/store after save.

- [ ] **Step 3: Implement membership administration**

List members, invitations, and requests; enforce assign/remove hierarchy in visible controls and handle 403. Use exact PATCH/DELETE/approve/reject endpoints.

- [ ] **Step 4: Implement entry-code regeneration**

Confirm destructive regeneration, display plaintext only from that response, warn to save/share it, and never derive or persist the digest.

- [ ] **Step 5: Implement security actions**

Retain signout, add signout-all, and expose verified email attachment for migrated accounts without email; clear local session after either signout action.

- [ ] **Step 6: Run full checks and checkpoint**

Update progress; conditionally commit `feat: add store and member administration`.

### Task 10: User-Friendly Visual System and Complete Web Smoke QA

**Files:**
- Modify: `mobile/src/ui.tsx`
- Modify: `mobile/src/i18n.ts`
- Modify: `mobile/qa/smoke.cjs`
- Modify: `mobile/scripts/preview.cjs`
- Modify: `mobile/app.json`

**Interfaces:**
- Consumes: all completed routes.
- Produces: consistent redesign tokens/components and one deterministic phone-sized mocked end-to-end smoke suite.

- [ ] **Step 1: Extend smoke assertions before polish**

Cover Uzbek/Russian auth, onboarding, inventory, product management, selling, sales, profile, membership, keyboard focus, safe-area layout, back navigation, accessibility labels, loading/empty/offline/401/403/409/429/503, and no uncaught runtime errors.

- [ ] **Step 2: Build the preview and verify smoke failure where UI is inconsistent**

Run: `npx.cmd expo export --platform web --output-dir dist`, `node scripts/preview.cjs`, then `node qa/smoke.cjs` in a second process.

- [ ] **Step 3: Apply the compact mobile design system**

Consolidate emerald/navy/warm-neutral tokens, headers, cards, fields, steppers, status panels, destructive confirmations, 44-point touch targets, screen-reader labels, and keyboard-safe pages. Remove mojibake copy and preserve both languages.

- [ ] **Step 4: Verify project configuration**

Run: `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npx.cmd expo-doctor`, and `npx.cmd expo config --type public`.
Expected: all checks pass; only INTERNET plus justified media/camera permissions remain in generated Android configuration.

- [ ] **Step 5: Run complete web smoke QA and checkpoint**

Expected: PASS with phone-size screenshots in `artifacts/` and no production mutation. Update progress; conditionally commit `feat: polish production mobile experience`.

### Task 11: Live API Acceptance Harness

**Files:**
- Replace: `mobile/qa/live-api.ts`
- Create: `mobile/qa/LIVE_TEST_CHECKLIST.md`
- Modify: `docs/MOBILE_APP_PROGRESS.md`

**Interfaces:**
- Consumes: owner-provided OTP inbox/accounts when needed and `EXPO_PUBLIC_API_ORIGIN`.
- Produces: redacted `artifacts/live-api-result.json` containing statuses only, never credentials or identifiers.

- [ ] **Step 1: Rewrite the opt-in harness for verified signup**

Split automation at OTP handoff, accept code through an environment variable or interactive entry without writing it, and never persist passwords, cookies, reset tokens, phone numbers, or emails.

- [ ] **Step 2: Add isolated owner/manager/seller acceptance phases**

Exercise health, signup/session restart/signout/reset, create/join/invitation, permissions, search, pair/box/open-box, retained images, sales scopes/cancellation, and membership hierarchy against disposable data only.

- [ ] **Step 3: Run safe pre-credential checks**

Run the health check and harness dry-run; verify it refuses production mutation unless `OMBOR_QA_LIVE=1` and required disposable-account inputs are present.

- [ ] **Step 4: Run credentialed live checks when the owner supplies access**

Expected: all 29 acceptance checks recorded PASS or an explicit external blocker. Zero or cancel disposable stock/sales after testing where supported.

- [ ] **Step 5: Checkpoint**

Update progress; conditionally commit `test: add verified live acceptance harness`.

### Task 12: Release Signing, APK Build, Installation, and Delivery

**Files:**
- Modify: `mobile/app.json`
- Modify: `mobile/eas.json`
- Modify: `.gitignore`
- Create: `mobile/docs/ANDROID_RELEASE.md`
- Modify: `docs/MOBILE_APP_PROGRESS.md`
- Create/update: `artifacts/INSTALL.md`

**Interfaces:**
- Consumes: completed application, Android SDK/ADB, and owner-connected phone.
- Produces: non-debug release APK, optional AAB, checksum, verified package metadata, installation/launch evidence, and rebuild instructions.

- [ ] **Step 1: Add release guards**

Configure version code/name, release package, cleartext disabled, minimal permissions, release APK profile, and ignored keystore/property paths. Confirm no debug overlay permission or debug certificate in the target artifact.

- [ ] **Step 2: Create or import signing material securely**

Use an owner-supplied production key when available; otherwise create a dedicated local release key outside source control. Never print passwords and document preservation/rebuild steps without secrets.

- [ ] **Step 3: Run final source verification**

Run tests, typecheck, lint, Expo Doctor, public config, web export/smoke, secret scan, and production-origin/cookie-auth assertions. Expected: all pass.

- [ ] **Step 4: Build and verify the release APK**

Build release APK, run `apksigner verify --verbose --print-certs`, and `aapt dump badging`. Expected: non-debug signer, `me.ombor.mobile`, intended version, minimum API 24, and no unnecessary permissions.

- [ ] **Step 5: Install and launch on the connected phone**

Run `adb install -r <apk>`, launch the package, inspect crash logs, perform live login and one read-only inventory request, restart the app, and verify session restoration.

- [ ] **Step 6: Record delivery metadata**

Record absolute APK path, byte size, SHA-256, signer fingerprint, package/version/minimum Android, build/install commands, all test results, known limitations, backend operational prerequisites, and exact Git commit when available.

- [ ] **Step 7: Final acceptance checkpoint**

Do not mark complete unless the APK is release-signed, installs, launches without crashing, and the installed application passes live login/read verification. Conditionally commit `build: deliver signed Android release`.

