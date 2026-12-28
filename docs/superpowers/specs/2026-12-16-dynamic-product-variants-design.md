# Dynamic Product Variants Design

## Intent

Let a manager create several explicit colour/material variants for one article without repeating the rest of the product form. This is for entries such as Black/Leather and Red/Zamsha, while making the common case—several colours with one material—fast to enter.

## Goals

- The Add Product screen starts with one variant row and can add or remove rows.
- Each saved variant is an explicit colour/material pair; the app never creates a colour/material cross-product.
- A “same material for all variants” option shows one shared material field and applies it to every colour row.
- Turning that option off gives every variant row its own material field.
- The size/quantity, box quantity, prices, article data, seasons, and current photo set are entered once and sent as shared data for every new variant.
- All variants are created by one API request so the backend can save them atomically.

## Non-goals

- Editing several existing variants at once.
- Different size quantities, prices, seasons, or photos per new variant.
- Generating every possible combination from separate colour and material lists.

## Constraints

- This changes only `mode === "add"`; the existing single-variant edit and inventory flows remain unchanged.
- Existing product dictation work in the form must be preserved. A dictated colour/material populates the first variant and the shared material field.
- The mobile repository does not contain the backend implementation. The client contract and backend handoff documentation must be updated together.
- No new dependency is required.

## Approaches Considered

1. **Explicit variant rows with a shared-material switch (selected).** Each row represents exactly one saved variant. The switch removes repeated material entry while keeping mixed-material products possible and unambiguous.
2. **An “apply material to all” action.** This keeps a material field in every row but is easier to misuse after adding another row and gives no persistent indication that materials are linked.
3. **Separate colour and material lists with automatic combinations.** Rejected because Black + Red and Leather + Zamsha would unexpectedly create four variants instead of the two pairs requested.

## User Experience

The Add Product screen initially shows one colour row. “Add variant” appends another row; all rows except the first can be removed. With “same material for all variants” enabled by default, one Material field appears below the colour rows. When disabled, Material appears inside each variant row. The existing size/quantity block remains below this section and is completed once.

Saving validates that there is at least one variant, every colour and effective material is non-empty, and no normalized colour/material pair is duplicated. Whitespace is trimmed before submission.

## API Contract

`POST /api/products` changes from top-level `colour` and `material` fields to:

```json
{
  "artNo": "A-100",
  "name": "Classic",
  "type": "Shoes",
  "seasons": ["Summer"],
  "variants": [
    { "colour": "Black", "material": "Leather" },
    { "colour": "Red", "material": "Leather" }
  ],
  "price": 350000,
  "landingPrice": 280000,
  "inventory": [
    { "size": "38", "quantity": 2 },
    { "size": "39", "quantity": 3 }
  ],
  "boxQuantity": 0,
  "price_unit": "units",
  "images": []
}
```

The backend validates and deduplicates the variants, creates every variant and its identical starting inventory/box stock in one transaction, and rolls the entire request back on failure. Existing update endpoints retain their current single-variant contracts.

## Success Criteria

A manager can create Black/Leather, Red/Leather, and Blue/Zamsha under one article in one save, with each returned product variant showing the same size quantities that were entered once.
