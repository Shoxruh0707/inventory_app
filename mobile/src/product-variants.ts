export type ProductVariantInput = { colour: string; material: string };
export const MAX_PRODUCT_VARIANTS = 50;

function normalizeMaterial(value: string) {
  return /^suede$/i.test(value.trim()) ? "Zamuj" : value.trim();
}

export function buildProductVariantInputs(
  rows: readonly ProductVariantInput[],
  sameMaterial: boolean,
  sharedMaterial: string,
): ProductVariantInput[] {
  if (!rows.length) throw new Error("required");
  const seen = new Set<string>();
  return rows.map((row) => {
    const colour = row.colour.trim();
    const material = normalizeMaterial(sameMaterial ? sharedMaterial : row.material);
    if (!colour || !material) throw new Error("required");
    const key = JSON.stringify([colour.toLowerCase(), material.toLowerCase()]);
    if (seen.has(key)) throw new Error("duplicateVariant");
    seen.add(key);
    return { colour, material };
  });
}
