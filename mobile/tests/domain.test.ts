import test from "node:test";
import assert from "node:assert/strict";
import {
  can,
  canCorrectStock,
  canManage,
  totals,
  whole,
  saleBody,
  localDate,
  cookieValue,
  shiftLocalDate,
  productSuggestions,
  adjustQuantity,
  initials,
  selectDate,
  normalizeSearchTokens,
  roleTranslationKey,
  resendSeconds,
  secondsUntilExpiry,
  validateOtp,
  validatePasswordPair,
  validateVerifiedSignup,
  startupRoute,
  filterInventory,
  groupInventoryByArticle,
  sizeRows,
  availablePairSizes,
  availableBoxes,
  orderSalesNewest,
  assignableRoles,
  canChangeMemberRole,
  canRemoveMember,
} from "../src/domain.ts";

const noPermissions = {
  viewStore: false,
  viewInventory: false,
  sellProducts: false,
  viewLandingPrice: false,
  mutateInventory: false,
  viewAllSales: false,
  editStore: false,
  manageSellers: false,
  manageManagers: false,
  regenerateEntryCode: false,
};

test("stock corrections require owner or manager membership and inventory permission", () => {
  for (const storeRole of ["owner", "manager", "seller"] as const) {
    const session = { store: { storeRole }, permissions: { ...noPermissions, mutateInventory: true } } as any;
    assert.equal(canCorrectStock(session), storeRole !== "seller");
    assert.equal(canCorrectStock({ ...session, permissions: noPermissions }), false);
  }
  assert.equal(canCorrectStock(null), false);
});

test("an incomplete login response does not grant permissions or crash the app", () => {
  const session = { user: { role: "admin" }, store: { storeRole: "owner" } } as any;
  assert.equal(canManage(session), false);
  assert.equal(can(session, "sellProducts"), false);
  assert.equal(canCorrectStock(session), false);
});

test("startup routing keeps unaffiliated users out of store tabs", () => {
  assert.equal(startupRoute(null), "/auth");
  assert.equal(
    startupRoute({ store: null, onboardingRequired: true } as any),
    "/onboarding",
  );
  assert.equal(
    startupRoute({ store: null, onboardingRequired: false } as any),
    "/onboarding",
  );
  assert.equal(
    startupRoute({ store: { id: 4 }, onboardingRequired: false } as any),
    "/(tabs)",
  );
});

test("inventory tokens match in any order across attributes and sizes", () => {
  const products = [
    {
      variantId: 2,
      artNo: "AB-20",
      name: "Klassik tufli",
      type: "Loafer",
      colour: "Qóra",
      material: "Charm",
      inventory: [{ size: 38, quantity: 0 }],
    },
    {
      variantId: 1,
      artNo: "ZX-10",
      name: "Sport",
      type: "Sneaker",
      colour: "Oq",
      material: "Mesh",
      inventory: [{ size: 42, quantity: 3 }],
    },
  ] as any;
  assert.deepEqual(
    filterInventory(products, "  38 CHARM qora ").map((p) => p.variantId),
    [2],
  );
  assert.deepEqual(filterInventory(products, "loafer klassik").map((p) => p.variantId), [2]);
  assert.deepEqual(filterInventory(products, ""), products);
  assert.deepEqual(filterInventory(products, "shoe-not-found"), []);
});

test("groups article variants and keeps all variants when one matches search", () => {
  const products = [
    { artNo: "A-1", variantId: 1, colour: "Black", material: "Leather", inventory: [] },
    { artNo: "A-1", variantId: 2, colour: "Red", material: "Leather", inventory: [] },
    { artNo: "B-2", variantId: 3, colour: "White", material: "Mesh", inventory: [] },
  ] as any;
  assert.deepEqual(groupInventoryByArticle(products).map((group) => group.products.map((p) => p.variantId)), [[1, 2], [3]]);
  assert.deepEqual(groupInventoryByArticle(products, "red").map((group) => group.products.map((p) => p.variantId)), [[1, 2]]);
});

test("sizes 33 through 44 are always present and preserve quantities", () => {
  const rows = sizeRows({
    inventory: [
      { size: "33", quantity: 2 },
      { size: 38, quantity: 4 },
      { size: "44", quantity: 1 },
    ],
  } as any);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows[0], { size: "33", quantity: 2 });
  assert.deepEqual(rows[5], { size: "38", quantity: 4 });
  assert.deepEqual(rows[11], { size: "44", quantity: 1 });
  assert.deepEqual(rows[1], { size: "34", quantity: 0 });
});

test("sale selections expose only stock that can satisfy the quantity", () => {
  const product = {
    inventory: [
      { size: 38, quantity: 0 },
      { size: 39, quantity: 1 },
      { size: 40, quantity: 3 },
    ],
    boxStock: [
      { id: 7, sizeRange: "38,39", quantity: 0 },
      { id: 8, sizeRange: "40,41", quantity: 2 },
    ],
  } as any;
  assert.deepEqual(availablePairSizes(product, 2), ["40"]);
  assert.deepEqual(availableBoxes(product, 1).map((box) => box.id), [8]);
  assert.deepEqual(availableBoxes(product, 3), []);
});

