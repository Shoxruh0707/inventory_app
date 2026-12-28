import assert from "node:assert/strict";
import test from "node:test";
import { parseProductDictation } from "../src/product-dictation.ts";
import { projectDictationDraft } from "../src/live-product-dictation.ts";

const sizes = ["38", "39"];
const meta = { sizes, seasons: ["Summer"] };
const baseline = {
  form: { artNo: "", name: "Previous name", colour: "", material: "", price: "200", boxQuantity: "1" },
  variants: [{ id: 0, colour: "", material: "" }],
  sharedMaterial: "",
  sameMaterial: true,
  seasons: ["Summer"],
  inventory: { "38": "9", "39": "0" },
  stockType: "pairs",
};

test("successive confirmed phrases populate code, variants, and quantities from one recording", () => {
  const code = "Codi 4829 minus 5";
  const first = projectDictationDraft(baseline, parseProductDictation(code, meta), sizes);
  assert.equal(first.form.artNo, "4829-5");
  assert.equal(first.form.name, "Previous name");
  const second = projectDictationDraft(baseline, parseProductDictation(
    code + ', nomi "Comfort", qizil va sariq koja, 38 dan ikki juft, 39 dan uch juft',
    meta,
  ), sizes);
  assert.equal(second.form.name, "Comfort");
  assert.deepEqual(second.variants.map(({ colour, material }) => ({ colour, material })), [
    { colour: "Red", material: "Leather" }, { colour: "Yellow", material: "Leather" },
  ]);
  assert.equal(second.sameMaterial, true);
  assert.deepEqual(second.inventory, { "38": "2", "39": "3" });
});

test("later conflicting quantities withdraw the earlier autofill without erasing manual stock", () => {
  const speech = "Kodi 4829, qora koja, 38 dan ikki juft";
  const first = projectDictationDraft(baseline, parseProductDictation(speech, meta), sizes);
  assert.equal(first.inventory["38"], "2");
  const corrected = projectDictationDraft(baseline, parseProductDictation(speech + ", 38 dan uch juft", meta), sizes);
  assert.equal(corrected.form.artNo, "4829");
  assert.deepEqual(corrected.inventory, baseline.inventory);
  assert.deepEqual(projectDictationDraft(baseline, undefined, sizes), baseline);
});
