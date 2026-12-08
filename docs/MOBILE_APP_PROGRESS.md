# Mobile Application Progress

Last updated: 2026-11-13

## Objective

Complete the existing Expo/React Native application in `E:\AdminShoeStoreApp\mobile` against the authoritative backend checkout at `E:\AdminShoeStore` (`backend-api`) and deliver a tested, locally installable, release-signed Android APK.

## Architecture Decisions

- Keep Expo 57, React Native 0.86, TypeScript, Expo Router, the existing application provider, and SecureStore-backed cookie persistence.
- Treat backend runtime source and tests as authoritative; do not modify the backend.
- Use the Next.js inventory redesign only as a visual reference.
- Drive UI capability from `/api/auth/me` effective permissions, never the global user role.
- Keep passwords, OTPs, reset tokens, cookies, test credentials, and signing secrets out of logs, documentation, and source control.
- Work in the current mobile checkout because the usable application is predominantly untracked user work; maintain task checkpoints here and in the ignored SDD ledger instead of claiming ownership through partial commits.

## Verified Baseline

- Mobile unit tests before implementation: 15 passed, 0 failed.
- Backend unit tests on 2026-11-13: 45 passed, 0 failed.
- Public production health endpoint: `{"ok":true}`.
- Backend runtime returns `onboardingRequired` and `permissions` from verified signup and `/api/auth/me`; the current OpenAPI `Session` schema omits those fields, so runtime source is authoritative.
- Existing APK artifacts are debug-signed and are not final release deliverables.

## Current Milestone

Task 12 — physical-device and credentialed live acceptance remain pending external access.

Completed in Task 1:

- Added typed store roles, effective permission set, user/store/session, member, invitation, and join-request models.
- Added permission checks that ignore the global user role.
- Added normalized accent/case/whitespace search tokens.
- Added regression tests for seller isolation and owner/manager/seller capabilities.
- Verified Task 1 with 19 passing unit tests and a clean TypeScript check.
- Added typed API methods/payloads/errors, envelope unwrapping, complete public-auth 401 isolation, session-establishing cookie checks, cookie replacement/removal, malformed-response handling, and explicit session refresh/clear operations.
- Verified Task 2 with 24 passing unit tests, clean TypeScript, and clean Expo lint.
- Replaced retired direct signup with signup-start, six-digit verification, 60-second resend countdown, transient challenge state, and session-cookie continuation.
- Added generic password-reset initiation plus compatible verification/completion routes; current backend cannot complete reset because start omits the challenge handle required by verify, and the owner directed that backend code remain unchanged.
- Verified Task 3 with 29 passing unit tests, clean TypeScript/lint, and a passing phone-sized web smoke flow.
- Added deterministic auth/onboarding/tab startup routing, blocked tabs for users without an active membership, and kept inventory requests disabled during onboarding.
- Added store creation, entry-code join request, invitation list/accept/reject, pending approval refresh, and bilingual onboarding copy without changing backend code.
- Verified Task 4 with 30 passing unit tests, clean TypeScript/lint, a successful Expo web export, and a passing phone-sized onboarding smoke flow.
- Added token-order-independent inventory filtering across article, name, type, colour, material, and sizes with accent/case normalization.
- Product details now always show sizes 33–44, expose cost only through `viewLandingPrice`, expose selling only through `sellProducts`, and hide mutation controls from sellers even if their global role is elevated.
- Verified Task 5 with 32 passing unit tests, clean TypeScript/lint, a successful Expo export, and seller leakage assertions in the passing web smoke suite.
- Added process-wide keyed mutation locking, ordered retained/temporary image references, box composition validation/preview, and temporary upload cleanup.
- Product images now upload through `/api/uploads/temp`, removed/abandoned uploads are deleted, and product saves send only ordered retained IDs and temporary IDs.
- Verified Task 6 with 35 passing unit tests, clean TypeScript/lint, a successful Expo export, and the passing mobile web smoke suite.
- Sell choices now include only loose sizes or boxes that can satisfy the requested quantity, enforce `sellProducts`, retain the exactly-once box-open confirmation, and remain single-submit locked.
- Daily sales are sorted newest first, cost/profit requires both backend viewer approval and `viewLandingPrice`, and cancellation requires effective all-sales authority.
- Verified Tasks 7–8 with 37 passing unit tests, clean TypeScript/lint, a successful Expo export, and smoke assertions confirming exactly two requests only for the confirmed box-open sale.
- Reworked Settings into a permission-safe store profile, added owner profile editing, member invitation/role/removal controls, join-request approval/rejection, one-time entry-code display, signout-all, and immutable owner hierarchy.
- Verified Task 9 with 38 passing unit tests, clean TypeScript/lint, a successful Expo export, and membership administration coverage in the passing smoke suite.
- Confirmed the compact emerald/navy mobile design at 360×800 with 44–48 point controls, safe-area/keyboard-aware pages, readable empty/error states, and Uzbek/Russian native permission copy.
- Updated all Expo SDK 57 packages to their expected patch versions; Expo Doctor now passes 21/21 checks and public config resolves the intended package and permissions.
- Verified Task 10 with 38 passing unit tests, clean TypeScript/lint, fresh Expo export, and complete phone-sized smoke QA without runtime errors.
- Replaced the live API script with an opt-in, redacted harness. Its production health preflight passes, blocked work cannot be reported as passed, OTP verification stays in the process that created the challenge, and mutation is refused unless explicit disposable credentials and `OMBOR_QA_LIVE=1` are supplied.
- Built `Ombor-1.0.0-arm64-release.apk` with a dedicated non-debug 4096-bit RSA key. Signature, package/version/minimum SDK, arm64 ABI, cleartext policy, permissions, byte size, and SHA-256 were independently inspected.
- Re-ran the final source gate: 38/38 tests, TypeScript, lint, Expo Doctor 21/21, public Expo configuration, production web export, and the full phone-sized smoke suite all pass.