test("sales are ordered newest first with stable ID tie breaking", () => {
  const sales = [
    { id: "2", soldAt: "2026-11-13 10:00:00" },
    { id: "1", soldAt: "2026-11-13 11:00:00" },
    { id: "3", soldAt: "2026-11-13 11:00:00" },
  ] as any;
  assert.deepEqual(orderSalesNewest(sales).map((sale) => sale.id), ["3", "1", "2"]);
  assert.deepEqual(sales.map((sale: { id: string }) => sale.id), ["2", "1", "3"]);
});

test("member hierarchy keeps owner immutable and managers limited to sellers", () => {
  const owner = {
    permissions: { ...noPermissions, manageSellers: true, manageManagers: true },
  } as any;
  const manager = {
    permissions: { ...noPermissions, manageSellers: true, manageManagers: false },
  } as any;
  assert.deepEqual(assignableRoles(owner), ["manager", "seller"]);
  assert.deepEqual(assignableRoles(manager), ["seller"]);
  assert.equal(canChangeMemberRole(owner, "manager"), true);
  assert.equal(canChangeMemberRole(manager, "seller"), false);
  assert.equal(canRemoveMember(manager, "seller"), true);
  assert.equal(canRemoveMember(manager, "manager"), false);
  assert.equal(canRemoveMember(owner, "owner"), false);
});

test("runtime permissions ignore the global user role", () => {
  const sellerSession = {
    user: {
      id: 7,
      fname: "Test",
      lname: "Seller",
      email: "seller@example.com",
      emailVerifiedAt: "2026-11-13 10:00:00",
      phoneNumber: "+998901234567",
      role: "admin",
    },
    store: {
      id: 2,
      storeName: "Test store",
      storeRole: "seller",
      storeImage: null,
      description: null,
      telegramName: null,
      telegramLink: null,
      telegramId: null,
      instagram: null,
    },
    onboardingRequired: false,
    permissions: {
      ...noPermissions,
      viewStore: true,
      viewInventory: true,
      sellProducts: true,
    },
  } as const;

  assert.equal(can(sellerSession, "viewInventory"), true);
  assert.equal(can(sellerSession, "sellProducts"), true);
  assert.equal(can(sellerSession, "viewLandingPrice"), false);
  assert.equal(can(sellerSession, "mutateInventory"), false);
});

test("runtime permissions match owner manager and seller capabilities", () => {
  const permissions = (role: "owner" | "manager" | "seller") => ({
    ...noPermissions,
    viewStore: true,
    viewInventory: true,
    sellProducts: true,
    ...(role !== "seller"
      ? {
          viewLandingPrice: true,
          mutateInventory: true,
          viewAllSales: true,
          manageSellers: true,
        }
      : {}),
    ...(role === "owner"
      ? { editStore: true, manageManagers: true, regenerateEntryCode: true }
      : {}),
  });
  const session = (role: "owner" | "manager" | "seller") =>
    ({ permissions: permissions(role) }) as any;

  assert.equal(can(session("owner"), "manageManagers"), true);
  assert.equal(can(session("manager"), "manageManagers"), false);
  assert.equal(can(session("manager"), "manageSellers"), true);
  assert.equal(can(session("seller"), "viewAllSales"), false);
});

test("search normalization folds case accents and repeated whitespace", () => {
  assert.deepEqual(normalizeSearchTokens("  QÓRA   Charm  38  "), [
    "qora",
    "charm",
    "38",
  ]);
  assert.deepEqual(normalizeSearchTokens("   "), []);
});

test("store roles keep manager and seller identities in the interface", () => {
  assert.equal(roleTranslationKey("owner"), "owner");
  assert.equal(roleTranslationKey("manager"), "manager");
  assert.equal(roleTranslationKey("seller"), "seller");
});

test("verified signup validates canonical identifiers and confirmation", () => {
  const valid = {
    fname: "Madina",
    lname: "Karimova",
    email: "madina@example.com",
    phoneNumber: "+998901234567",
    password: "strong-password",
    passwordConfirmation: "strong-password",
  };
  assert.doesNotThrow(() => validateVerifiedSignup(valid));
  assert.throws(
    () => validateVerifiedSignup({ ...valid, email: "not-an-email" }),
    /invalidEmail/,
  );
  assert.throws(
    () => validateVerifiedSignup({ ...valid, phoneNumber: "90 123 45 67" }),
    /invalidPhone/,
  );
  assert.throws(
    () =>
      validateVerifiedSignup({
        ...valid,
        passwordConfirmation: "different-password",
      }),
    /passwordMismatch/,
  );
});

