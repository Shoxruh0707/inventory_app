import { normalize, number, numeric } from './normalizer.mjs';

// Adapted from Speech-to-text-Uzbek/voice-product-parser.
export const colours = {
  qora: 'Black', chernyy: 'Black', chyornyy: 'Black', black: 'Black',
  oq: 'White', belyy: 'White', white: 'White', qizil: 'Red', krasnyy: 'Red', red: 'Red',
  "ko'k": 'Blue', kok: 'Blue', siniy: 'Blue', blue: 'Blue', yashil: 'Green', yaşil: 'Green',
  jigarrang: 'Brown', kulrang: 'Gray', sariq: 'Yellow', bej: 'Beige', bejevy: 'Beige', bejevyy: 'Beige',
};
export const materials = {
  zamush: 'Suede', zamuş: 'Suede', zamsh: 'Suede', suede: 'Suede', "ko'ja": 'Leather', koja: 'Leather', köja: 'Leather',
  zamsha: 'Zamuj', zamuj: 'Zamuj', charm: 'Leather', leather: 'Leather', "sun'iy charm": 'Synthetic Leather',
  ekocharm: 'Synthetic Leather', mato: 'Textile', tekstil: 'Textile', lak: 'Patent Leather',
};
materials.zamush = 'Zamuj';
materials['zamuş'] = 'Zamuj';
materials.zamsh = 'Zamuj';
materials.suede = 'Zamuj';
export const types = { tufli: 'Tufli', krossovka: 'Krossovka', krasovka: 'Krossovka', etik: 'Etik', sandal: 'Sandal', botinka: 'Botinka', tapochka: 'Tapochka', tapichka: 'Tapochka', makasima: 'Makasima' };
const seasons = { bahor: 'Spring', kuz: 'Autumn', köz: 'Autumn', yoz: 'Summer', qish: 'Winter', qiş: 'Winter', spring: 'Spring', autumn: 'Autumn', summer: 'Summer', winter: 'Winter' };
const alternatives = dictionary => Object.keys(dictionary).sort((a, b) => b.length - a.length).join('|');
const colour = alternatives(colours), material = alternatives(materials);
const gap = '(?: +| *\\. +)(?:(?:rang(?:li)?|materiali) +)?';
const pairs = '(?:juft|para|par|dona|ta|shtuk(?:a|i)?)';
const boxes = '(?:quti|karobka|korobka|korobok)';
const qty = `(${number})`;
const dictatedThousands = '[0-9]+ *, +1000';
const money = `(${dictatedThousands}|${number})`;
const codePart = `(?:[0-9]+(?:\\.[0-9]+)*(?: *, *[0-9]+)*|${number}|[\\p{L}][\\p{L}0-9]*)`;
const codeDash = '(?: *[-–—−] *|[ ,]+(?:minus|minis|tire|defis|dash)[ ,]+)';
const listSize = number.replace('[.,]', '[.]');
const each = '(?:har (?:biriga|bittasiga|bir variantga|bir variatsiyaga))';
const boxLabel = '(?:qut(?:i|a)lar soni|quti soni|quti miqdori)';
const pairScope = `(?: *,? +${each})?`;
const article = `(?:[\\p{L}\\d]+(?:[-_/][\\p{L}\\d]+)+|${number}|[\\p{L}\\d]+)`;
const articleLabel = '(?:artikul|article|artno|art no|artikl|mahsulot kodi|kodi|kod|codi|code|cod)';
const articleLabelGap = '(?: *[:#] *| +)';
const nameLabel = '(?:mahsulot ?nomi|mahsulotnoma|nomi|name)';
const typeLabel = '(?:mahsulot turi|turi|type)';
const sectionLabel = "(?:bo'lim|bolim|sektsiya|section)";
const priceLabel = '(?:sotuv narxi|sotish narxi|sorish narxi|narxi|narx|price)';
const costLabel = '(?:tan ?narxi|tan ?narx|kelish narxi|landingprice)';
const seasonLabel = '(?:mavsumlari|mavsumlar|mavsumni|mavsumi|mavsum)';
const colourLabel = '(?:rangi|ranglari|variantlari|variantlar)';
const fieldLabels = [articleLabel, nameLabel, typeLabel, sectionLabel, priceLabel,
  costLabel, seasonLabel, colourLabel, boxLabel, 'price_unit', 'narx birligi'].join('|');
