export const colours: Record<string, string>;
export const materials: Record<string, string>;
export const types: Record<string, string>;
export function normalizeArticleCodePrefix(transcript: string): string;
export function parseProduct(transcript: string): {
  payload: {
    artNo: string | null;
    name: string | null;
    type: string | null;
    seasons: string[];
    variants: { colour: string; material: string }[];
    price: number | null;
    landingPrice: number | null;
    price_unit: "units" | "boxes";
    inventory: { size: string; quantity: number }[];
    boxQuantity: number;
  };
  warnings: string[];
  unmatched: string[];
  variations: { pairsPerBox: number | null }[];
};
