# Production frontend prompt for Ombor

You are a senior frontend engineer and product designer. Build a production-ready, mobile-first installable PWA for the existing Ombor shoe-store inventory and sales system.

Use Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, lucide-react, and a typed API client. The backend already exists. Do not replace it with mock data, local-only state, invented endpoints, or fake successful mutations. Use a small repository/adapter layer so API details remain isolated from UI components.

Design for a 390px phone first, then tablet and desktop. The UI must be usable with touch, keyboard, and screen readers.

## Backend and data rules

- Use the existing authenticated API and session cookie. The frontend must handle 401, 403, 404, 409, 422, 429, and 500 responses with localized messages.
- On startup call `/api/auth/me`, then `/api/meta`, `/api/store`, and `/api/products` when a store is available.
- Keep session, store, product, and metadata state in a query/cache layer. Refetch or invalidate after every successful mutation.
- Do not blindly retry POST/PUT/DELETE mutations because a network failure may occur after the backend committed the write.
- Product list responses contain one row per variant. Group them in the UI by `artNo`; use `variantId` as the unique variant key.
- A product is an article master plus colour/material variants. Inventory, prices, box stock, sales, and history are variant-specific.
- Photos are shared at article level. Display the same ordered photo set for every variant of one article. Upload and edit the shared set once; never show different photos merely because the selected variant changed.
- Sizes are 33–44. Read inventory sizes may be numbers; write sizes as strings. Quantities are non-negative integers.
- `quantity` means loose pairs only. `boxStock` is unopened boxes and must not be added to loose-pair totals.
- A box composition is a string such as `36,37x2,38x2,39,40`; preserve multiplicities exactly.
- Prices are whole non-negative monetary units. Do not interpret a decimal product price as a decimal currency amount.
- Product creation with `variants` may create several variants atomically. A matching article/variant POST may instead add stock, so never submit it twice automatically.

Important endpoints include:

`GET /api/auth/me`, `POST /api/auth/login`, `POST /api/auth/signup`, `POST /api/auth/signout`, `POST /api/auth/signout-all`, `GET /api/meta`, `GET /api/store`, `PUT /api/store`, `GET /api/products`, `GET /api/products/match`, `GET /api/products/lookup`, `GET /api/products/:id`, `POST /api/products`, `PUT /api/products/:id`, `POST /api/products/prices`, `PUT /api/products/:id/pair-inventory`, `PUT /api/products/:id/box-stock`, `POST /api/inventory/sold`, `GET /api/sold-products`, `POST /api/stock-additions/:id/cancel`, `POST /api/box-stock/:id/open`, `POST /api/uploads/temp`, and `DELETE /api/uploads/temp/:tempId`.

## Roles and permissions

Support the real roles: owner, manager, and seller/staff. Never expose landing/cost price or profit unless the session permission allows it. Never use a client-only role switch in the production flow; a demo role switch may exist only behind an explicit development flag.

- Owner: full store, team, catalogue, price, cost, inventory, and sales access.
- Manager: permissions returned by the backend; can manage products and inventory when allowed.
- Seller/staff: can sell and perform only the inventory actions granted by the backend; cannot see cost price or profit.
- Guard every route and action in the UI, but treat the backend as the authority.

## Languages and formatting

Implement complete Uzbek Latin (default) and Russian translations. Never mix languages on one screen. Translate validation, loading, empty, permission, conflict, and server-error messages. Localize dates, times, numbers, and money. Keep article codes, sizes, and user-entered names unchanged.

## Visual system

- Clean, modern, calm inventory UI; deep green `#176B4D` for the primary action only.
- Light/dark/system themes with contrast AA, visible focus rings, semantic colours, and minimum 44px touch targets.
- Use 1px borders, restrained shadows, 12–16px radii, 16px base text, and clear hierarchy.
- Use skeletons during loading, actionable empty states, inline errors, retry actions, confirmation dialogs for destructive actions, and success/error toasts.
- Never hide important errors in console logs. Preserve unsaved form data when a request fails.

## Navigation

Use bottom navigation on mobile and a responsive sidebar/header on larger screens:

1. Ombor / Inventory
2. Sotuvlar / Sales
3. Sozlamalar / Settings

Authentication, onboarding, join-store, members, join requests, product details, selling, and forms are nested routes.

## Inventory home: article groups

The home page must not render one card per variant. Group all rows with the same `artNo` into one article card.

Each article card shows only:

- article number;
- the article’s shared main image;
- total unopened box quantity summed across its variants.

Tapping the article opens product details. Search may match article, name, type, colour, material, or size, but matching one variant should still show the complete article group. Add local filters for all, low stock, type, and season only if the loaded API data supports them.

## Product details: variant-specific stock