test("OTP and password reset helpers enforce exact safe input", () => {
  assert.doesNotThrow(() => validateOtp("123456"));
  for (const code of ["12345", "1234567", "12 456", "abcdef"])
    assert.throws(() => validateOtp(code), /invalidCode/);
  assert.doesNotThrow(() =>
    validatePasswordPair("new-password", "new-password"),
  );
  assert.throws(
    () => validatePasswordPair("new-password", "different"),
    /passwordMismatch/,
  );
});

test("OTP countdown exposes resend at sixty seconds and challenge expiry", () => {
  assert.equal(resendSeconds(10_000, 10_000), 60);
  assert.equal(resendSeconds(10_000, 69_001), 1);
  assert.equal(resendSeconds(10_000, 70_000), 0);
  assert.equal(
    secondsUntilExpiry("2026-11-13T12:10:00.000Z", Date.parse("2026-11-13T12:09:01.000Z")),
    59,
  );
  assert.equal(
    secondsUntilExpiry("2026-11-13T12:10:00.000Z", Date.parse("2026-11-13T12:10:01.000Z")),
    0,
  );
});

test("effective membership permissions decide management access", () => {
  assert.equal(
    canManage({
      permissions: { ...noPermissions, mutateInventory: true },
    } as any),
    true,
  );
  assert.equal(
    canManage({
      permissions: noPermissions,
    } as any),
    false,
  );
  assert.equal(canManage(null), false);
});
test("box revenue and landed cost are already totals, cancellations excluded", () => {
  assert.deepEqual(
    totals([
      { saleType: "box", quantity: 2, soldPrice: 800000, landingPrice: 600000 },
      {
        saleType: "pair",
        quantity: 1,
        soldPrice: 200000,
        landingPrice: 100000,
      },
      {
        saleType: "pair",
        quantity: 1,
        soldPrice: 999999,
        landingPrice: 0,
        isCancelled: true,
      },
    ] as any),
    { revenue: 1000000, profit: 300000, count: 3 },
  );
  assert.equal(
    totals([{ soldPrice: 20, landingPrice: null, quantity: 1 }] as any).profit,
    null,
  );
});
test("reject ambiguous decimals, negative amounts and fractional quantities", () => {
  assert.equal(whole("250 000"), 250000);
  for (const value of ["1.5", "-2", "", "1e3"])
    assert.throws(() => whole(value));
});
test("pair and box payloads select exact variant and box without price multiplication", () => {
  const p = { artNo: "A", colour: "Black", material: "Leather" } as any;
  assert.deepEqual(saleBody(p, "pair", "38", 1, 200000), {
    sale_type: "pair",
    art_no: "A",
    colour_name: "Black",
    material_type: "Leather",
    size: "38",
    quantity: 1,
    sold_price: 200000,
    open_box_if_needed: false,
    price_unit: "units",
  });
  assert.equal(saleBody(p, "box", "7", 2, 800000, 200000).box_stock_id, 7);
});
test("local calendar date and cookie extraction preserve API semantics", () => {
  assert.equal(localDate(new Date(2026, 9, 5, 23)), "2026-10-05");
  assert.equal(
    cookieValue("session=abc.def; Path=/; HttpOnly"),
    "session=abc.def",
  );
  assert.equal(cookieValue("other=x; Path=/"), null);
});

test("interaction helpers shift local dates across boundaries", () => {
  assert.equal(shiftLocalDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftLocalDate("2026-03-01", -1), "2026-02-28");
});

test("interaction helpers rank and deduplicate product suggestions", () => {
  const products = [
    { variantId: 3, artNo: "ZX-20", name: "Runner", colour: "Blue", material: "Mesh" },
    { variantId: 1, artNo: "AB-10", name: "Classic", colour: "Black", material: "Leather" },
    { variantId: 2, artNo: "CAB-11", name: "Boot", colour: "Brown", material: "Leather" },
    { variantId: 1, artNo: "AB-10", name: "Duplicate", colour: "Black", material: "Leather" },
  ] as any;
  assert.deepEqual(
    productSuggestions(products, "  ab ", 2).map((p) => p.variantId),
    [1, 2],
  );
  assert.deepEqual(
    productSuggestions(products, "leather").map((p) => p.variantId),
    [1, 2],
  );
  assert.deepEqual(productSuggestions(products, "   "), []);
});

test("interaction helpers clamp quantities and recover invalid direct input", () => {
  assert.equal(adjustQuantity("0", -1), "0");
  assert.equal(adjustQuantity("2", 1), "3");
  assert.equal(adjustQuantity("not-a-number", 1), "1");
  assert.equal(adjustQuantity("not-a-number", -1), "0");
});

test("interaction helpers create trimmed Unicode-safe initials", () => {
  assert.equal(initials("  Élodie ", " Özil  "), "ÉÖ");
  assert.equal(initials("Madina", ""), "M");
});

test("date selection keeps the current day when a web picker emits an empty value", () => {
  assert.equal(selectDate("", "2026-10-17"), "2026-10-17");
  assert.equal(selectDate("2026-10-18", "2026-10-17"), "2026-10-18");
});
