import test from "node:test";
import assert from "node:assert/strict";
import { ApiClient, ApiError, unwrapData } from "../src/api-core.ts";
function setup(handler: (url: string, init: any) => Promise<Response>) {
  let cookie: string | null = null;
  let expired = 0;
  const client = new ApiClient(
    "https://example.com",
    handler,
    {
      get: async () => cookie,
      set: async (v) => {
        cookie = v;
      },
    },
    () => {
      expired++;
    },
  );
  return { client, cookie: () => cookie, expired: () => expired };
}
test("persist login cookie, send on following request, accept empty signout", async () => {
  const s = setup(async (url, init) => {
    if (url.endsWith("/login"))
      return new Response("{}", {
        headers: { "set-cookie": "session=xyz; HttpOnly; Path=/" },
      });
    assert.equal(init.headers.Cookie, "session=xyz");
    return new Response(null, { status: 204 });
  });
  await s.client.request("/api/auth/login", "POST", {});
  assert.equal(s.cookie(), "session=xyz");
  await s.client.request("/api/auth/signout", "POST");
  assert.equal(s.cookie(), null);
});
test("login loads authoritative store permissions using the newly persisted session cookie", async () => {
  const payload = {
    user: { id: 7, fname: "QA", lname: "Owner", phoneNumber: "+998901234567", email: null, emailVerifiedAt: null, role: "admin" },
    store: { id: 1, storeName: "QA Store", storeRole: "owner", storeImage: null, description: null, telegramName: null, telegramLink: null, telegramId: null, instagram: null },
  };
  const permissions = {
    viewStore: true, viewInventory: true, sellProducts: true, viewLandingPrice: true,
    mutateInventory: true, viewAllSales: true, editStore: true, manageSellers: true,
    manageManagers: true, regenerateEntryCode: true,
  };
  const requests: string[] = [];
  const s = setup(async (url, init) => {
    requests.push(new URL(url).pathname);
    if (url.endsWith("/login")) {
      assert.equal(init.method, "POST");
      return Response.json(payload, { headers: { "set-cookie": "session=authenticated; HttpOnly; Path=/" } });
    }
    assert.equal(url, "https://example.com/api/auth/me");
    assert.equal(init.headers.Cookie, "session=authenticated");
    return Response.json({ ...payload, onboardingRequired: false, permissions });
  });
  const session = await s.client.login("owner@example.com", "test-password");
  assert.equal(session.permissions.mutateInventory, true);
  assert.equal(session.store?.id, 1);
  assert.deepEqual(requests, ["/api/auth/login", "/api/auth/me"]);
});
test("browser login uses the same-origin HTTP-only cookie without exposing it to JavaScript", async () => {
  const requests: { url: string; init: RequestInit }[] = [];
  let stored: string | null = null;
  const payload = {
    user: { id: 8, fname: "Web", lname: "Owner", phoneNumber: null, email: "web@example.com", emailVerifiedAt: "today", role: "admin" },
    store: { id: 1, storeName: "Web Store", storeRole: "owner", storeImage: null, description: null, telegramName: null, telegramLink: null, telegramId: null, instagram: null },
    onboardingRequired: false,
    permissions: { viewStore: true, viewInventory: true, sellProducts: true, viewLandingPrice: true, mutateInventory: true, viewAllSales: true, editStore: true, manageSellers: true, manageManagers: true, regenerateEntryCode: true },
  };
  const client = new ApiClient("", async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith("/login")) return new Response("{}", { headers: { "set-cookie": "session=browser-secret; HttpOnly; SameSite=Lax; Path=/" } });
    return Response.json(payload);
  }, { get: async () => stored, set: async value => { stored = value; } }, () => {}, true);
  const session = await client.login("web@example.com", "password");
  assert.equal(session.store?.storeName, "Web Store");
  assert.equal(stored, null);
  assert.deepEqual(requests.map(({ url }) => url), ["/api/auth/login", "/api/auth/me"]);
  for (const { init } of requests) {
    assert.equal(init.credentials, "include");
    assert.equal((init.headers as Record<string, string>).Cookie, undefined);
  }
});
test("preserves structured box confirmation and does not retry writes", async () => {
  let calls = 0;
  const s = setup(async () => {
    calls++;
    return new Response(JSON.stringify({ requiresBoxOpen: true }), {
      status: 409,
    });
  });
  await assert.rejects(
    s.client.request("/api/inventory/sold", "POST", {}),
    (e: ApiError) => e.status === 409 && e.payload.requiresBoxOpen === true,
  );
  assert.equal(calls, 1);
});
test("expired protected session clears stored session and notifies once", async () => {
  const s = setup(async () => new Response("{}", { status: 401 }));
  await assert.rejects(s.client.request("/api/products"));
  assert.equal(s.expired(), 1);
});
test("late response from an old session cannot expire a new login", async () => {
  let finish!: (r: Response) => void;
  const s = setup(async (url) =>
    url.endsWith("/login")
      ? new Response("{}", {
          headers: { "set-cookie": "session=new; HttpOnly" },
        })
      : new Promise<Response>((resolve) => {
          finish = resolve;
        }),
  );
  const old = s.client.request("/api/products");
  await new Promise((resolve) => setTimeout(resolve, 0));
  await s.client.request("/api/auth/login", "POST", {});
  finish(new Response("{}", { status: 401 }));
  await assert.rejects(old);
  assert.equal(s.cookie(), "session=new");
  assert.equal(s.expired(), 0);
});

