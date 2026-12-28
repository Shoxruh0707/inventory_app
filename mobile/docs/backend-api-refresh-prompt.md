# Backend implementation prompt

You are updating the backend for the Ombor shoe-store inventory mobile app. Implement only backend/API/database work. Do not edit the Expo/React Native frontend.

## Existing context

- Authentication is session-cookie based.
- Every query and mutation must be scoped to the authenticated user's active store.
- Roles include global `admin` and store roles such as `owner`, `manager`, and `staff`.
- Product data is organized as product articles with color/material variants and ordered product images.
- Monetary values are whole UZS amounts. Keep response numbers compatible with JavaScript safe integers.
- Existing mobile routes must remain backward compatible.

## Product creation with several variants

`POST /api/products` accepts 1 to 50 explicit pairs in `variants`, for example
`[{ "colour": "Black", "material": "Leather" }, { "colour": "Red", "material": "Zamsha" }]`.
Send article details, seasons, prices, images, `inventory` and `boxQuantity` once
at the top level. The server applies the stock entry to each pair in one
transaction. Existing matching variants in the active store receive the same
stock increment. A batch returns `data.variants` in request order, with status
201 if it created any variants or 200 if all pairs matched existing variants.
The legacy single-pair request still accepts top-level `colour` and `material`.

## 1. Product suggestion endpoint

Add:

`GET /api/products/suggestions?q=<text>&limit=<integer>`

Requirements:

- Require an authenticated user with access to an active store.
- Trim and normalize `q` case-insensitively. Reject a missing or blank query with HTTP 400 and the project's normal structured error format.
- Search only catalogue/variant records available to the active store.
- Match partial text against article number, product name, color name, and material type.
- Rank results in this order: exact article match, article prefix match, other substring matches. Use variant ID as the final stable tie-breaker.
- Default `limit` to 6, allow 1–20, and reject invalid values with HTTP 400.
- Return each variant once. Avoid N+1 queries.
- Return ordered images with the primary image first. The compact result may return only `primaryImagePath`, but the example shape below must be preserved.
- Return `landingPrice` only when the viewer is an admin, store owner, or manager. For unauthorized viewers omit it or return `null` consistently with the existing products endpoint.
- Add or verify indexes that support store scoping and normalized/prefix article lookup. Explain any migration before applying it.

Success response:

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 17,
        "variantId": 42,
        "artNo": "SH-2026",
        "name": "Klassik tufli",
        "type": "Tufli",
        "seasons": ["Autumn"],
        "colour": "Black",
        "material": "Leather",
        "price": 250000,
        "landingPrice": 150000,
        "primaryImagePath": "/uploads/products/42/main.jpg"
      }
    ]
  }
}
```

## 2. Enrich the existing daily sales endpoint

Keep this route and query compatible:

`GET /api/sold-products?date=YYYY-MM-DD`

Requirements:

- Validate that `date` is a real calendar date in exactly `YYYY-MM-DD` format.
- Interpret the requested day using the store/application local timezone, not UTC string truncation.
- Scope results to the authenticated user's active store.
- Return cancelled records with `isCancelled: true`; do not include them in server-calculated active totals if totals exist.
- Join seller identity and return `soldBy` as the seller's display name. For a deleted/unavailable user return a deliberate fallback such as `Unknown user`, not a null crash.
- Join the product variant's ordered images and return only the first image as `imagePath`.
- Return `name`, `colour`, `material`, `size`, `quantity`, `saleType`, `soldPrice`, `soldAt`, and `artNo` for every row.
- Return `landingPrice` only when the viewer may see cost. Set `viewer.canViewLandingPrice` accurately. For box sales, keep the existing contract: `soldPrice` is total box revenue while `landingPrice` is the landed cost per box multiplied by `quantity` when profit is calculated.
- Prevent N+1 queries and use stable newest-first ordering with sale ID as a tie-breaker.

Success response:

```json
{
  "success": true,
  "data": {
    "date": "2026-10-17",
    "viewer": { "canViewLandingPrice": true },
    "items": [
      {
        "id": "pair-501",
        "saleType": "pair",
        "size": "38",
        "quantity": 1,
        "soldPrice": 250000,
        "landingPrice": 150000,
        "soldAt": "2026-10-17 14:35:00",
        "isCancelled": false,
        "artNo": "SH-2026",
        "name": "Klassik tufli",
        "colour": "Black",
        "material": "Leather",
        "soldBy": "Madina Karimova",
        "imagePath": "/uploads/products/42/main.jpg"
      }
    ]
  }
}
```

## 3. Preserve primary-image order on writes

For existing product create/update endpoints:

- Treat the submitted `images` array order as authoritative.
- Persist an explicit `sort_order` integer (0-based preferred) on `product_images`; index 0 is the primary image.
- Return images ordered by `sort_order`, then ID as a deterministic fallback, everywhere products are serialized.
- Preserve existing images that remain in an edit request; delete only images explicitly removed by the client.
- Perform metadata, stock, and image changes transactionally so a partial upload/write does not leave corrupt ordering.
- Keep current request parameters backward compatible. If old rows have no order, migrate deterministically using creation time then ID.

## Security, validation, and tests

- Use parameterized queries/ORM bindings; never concatenate search or date input into SQL.
- Enforce store authorization before revealing product, sales, seller, image, or landed-price data.
- Do not expose password hashes, phone numbers, internal storage paths, or data from another store.
- Add automated tests for authentication, cross-store isolation, manager/staff landed-price permissions, empty and oversized queries, result limits, match ranking, duplicate prevention, invalid/leap-day dates, local-day boundaries, missing seller/image fallbacks, cancelled sales, deterministic image ordering, and rollback on failed image writes.
- Run the backend's full test, lint, typecheck, and migration checks. Report endpoint files, migrations, indexes, tests, and example curl requests when finished.