const freeText = `(?:"([^"\\n]+)"|([^,;.!?\\n\\0]+?)(?= +(?:${fieldLabels})(?![\\p{L}'])|[,;.!?\\n\\0]|$))`;
const rules = [
  ['name', `${nameLabel}(?: *: *| +)${freeText}`],
  ['typeLabel', `${typeLabel}(?: *[:,] *| +)${freeText}`],
  ['spokenCode', `${articleLabel}${articleLabelGap}(${codePart})${codeDash}(${codePart})`],
  ['artNo', `${articleLabel}${articleLabelGap}(${article})`],
  ['section', `${sectionLabel}(?: *[:#] *| +)(${article})`],
  ['unclearCost', `${costLabel}(?: *: *| +)${money} +yoki +${money}`],
  ['unclearPrice', `${priceLabel}(?: *: *| +)${money} +yoki +${money}`],
  ['landingPrice', `${costLabel}(?: *: *| +)${money}(?: *so'?m)?`],
  ['price', `${priceLabel}(?: *: *| +)${money}(?: *so'?m)?`],
  ['price_unit', '(?:price_unit|narx birligi) *:? *(units|boxes)'],
  ['pairsPerBox', `(?:har (?:bir )?)?${boxes}(?:da|ga) *${qty} *${pairs}`],
  ['boxesEach', `${each} +${qty}(?: *ta)? *${boxes}(?!da|ga)`],
  ['boxesEach', `${boxLabel} *:? *${qty}(?: *ta)? +${each}`],
  ['boxesEach', `${qty}(?: *ta)? *${boxes}(?!da|ga) +${each}`],
  ['boxQuantity', `${boxLabel} *:? *${qty}(?: *ta)?`],
  ['boxQuantity', `${qty}(?: *ta)? *${boxes}(?!da|ga)`],
  ['sizeRange', `${qty} *dan *${qty} *(?:gacha|gaça)`],
  ['inventory', `(?:razmer|o'lcham|olcham|size) *:? *${qty}(?: *(?:dan|:|=|-) *| +)${qty} *${pairs}${pairScope}`],
  ['inventory', `${qty} *(?:(?:razmer|o'lcham|olcham) *)?(?:dan|:|=|-) *${qty} *${pairs}${pairScope}`],
  ['inventory', `${qty} +${qty} *${pairs}${pairScope}`],
  ['sizeList', `(${listSize}(?: *(?:,| +va) *${listSize})+)(?![.,]?\\d)`],
  ['ambiguous', `(?:${colour}) */ *(?:${colour})${gap}(?:${material})|(?:(?:${colour}) +va +)*(?:${colour})${gap}(?:${material}) *(?:va|/) *(?:${material})(?![\\p{L}']|${gap}(?:${colour})(?![\\p{L}']))`],
  ['sharedMaterial', `((?:${colour})(?: +va +(?:${colour}))+) +(${material})`],
  ['variant', `(${colour})${gap}(${material})|(${material})${gap}(${colour})`],
  ['ambiguous', `(?:${colour}|${material})`],
  ['type', `(${alternatives(types)})`],
  ['season', `(${alternatives(seasons)})`],
  ['springAlias', 'baho'],
  ['label', `(?:${seasonLabel}|${colourLabel}) *:?`],
];

function formatCodePart(part) {
  const compact = part.replace(/[ ,]/g, '');
  if (/^\d[\d.]*$/.test(compact)) return compact;
  const value = numeric(part);
  return Number.isSafeInteger(value) ? String(value) : compact;
}

