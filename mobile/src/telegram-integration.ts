import { unwrapData, type ApiClient } from "./api-core.ts";

export type TelegramConnection = {
  chatId: string;
  username: string | null;
  title: string;
  autoPublish: boolean;
  connectedAt: string | null;
};

export type TelegramIntegration = {
  configured: boolean;
  botUsername: string | null;
  connection: TelegramConnection | null;
  verification: {
    status: "pending" | "failed";
    expiresAt: string;
    error: string | null;
  } | null;
};

export type TelegramVerificationLink = { verificationUrl: string; expiresAt: string };

export type TelegramJob = {
  id: number;
  productId: number | null;
  productName: string;
  imagePath: string | null;
  platform: "telegram";
  status: "pending" | "processing" | "published" | "failed";
  createdAt: string;
  publishedAt: string | null;
  errorMessage: string | null;
  retryCount: number;
  uncertain: boolean;
  editStatus?: "pending" | "processing" | "synced" | "warning" | "failed" | null;
  editError?: string | null;
  editedAt?: string | null;
  editRetryCount?: number;
};

type Response<T> = T | { success: true; data: T };
const path = "/api/integrations/telegram";

export async function getTelegramStatus(api: ApiClient) {
  return unwrapData(await api.request<Response<TelegramIntegration>>(path));
}

export async function getTelegramJobs(api: ApiClient) {
  return unwrapData(await api.request<Response<{ items: TelegramJob[] }>>(`${path}/jobs`)).items;
}

export async function connectTelegram(api: ApiClient, input: string) {
  const username = input.trim().replace(/^@/, "");
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(username)) throw new Error("telegramInvalidChannel");
  return unwrapData(await api.request<Response<TelegramVerificationLink>>(`${path}/connect`, "POST", {
    channel: `@${username}`,
  }));
}

export async function setTelegramAutoPublish(api: ApiClient, autoPublish: boolean) {
  await api.request(path, "PATCH", { autoPublish });
}

export async function disconnectTelegram(api: ApiClient) {
  await api.request(path, "DELETE");
}

export async function retryTelegramJob(api: ApiClient, job: TelegramJob, confirmNotPublished = false) {
  if (job.status !== "failed" || (job.uncertain && !confirmNotPublished)) return;
  await api.request(`${path}/jobs/${job.id}/retry`, "POST", job.uncertain ? { confirmNotPublished: true } : {});
}

export async function retryTelegramJobEdit(api: ApiClient, job: TelegramJob) {
  if (job.editStatus !== "failed") return;
  await api.request(`${path}/jobs/${job.id}/retry-edit`, "POST", {});
}