test("unwrap accepts enveloped and direct API responses", () => {
  assert.deepEqual(unwrapData({ success: true, data: { id: 7 } }), { id: 7 });
  assert.deepEqual(unwrapData({ id: 8 }), { id: 8 });
});

test("public auth failures do not expire an unrelated stored session", async () => {
  const publicPaths = [
    "/api/auth/login",
    "/api/auth/signup/start",
    "/api/auth/signup/verify",
    "/api/auth/verification/resend",
    "/api/auth/password-reset/start",
    "/api/auth/password-reset/verify",
    "/api/auth/password-reset/complete",
  ];
  for (const path of publicPaths) {
    const s = setup(async () =>
      new Response(JSON.stringify({ error: "invalidCredentials" }), {
        status: 401,
      }),
    );
    await assert.rejects(s.client.request(path, "POST", {}), ApiError);
    assert.equal(s.expired(), 0, path);
  }
});

test("API client replaces and removes the persisted cookie", async () => {
  let call = 0;
  const s = setup(async () => {
    call++;
    return new Response(call === 1 ? "{}" : null, {
      status: call === 1 ? 200 : 204,
      headers: {
        "set-cookie":
          call === 1
            ? "session=replaced; HttpOnly; Path=/"
            : "session=; Max-Age=0; HttpOnly; Path=/",
      },
    });
  });
  await s.client.request("/api/auth/login", "POST", {});
  assert.equal(s.cookie(), "session=replaced");
  await s.client.request("/api/auth/signout", "POST");
  assert.equal(s.cookie(), null);
});

test("API client preserves malformed JSON and service status details", async () => {
  const malformed = setup(async () => new Response("not-json"));
  await assert.rejects(
    malformed.client.request("/api/products"),
    (error: ApiError) =>
      error.status === 200 && error.payload.error === "invalidResponse",
  );

  for (const status of [429, 503]) {
    const s = setup(async () =>
      new Response(JSON.stringify({ error: "temporarilyUnavailable", retryAfter: 60 }), {
        status,
      }),
    );
    await assert.rejects(
      s.client.request("/api/products"),
      (error: ApiError) =>
        error.status === status && error.payload.retryAfter === 60,
    );
  }
});

test("API client never retries an uncertain write", async () => {
  let calls = 0;
  const s = setup(async () => {
    calls++;
    throw new TypeError("network down");
  });
  await assert.rejects(
    s.client.request("/api/store", "POST", { storeName: "Test" }),
    (error: ApiError) =>
      error.status === 0 && error.payload.error === "uncertainWrite",
  );
  assert.equal(calls, 1);
});
