# Inventory UX refresh

## Goal

Refresh the existing Expo mobile app so store staff can authenticate, browse inventory, review one day of sales, add stock, enter size quantities, and attach product photos comfortably on a phone. Preserve the current application architecture and existing API compatibility wherever possible. Backend implementation is out of scope; any recommended API additions will be delivered as a standalone AI prompt.

## Visual direction

Use a compact inventory-management visual system with deep navy text, emerald primary accents, warm neutral surfaces, restrained shadows, rounded controls, and clear information density. Maintain Uzbek Latin and Russian translations. Controls remain touch-friendly even when cards become more compact.

## Authentication

- Replace the oversized hero with a compact brand block and clearer login/signup tabs.
- Keep the active input visible above the software keyboard on both Android and iOS by combining keyboard avoidance, scroll-to-focus behavior, and appropriate bottom padding.
- Give fields clear labels, focus styling, return-key flow, and a password visibility toggle.
- Preserve the current login and signup request bodies and validation behavior.

## Inventory header

- Remove the `Tahlil` and `Sotilgan` buttons from the inventory header.
- Show the app name (`Ombor`), store name, signed-in user's full name, translated role, and an initials avatar.
- Retain product creation for managers as a compact plus action rather than a full-width header button.
- Keep search and inventory navigation behavior unchanged.

## Sales history

- Replace the editable `YYYY-MM-DD` text input and refresh button with one compact single-day selector.
- The selector provides previous-day and next-day controls plus a calendar action that opens the platform date picker. Choosing a date loads that day automatically.
- Each sale card shows the product's primary image, article/name, color/material/size, quantity, sale time, seller, selling price, and landed price when the API says the viewer may see it.
- Keep cancelled sales visibly marked. For managers, replace the large cancellation button with a small red `×` icon that retains confirmation and an accessible label.
- Continue requesting `GET /api/sold-products?date=YYYY-MM-DD` and cancelling through the existing endpoint.

## Product article suggestions

- Remove the explicit article lookup button.
- While the article field is being edited, filter the already-loaded product list using a normalized, case-insensitive match against article number, name, color, and material.
- Display a short suggestion list directly below the field. Each result shows article number, product name, color, and material.
- Selecting a result fills article number, name, type, seasons, color, material, sale price, and landed price. The user may still enter a new article manually.
- Local matching provides immediate compatibility. The backend prompt will recommend a server-side search endpoint for complete and scalable results.

## Size quantity controls

- Replace the grid of plain quantity fields with reusable size steppers.
- Each stepper shows size, minus button, editable non-negative integer quantity, and plus button.
- Minus clamps at zero; plus increments by one. Direct input remains available for fast bulk entry.
- The saved inventory payload and validation remain unchanged.

## Product photos

- Present separate `Camera` and `Gallery` actions.
- Camera requests permission only when used and captures one photo.
- Gallery supports selecting multiple images in one operation, up to the existing maximum of four total images.
- Process every selected image with the existing resize/compression and size checks.
- Preserve array order in the request. The first image is visually labeled as the main image and remains the image used in inventory and sales cards.
- Existing images remain intact during edits unless the user explicitly removes them.

## Components and data flow

- Extend shared UI primitives with an app/profile header, keyboard-safe page behavior, icon button, quantity stepper, and image-source actions.
- Keep screen-specific orchestration in the existing Expo Router route files.
- Add pure helpers for date shifting, article matching, initials, and quantity changes where tests benefit from isolation.
- Add only the Expo-compatible native date picker dependency. Continue using the installed Expo Image Picker for camera and multi-selection.

## Error handling and accessibility

- Preserve loading, empty, validation, permission, network, and expired-session states.
- Camera denial produces a translated, actionable message; cancelling either picker is not an error.
- Icon-only actions receive accessible labels, roles, hit slop, and disabled states.
- Date selection and article suggestions must remain usable with screen readers and the software keyboard.

## API compatibility and backend handoff

The frontend continues to accept the current `Sale` fields: `landingPrice`, `soldBy`, and `imagePath`. The backend prompt will ask the backend implementer to guarantee these fields, primary-image ordering, viewer permissions, and a new optional article-suggestion endpoint. Until that endpoint exists, the app uses local inventory data and does not depend on it.

The final backend prompt will specify:

- `GET /api/products/suggestions?q=<text>&limit=<n>` scoped to the authenticated store.
- Results containing `id`, `variantId`, `artNo`, `name`, `type`, `seasons`, `colour`, `material`, `price`, `landingPrice` when authorized, and the ordered primary image.
- Normalized partial/prefix matching, a bounded limit, stable ordering, authentication, authorization, validation, and response examples.
- `GET /api/sold-products?date=YYYY-MM-DD` returning seller identity, ordered primary image, landed price only when permitted, local-day semantics, and cancelled status.
- Product create/update preserving image array order so index zero is the primary image.

## Verification

- Unit-test date shifting, article matching/autofill selection data, and quantity clamping.
- Run the existing unit suite, `npm run typecheck`, and `npm run lint`.
- Run the existing browser smoke preview and inspect authentication, inventory, sales, product form, keyboard behavior, and responsive layout.
- Confirm camera/gallery permission configuration and multi-image payload ordering through focused code and platform checks.

## Out of scope

- Backend implementation or database migrations.
- Date ranges or time-range filtering.
- Analytics screens, new roles, invitations, payments, or unrelated product-flow changes.
