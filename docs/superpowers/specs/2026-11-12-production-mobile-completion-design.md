# Production Mobile Completion Design

## Intent

Complete the existing Expo/React Native shoe-store application as the production Android client for `https://ombor.me`. The application is for store owners, managers, and sellers who need to authenticate, join or create one store, manage inventory according to their permissions, record and review sales, and manage store membership. The finished result must be a tested, installable, release-signed APK rather than a visual prototype.

The local `design-reference/inventory-management-system-redesign` project is a visual reference only and is intentionally ignored by Git. The existing `mobile` application remains the implementation base because it already contains Expo Router navigation, secure storage, cookie-aware API code, product and stock screens, photo handling, localization, and unit tests.

## Goals

- Align every required mobile request and response with the authoritative live backend/OpenAPI contract.
- Implement the complete OTP-based authentication, recovery, onboarding, inventory, sales, store profile, and member-management workflows from the supplied brief.
- Enforce store membership permissions in the UI while treating server authorization and HTTP 403 responses as authoritative.
- Preserve signed HTTP-only session cookies securely across restarts without storing passwords or OTPs.
- Apply the compact emerald inventory visual language from the redesign without replacing working mobile architecture.
- Produce and verify a release-signed Android APK, with reproducible signing and build documentation.
- Maintain `docs/MOBILE_APP_PROGRESS.md` so work can resume safely after interruption.

## Non-goals

- Rebuilding or modifying the backend unless a verified backend defect makes the mobile client unusable.
- Turning the Next.js redesign into the production application.
- Adding analytics, payments, unrelated roles, or features outside the supplied acceptance criteria.
- Storing Swagger credentials, test credentials, signing passwords, OTPs, reset tokens, or session cookies in source control or documentation.

## Anti-goals

- A superficially complete UI backed by mocked data or toast-only actions.
- Permission decisions based on the global user role rather than effective store membership permissions.
- Automatic retries of uncertain mutations, message-text-based error branching, or disabled TLS checks.
- Claiming completion without a signed release build, installation, launch, and live read-only verification.

## Constraints and Current State

- The implementation uses Expo 57, React Native 0.86, TypeScript, and Expo Router under `mobile/`.
- The current application has useful product, stock, sales, photo, localization, API, and secure-storage foundations, and its 15 unit tests pass.
- The current signup still calls the retired `/api/auth/signup`; its session model lacks onboarding and effective permissions; several required workflows do not exist.
- The current API client manually retains the `session` cookie in Expo SecureStore. This design will retain that model only if live Android behavior and the authoritative API contract confirm that `Set-Cookie` is visible to the native transport. Otherwise, the implementation will use an Expo-compatible native HTTP/cookie mechanism while preserving the same typed client boundary.
- The workspace is not currently a Git repository, so an exact commit cannot be recorded unless repository metadata is supplied or initialized by the owner.
- Live end-to-end tests that require email OTPs, multiple roles, or a release keystore may require owner-provided access. Missing external access must be reported explicitly rather than bypassed.
- The authoritative backend checkout is available read-only at `E:\AdminShoeStore`, branch `backend-api`. Mobile work remains isolated in `E:\AdminShoeStoreApp`; the backend is not modified as part of this project.
- Backend source and tests take precedence over older prose. The current runtime returns `onboardingRequired` and `permissions` from verified signup and `/api/auth/me`, although the OpenAPI `Session` schema has not yet declared those two fields. The mobile types will follow the runtime contract and backend authorization tests.
- Backend unit verification on 2026-11-13 passed 45 tests with zero failures. The backend working tree already contains an edited `README.md` and untracked `docs/API-INTEGRATION-GUIDE.md`; they remain untouched.

## Authoritative Product Requirements

The supplied completion brief for this workspace is the product acceptance source. It requires the exact authentication, onboarding, three-tab navigation, inventory, product/stock, selling, sold-products, store profile, and membership workflows listed there, using only its enumerated `/api/auth`, `/api/store`, `/api/products`, `/api/meta`, `/api/uploads`, `/api/box-stock`, `/api/stock-additions`, `/api/inventory/sold`, and `/api/sold-products` endpoints. Its owner/manager/seller matrix is binding: owners administer the store and all non-owner members; managers may manage sellers but never managers or store identity; sellers may view inventory, sell, see only their sales, and never receive or derive landed cost. The server remains authoritative for every permission.

