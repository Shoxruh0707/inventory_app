import type {
  PermissionSet,
  Product,
  Sale,
  Session,
  StoreRole,
} from "./models.ts";
export function can(
  session: Session | null,
  permission: keyof PermissionSet,
) {
  return session?.permissions?.[permission] === true;
}
export function canManage(session: Session | null) {
  return can(session, "mutateInventory");
}
export function canCorrectStock(session: Session | null) {
  const role = session?.store?.storeRole;
  return canManage(session) && (role === "owner" || role === "manager");
}
export function startupRoute(
  session: Session | null,
): "/auth" | "/onboarding" | "/(tabs)" {
  if (!session) return "/auth";
  return session.store ? "/(tabs)" : "/onboarding";
}
export function normalizeSearchTokens(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase()
    .trim();
  return normalized ? normalized.split(/\s+/u) : [];
}
export function filterInventory(products: Product[], query: string) {
  const tokens = normalizeSearchTokens(query);
  if (!tokens.length) return products;
  return products.filter((product) => {
    const haystack = normalizeSearchTokens(
      [
        product.artNo,
        product.name,
        product.colour,
        product.material,
        product.type,
        ...(product.inventory ?? []).map((row) => row.size),
      ].join(" "),
    );
    return tokens.every((token) => haystack.some((value) => value.includes(token)));
  });
}

export type ProductArticleGroup = { artNo: string; products: Product[] };

