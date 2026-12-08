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
    const match = part.trim().match(/^(\d+)(?:x([1-9]\d*))?$/);
    if (!match || Number(match[1]) < 33 || Number(match[1]) > 44)
      throw new Error("sizeRange");
    return Array.from({ length: Number(match[2] ?? 1) }, () => match[1]);
  });
}
