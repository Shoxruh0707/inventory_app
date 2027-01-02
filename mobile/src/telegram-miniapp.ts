export type Delivery = {
  method: "yandex" | "uzpost";
  address?: string;
  latitude: number;
  longitude: number;
  branchIndex?: string;
};
export type MiniAppSize = { size: string; quantity: number };
export type MiniAppVariant = { variantId: number; colour: string; material: string; price: number; sizes: MiniAppSize[] };
export type MiniAppProduct = { jobId: number; productId: number; artNo: string; name: string; type: string; images: string[]; variants: MiniAppVariant[] };
export type MiniAppItem = { id: number; sourceJobId: number; productId: number; variantId: number; artNo: string; name: string; colour: string; material: string; size: string; quantity: number; unitPrice: number };
export type MiniAppOffice = { index: string; latitude: number; longitude: number; name?: string; address?: string };
export type MiniAppDraft = { token: string; status: string; storeName: string; customerName: string; phoneNumber: string; activeJobId: number; delivery: Delivery | null; items: MiniAppItem[]; products: MiniAppProduct[] };

type TelegramBridge = {
  initData: string;
  initDataUnsafe?: { start_param?: string; user?: { language_code?: string } };
  ready?: () => void;
  expand?: () => void;
  requestContact?: (callback: (shared: boolean) => void) => void;
  colorScheme?: "light" | "dark";
  themeParams?: Record<string, string>;
  MainButton?: { hide?: () => void };
};
declare global { interface Window { Telegram?: { WebApp?: TelegramBridge }; L?: any; LMarkerClusterReady?: boolean } }

const API_ORIGIN = process.env.EXPO_PUBLIC_API_ORIGIN ?? "";
let scriptPromise: Promise<void> | null = null;
function ensureTelegramSdk() {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.Telegram?.WebApp) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-web-app.js?62";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Telegram SDK yuklanmadi. Internetni tekshiring."));
    document.head.appendChild(script);
  });
  return scriptPromise;
}
export async function initTelegramMiniApp(): Promise<{ initData: string; startParam: string; language: string }> {
  await ensureTelegramSdk();
  const app = typeof window === "undefined" ? undefined : window.Telegram?.WebApp;
  if (!app?.initData) throw new Error("Telegram ichidan kanal e’lonidagi Buyurtma berish tugmasi orqali oching.");
  app.ready?.();
  app.expand?.();
  app.MainButton?.hide?.();
  return { initData: app.initData, startParam: app.initDataUnsafe?.start_param || "", language: app.initDataUnsafe?.user?.language_code || "uz" };
}
async function request<T>(initData: string, path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    method,
    headers: { Accept: "application/json", "X-Telegram-Init-Data": initData, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "omit",
  });
  let payload: { success?: boolean; data?: T; message?: string; error?: string };
  try { payload = await response.json(); } catch { throw new Error("Server javobi noto‘g‘ri."); }
  if (!response.ok || payload.success !== true) throw new Error(payload.message || payload.error || `So‘rov bajarilmadi (${response.status}).`);
  return payload.data as T;
}
export const bootstrapOrder = (initData: string) => request<MiniAppDraft>(initData, "/api/telegram/miniapp/bootstrap", "POST", {});
export const getOrderDraft = (initData: string, token: string) => request<MiniAppDraft>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}`);
export const getOrderContactStatus = (initData: string, token: string) => request<{ contactReady: boolean; phoneNumber: string; customerName: string }>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}/contact`);
export const addOrderItem = (initData: string, token: string, item: { jobId: number; variantId: number; size: string }) => request<MiniAppDraft>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}/items`, "POST", item);
export const removeOrderItem = (initData: string, token: string, itemId: number) => request<MiniAppDraft>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}/items/${itemId}`, "DELETE");
export const requestOrderContact = (initData: string, token: string) => request<{ awaitingContact: boolean }>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}/contact`, "POST", {});
export const saveOrderDelivery = (initData: string, token: string, delivery: Delivery) => request<MiniAppDraft>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}/delivery`, "PUT", delivery);
export const getUzpostOffices = (initData: string) => request<MiniAppOffice[]>(initData, "/api/telegram/miniapp/uzpost/offices");
export const getUzpostOffice = (initData: string, index: string) => request<MiniAppOffice>(initData, `/api/telegram/miniapp/uzpost/offices/${encodeURIComponent(index)}`);
export const submitTelegramOrder = (initData: string, token: string) => request<{ id: number; total: number; status: "pending" }>(initData, `/api/telegram/miniapp/draft/${encodeURIComponent(token)}/submit`, "POST", {});
export function requestTelegramContact(): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const method = window.Telegram?.WebApp?.requestContact;
    if (!method) { reject(new Error("Telegram kontakt ulash imkonini bermadi. Bot bilan Telegram chatini ochib, qayta urinib ko‘ring.")); return; }
    try { method.call(window.Telegram?.WebApp, resolve); } catch { reject(new Error("Kontakt so‘rovini ochib bo‘lmadi.")); }
  });
}
