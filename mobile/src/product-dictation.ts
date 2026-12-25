import type { Meta } from "./models";
import type { ProductVariantInput } from "./product-variants";
import { MAX_PRODUCT_VARIANTS } from "./product-variants.ts";
import { colours, materials, normalizeArticleCodePrefix, parseProduct, types } from "./voice-product-parser/parser.mjs";
import { normalize } from "./voice-product-parser/normalizer.mjs";

const values: Record<string, number> = {
  nol: 0, bir: 1, ikki: 2, uch: 3, "to'rt": 4, besh: 5, olti: 6,
  yetti: 7, sakkiz: 8, "to'qqiz": 9, "o'n": 10, yigirma: 20, "o'ttiz": 30,
  qirq: 40, ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, "to'qson": 90,
  // Common spellings emitted by the offline Uzbek speech recognizer.
  tort: 4, toqqiz: 9, on: 10, ottiz: 30, toqson: 90,
};
const units = Object.keys(values).slice(1, 10).join("|");
const tens = Object.keys(values).slice(10).join("|");
const small = "(?:" + tens + ")(?: (?:" + units + "))?|(?:" + units + ")";
const hundreds = "(?:(?:" + units + ") )?yuz(?: (?:" + small + "))?";
const group = "(?:" + hundreds + "|" + small + ")";
const number = "(?:" + group + " )?ming(?: " + group + ")?|" + group + "|nol|\\d+";
const amount = new RegExp("^(?:" + number + ")$");
const currency = /(?:\s+so'm|\s+sum|(?<=\d)\s*m)$/u;
const costLabel = /(?:kelish|kirim|olish|tannarx(?:i)?)\s+(?:narxi\s+)?|\btannarx(?:i)?\s*/g;
const saleLabel = /(?:sotish|sotuv|sorish)\s+narxi\s*/g;
const yearSeasons: Record<string, string[]> = {
  winter: ["qish", "qishki", "qishgi", "winter", "зима"],
  autumn: ["kuz", "kuzgi", "kuzki", "autumn", "осень"],
  spring: ["bahor", "bahorgi", "spring", "весна"],
  summer: ["yoz", "yozgi", "summer", "лето"],
};
const seasonWords = Object.values(yearSeasons).flat();
const seasonPattern = new RegExp(String.raw`(?<!\p{L})(?:${seasonWords.join("|")})(?!\p{L})`, "gu");
const box = new RegExp(String.raw`\b(${number})\s*(?:ta\s*)?(?:korobka|karobka|quti)\b`, "u");
const range = new RegExp(String.raw`\b(${number})\s*(?:dan\s*|-\s*)(${number})(?:\s*(?:ga|qa)(?:ch|ç)a|\b)`, "u");
// A size override may be spoken as either "37 ikkita" or "37 dan ikkita".
// Keep the `ta` suffix part of the quantity expression so words such as
// `ikkita` continue to be read as the number `ikki` plus its Uzbek counter.
const sizeCount = new RegExp(String.raw`\b(${number})\s+(?:dan\s+)?(${number})\s*ta\b`, "gu");
const article = new RegExp(String.raw`^(?:artikul\s+)?([a-z]*\d[a-z0-9-]*|(?:${number}))\b`, "u");

function readNumber(text: string) {
  text = text
    .replace(/[ʻ’`]/gu, "'")
    .replace(/\b(bir|ikki|uch|tort|to'rt|besh|olti|yetti|sakkiz|toqiz|to'qiz)ta\b/gu, "$1 ta")
    .replace(/\s+/gu, " ")
    .trim();
  if (!amount.test(text)) return undefined;
  if (/^\d+$/.test(text)) {
    const result = Number(text);
    return Number.isSafeInteger(result) ? result : undefined;
  }
  let total = 0;
  let current = 0;
  for (const word of text.split(" ")) {
    if (word === "ming") {
      total += (current || 1) * 1000;
      current = 0;
    } else if (word === "yuz") {
      current = (current || 1) * 100;
    } else {
      current += values[word] ?? 0;
    }
  }
  return total + current;
}

type DictationMeta = Pick<Meta, "sizes" | "seasons"> & Partial<Pick<Meta, "types" | "shoeTypes" | "colours" | "materials">>;
type SpokenField = "artNo" | "name" | "type" | "colour" | "material" | "price" | "landingPrice" | "boxQuantity" | "seasons" | "inventory" | "variants";
type Draft = {
  fields: Partial<Record<Exclude<SpokenField, "seasons" | "inventory" | "variants">, string>>;
  variants?: ProductVariantInput[];
  seasons: string[];
  inventory: Record<string, string>;
  review?: SpokenField[];
};

const labels: [SpokenField, RegExp][] = [
  ["artNo", /\bartikul\b/gu],
  ["name", /\bmahsulot nomi\b/gu],
  ["type", /\bturi\b/gu],
  ["colour", /\brangi?\b/gu],
  ["material", /\bmateriali?\b/gu],
  ["seasons", /\bmavsum(?:lar)?i?\b/gu],
  ["price", saleLabel],
  ["landingPrice", /\btan narxi\b|\b(?:kelish|kirim|olish|tannarx(?:i)?)\b(?:\s+narxi)?/gu],
  ["boxQuantity", /\b(?:(?:i\s+)?ob(?:sh|ş)iy\s+)?quti(?:lar)? soni\b/gu],
  ["inventory", new RegExp("\\b(" + number + ")\\s*dan\\s*(" + number + ")\\s*(?:ga|qa)(?:ch|ç)a\\b", "gu")],
];

function seasonFor(word: string, options: string[]) {
  const aliases = Object.values(yearSeasons).find((items) => items.includes(word));
  return options.find((value) => aliases?.includes(value.toLowerCase()));
}

function catalogValue(value: string, options: string[], aliases: string[] = []) {
  const key = (input: string) => input.toLowerCase().replace(/ç/gu, "ch");
  const exact = options.filter((option) => key(option) === key(value));
  if (exact.length === 1) return exact[0];
  const matches = aliases.includes(key(value)) ? options.filter((option) => aliases.includes(key(option))) : [];
  if (matches.length === 1) return matches[0];
}

function parseLabeled(cleaned: string, meta: DictationMeta): Draft | undefined {
  const text = cleaned.toLowerCase();
  const parts = labels.flatMap(([field, pattern]) =>
    Array.from(text.matchAll(pattern), (match) => ({ field, match })),
  ).sort((a, b) => a.match.index - b.match.index);
  if (!parts.some(({ field }) => field !== "artNo" && field !== "price" &&
    field !== "landingPrice" && field !== "inventory")) return;

  const draft: Draft = { fields: {}, seasons: [], inventory: {} };
  const review = new Set<SpokenField>();
  parts.forEach(({ field, match }, index) => {
    if (parts.some((part, otherIndex) => otherIndex !== index && part.field === field)) {
      review.add(field);
      return;
    }
    const value = cleaned.slice(match.index + match[0].length, parts[index + 1]?.match.index).trim();
    const lower = value.toLowerCase();
    let result: string | undefined;
    switch (field) {
      case "inventory": {
        const first = readNumber(match[1]);
        const last = readNumber(match[2]);
        if (first === undefined || last === undefined || last < first || last - first >= meta.sizes.length) break;
        const sizes = Array.from({ length: last - first + 1 }, (_, i) => String(first + i));
        if (sizes.some((size) => !meta.sizes.includes(size))) break;
        const counts = Object.fromEntries(sizes.map((size) => [size, "1"]));
        const overrides = new RegExp("\\s*(" + number + ")\\s*(?:dan\\s+)?(" + number + ")\\s*ta\\b", "uy");
        const seen = new Set<string>();
        while (overrides.lastIndex < lower.length) {
          const override = overrides.exec(lower);
          const size = String(override && readNumber(override[1]));
          const count = override && readNumber(override[2]);
          if (!count || !sizes.includes(size) || seen.has(size)) {
            review.add(field);
            return;
          }
          seen.add(size);
          counts[size] = String(count);
        }
        draft.inventory = counts;
        return;
      }
      case "seasons": {
        const words = lower.split(/\s+/u).filter((word) => word !== "va" && word !== "i");
        const matched = words.map((word) => seasonFor(word, meta.seasons));
        if (matched.length && matched.every((season) => season !== undefined)) {
          draft.seasons = [...new Set(matched)];
          return;
        }
        break;
      }
      case "artNo": {
        const spoken = readNumber(lower);
        result = /^[a-z0-9-]*\d[a-z0-9-]*$/iu.test(value) ? value : spoken?.toString();
        break;
      }
      case "name": result = value; break;
      case "type": result = catalogValue(value, meta.types?.length ? meta.types : meta.shoeTypes ?? []); break;
      case "colour": result = catalogValue(value, meta.colours ?? [], ["black", "qora", "черный", "чёрный"]); break;
      case "material": result = catalogValue(value, meta.materials ?? [], ["koja", "кожа", "charm", "leather"]); break;
      case "price":
      case "landingPrice": result = readNumber(lower.replace(currency, ""))?.toString(); break;
      case "boxQuantity": {
        const count = readNumber(lower.replace(/\s*ta$/u, ""));
        if (count) result = String(count);
        break;
      }
    }
    if (result && field !== "seasons" && field !== "inventory" && field !== "variants") draft.fields[field] = result;
    else review.add(field);
  });
  if (review.has("inventory") || !draft.fields.boxQuantity) {
    if (Object.keys(draft.inventory).length && !draft.fields.boxQuantity) review.add("boxQuantity");
    draft.inventory = {};
    if (review.has("inventory")) delete draft.fields.boxQuantity;
  }
  if (review.size) draft.review = [...review];
  return draft;
}

function parseLegacyDictation(transcript: string, meta: DictationMeta): Draft {
  const cleaned = transcript
    .replace(/[‘’ʻʼ`]/gu, "'")
    .replace(/[–—]/gu, "-")
    .replace(/(?<=\d)[ ,.\u00a0](?=\d{3}(?!\d))/gu, "")
    .replace(/[,.;:!?«»“”"]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
  const labeled = parseLabeled(cleaned, meta);
  if (labeled) return labeled;
  const text = cleaned.toLowerCase();
  const fields: Draft["fields"] = {};
  const inventory: Record<string, string> = {};
  const seasons = new Set<string>();
  const prices = [
    ...Array.from(text.matchAll(costLabel), (match) => ({ match, key: "landingPrice" as const })),
    ...Array.from(text.matchAll(saleLabel), (match) => ({ match, key: "price" as const })),
  ].sort((a, b) => a.match.index - b.match.index);
  prices.forEach(({ match, key }, index) => {
    if (prices.filter((entry) => entry.key === key).length !== 1) return;
    const value = text.slice(match.index + match[0].length, prices[index + 1]?.match.index)
      .trim().replace(currency, "");
    const parsed = readNumber(value);
    if (parsed !== undefined) fields[key] = String(parsed);
  });
  const description = text.slice(0, prices[0]?.match.index);
  const boxMatch = box.exec(description);
  const rangeMatch = range.exec(description);
  const seasonMatches = Array.from(description.matchAll(seasonPattern));
  for (const match of seasonMatches) {
    const season = seasonFor(match[0], meta.seasons);
    if (season) seasons.add(season);
  }
  const nameEnd = Math.min(description.length, boxMatch?.index ?? Infinity,
    rangeMatch?.index ?? Infinity, seasonMatches[0]?.index ?? Infinity);
  const articleMatch = article.exec(description.slice(0, nameEnd).trim());
  if (articleMatch) {
    const spoken = readNumber(articleMatch[1]);
    fields.artNo = /\d/u.test(articleMatch[1]) ? cleaned.slice(
      articleMatch[0].length - articleMatch[1].length, articleMatch[0].length,
    ) : String(spoken);
    const name = cleaned.slice(articleMatch[0].length, nameEnd).trim();
    if (name) fields.name = name;
  }
  if (boxMatch) {
    const count = readNumber(boxMatch[1]);
    if (count) fields.boxQuantity = String(count);
  }
  if (fields.boxQuantity && rangeMatch) {
    const first = readNumber(rangeMatch[1]);
    const last = readNumber(rangeMatch[2]);
    const allowed = new Set(meta.sizes);
    if (first !== undefined && last !== undefined && last >= first &&
      last - first < allowed.size && allowed.has(String(first)) && allowed.has(String(last))) {
      const declared = Array.from({ length: last - first + 1 }, (_, i) => String(first + i));
      if (declared.every((size) => allowed.has(size))) {
        for (const size of declared) inventory[size] = "1";
        for (const [, sizeText, countText] of description.slice(rangeMatch.index + rangeMatch[0].length).matchAll(sizeCount)) {
          const size = String(readNumber(sizeText));
          const count = readNumber(countText);
          if (inventory[size] && count) inventory[size] = String(count);
        }
      }
    }
  }
  return { fields, seasons: [...seasons], inventory };
}

function matchCatalog(value: string, options: string[] | undefined, aliases: Record<string, string>) {
  const key = (text: string) => normalize(text).toLowerCase();
  const exact = options?.find((option) => key(option) === key(value));
  if (exact) return exact;
  const canonical = (text: string) => aliases[key(text)]?.toLowerCase() ?? key(text);
  const matches = options?.filter((option) => canonical(option) === canonical(value)) ?? [];
  return matches.length === 1 ? matches[0] : value;
}

export function parseProductDictation(transcript: string, meta: DictationMeta): Draft {
  const normalized = normalizeArticleCodePrefix(transcript);
  const { payload, warnings, unmatched, variations } = parseProduct(normalized);
  if (!payload.variants.length) {
    const draft = parseLegacyDictation(normalized, meta);
    if (payload.artNo) {
      draft.fields.artNo = payload.artNo;
      if (draft.review?.includes("artNo")) {
        draft.review = draft.review.filter((field) => field !== "artNo");
        if (!draft.review.length) delete draft.review;
      }
    } else if (warnings.some((warning) => warning.startsWith("Conflicting values for artNo."))) {
      delete draft.fields.artNo;
      draft.review = [...new Set([...(draft.review ?? []), "artNo" as const])];
    }
    if (payload.name && !draft.fields.name && !draft.review?.includes("name")) draft.fields.name = payload.name;
    return draft;
  }

  const fields: Draft["fields"] = {};
  const review = new Set<SpokenField>();
  const hasWarning = (prefix: string) => warnings.some((warning) => warning.startsWith(prefix));
  for (const key of ["artNo", "name"] as const) {
    if (payload[key]) fields[key] = payload[key];
    if (hasWarning("Conflicting values for " + key + ".")) review.add(key);
  }
  const catalogTypes = meta.types?.length ? meta.types : meta.shoeTypes;
  if (payload.type) {
    const type = matchCatalog(payload.type, catalogTypes, types);
    if (!catalogTypes?.length || catalogTypes.includes(type)) fields.type = type;
    else review.add("type");
  }
  if (hasWarning("Conflicting values for type.")) review.add("type");
  for (const key of ["price", "landingPrice"] as const) {
    const value = payload[key];
    if (value !== null && Number.isSafeInteger(value) && payload.price_unit === "units") fields[key] = String(value);
    else if (value !== null || hasWarning("Conflicting values for " + key + ".")) review.add(key);
  }

  const seasons = payload.seasons.map((season) => seasonFor(season.toLowerCase(), meta.seasons));
  if (seasons.some((season) => season === undefined)) review.add("seasons");
  const variants = payload.variants.map(({ colour, material }) => ({
    colour: matchCatalog(colour, meta.colours, colours),
    material: matchCatalog(material, meta.materials, materials),
  }));
  if (variants.length > MAX_PRODUCT_VARIANTS || hasWarning("Ambiguous variation:")) review.add("variants");

  const invalidStock = review.has("variants") || unmatched.length > 0 ||
    hasWarning("Different inventories") || hasWarning("Different box quantities") ||
    warnings.some((warning) => /^Conflicting values for (?:\d|boxQuantity|pairsPerBox)/.test(warning)) ||
    payload.inventory.some(({ size, quantity }) => !meta.sizes.includes(size) || !Number.isSafeInteger(quantity));
  const total = payload.inventory.reduce((sum, row) => sum + row.quantity, 0);
  const boxMismatch = variations.some(({ pairsPerBox }) => pairsPerBox !== null && pairsPerBox !== total);
  if (invalidStock || boxMismatch) review.add("inventory");
  if (payload.boxQuantity > 0 && total > 0 && !review.has("inventory")) {
    fields.boxQuantity = String(payload.boxQuantity);
  } else if (payload.boxQuantity > 0 || hasWarning("Different box quantities")) {
    review.add("boxQuantity");
  }
  return {
    fields,
    seasons: seasons.filter((season): season is string => season !== undefined),
    inventory: review.has("inventory") ? {} : Object.fromEntries(payload.inventory.map(({ size, quantity }) => [size, String(quantity)])),
    variants: review.has("variants") ? undefined : variants,
    ...(review.size ? { review: [...review] } : {}),
  };
}