The same brief's 29 end-to-end checks are the release acceptance list, including OTP authentication and reset, persisted session, store create/join/invitation, three-role permission isolation, normalized inventory search, sizes 33–44, pair/box/open-box operations, retained images, selling and structured box confirmation, date-filtered role-scoped sales, membership hierarchy, usable error states, release build, ADB installation, crash-free launch, and installed-app live login/read verification.

Unless an existing production identity requires otherwise, Android retains package `me.ombor.mobile`, minimum API 24, target/compile SDK supported by Expo 57, portrait phone-first behavior, and common current Android phone sizes. Acceptance includes a clean install and a physical or owner-approved hardware-equivalent ADB target; upgrade testing is added when an existing production package/key must be preserved.

For the requested locally installable test APK, create a dedicated non-debug release keystore outside version control unless the owner supplies an existing production key before the signing milestone. The keystore and passwords are never committed or printed. This produces a release-mode APK suitable for direct phone installation but does not claim upgrade compatibility with any differently signed published application.

Live credentials and OTP-capable accounts are deferred until integration testing, as requested by the owner. Implementation and local contract tests proceed without embedding them. Final live checks pause only where an OTP, role-specific account, or connected device requires owner participation.

## Approaches Considered

### 1. Contract-first Expo upgrade — selected

Keep the existing mobile application and first repair authentication, session state, permissions, and onboarding. Complete business workflows on top of that stable contract, then finish visual polish and Android delivery. This preserves the most reliable work and catches security or API-shape errors before they spread through screens.

### 2. UI-first Expo upgrade

Port the redesign immediately and connect workflows afterward. This produces faster visual progress but would likely require screen rework as session, onboarding, permissions, and structured API errors are corrected.

### 3. Next.js and Capacitor conversion

Extend the redesign into a packaged Android application. This would require rebuilding navigation, native secure persistence, authentication, API integration, and every existing workflow, discarding too much useful Expo code.

## Architecture

### Navigation

Expo Router remains the navigation system. Routes will be grouped by application state:

- Startup/session restoration gate.
- Authentication routes for login, signup start/verify, resend, password reset, and email change.
- Store onboarding routes for create, join request, pending approval, and invitations.
- Authenticated bottom tabs for Inventory, Sold Products, and Store Profile.
- Nested product, stock, sale, and member-management routes or modals.

Startup always calls `/api/auth/me` when a persisted session cookie exists, then routes from authenticated state, membership, `onboardingRequired`, and effective permissions. A 401 clears the persisted session and returns to authentication.

### State and Models

The existing application provider remains the composition root, but session and domain types will be expanded to match the authoritative response. Permission helpers will consume membership role and effective permissions only. Screen state remains local where possible; shared server state includes session, metadata, inventory, and an invalidation revision used after mutations.

Explicit request and response types will replace `any` at the API boundary. Product variants use `variantId` as UI identity while product mutations use the endpoint's required product `id`.

### API Client and Session Security

One typed API client owns origin configuration, JSON parsing, empty 204 handling, structured errors, request cancellation, and session expiration. Production defaults to `https://ombor.me`; development may override the origin through Expo environment configuration.

The client will:

- Preserve the signed `session` cookie in device-protected storage and attach it only to HTTPS requests for the configured origin.
- Redact secrets and personal data from logs.
- Parse enveloped and non-enveloped success responses.
- Preserve status and structured fields such as `requiresBoxOpen`.
- Never retry writes automatically; reads may expose an explicit safe retry.
- Cancel stale searches.
- Clear cookie and session state after signout or protected-request 401.

Passwords and OTPs exist only in transient component state and are cleared after submission or route completion.

### Authentication and Onboarding

Signup uses `/api/auth/signup/start`, a six-digit OTP screen, `/api/auth/signup/verify`, and a visible 60-second resend timer. Errors for expiry, invalid codes, attempt lock, rate limiting, duplicate identities, and delivery failures are mapped from status and structured payloads.

Password reset follows start, verify, and complete steps, keeping the reset token only in memory and returning to login after session revocation. Login and signout retain existing behavior after adapting response types. Email change and signout-all are exposed from profile/security settings.

