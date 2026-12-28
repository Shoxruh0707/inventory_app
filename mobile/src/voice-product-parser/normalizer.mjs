const numbers = {
  nol: 0, bir: 1, ikki: 2, uch: 3, "to'rt": 4, besh: 5, olti: 6, yetti: 7,
  sakkiz: 8, "to'qqiz": 9, "o'n": 10, yigirma: 20, "o'ttiz": 30, qirq: 40,
  ellik: 50, oltmish: 60, yetmish: 70, sakson: 80, "to'qson": 90,
};
const scales = { yuz: 100, ming: 1000, million: 1000000 };
const letters = Object.fromEntries([..."абвгдежзийклмнопрстуфхцчшъыьэюяўқғҳёщ"].map((ch, i) => [ch,
  ['a','b','v','g','d','e','j','z','i','y','k','l','m','n','o','p','r','s','t','u','f','x','ts','ch','sh',"'",'y','','e','yu','ya',"o'",'q',"g'",'h','yo','shch'][i],
]));

export function normalize(text) {
  return text.normalize('NFKC').replace(/[«»“”]/g, '"').replace(/[‘’ʻʼ`]/g, "'").replace(/\p{Script=Cyrillic}/gu, ch => {
    const latin = letters[ch.toLowerCase()] ?? ch;
    return ch === ch.toUpperCase() ? latin.toUpperCase() : latin;
  }).replace(/[^\S\n]+/g, ' ');
}

Object.assign(numbers, { ottiz: 30, on: 10, tort: 4, toqqiz: 9, toqson: 90 });
const word = Object.keys({ ...numbers, ...scales }).join('|');
export const number = `(?:[0-9]+(?:[ ](?:[0-9]{3})(?![0-9]))*(?:[.,][0-9]+)?(?:[ ](?:yuz|ming|million)(?![\\p{L}']))?|(?:${word})(?:[ ]+(?:${word})(?=ta\\b|dan\\b|[^\\p{L}']|$))*)`;

export function numeric(value) {
  let total = 0, group = 0;
  for (const word of value.toLowerCase().replace(/(?<=\d) (?=\d{3}\b)/g, '').split(' ')) {
    const scale = scales[word];
    if (scale === 100) group = (group || 1) * scale;
    else if (scale) { total += (group || 1) * scale; group = 0; }
    else group += numbers[word] ?? Number(word.replace(',', '.'));
  }
  return total + group;
}
