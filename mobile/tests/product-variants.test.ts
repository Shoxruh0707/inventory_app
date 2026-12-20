import assert from "node:assert/strict";
import test from "node:test";
import { buildProductVariantInputs } from "../src/product-variants.ts";

const rows = [
  { colour: " Black ", material: "Leather" },
  { colour: "Red", material: " Zamsha " },
];

test("mixed materials preserve explicit colour and material pairs", () => {
  assert.deepEqual(buildProductVariantInputs(rows, false, ""), [
    { colour: "Black", material: "Leather" },
    { colour: "Red", material: "Zamsha" },
  ]);
});

test("shared material applies to every colour", () => {
  assert.deepEqual(buildProductVariantInputs(rows, true, " Leather "), [
    { colour: "Black", material: "Leather" },
    { colour: "Red", material: "Leather" },
  ]);
});

test("incomplete variants and duplicate effective pairs block saving", () => {
  assert.throws(() => buildProductVariantInputs([], false, ""), /required/);
  assert.throws(() => buildProductVariantInputs(rows, true, " "), /required/);
  assert.throws(() => buildProductVariantInputs([{ colour: " ", material: "Leather" }], false, ""), /required/);
  assert.throws(() => buildProductVariantInputs([rows[0], { colour: "black", material: "Mesh" }], true, "Leather"), /duplicateVariant/);
});
