import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as SecureStore from "expo-secure-store";
import { fetch as nativeFetch } from "expo/fetch";
import { Platform } from "react-native";
import { ApiClient, ApiError } from "./api-core";
import { canManage } from "./domain";
import { translate, money, type Language } from "./i18n";
import type { Session, Product, Meta } from "./models";
export const ORIGIN = Platform.OS === "web"
  ? (process.env.EXPO_PUBLIC_API_ORIGIN ?? "")
  : (process.env.EXPO_PUBLIC_API_ORIGIN ?? "https://ombor.me");
const apiFetch = Platform.OS === "web"
  ? globalThis.fetch.bind(globalThis)
  : nativeFetch;
// Web uses the browser's HTTP-only session cookie. Installed apps use OS secure storage.
const memory = new Map<string, string>();
const storage = {
  get: async (k: string) => {
    if (Platform.OS !== "web") return SecureStore.getItemAsync(k);
    if (k === "ombor-session") return null; // Safari keeps the HTTP-only session cookie.
    try { return globalThis.localStorage?.getItem(k) ?? memory.get(k) ?? null; }
    catch { return memory.get(k) ?? null; }
  },
  set: async (k: string, v: string | null) => {
    if (Platform.OS === "web") {
      if (k === "ombor-session") return; // Never copy the session cookie into JavaScript storage.
      if (v === null) memory.delete(k);
      else memory.set(k, v);
      try {
        if (v === null) globalThis.localStorage?.removeItem(k);
        else globalThis.localStorage?.setItem(k, v);
      } catch { /* The UI still works when browser storage is restricted. */ }
      return;
    }
    if (v === null) await SecureStore.deleteItemAsync(k);
    else
      await SecureStore.setItemAsync(k, v, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
  },
};
function useAppState() {
  const [language, setLang] = useState<Language>("uz");
  const [session, updateSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [revision, setRevision] = useState(0);
  const sessionVersion = useRef(0);
  const refreshVersion = useRef(0);
  const setSession = (next: Session | null) => {
    sessionVersion.current++;
    setProducts([]);
    setMeta(null);
    updateSession(next);
  };
  const clearSession = () => {
    setSession(null);
    setProducts([]);
    setMeta(null);
    setRevision((r) => r + 1);
  };
  // ApiClient stores this callback; it only invokes it after an asynchronous 401 response.
  const api = useMemo(
    () =>
      new ApiClient(
        ORIGIN,
        apiFetch as unknown as typeof fetch,
        {
          get: () => storage.get("ombor-session"),
          set: (v) => storage.set("ombor-session", v),
        },
        // eslint-disable-next-line react-hooks/refs -- stored callback, never invoked by the constructor
        clearSession,
        Platform.OS === "web",
      ),
    [],
  );
  const t = (key: string) => translate(language, key);
  const errorText = (error: unknown) =>
    error instanceof ApiError
      ? error.status === 401
        ? t("emailOrPasswordInvalid")
        : error.status === 403
          ? t("forbidden")
          : t(error.message)
      : error instanceof Error
        ? t(error.message)
        : t("error");
  const refreshSession = async () => {
    const next = await api.request<Session>("/api/auth/me");
    setSession(next);
    return next;
  };
  const restore = async () => {
    try {
      const lang = await storage.get("ombor-language");
      setBootError("");
      if (lang === "ru" || lang === "uz") setLang(lang);
      if (Platform.OS === "web" || await storage.get("ombor-session")) await refreshSession();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401))
        setBootError(errorText(e));
    } finally {
      setReady(true);
    }
  };
  useEffect(() => {
    let active = true;
    if (Platform.OS === "web" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/service-worker.js").catch(() => undefined);
    }
    void storage
      .get("ombor-language")
      .then(async (lang) => {
        if (!active) return;
        if (lang === "ru" || lang === "uz") setLang(lang);
        if (Platform.OS === "web" || await storage.get("ombor-session")) {
          const restored = await api.request<Session>("/api/auth/me");
          if (active) setSession(restored);
        }
      })
      .catch((e) => {
        if (active && !(e instanceof ApiError && e.status === 401))
          setBootError(errorText(e));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const setLanguage = async (lang: Language) => {
    setLang(lang);
    await storage.set("ombor-language", lang);
  };
  const refresh = async () => {
    if (!session?.store) {
      setProducts([]);
      setMeta(null);
      return;
    }
    const version = sessionVersion.current;
    const requestVersion = ++refreshVersion.current;
    const [p, m] = await Promise.all([
      api.request<{ data: Product[] }>("/api/products"),
      api.request<{ data: Meta }>("/api/meta"),
    ]);
    if (version !== sessionVersion.current || requestVersion !== refreshVersion.current) return;
    setProducts(p.data);
    setMeta(m.data);
  };
  const changed = () => setRevision((r) => r + 1);
  const signout = async () => {
    await api.request("/api/auth/signout", "POST");
    clearSession();
  };
  return {
    language,
    setLanguage,
    t,
    money: (v: number | string | null) => money(v, language),
    session,
    setSession,
    refreshSession,
    clearSession,
    ready,
    bootError,
    restore,
    api,
    products,
    meta,
    refresh,
    revision,
    changed,
    signout,
    manager: canManage(session),
    errorText,
  };
}
const Context = createContext<ReturnType<typeof useAppState> | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  return <Context.Provider value={useAppState()}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing AppProvider");
  return value;
}
