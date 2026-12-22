import test from "node:test";
import assert from "node:assert/strict";
import { ApiClient } from "../src/api-core.ts";
import {
  connectTelegram, disconnectTelegram, getTelegramJobs, getTelegramStatus,
  retryTelegramJob, retryTelegramJobEdit, setTelegramAutoPublish, type TelegramJob,
} from "../src/telegram-integration.ts";

const path = "/api/integrations/telegram";
const job: TelegramJob = {
  id: 7, productId: null, productName: "Test product", imagePath: null,
  platform: "telegram", status: "failed", createdAt: "2026-12-21T09:00:00Z",
  publishedAt: null, errorMessage: "Timeout", retryCount: 0, uncertain: true,
};

function setup(responses: unknown[] = []) {
  const requests: { path: string; method: string | undefined; body: unknown }[] = [];
  const api = new ApiClient("https://example.com", async (url, init) => {
    requests.push({ path: new URL(url).pathname, method: init.method,
      body: init.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify({ success: true, data: responses.shift() ?? {} }));
  }, { get: async () => null, set: async () => {} }, () => {});
  return { api, requests };
}

test("Telegram settings unwrap API envelopes and send channel and auto-publish changes", async () => {
  const status = { configured: false, botUsername: null, connection: null, verification: null };
  const link = { verificationUrl: "https://example.com/verification", expiresAt: "2026-12-21T09:05:00Z" };
  const { api, requests } = setup([status, { items: [job] }, link]);
  assert.deepEqual(await getTelegramStatus(api), status);
  assert.deepEqual(await getTelegramJobs(api), [job]);
  await assert.rejects(connectTelegram(api, "https://example.com/channel"), /telegramInvalidChannel/);
  assert.deepEqual(await connectTelegram(api, " @public_channel "), link);
  await setTelegramAutoPublish(api, true);
  await disconnectTelegram(api);
  assert.deepEqual(requests, [
    { path, method: "GET", body: undefined },
    { path: `${path}/jobs`, method: "GET", body: undefined },
    { path: `${path}/connect`, method: "POST", body: { channel: "@public_channel" } },
    { path, method: "PATCH", body: { autoPublish: true } },
    { path, method: "DELETE", body: undefined },
  ]);
});

test("publication retry requires a failed job and explicit confirmation of uncertain delivery", async () => {
  const { api, requests } = setup();
  for (const status of ["pending", "processing", "published"] as const) {
    await retryTelegramJob(api, { ...job, status }, true);
    await retryTelegramJob(api, { ...job, status, uncertain: false });
  }
  await retryTelegramJob(api, job);
  assert.deepEqual(requests, []);
  await retryTelegramJob(api, job, true);
  await retryTelegramJob(api, { ...job, uncertain: false });
  assert.deepEqual(requests, [
    { path: `${path}/jobs/7/retry`, method: "POST", body: { confirmNotPublished: true } },
    { path: `${path}/jobs/7/retry`, method: "POST", body: {} },
  ]);
});

test("Telegram history accepts legacy jobs and all edit statuses with their metadata", async () => {
  const published: TelegramJob = {
    ...job, status: "published", publishedAt: "2026-12-21T09:01:00Z", errorMessage: null, uncertain: false,
  };
  const statuses = [null, "pending", "processing", "synced", "warning", "failed"] as const;
  const items = [published, ...statuses.map((editStatus, index): TelegramJob => ({
    ...published, id: index + 8, editStatus,
    editError: editStatus === "warning" || editStatus === "failed" ? "Edit detail" : null,
    editedAt: editStatus === "synced" || editStatus === "warning" ? "2026-12-21T09:02:00Z" : null,
    editRetryCount: 0,
  }))];
  const { api } = setup([{ items }]);
  assert.deepEqual(await getTelegramJobs(api), items);
});

test("edit retry only retries failed edits in place without publication confirmation", async () => {
  const { api, requests } = setup();
  const published: TelegramJob = { ...job, status: "published" };
  for (const editStatus of [undefined, null, "pending", "processing", "synced", "warning"] as const) {
    await retryTelegramJobEdit(api, { ...published, editStatus });
  }
  assert.deepEqual(requests, []);
  await retryTelegramJobEdit(api, { ...published, editStatus: "failed" });
  assert.deepEqual(requests, [
    { path: `${path}/jobs/7/retry-edit`, method: "POST", body: {} },
  ]);
});