## Milestones

- [x] 1. Typed runtime contract, permissions, and progress ledger
- [x] 2. Central typed API and cookie lifecycle
- [x] 3. OTP authentication and password recovery
- [x] 4. Startup routing and store onboarding
- [x] 5. Permission-safe inventory and product detail
- [x] 6. Product, price, pair, box, and image management
- [x] 7. Sell product workflow
- [x] 8. Role-safe daily sales
- [x] 9. Store profile and membership administration
- [x] 10. User-friendly visual system and complete web smoke QA
- [x] 11. Live API acceptance harness (safe preflight complete; credentialed phases await disposable access)
- [ ] 12. Release signing, APK build, installation, and delivery (APK delivered; physical-device checks await a connected phone)

## Release Acceptance

- [x] Health endpoint returns 200
- [ ] Registration sends email OTP
- [ ] OTP verification creates account and authenticated session
- [ ] Session survives application restart
- [ ] Signout returns to login
- [ ] Password reset sends OTP and revokes previous sessions
- [ ] User can create a store
- [ ] User can request to join through an entry code
- [ ] Invitation requires explicit acceptance
- [ ] Owner, manager, and seller UI permissions are correct
- [ ] Seller cannot retrieve or display landing cost
- [ ] Seller cannot access product/stock mutation controls
- [ ] Inventory search accepts tokens in different orders
- [ ] Sizes 33–44 display with zero quantities
- [ ] Pair stock addition works
- [ ] Box stock addition works
- [ ] Opening a box transfers contents into loose stock
- [ ] Product editing preserves retained images
- [ ] Product sale deducts stock
- [ ] Box-opening sale confirmation works exactly once
- [ ] Sold-products date filtering works
- [ ] Seller sees only their own sales
- [ ] Owner/manager sees all store sales
- [ ] Member invitation and join approval hierarchy works
- [ ] Validation, offline, 401, 403, 409, 429, and 503 states are usable
- [x] Release build succeeds
- [ ] APK installs through `adb install -r`
- [ ] Installed release app launches without crashing
- [ ] Installed app completes live login and a read-only inventory request

## External Inputs Needed Later

- Disposable OTP-capable email/account access for live authentication and role testing.
- Owner/manager/seller disposable scenarios or permission to create them in an isolated store.
- An Android phone connected through ADB for final installation, launch, restart, and live verification.
- An existing production signing key only if this APK must upgrade a previously published application; otherwise a dedicated local release key will be created outside source control.

## Resume Instructions

Read the approved design at `docs/superpowers/specs/2026-11-12-production-mobile-completion-design.md`, the plan at `docs/superpowers/plans/2026-11-13-production-mobile-completion.md`, and the ignored execution ledger at `mobile/.superpowers/sdd/2026-11-13-production-mobile-completion/progress.md`. Resume at the first unchecked milestone and follow test-first RED → GREEN verification.