Authenticated users without a store choose create or join. Store creation supports optional details and image upload. Joining creates a pending request. Invitations require explicit accept or reject and trigger a session refresh.

### Permissions

The server-returned membership role and effective permissions drive visibility and enabled actions. Owner, manager, and seller rules follow the supplied brief. Hidden costs are never rendered or used to compute seller-visible profit. All mutation screens also handle 403 safely because UI gating is not a security boundary.

### Inventory and Stock

Inventory loads products and metadata, resolves relative image paths against the configured origin, and renders sizes 33 through 44 including zero quantities. Search performs normalized unordered token matching across article, name, colour, material, type, and size when server search is insufficient.

Product creation and editing preserve ordered retained image IDs. General details, prices, pair inventory, and box inventory use their dedicated endpoints. Full-replacement stock operations show clear warnings. Duplicate submission is prevented by operation locks.

Box composition uses size steppers and a box-count preview. Opening a box requires confirmation and invalidates inventory. Stock additions may be cancelled where the server permits.

### Selling and Sales History

The inventory tab exposes a prominent Sell Product action. Product matching fills the selected variant; the user selects an available loose size or unopened box and confirms the sold price. A structured `requiresBoxOpen` response triggers exactly one confirmation and resubmission with `open_box_if_needed: true`; unrelated 409 responses remain ordinary errors.

Sales history uses Asia/Tashkent single-day semantics, newest-first display, role-scoped cost visibility, seller identity, cancellation state, and confirmation for authorized cancellation. Successful sales and cancellations invalidate both inventory and sales data.

### Store Profile and Membership

The profile tab displays store details, social links, current role, members, invitations, and join requests according to permission. Owner-only profile editing, entry-code regeneration, manager administration, and manager-limited seller administration follow server permissions. Newly generated plaintext entry codes are shown once with a save/share warning; stored digests are never displayed.

### UI Direction and Accessibility

The production app adopts the redesign's compact emerald-and-neutral visual language using reusable React Native primitives. It retains Uzbek Latin and Russian, keyboard-safe forms, safe-area behavior, Android back handling, minimum touch targets, accessible labels for icon controls, loading/empty/retry/offline states, and permission-denied messaging.

The visual refactor follows completed workflows rather than preceding the contract work. This avoids polishing screens that need structural changes.

## Error Handling

The API layer normalizes 400, 401, 403, 404, 409, 410, 413, 429, 500, and 503 without branching on translated prose. Screens present actionable validation, retry, offline, expired-session, and permission states. Mutation timeouts are described as uncertain outcomes and are not silently replayed.

## Verification Strategy

- Add unit tests before each domain/API behavior change, including cookie lifecycle, permission gates, search normalization, size ranges, date semantics, and box-open conflicts.
- Add screen or integration coverage for authentication state routing and critical mutation flows where the current toolchain permits.
- Run unit tests, TypeScript, lint, Expo Doctor, Expo configuration checks, and web smoke QA throughout implementation.
- Use disposable accounts and stores for live tests; never modify business inventory.
- Verify the public health endpoint, OTP flows, session restart, onboarding, all three roles, inventory/stock operations, selling, sales filtering, and member hierarchy.
- Scan the repository and built artifacts for secrets and debug configuration.
- Build a release APK with a non-debug signing key stored outside version control, verify its certificate, checksum, package metadata, installation through `adb install -r`, launch, live login, and one read-only inventory request.

## Delivery and Continuity

`docs/MOBILE_APP_PROGRESS.md` will record milestones, commands, results, decisions, blockers, and remaining acceptance checks. Delivery documentation will include architecture, API/session handling, permissions, build and signing instructions, exact APK path, size, SHA-256, package/version/minimum Android metadata, verification results, and any owner-controlled credentials or infrastructure still required.

## Builder Decisions

- Preserve Expo Router and the existing provider rather than introduce a new state-management framework unless a measured limitation appears.
- Keep screen-specific orchestration in routes and extract only reusable UI, typed API, permission, validation, and domain behavior.
- Use the backend/OpenAPI contract over older frontend assumptions.
- Implement in vertical milestones that leave tests passing and update the progress document after each milestone.

