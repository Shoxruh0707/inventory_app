import assert from "node:assert/strict";
import test from "node:test";
import { parseProductDictation } from "../src/product-dictation.ts";

const sizes = ["36", "37", "38", "39", "40"];
const seasons = ["Осень", "Зима"];

test("parses the user's retail shorthand into editable product fields", () => {
  assert.deepEqual(
    parseProductDictation("2031 Comfort, qishgi kuzgi, 6 ta korobka 36dan 40 gacha 37 ikkita 38 ikkita kelish narxi 180000m sorish narxi 350000", { sizes, seasons }),
    {
      fields: { artNo: "2031", name: "Comfort", boxQuantity: "6", landingPrice: "180000", price: "350000" },
      seasons: ["Зима", "Осень"],
      inventory: { "36": "1", "37": "2", "38": "2", "39": "1", "40": "1" },
    },
  );
});

test("accepts Uzbek numbers written as words by the offline recognizer", () => {
  const draft = parseProductDictation("ikki ming o'ttiz bir komfort qishki olti ta quti o'ttiz oltidan qirqqacha o'ttiz yettita emas", { sizes, seasons });
  assert.equal(draft.fields.artNo, "2031");
  assert.equal(draft.fields.boxQuantity, "6");
  assert.deepEqual(draft.inventory, { "36": "1", "37": "1", "38": "1", "39": "1", "40": "1" });
  const prices = parseProductDictation("kelish narxi bir yuz sakson ming sotish narxi uch yuz ellik ming", { sizes, seasons });
  assert.deepEqual(prices.fields, { landingPrice: "180000", price: "350000" });
});

test("leaves unsupported stock and ambiguous prices out of the draft", () => {
  assert.deepEqual(parseProductDictation("6 ta quti 35 dan 40 gacha kelish narxi noma'lum 50 sotish narxi 10 yoki 20", { sizes, seasons }), {
    fields: { boxQuantity: "6" }, seasons: [], inventory: {},
  });
});

const shop = { sizes, seasons: ["Лето", "Осень", "Весна"], types: ["Tapochka"], colours: ["Qora"], materials: ["Кожа"] };

test("extracts the phone transcript with prices before the box composition", () => {
  const transcript = "Artikul SK05 mahsulot nomi «Komfort», «Turi», «Tapoçka» mavsumlar: yoz, kuz, bahor, rangi black, material, koja, sotuv narxi 350000, tan narxi 280000. 36 dan 40 gaça, 37 dan ikkita, 38 dan ikkita i obşiy quti soni oltita";
  assert.deepEqual(parseProductDictation(transcript, shop), {
    fields: { artNo: "SK05", name: "Komfort", type: "Tapochka", colour: "Qora", material: "Кожа", price: "350000", landingPrice: "280000", boxQuantity: "6" },
    seasons: ["Лето", "Осень", "Весна"],
    inventory: { "36": "1", "37": "2", "38": "2", "39": "1", "40": "1" },
  });
});

test("reads labels in a different order and flags unmatched or ambiguous values", () => {
  const draft = parseProductDictation("sotuv narxi 100 yoki 200 rangi yo'qolgan artikul 005 mahsulot nomi Model A", shop);
  assert.deepEqual(draft.fields, { artNo: "005", name: "Model A" });
  assert.deepEqual(draft.review, ["price", "colour"]);
});

test("keeps box stock for review when a size override is outside the declared range", () => {
  const draft = parseProductDictation("artikul SK05 mahsulot nomi Komfort quti soni oltita 36 dan 40 gacha 41 dan ikkita", shop);
  assert.deepEqual(draft.fields, { artNo: "SK05", name: "Komfort" });
  assert.deepEqual(draft.inventory, {});
  assert.deepEqual(draft.review, ["inventory"]);
});

test("distinguishes numeric size overrides from the size range", () => {
  const draft = parseProductDictation("quti soni 6 36 dan 40 gacha 37 dan 2 ta", shop);
  assert.deepEqual(draft.inventory, { "36": "1", "37": "2", "38": "1", "39": "1", "40": "1" });
});