At the top show the shared article photo carousel, article number, name, type, seasons, and selling price. Show cost only when permitted.

Below the article information, show a selectable horizontal variant list. Each option contains colour and material, for example `White · Patent Leather`, with an accessible selected state. Selecting a variant must immediately change:

- loose-pair inventory for sizes 33–44;
- unopened box rows and composition;
- available sell actions;
- variant-specific prices and recent stock history.

Inventory chips are colour-coded: green for stock, grey for zero, amber for one pair left. The article photo carousel does not change when the variant changes.

Provide:

- Sell action for pair or box stock;
- open-one-box confirmation when loose pairs are insufficient;
- add stock, edit variant, update article prices, fix pair counts, and fix box counts through the real endpoints;
- recent stock additions with cancel confirmation;
- a clearly labelled “clear loose pair stock for all variants” action only when permitted, with strong confirmation.

## Add product / stock wizard

Build a real three-step wizard with validation, back navigation, draft persistence, and a review screen.

### Step 1: article information

- Upload up to four photos using camera/gallery or file picker.
- Photos are article-level and shared by every variant.
- Show thumbnails, ordering, remove controls, upload progress, and cleanup of abandoned temporary uploads.
- Article number, product name, type from `/api/meta`, and multi-select seasons.

### Step 2: variants and prices

- Start with one colour/material variant.
- Add and remove variants dynamically with a plus button.
- Prevent duplicate effective colour/material pairs.
- Provide “same material for all colours”.
- Support database suggestions plus custom colour/material text.
- Selling price and cost price with whole-number formatting.
- Explain that entered shared stock applies to every submitted variant.

### Step 3: stock

- Toggle loose pairs versus unopened boxes.
- For pairs, edit sizes 33–44 with numeric inputs and +/- controls.
- For boxes, enter box quantity and composition with multiplicities.
- Show a live total and review summary before saving.
- After saving, refetch the article group and show a success state.

## Voice dictation

Include the offline Uzbek voice-fill control in the article form. It must be live: confirmed words update fields while recording, and recording stops only when the user presses Stop. Do not add an automatic 30-second timeout.

The parser must support:

- article labels `Artikul`, `Artikl`, `Article`, `Artno`, `Kod`, `Kodi`, `Codi`, `Code`, and related forms;
- codes such as `4829 minus 5`, `4829-5`, `SK 45 minus 67`, and `SK 45 tire 67`;
- capture of the complete article-code section until `mahsulot nomi`, then parse the following text as the product name;
- colour/material variants, including one material shared by several colours;
- size ranges such as `36 dan 40 gacha`;
- overrides such as `37 dan ikkita` and `38 ikkita`;
- prices, box counts, seasons, and live partial drafts without erasing manual values.

Show the recognized transcript, a field preview, review warnings, and a clear “apply to form” action. Never silently overwrite manual values with an ambiguous recognition result.

## Sales

Sales are variant-specific. The sell flow must select article, variant, pair size or box, quantity, and price. Use the actual sale API contract. If payment method is not supported by the backend, do not pretend to persist cash/card/transfer; leave it out or mark it as a local non-persisted UI field. Handle insufficient stock and the backend’s open-box confirmation response.

Sales page:

- localized date picker with previous/next day;
- revenue and pair totals;
- profit only for permitted users;
- article, variant, size/box, quantity, price, time, seller, and image;
- cancellation with confirmation and refresh;
- empty and error states.

## Settings and access management

Include store profile editing, profile information, Uzbek/Russian language selection, theme selection, logout, and logout-all-devices. Include members, roles, invitations, and join requests only for permitted users. Include onboarding for creating a store or requesting access with an entry code.

## Production quality

- Strong TypeScript models for Session, Store, ProductArticle, ProductVariant, InventoryRow, BoxStock, StockAddition, Sale, Meta, and API errors.
- Reusable components: ArticleCard, SharedPhotoCarousel, VariantSelector, SizeInventoryGrid, BoxStockList, ProductWizard, VoiceFillCard, SellSheet, EmptyState, ErrorState, ConfirmDialog, Toast, and permission-aware action menu.
- Use optimistic UI only for safe local interactions; refetch authoritative inventory after writes.
- Prevent duplicate submits with operation locks.
- Preserve image order and retained image IDs during edits.
- Keep search/filter state stable during refresh.
- Add unit tests for article grouping, shared-photo rendering, variant selection, size totals, permissions, voice parsing, and API error states.
- Add end-to-end tests for login, inventory article grouping, selecting a variant, selling, adding stock, shared photo editing, language switching, and access denial.

Deliver a polished responsive PWA with no placeholder screens, no fake API success, no mixed-language labels, and no functionality that contradicts the backend contract.
