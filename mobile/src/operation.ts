import type { Photo } from "./models";

/** Process-wide mutation gate so a screen replacement cannot submit a duplicate write. */
export class OperationGate {
  private pending = new Set<string>();
  acquire(key = "global") {
    if (this.pending.has(key)) return false;
    this.pending.add(key);
    return true;
  }
  release(key = "global") {
    this.pending.delete(key);
  }
}

export const operationGate = new OperationGate();

export function imageReferences(photos: Photo[]) {
  return photos.map((photo) => {
    if (photo.id) return { id: photo.id };
    if (photo.tempId) return { tempId: photo.tempId };
    throw new Error("invalidResponse");
  });
}

export function parseBoxComposition(value: string) {
  const parts = value.split(",");
  if (!parts.length || parts.some((part) => !part.trim()))
    throw new Error("sizeRange");
  return parts.flatMap((part) => {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?(?:x([1-9]\d*))?$/);
    const start = Number(match?.[1]);
    const end = Number(match?.[2] ?? match?.[1]);
    if (!match || start < 33 || end > 44 || start > end)
      throw new Error("sizeRange");
    const quantity = Number(match[3] ?? 1);
    return Array.from({ length: end - start + 1 }, (_, index) =>
      Array.from({ length: quantity }, () => String(start + index)),
    ).flat();
  });
}

export function boxSalePrices(basis: "pair" | "box", value: string, pairCount: number) {
  const amount = Number(value);
  const canCalculate = /^\d+$/.test(value) && Number.isSafeInteger(amount) && pairCount > 0;
  return {
    pairPrice: basis === "pair" ? value : canCalculate ? String(Math.round(amount / pairCount)) : "",
    boxPrice: basis === "box" ? value : canCalculate ? String(amount * pairCount) : "",
  };
}