/** Group variants by article while keeping the API's stable product order. */
export function groupInventoryByArticle(products: Product[], query = "") {
  const matched = filterInventory(products, query);
  const articleNumbers = new Set(matched.map((product) => product.artNo));
  const groups = new Map<string, ProductArticleGroup>();
  for (const product of products) {
    if (!articleNumbers.has(product.artNo)) continue;
    const existing = groups.get(product.artNo);
    if (existing) existing.products.push(product);
    else groups.set(product.artNo, { artNo: product.artNo, products: [product] });
  }
  return [...groups.values()];
}
export function sizeRows(product: Pick<Product, "inventory">) {
  const quantities = new Map(
    (product.inventory ?? []).map((row) => [String(row.size), Number(row.quantity)]),
  );
  return Array.from({ length: 12 }, (_, index) => {
    const size = String(index + 33);
    return { size, quantity: quantities.get(size) ?? 0 };
  });
}
export function availablePairSizes(
  product: Pick<Product, "inventory">,
  quantity = 1,
) {
  const needed = Math.max(1, Math.trunc(quantity));
  return (product.inventory ?? [])
    .filter((row) => Number(row.quantity) >= needed)
    .map((row) => String(row.size));
}
export function availableBoxes(
  product: Pick<Product, "boxStock">,
  quantity = 1,
) {
  const needed = Math.max(1, Math.trunc(quantity));
  return (product.boxStock ?? []).filter(
    (box) => Number(box.quantity) >= needed,
  );
}
export function roleTranslationKey(role: StoreRole) {
  return role;
}
export function assignableRoles(session: Session | null): StoreRole[] {
  if (can(session, "manageManagers")) return ["manager", "seller"];
  if (can(session, "manageSellers")) return ["seller"];
  return [];
}
export function canChangeMemberRole(
  session: Session | null,
  targetRole: StoreRole,
) {
  return targetRole !== "owner" && can(session, "manageManagers");
}
export function canRemoveMember(
  session: Session | null,
  targetRole: StoreRole,
) {
  if (targetRole === "owner") return false;
  return targetRole === "manager"
    ? can(session, "manageManagers")
    : can(session, "manageSellers");
}
function passwordBytes(value: string) {
  return unescape(encodeURIComponent(value)).length;
}
export function validatePasswordPair(password: string, confirmation: string) {
  if (password.length < 8 || passwordBytes(password) > 72)
    throw new Error("invalidPassword");
  if (password !== confirmation) throw new Error("passwordMismatch");
}
export function validateVerifiedSignup(value: {
  fname: string;
  lname: string;
  email: string;
  phoneNumber?: string;
  password: string;
  passwordConfirmation: string;
}) {
  if (
    !value.fname.trim() ||
    value.fname.trim().length > 20 ||
    !value.lname.trim() ||
    value.lname.trim().length > 20
  )
    throw new Error("required");
  const email = value.email.trim();
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    throw new Error("invalidEmail");
  if (value.phoneNumber?.trim() && !/^\+[1-9]\d{6,13}$/.test(value.phoneNumber.trim()))
    throw new Error("invalidPhone");
  validatePasswordPair(value.password, value.passwordConfirmation);
}
export function validateOtp(value: string) {
  if (!/^\d{6}$/.test(value)) throw new Error("invalidCode");
}
export function resendSeconds(sentAt: number, now = Date.now()) {
  return Math.max(0, Math.ceil((sentAt + 60_000 - now) / 1_000));
}
export function secondsUntilExpiry(expiresAt: string, now = Date.now()) {
  const expiry = Date.parse(expiresAt);
  if (!Number.isFinite(expiry)) return 0;
  return Math.max(0, Math.ceil((expiry - now) / 1_000));
}
export function whole(value: string | number): number {
  const text = String(value).replace(/\s/g, "");
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)))
    throw new Error("invalidNumber");
  return Number(text);
}
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function shiftLocalDate(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day, 12);
  date.setDate(date.getDate() + days);
  return localDate(date);
}
export function productSuggestions(
  products: Product[],
  query: string,
  limit = 6,
) {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [];
  const seen = new Set<number>();
  return products
    .map((product, index) => {
      const article = product.artNo.toLocaleLowerCase();
      const haystack = [
        product.artNo,
        product.name,
        product.colour,
        product.material,
      ]
        .join(" ")
        .toLocaleLowerCase();
      const rank = article === needle ? 0 : article.startsWith(needle) ? 1 : 2;
      return { product, index, rank, matches: haystack.includes(needle) };
    })
    .filter(({ product, matches }) => {
      if (!matches || seen.has(product.variantId)) return false;
      seen.add(product.variantId);
      return true;
    })
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .slice(0, Math.max(0, limit))
    .map(({ product }) => product);
}
export function adjustQuantity(value: string, delta: -1 | 1) {
  const current = /^\d+$/.test(value.trim()) ? Number(value) : 0;
  return String(Math.max(0, current + delta));
}
export function initials(fname: string, lname: string) {
  return [fname, lname]
    .map((name) => Array.from(name.trim())[0] ?? "")
    .join("")
    .toLocaleUpperCase();
}
export function validDate(value: string) {
  const parts = value.split("-").map(Number);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    localDate(new Date(parts[0], parts[1] - 1, parts[2])) === value
  );
}
export function selectDate(value: string, fallback: string) {
  return validDate(value) ? value : fallback;
}
export function totals(items: Sale[]) {
  const active = items.filter((s) => !s.isCancelled);
  return {
    revenue: active.reduce((n, s) => n + Number(s.soldPrice), 0),
    profit: active.some((s) => s.landingPrice == null)
      ? null
      : active.reduce(
          (n, s) =>
            n + Number(s.soldPrice) - Number(s.landingPrice),
          0,
        ),
    count: active.reduce((n, s) => n + Number(s.quantity), 0),
  };
}
export function orderSalesNewest(items: Sale[]) {
  return [...items].sort(
    (a, b) =>
      String(b.soldAt).localeCompare(String(a.soldAt)) ||
      String(b.id).localeCompare(String(a.id), undefined, { numeric: true }),
  );
}
export function saleBody(
  p: Product,
  type: "pair" | "box",
  selection: string,
  quantity: number,
  price: number,
  pairPrice = Number(p.price),
  open = false,
): Record<string, unknown> {
  if (whole(quantity) < 1) throw new Error("invalidNumber");
  whole(price);
  if (type === "box") whole(pairPrice);
  const base = {
    sale_type: type,
    art_no: p.artNo,
    colour_name: p.colour,
    material_type: p.material,
    quantity,
    price_unit: "units",
  };
  return type === "pair"
    ? { ...base, size: selection, sold_price: price, open_box_if_needed: open }
    : {
        ...base,
        box_stock_id: whole(selection),
        pair_price: pairPrice,
        box_price: price,
      };
}
export function cookieValue(header: string | null) {
  return (
    header?.match(/(?:^|,\s*)session=([^;]*)/)?.[0].replace(/^,\s*/, "") ?? null
  );
}
export function validateSignup(v: {
  fname: string;
  lname: string;
  storeName: string;
  phoneNumber: string;
  password: string;
}) {
  if (
    !v.fname.trim() ||
    v.fname.trim().length > 20 ||
    !v.lname.trim() ||
    v.lname.trim().length > 20 ||
    !v.storeName.trim() ||
    v.storeName.trim().length > 50
  )
    throw new Error("required");
  if (!/^\+[1-9]\d{6,13}$/.test(v.phoneNumber)) throw new Error("invalidPhone");
  if (
    v.password.length < 8 ||
    unescape(encodeURIComponent(v.password)).length > 72
  )
    throw new Error("invalidPassword");
}
