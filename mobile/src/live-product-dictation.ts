import type { parseProductDictation } from "./product-dictation";
import type { ProductVariantInput } from "./product-variants";

type Draft = ReturnType<typeof parseProductDictation>;
type FormSnapshot<TForm> = {
  form: TForm;
  variants: (ProductVariantInput & { id: number })[];
  sharedMaterial: string;
  sameMaterial: boolean;
  seasons: string[];
  inventory: Record<string, string>;
  stockType: string;
};

export function projectDictationDraft<TForm extends Record<string, string>>(
  baseline: FormSnapshot<TForm>,
  draft: Draft | undefined,
  sizes: readonly string[],
): FormSnapshot<TForm> {
  if (!draft) return baseline;
  const { colour, material } = draft.fields;
  const result = {
    ...baseline,
    form: { ...baseline.form, ...draft.fields },
    seasons: draft.seasons.length ? draft.seasons : baseline.seasons,
  };
  if (draft.variants?.length) {
    const firstMaterial = draft.variants[0].material;
    result.variants = draft.variants.map((variant, id) => ({ ...variant, id }));
    result.sameMaterial = result.variants.every((variant) => variant.material === firstMaterial);
    result.sharedMaterial = result.sameMaterial ? firstMaterial : "";
  } else if (colour !== undefined || material !== undefined) {
    result.variants = baseline.variants.map((variant, index) => index === 0 ? {
      ...variant,
      colour: colour ?? variant.colour,
      material: material ?? variant.material,
    } : variant);
    result.sharedMaterial = material ?? baseline.sharedMaterial;
  }

  if (Object.keys(draft.inventory).length) {
    result.stockType = draft.fields.boxQuantity ? "boxes" : "pairs";
    result.inventory = Object.fromEntries(sizes.map((size) => [size, draft.inventory[size] ?? "0"]));
  }
  return result;
}
