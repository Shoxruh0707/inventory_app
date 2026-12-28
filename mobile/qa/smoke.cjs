const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  await page.addInitScript(() => {
    const original = window.fetch;
    window.__requests = [];
    const product = {
      id: 17,
      variantId: 42,
      artNo: "SH-2026",
      name: "Klassik tufli",
      type: "Tufli",
      seasons: ["Autumn"],
      colour: "Black",
      material: "Leather",
      price: 250000,
      landingPrice: 150000,
      quantity: 3,
      inventory: Array.from({ length: 12 }, (_, index) => ({
        size: index + 33,
        quantity: index === 5 ? 3 : 0,
      })),
      boxStock: [{ id: 9, sizeRange: "38,39x2,40", quantity: 2 }],
      images: [],
      stockAdditions: [],
    };
    const permissions = {
      viewStore: true,
      viewInventory: true,
      sellProducts: true,
      viewLandingPrice: true,
      mutateInventory: true,
      viewAllSales: true,
      editStore: true,
      manageSellers: true,
      manageManagers: true,
      regenerateEntryCode: true,
    };
    const session = {
      user: {
        id: 1,
        fname: "QA",
        lname: "Owner",
        email: "qa@example.com",
        emailVerifiedAt: "2026-11-13 10:00:00",
        phoneNumber: "+998901234567",
        role: "seller",
      },
      store: {
        id: 1,
        storeRole: "owner",
        storeName: "QA Store",
        storeImage: null,
        description: null,
        telegramName: null,
        telegramLink: null,
        telegramId: null,
        instagram: null,
      },
      onboardingRequired: false,
      permissions,
    };
    const sellerSession = {
      ...session,
      user: { ...session.user, id: 2, role: "admin" },
      store: { ...session.store, storeRole: "seller" },
      permissions: {
        ...Object.fromEntries(Object.keys(permissions).map((key) => [key, false])),
        viewStore: true,
        viewInventory: true,
        sellProducts: true,
      },
    };
    const noStoreSession = {
      ...session,
      store: null,
      onboardingRequired: true,
      permissions: Object.fromEntries(
        Object.keys(permissions).map((key) => [key, false]),
      ),
    };
    let membershipActive = false;
    let loginSession = null;
    window.fetch = async (input, init = {}) => {
      const url = String(input);
      if (!url.startsWith("https://ombor.me/api")) return original(input, init);
      const parsed = new URL(url);
      const requestPath = parsed.pathname;
      const body = init.body ? JSON.parse(init.body) : null;
      window.__requests.push({
        path: requestPath,
        method: init.method ?? "GET",
        body,
      });
      let value;
      let status = 200;
      const headers = { "content-type": "application/json" };
      if (requestPath === "/api/auth/signup/start")
        value = {
          challengeId: "signup-challenge",
          expiresAt: new Date(Date.now() + 600000).toISOString(),
        };
      else if (requestPath === "/api/auth/signup/verify") {
        value = noStoreSession;
        headers["set-cookie"] = "session=qa-signup; HttpOnly; Path=/";
      } else if (requestPath === "/api/auth/verification/resend")
        value = {
          challengeId: "signup-challenge",
          expiresAt: new Date(Date.now() + 600000).toISOString(),
        };
      else if (requestPath === "/api/auth/password-reset/start")
        value = { accepted: true };
      else if (requestPath === "/api/auth/login") {
        loginSession = body.phoneNumber === "+998909999999" ? sellerSession : session;
        value = { user: loginSession.user, store: loginSession.store };
        headers["set-cookie"] = "session=qa-login; HttpOnly; Path=/";
      } else if (requestPath === "/api/auth/me")
        value = loginSession ?? (membershipActive ? session : noStoreSession);
      else if (
        requestPath === "/api/store/join-requests" &&
        (init.method ?? "GET") === "POST"
      ) {
        value = {
          success: true,
          data: { id: 22, storeId: 1, status: "pending" },
        };
        status = 201;
      } else if (requestPath === "/api/auth/store-invitations")
        value = {
          success: true,
          data: [
            {
              id: 7,
              role: "manager",
              storeId: 1,
              storeName: "QA Store",
              createdAt: "2026-11-13",
            },
          ],
        };
      else if (requestPath === "/api/auth/store-invitations/7/accept") {
        membershipActive = true;
        value = {
          success: true,
          data: { accepted: true, storeId: 1, store: session.store },
        };
      } else if (requestPath === "/api/store/members")
        value = {
          success: true,
          data: [
            { userId: 1, fname: "QA", lname: "Owner", phoneNumber: "+998901234567", email: "qa@example.com", role: "owner", joinedAt: "2026-11-13" },
            { userId: 2, fname: "QA", lname: "Seller", phoneNumber: "+998909999999", email: null, role: "seller", joinedAt: "2026-11-13" },
          ],
        };
      else if (requestPath === "/api/store/join-requests" && (init.method ?? "GET") === "GET")
        value = {
          success: true,
          data: [{ id: 31, userId: 3, fname: "New", lname: "Seller", phoneNumber: "+998907777777", requestedAt: "2026-11-13" }],
        };
      else if (requestPath === "/api/store/entry-code/regenerate")
        value = { success: true, data: { entryCode: "ABCDEF1234" } };
      else if (requestPath === "/api/products" && init.method === "POST") {
        status = 201;
        value = {
          success: true,
          data: { variants: body.variants.map((variant, index) => ({
            ...product, ...variant, id: 18, variantId: 43 + index, inventory: body.inventory,
          })) },
        };
      } else if (requestPath === "/api/products")
        value = { success: true, data: [product] };
      else if (requestPath === "/api/meta")
        value = {
          success: true,
          data: {
            types: ["Tufli"],
            seasons: ["Summer", "Autumn", "Winter", "Spring"],
            sizes: Array.from({ length: 12 }, (_, index) => String(index + 33)),
            colours: ["Black"],
            materials: ["Leather"],
          },
        };
      else if (requestPath === "/api/inventory/sold") {
        if (!body.open_box_if_needed) {
          value = { requiresBoxOpen: true, boxStock: product.boxStock[0] };
          status = 409;
        } else value = { success: true, remaining_quantity: 2 };
      } else if (requestPath === "/api/sold-products")
        value = {
          success: true,
          data: {
            date: parsed.searchParams.get("date"),
            viewer: { canViewLandingPrice: true },
            items: [
              {
                id: "box-1",
                saleType: "box",
                size: "38,39x2,40",
                quantity: 2,
                soldPrice: 800000,
                landingPrice: 300000,
                soldAt: "2026-10-14 12:00:00",
                isCancelled: false,
                artNo: "SH-2026",
                name: "Klassik tufli",
                colour: "Black",
                material: "Leather",
                soldBy: "QA Owner",
                imagePath:
                  "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
              },
            ],
          },
        };
      else if (requestPath === "/api/auth/signout") {
        loginSession = null;
        return new Response(null, { status: 204 });
      }
      else {
        status = 404;
        value = { message: `Unhandled test route ${requestPath}` };
      }
      return {
        status,
        ok: status >= 200 && status < 300,
        headers: { get: (name) => headers[name.toLowerCase()] ?? null },
        text: async () => JSON.stringify(value),
      };
    };
  });

  try {
    await page.goto("http://127.0.0.1:4173");
    await page.getByRole("button", { name: "ru", exact: true }).click();
    await page.getByRole("button", { name: "Войти", exact: true }).first().waitFor();
    await page.getByRole("button", { name: "Регистрация", exact: true }).click();
    await page
      .getByRole("button", { name: "Отправить код подтверждения", exact: true })
      .click();
    await page
      .getByText("Заполните все обязательные поля.", { exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Войти", exact: true }).first().click();
    await page.getByRole("button", { name: "uz", exact: true }).click();

    const out = path.resolve(__dirname, "../../artifacts");
    fs.mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, "login-uz.png"), fullPage: true });

    await page.getByRole("button", { name: "Ro‘yxatdan o‘tish", exact: true }).click();
    await page.getByLabel("Ism", { exact: true }).fill("QA");
    await page.getByLabel("Familiya", { exact: true }).fill("Owner");
    await page.getByLabel("Elektron pochta", { exact: true }).last().fill("qa@example.com");
    await page.getByLabel("Telefon raqami", { exact: true }).fill("+998901234567");
    await page.getByLabel("Parol", { exact: true }).fill("qa-password");
    await page.getByLabel("Parolni tasdiqlang", { exact: true }).fill("qa-password");
    await page
      .getByRole("button", { name: "Tasdiqlash kodini yuborish", exact: true })
      .click();
    const resend = page.getByRole("button", { name: /Kodni qayta yuborish/ });
    await resend.waitFor();
    assert.equal(await resend.isDisabled(), true);
    await page.getByLabel("6 xonali kod", { exact: true }).fill("123456");
    await page.getByRole("button", { name: "Tasdiqlash", exact: true }).click();
    await page.getByText("Do‘konni ulang", { exact: true }).waitFor();
    const signupRequest = (await page.evaluate(() => window.__requests)).find(
      (request) => request.path === "/api/auth/signup/start",
    );
    assert.deepEqual(Object.keys(signupRequest.body).sort(), [
      "email",
      "fname",
      "lname",
      "password",
      "passwordConfirmation",
      "phoneNumber",
    ].sort());
    assert.equal(signupRequest.body.storeName, undefined);
    assert.equal(await page.evaluate(() => localStorage.length), 0);

    await page.getByRole("button", { name: "Kod bilan qo‘shilish", exact: true }).click();
    await page.getByLabel("10 belgili do‘kon kodi", { exact: true }).fill("ABCDEF1234");
    await page.getByRole("button", { name: "Kirish so‘rovini yuborish", exact: true }).click();
    await page.getByText(/So‘rov yuborildi/).waitFor();
    await page.getByText(/Orqaga/).first().click();
    await page.getByRole("button", { name: "Takliflar", exact: true }).click();
    await page.getByText("QA Store", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Qabul qilish", exact: true }).click();
    await page.getByText("SH-2026", { exact: true }).waitFor();

    await page.getByText("Sozlamalar", { exact: true }).last().click();
    await page.getByRole("button", { name: "Jamoa a’zolari", exact: true }).click();
    await page.getByText("QA Seller", { exact: true }).waitFor();
    assert.equal(await page.getByText("ABCDEF1234", { exact: true }).count(), 0);
    await page.getByRole("button", { name: "Yangi kirish kodi yaratish", exact: true }).click();
    await page.getByText("ABCDEF1234", { exact: true }).waitFor();
    await page.getByText(/Orqaga/).first().click();
    await page.getByRole("button", { name: "Kirish so‘rovlari", exact: true }).click();
    await page.getByText("New Seller", { exact: true }).waitFor();
    await page.getByText(/Orqaga/).first().click();
    await page.getByRole("button", { name: "Chiqish", exact: true }).click();
    await page.getByText("Parolni unutdingizmi?", { exact: true }).waitFor();
    await page.getByText("Parolni unutdingizmi?", { exact: true }).click();
    await page.getByLabel("Elektron pochta", { exact: true }).last().fill("qa@example.com");
    await page
      .getByRole("button", { name: "Tasdiqlash kodini yuborish", exact: true })
      .click();
    await page
      .getByText("Agar hisob mavjud bo‘lsa, tasdiqlash kodi yuborildi.", {
        exact: true,
      })
      .waitFor();
    await page.getByRole("button", { name: "Kirishga qaytish", exact: true }).click();

    const phoneInput = page.getByLabel("Telefon raqami", { exact: true }).last();
    const passwordInput = page.getByLabel("Parol", { exact: true }).last();
    await phoneInput.fill("+998901234567");
    await phoneInput.press("Enter");
    assert.equal(
      await passwordInput.evaluate((element) => document.activeElement === element),
      true,
    );
    await passwordInput.fill("qa-password");
    await page.getByRole("button", { name: "Kirish", exact: true }).last().click();
    const productCard = page.getByRole("button", { name: /Klassik tufli/ });
    await productCard.waitFor();
    assert.match(await productCard.innerText(), /250\s?000/);
    await productCard.getByText("Artikul: SH-2026", { exact: true }).waitFor();
    assert.equal(await productCard.getByText(/2 Quti/i).count(), 0);
    await page.screenshot({ path: path.join(out, "inventory-uz.png"), fullPage: true });

    await page.getByRole("button", { name: /Mahsulot qo/ }).click();
    await page.getByLabel("Artikul", { exact: true }).fill("SH");
    await page.getByText("SH-2026 · Klassik tufli", { exact: true }).click();
    assert.equal(await page.getByLabel("Rang", { exact: true }).inputValue(), "Black");
    await page.getByRole("button", { name: "38 +", exact: true }).click();
    assert.equal(await page.getByLabel("38", { exact: true }).inputValue(), "1");
    await page.getByRole("button", { name: "Kamera", exact: true }).waitFor();
    await page.getByRole("button", { name: "Galereya", exact: true }).waitFor();
    const sharedMaterial = page.getByLabel("Barcha variantlar uchun bir xil material", { exact: true });
    await page.getByRole("button", { name: "+ Variant qo‘shish", exact: true }).click();
    await page.getByLabel("Rang", { exact: true }).nth(1).fill("Red");
    assert.equal(await page.getByLabel("Material", { exact: true }).count(), 1);
    await sharedMaterial.click();
    assert.equal(await page.getByLabel("Material", { exact: true }).nth(1).inputValue(), "Leather");
    await page.getByLabel("Material", { exact: true }).nth(1).fill("Zamsha");
    await page.getByRole("button", { name: "+ Variant qo‘shish", exact: true }).click();
    await page.getByRole("button", { name: "Variantni olib tashlash", exact: true }).last().click();
    assert.equal(await page.getByLabel("38", { exact: true }).inputValue(), "1");
    await page.getByRole("button", { name: "Saqlash", exact: true }).click();
    await page.waitForURL((url) => !url.pathname.endsWith("/form"));
    const savedProduct = await page.evaluate(() => window.__requests.find(
      (request) => request.path === "/api/products" && request.method === "POST",
    )?.body);
    assert.deepEqual(savedProduct.variants, [
      { colour: "Black", material: "Leather" },
      { colour: "Red", material: "Zamsha" },
    ]);
    assert.deepEqual(savedProduct.inventory.filter((row) => row.quantity > 0), [{ size: "38", quantity: 1 }]);
    await page.getByRole("button", { name: /Klassik tufli/ }).last().click();
    await page.getByRole("button", { name: "Sotish", exact: true }).click();
    await page.getByRole("button", { name: "38", exact: true }).click();
    await page.getByRole("button", { name: "Sotish", exact: true }).click();
    await page.getByText("Foyda:", { exact: false }).waitFor();
    const dateInput = page.getByLabel("Sanani tanlash");
    await dateInput.fill("");
    assert.notEqual(await dateInput.inputValue(), "");
    await page.getByText(/2 Quti.*QA Owner/).waitFor();
    await page
      .getByRole("button", { name: "Sotuvni bekor qilish", exact: true })
      .waitFor();
    const requests = await page.evaluate(() => window.__requests);
    const sales = requests.filter((request) => request.path === "/api/inventory/sold");
    assert.equal(sales.length, 2);
    assert.equal(sales[0].body.open_box_if_needed, false);
    assert.equal(sales[1].body.open_box_if_needed, true);
    assert.equal(sales[1].body.sold_price, 250000);
    await page.screenshot({ path: path.join(out, "sales-uz.png"), fullPage: true });

    await page.getByText("Sozlamalar", { exact: true }).last().click();
    await page.getByRole("button", { name: "Chiqish", exact: true }).click();
    await page.getByLabel("Telefon raqami", { exact: true }).last().fill("+998909999999");
    await page.getByLabel("Parol", { exact: true }).last().fill("qa-password");
    await page.getByRole("button", { name: "Kirish", exact: true }).last().click();
    await page.getByRole("button", { name: /Klassik tufli/ }).last().click();
    await page.waitForURL(/\/product\//);
    const visibleSensitiveControls = await page.evaluate(() =>
      Array.from(document.querySelectorAll("[role=button], div[dir=auto]"))
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => element.textContent ?? "")
        .filter((text) =>
          ["Tannarx:", "Tahrirlash", "Kirim qo‘shish"].some((label) =>
            text.includes(label),
          ),
        ).length,
    );
    assert.equal(visibleSensitiveControls, 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: web smoke covers OTP signup, onboarding, membership administration, reset initiation, inventory, product form, sale confirmation, and role-safe daily sales without runtime errors.",
    );
  } catch (error) {
    await page.screenshot({
      path: path.resolve(__dirname, "../../artifacts/ui-failure.png"),
      fullPage: true,
    });
    console.error(await page.locator("body").innerText());
    throw error;
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