test("accepts Uzbek dan overrides with word quantities in the legacy size range", () => {
  const draft = parseProductDictation("quti soni 6 36 dan 40 gacha 37 dan ikkita 38 ikkita", shop);
  assert.deepEqual(draft.inventory, { "36": "1", "37": "2", "38": "2", "39": "1", "40": "1" });
});

test("fills explicit variants and shared pair stock from the speech project's labels", () => {
  const draft = parseProductDictation(
    'Mahsulot nomi "Studio Kodi" turi tufli kodi 005 minus 5. Variantlari qora koja, qizil zamush. Yoz, narxi 350000 tannarxi 280000. 36, 38, 38, 39.',
    { ...shop, types: ["Tufli"] },
  );
  assert.deepEqual(draft.fields, {
    artNo: "005-5", name: "Studio Kodi", type: "Tufli", price: "350000", landingPrice: "280000",
  });
  assert.deepEqual(draft.variants, [
    { colour: "Qora", material: "Кожа" },
    { colour: "Red", material: "Suede" },
  ]);
  assert.deepEqual(draft.seasons, ["Лето"]);
  assert.deepEqual(draft.inventory, { "36": "1", "38": "2", "39": "1" });
});

test("assigns one material to all dictated colours and parses shared boxes", () => {
  const draft = parseProductDictation("Kodi 23, qizil va sariq koja, 36 dan 40 gacha, 37 dan ikkita, oltita quti", shop);
  assert.deepEqual(draft.variants, [
    { colour: "Red", material: "Кожа" },
    { colour: "Yellow", material: "Кожа" },
  ]);
  assert.equal(draft.fields.boxQuantity, "6");
  assert.equal(draft.inventory["37"], "2");
});

test("flags per-variant stock and does not turn it into shared stock", () => {
  const draft = parseProductDictation("Kod 19, qora zamush 37 dan 2 juft, oq zamush 38 dan 4 juft", shop);
  assert.equal(draft.variants?.length, 2);
  assert.deepEqual(draft.inventory, {});
  assert.ok(draft.review?.includes("inventory"));
});

test("does not apply partial stock or prices when a dictated value needs clarification", () => {
  const draft = parseProductDictation("Kodi 19, qora koja, narxi 100 yoki 200, 38 dan 2 juft, 41 dan 1 juft, 6 quti", shop);
  assert.equal(draft.fields.price, undefined);
  assert.equal(draft.fields.boxQuantity, undefined);
  assert.deepEqual(draft.inventory, {});
  assert.ok(draft.review?.includes("inventory"));
  assert.ok(draft.review?.includes("price"));
});

test("preserves hyphenated article numbers without a dictated variant", () => {
  for (const phrase of [
    "Artikul 4829 minus 5", "Codi 4829 minus 5", "Code: 4829 - 5",
    "Kodi 4829, tire, 5", "4829 minus 5", "4829-5", "Код 4829 минус 5", "Kod 4829-5",
  ]) {
    assert.deepEqual(parseProductDictation(phrase, shop).fields, { artNo: "4829-5" }, phrase);
  }
});

test("captures spaced letter article codes through the product name label", () => {
  for (const phrase of [
    "Artikul SK 45 minus 67 mahsulot nomi Komfort",
    "Kodi SK 45 minus 67 mahsulot nomi Komfort",
    "Code SK 45 tire 67 mahsulot nomi Komfort",
  ]) {
    assert.deepEqual(parseProductDictation(phrase, shop).fields, { artNo: "SK45-67", name: "Komfort" }, phrase);
  }
});

test("recognizes alternate code labels alongside other product fields", () => {
  const draft = parseProductDictation(
    'Mahsulot nomi "Studio Code", codi 004829 minus besh, rangi qora koja, 38 dan ikki juft',
    shop,
  );
  assert.equal(draft.fields.artNo, "004829-5");
  assert.equal(draft.fields.name, "Studio Code");
  assert.equal(draft.inventory["38"], "2");
});