const articleSeparator = /\b(?:minus|minis|tire|defis|dash)\b/iu;
function formatSpokenArticle(section) {
  return section
    .replace(/[,;:#]/gu, ' ')
    .replace(articleSeparator, '-')
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .map((part) => {
      if (/^[-_/]$/u.test(part)) return part;
      if (/^\d[\d.]*$/u.test(part)) return part.replace(/\./gu, '');
      // Keep alphabetic code prefixes (for example SK) instead of treating
      // them as the numeric value 0 when numeric() cannot recognize them.
      return /^[\p{L}]+$/u.test(part) ? part : formatCodePart(part);
    })
    .join('')
    .replace(/-+/gu, '-');
}

export function normalizeArticleCodePrefix(transcript) {
  const labeledSection = new RegExp(`(?<![\\p{L}\\d'])${articleLabel}${articleLabelGap}(.+?)(?=\\s+${nameLabel}\\b)`, 'iu');
  const section = labeledSection.exec(transcript);
  if (section) {
    const before = transcript.slice(0, section.index);
    const afterSection = section.index + section[0].length;
    const nameMatch = /\s+mahsulot nomi\b/iu.exec(transcript.slice(afterSection));
    const nameStart = afterSection + (nameMatch?.index ?? 0) + (nameMatch?.[0].search(/\S/u) ?? 0);
    const nameLabelText = transcript.slice(nameStart, nameStart + 'mahsulot nomi'.length);
    return `${before}artikul ${formatSpokenArticle(section[1])} ${nameLabelText}${transcript.slice(nameStart + nameLabelText.length)}`;
  }
  const labeled = new RegExp(`^\\s*${articleLabel}${articleLabelGap}(${codePart})${codeDash}(${codePart})(?![\\p{L}\\d'])`, 'iu');
  const bare = new RegExp(`^\\s*(\\d{3,})${codeDash}(${codePart})(?![\\p{L}\\d'])`, 'iu');
  return transcript.replace(labeled, (_, a, b) => `artikul ${formatCodePart(a)}-${formatCodePart(b)}`)
    .replace(bare, (_, a, b) => `artikul ${a}-${formatCodePart(b)}`);
}

function extract(text) {
  const events = [];
  let remaining = text;
  for (const [kind, pattern] of rules) {
    const regex = new RegExp(`(?<![\\p{L}\\d'])(?:${pattern})(?![\\p{L}\\d'])`, 'giu');
    remaining = remaining.replace(regex, (phrase, ...args) => {
      const offset = args.at(-2);
      events.push({ kind, values: args.slice(0, -2), offset, phrase: text.slice(offset, offset + phrase.length) });
      return '\0'.repeat(phrase.length);
    });
  }
  const unparsed = remaining.replace(/\b(?:va|ham|bor|ee+|hmm+|ya'ni|endi|keyin)\b/gi, ' ')
    .split(/[\0,;.!?\n]+| {3,}/).map(part => part.trim()).filter(Boolean);
  return { events: events.sort((a, b) => a.offset - b.offset), unparsed };
}

function setValue(target, field, value, warnings) {
  if (!(field in target)) target[field] = value;
  else if (target[field] !== value && target[field] !== null) {
    warnings.push(`Conflicting values for ${field}. Please clarify.`);
    target[field] = null;
  }
}

function hasSizes(group) {
  return group.defaultSizes.size || Object.keys(group.listedSizes).length || Object.keys(group.inventory).length;
}

export function parseProduct(transcript) {
  const normalized = normalize(transcript);
  const { events, unparsed } = extract(normalized);
  const parent = {}, warnings = [], groups = [];
  const unmatched = [], sizeRanges = [];
  const lastStockEvent = events.findLast(event => !['label', 'pairsPerBox'].includes(event.kind));
  let trailingBoxes = null;
  const newGroup = () => ({ variants: new Map(), inventory: {}, packaging: {}, defaultSizes: new Set(), listedSizes: {} });
  let group = newGroup();
  for (const { kind, values: [a, b, c, d], phrase, offset } of events) {
    const value = a?.toLowerCase();
    if (kind === 'label') continue;
    if (kind === 'variant' || kind === 'sharedMaterial') {
      if (hasSizes(group) || Object.keys(group.packaging).length) {
        groups.push(group);
        group = newGroup();
      }
      const spokenColours = kind === 'sharedMaterial' ? a.toLowerCase().split(/ +va +/) : [(a ?? d).toLowerCase()];
      for (const spokenColour of spokenColours) {
        const variation = { colour: colours[spokenColour], material: materials[(b ?? c).toLowerCase()] };
        group.variants.set(JSON.stringify(variation), variation);
      }
    } else if (kind === 'ambiguous') {
      if (group.variants.size) groups.push(group);
      group = newGroup();
      warnings.push(`Ambiguous variation: ${phrase}. State each colour and material together.`);
    } else if (kind === 'sizeRange') {
      const from = numeric(a), to = numeric(b);
      if (group.variants.size && Number.isSafeInteger(from) && Number.isSafeInteger(to) && from > 0 && to >= from && to - from < 200) {
        sizeRanges.push({ from: String(from), to: String(to) });
        for (let size = from; size <= to; size++) group.defaultSizes.add(size);
      } else unmatched.push(phrase);
    } else if (kind === 'sizeList') {
      const sizes = a.split(/ *, *| +va +/i).map(numeric);
      if (group.variants.size && sizes.every(size => Number.isFinite(size) && size > 0)) {
        for (const size of sizes) group.listedSizes[size] = (group.listedSizes[size] ?? 0) + 1;
      } else unmatched.push(phrase);
    } else if (['inventory', 'boxQuantity', 'boxesEach', 'pairsPerBox'].includes(kind)) {
      if (!group.variants.size) {
        unmatched.push(phrase);
      } else if (kind === 'inventory') {
        const size = numeric(a), quantity = numeric(b);
        if (size > 0 && Number.isFinite(size) && Number.isSafeInteger(quantity) && quantity >= 0) {
          setValue(group.inventory, String(size), quantity, warnings);
        } else unmatched.push(phrase);
      } else {
        const count = numeric(a);
        if (!Number.isSafeInteger(count) || count < 0) unmatched.push(phrase);
        else if (kind === 'boxQuantity' && offset === lastStockEvent.offset) trailingBoxes = count;
        else setValue(group.packaging, kind === 'boxesEach' ? 'boxQuantity' : kind, count, warnings);
      }
    } else if (kind === 'season') {
      (parent.seasons ??= new Set()).add(seasons[value]);
    } else if (kind === 'springAlias') {
      if (/(?:\b(?:yoz|kuz|qish|mavsum(?:i|lari)?))[, :]+$/i.test(normalized.slice(0, offset))) {
        (parent.seasons ??= new Set()).add('Spring');
      } else unparsed.push(phrase);
    } else if (kind === 'typeLabel') {
      const spokenType = (a ?? b).trim();
      setValue(parent, 'type', types[spokenType.toLowerCase()] ?? spokenType[0]?.toUpperCase() + spokenType.slice(1), warnings);
    } else if (kind === 'spokenCode') {
      setValue(parent, 'artNo', [a, b].map(formatCodePart).join('-'), warnings);
    } else if (kind === 'artNo' || kind === 'section') {
      setValue(parent, kind, /^\d/.test(a) || !Number.isFinite(numeric(a)) ? a : String(numeric(a)), warnings);
    } else if (kind === 'unclearCost' || kind === 'unclearPrice') {
      const field = kind === 'unclearCost' ? 'landingPrice' : 'price';
      parent[field] = null;
      warnings.push(`Conflicting values for ${field}. Please clarify.`);
    } else if (kind === 'price' || kind === 'landingPrice') {
      const thousands = /^(\d+) *, +1000$/.exec(a);
      const amount = thousands ? Number(thousands[1]) * 1000 : numeric(a);
      if (Number.isFinite(amount) && amount >= 0) setValue(parent, kind, amount, warnings);
      else unmatched.push(phrase);
    } else {
      setValue(parent, kind, kind === 'name' ? (a ?? b).trim() : kind === 'type' ? types[value] : value, warnings);
    }
  }
  if (group.variants.size) groups.push(group);
  if (!parent.artNo) warnings.push('Missing or ambiguous article number.');
  if (!groups.length) warnings.push('No complete variation found. State a colour and material together.');
  if (unmatched.length) warnings.push(`Clarify where these values belong: ${unmatched.join('; ')}`);
  if (unparsed.length) warnings.push(`Unrecognized text: ${unparsed.join('; ')}`);

  const variations = new Map(), distribution = new Set();
  for (const group of groups) {
    const { variants, inventory, packaging, defaultSizes, listedSizes } = group;
    if (hasSizes(group)) distribution.add(variants.size > 1 ? 'shared' : 'individual');
    for (const [key, variation] of variants) {
      if (!variations.has(key)) variations.set(key, { ...variation, inventory: {}, packaging: {}, defaultSizes: new Set(), listedSizes: {} });
      const row = variations.get(key);
      for (const size of defaultSizes) row.defaultSizes.add(size);
      for (const [size, quantity] of Object.entries(listedSizes)) row.listedSizes[size] = (row.listedSizes[size] ?? 0) + quantity;
      for (const [size, quantity] of Object.entries(inventory)) setValue(row.inventory, size, quantity, warnings);
      for (const [field, quantity] of Object.entries(packaging)) setValue(row.packaging, field, quantity, warnings);
    }
  }
  const rows = [], details = [];
  for (const { colour, material, inventory: explicit, packaging, defaultSizes, listedSizes } of variations.values()) {
    const sizes = { ...Object.fromEntries([...defaultSizes].map(size => [size, 1])), ...listedSizes, ...explicit };
    const inventory = Object.entries(sizes).filter(([, quantity]) => quantity !== null)
      .sort(([a], [b]) => Number(a) - Number(b)).map(([size, quantity]) => ({ size, quantity }));
    if (trailingBoxes !== null) setValue(packaging, 'boxQuantity', trailingBoxes, warnings);
    const boxQuantity = packaging.boxQuantity ?? null;
    const pairsPerBox = packaging.pairsPerBox ?? null;
    const label = `${colour} / ${material}`;
    if (!inventory.length) warnings.push(`Missing confirmed sizes for ${label}.`);
    if (boxQuantity !== null && pairsPerBox !== null && inventory.length && Object.values(sizes).every(q => q !== null)) {
      const expected = boxQuantity * pairsPerBox, actual = inventory.reduce((sum, item) => sum + item.quantity, 0);
      if (expected !== actual) warnings.push(`${label}: boxes imply ${expected} pairs, but sizes total ${actual}.`);
    }
    details.push({ colour, material, pairsPerBox });
    rows.push({ colour, material, inventory, boxQuantity });
  }
  const sameInventory = rows.length > 0 && rows.every(row =>
    JSON.stringify(row.inventory) === JSON.stringify(rows[0].inventory));
  const sameBoxQuantity = rows.length > 0 && rows.every(row => row.boxQuantity === rows[0].boxQuantity);
  if (rows.length > 1 && !sameInventory) {
    warnings.push('Different inventories per variation cannot be represented by the updated product JSON. State one shared inventory.');
  }
  if (rows.length > 1 && !sameBoxQuantity) {
    warnings.push('Different box quantities per variation cannot be represented by the updated product JSON. State one shared box quantity.');
  }
  const payload = {
    artNo: parent.artNo ?? null,
    name: parent.name ?? null,
    type: parent.type ?? null,
    seasons: [...(parent.seasons ?? [])],
    variants: rows.map(({ colour, material }) => ({ colour, material })),
    price: parent.price ?? null,
    landingPrice: parent.landingPrice ?? null,
    price_unit: parent.price_unit ?? 'units',
    inventory: sameInventory ? rows[0].inventory : [],
    boxQuantity: sameBoxQuantity ? (rows[0].boxQuantity ?? 0) : 0,
    images: [],
  };
  return { payload, section: parent.section ?? null, mode: distribution.size > 1 ? 'mixed' : [...distribution][0] ?? 'unknown',
    variations: details, warnings, unparsed, unmatched, sizeRanges };
}
