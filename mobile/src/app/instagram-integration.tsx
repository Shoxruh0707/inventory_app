import { useCallback, useRef, useState } from "react";
import { AppState, Linking, Pressable, ScrollView, Switch, Text, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Redirect, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../state";
import { unwrapData } from "../api-core";
import { groupInventoryByArticle } from "../domain";
import type { Product } from "../models";
import { Button, Card, colors, confirm, ErrorBox, Field, Loading, Page, Photo, styles, Txt } from "../ui";

type Account = { id: number; username: string; accountType: string | null; status: "connected" | "expired" | "disconnected"; connectedAt: string; expiresAt: string | null; autoPublish: boolean };
type Status = { configured: boolean; accounts: Account[]; authorization: { status: string; expiresAt: string; error: string | null } | null };
type Draft = { productName: string; caption: string; photos: string[]; maxPhotos: number; requestKey: string };
type Job = { id: number; accountId: number; username: string; productName: string; imagePath: string | null; status: "pending" | "processing" | "published" | "failed" | "cancelled"; scheduledAt: string; publishedAt: string | null; permalink: string | null; errorMessage: string | null; uncertain: boolean };
type Response<T> = T | { success: true; data: T };
const path = "/api/integrations/instagram";
const labels = { pending: "telegramJobPending", processing: "telegramJobProcessing", published: "telegramJobPublished", failed: "telegramJobFailed", cancelled: "cancelled" } as const;
const accountLabels = { connected: "instagramConnected", expired: "instagramExpired", disconnected: "instagramDisconnected" } as const;

export default function InstagramRoute() {
  const a = useApp();
  if (!a.ready) return <Loading />;
  if (!a.session) return <Redirect href="/auth" />;
  if (a.session.store?.storeRole !== "owner") return <Page title="Instagram" back><ErrorBox message={a.t("instagramOwnerOnly")} /></Page>;
  return <InstagramSettings key={`${a.session.user.id}:${a.session.store.id}`} />;
}

function InstagramSettings() {
  const { api, t, errorText, language } = useApp();
  const [status, setStatus] = useState<Status | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [productId, setProductId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [choosing, setChoosing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [caption, setCaption] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [preview, setPreview] = useState(false);
  const [scheduled, setScheduled] = useState(false);
  const [date, setDate] = useState(() => new Date(Date.now() + 3600000));
  const [picker, setPicker] = useState<"date" | "time" | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const run = useCallback(async (work: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true); setError(null);
    try { await work(); } catch (e) { setError(e); }
    finally { running.current = false; setBusy(false); }
  }, []);
  const load = useCallback(async () => {
    const [statusResponse, jobsResponse] = await Promise.all([
      api.request<Response<Status>>(path), api.request<Response<{ items: Job[] }>>(`${path}/jobs`),
    ]);
    setStatus(unwrapData(statusResponse));
    setJobs(unwrapData(jobsResponse).items);
  }, [api]);
  const refresh = useCallback(() => run(load), [run, load]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const sub = AppState.addEventListener("change", state => { if (state === "active") void refresh(); });
    return () => sub.remove();
  }, [refresh]));

  const connected = status?.accounts.filter(account => account.status === "connected") ?? [];
  const selectedAccount = connected.find(account => account.id === accountId) ?? connected[0];
  const formatDate = (value: string | Date) => new Date(value).toLocaleString(language === "ru" ? "ru-RU" : "uz-UZ");

  function connect(account?: Account) {
    void run(async () => {
      const response = unwrapData(await api.request<Response<{ authorizationUrl: string }>>(`${path}/connect`, "POST", account ? { accountId: account.id } : {}));
      const url = new URL(response.authorizationUrl);
      const legacyInstagramLogin = url.origin === "https://www.instagram.com" && url.pathname === "/oauth/authorize";
      const unifiedLogin = url.origin === "https://www.facebook.com" && url.pathname === "/dialog/oauth" && url.searchParams.has("config_id");
      if (!legacyInstagramLogin && !unifiedLogin) throw new Error("instagramInvalidLink");
      await load();
      await Linking.openURL(url.href);
    });
  }
  async function disconnect(account: Account) {
    if (!await confirm(t("instagramDisconnect"), t("instagramDisconnectConfirm"), t("confirm"), t("cancel"))) return;
    await run(async () => { await api.request(`${path}/accounts/${account.id}`, "DELETE"); await load(); });
  }
  function chooseProduct() {
    void run(async () => {
      setProducts(unwrapData(await api.request<Response<Product[]>>("/api/products")));
      setQuery(""); setChoosing(true); setPreview(false);
    });
  }
  function selectProduct(product: Product) {
    void run(async () => {
      const value = unwrapData(await api.request<Response<Draft>>(`${path}/draft/${product.id}`));
      setProductId(product.id); setDraft(value); setCaption(value.caption); setPhotos(value.photos.slice(0, value.maxPhotos));
      setChoosing(false); setPreview(false);
    });
  }
  function togglePhoto(photo: string) {
    setPhotos(current => current.includes(photo) ? current.filter(value => value !== photo) : current.length < (draft?.maxPhotos ?? 0) ? [...current, photo] : current);
  }
  function submit() {
    if (!draft || !selectedAccount || !productId || !photos.length) return;
    void run(async () => {
      await api.request(`${path}/jobs`, "POST", { accountId: selectedAccount.id, productId, requestKey: draft.requestKey,
        caption, photos, scheduledAt: scheduled ? date.toISOString() : null });
      setDraft(null); setProductId(null); setPreview(false); setScheduled(false);
      await load();
    });
  }
  async function retry(job: Job) {
    if (job.uncertain && !await confirm(t("telegramRetry"), t("instagramRetryConfirm"), t("telegramConfirmAbsent"), t("cancel"))) return;
    await run(async () => { await api.request(`${path}/jobs/${job.id}/retry`, "POST", { confirmNotPublished: job.uncertain }); await load(); });
  }
  async function cancelPost(job: Job) {
    if (!await confirm(t("instagramCancelPost"), t("confirmAction"), t("confirm"), t("cancel"))) return;
    await run(async () => { await api.request(`${path}/jobs/${job.id}/cancel`, "POST"); await load(); });
  }

  return <Page title="Instagram" back>
    {error != null && <ErrorBox message={errorText(error)} />}
    {!status && !error && <Loading />}
    {status && <>
      {!status.configured && <Card><Txt muted>{t("instagramNotConfigured")}</Txt></Card>}
      {status.accounts.map(account => <Card key={account.id}>
        <View style={styles.row}>
          <Ionicons name="logo-instagram" size={32} color={colors.green} />
          <View style={{ flex: 1 }}><Text style={styles.h2}>@{account.username}</Text><Txt muted>{t(accountLabels[account.status])}</Txt></View>
          {account.status === "connected" && <Ionicons name="checkmark-circle" size={24} color={colors.green} />}
        </View>
        <Txt muted>{t("telegramConnectedAt")} · {formatDate(account.connectedAt)}</Txt>
        {account.expiresAt && <Txt muted>{t("telegramExpiresAt")} · {formatDate(account.expiresAt)}</Txt>}
        {account.status === "connected" ? <>
          <View style={styles.row}><Text style={[styles.text, { flex: 1 }]}>{t("telegramAutoPublish")}</Text>
            <Switch value={account.autoPublish} disabled={busy || !status.configured} onValueChange={value => void run(async () => {
              await api.request(`${path}/accounts/${account.id}`, "PATCH", { autoPublish: value }); await load();
            })} /></View>
          <Button title={t("instagramDisconnect")} tone="secondary" disabled={busy} onPress={() => void disconnect(account)} />
        </> : <Button title={t("instagramReconnect")} disabled={busy || !status.configured} onPress={() => connect(account)} />}
      </Card>)}
      {status.authorization && ["pending", "processing"].includes(status.authorization.status) && <Card><Txt muted>{t("instagramAuthorizationPending")}</Txt></Card>}
      {status.authorization?.error && <ErrorBox message={t(status.authorization.error)} />}
      <Button title={t(status.accounts.length ? "instagramConnectAnother" : "instagramConnect")} disabled={busy || !status.configured} onPress={() => connect()} />
      <Button title={t("refresh")} tone="secondary" disabled={busy} onPress={() => void refresh()} />
    </>}

    {status?.configured && selectedAccount && <Card>
      <Text style={styles.h2}>{t("instagramNewPost")}</Text>
      {connected.length > 1 && <View style={styles.wrap}>{connected.map(account => <Pressable key={account.id} onPress={() => { setAccountId(account.id); setPreview(false); }}
        accessibilityRole="button" accessibilityState={{ selected: selectedAccount.id === account.id }} style={[styles.input, { borderColor: selectedAccount.id === account.id ? colors.green : colors.line }]}>
        <Txt>@{account.username}</Txt></Pressable>)}</View>}
      <Button title={draft?.productName || t("instagramChooseProduct")} tone="secondary" disabled={busy} onPress={chooseProduct} />
      {choosing && <>
        <Field label={t("instagramChooseProduct")} value={query} onChangeText={setQuery} />
        {groupInventoryByArticle(products, query).map(group => {
          const product = group.products[0];
          return <Pressable key={group.artNo} accessibilityRole="button" disabled={busy} onPress={() => selectProduct(product)} style={[styles.row, { minHeight: 56 }]}>
            <Photo path={product.images[0]?.path} size={50} /><View style={{ flex: 1 }}><Txt>{product.name}</Txt><Txt muted>{product.artNo}</Txt></View>
            <Ionicons name="chevron-forward" color={colors.muted} size={20} />
          </Pressable>;
        })}
      </>}
      {draft && !choosing && <>
        {!preview ? <>
          <Text style={styles.h2}>{t("instagramChoosePhotos")} · {photos.length}/{draft.maxPhotos}</Text>
          {draft.photos.length === 0 && <Txt muted>{t("instagramNoPhotos")}</Txt>}
          <View style={styles.wrap}>{draft.photos.map(photo => <Pressable key={photo} accessibilityRole="checkbox" accessibilityState={{ checked: photos.includes(photo) }}
            onPress={() => togglePhoto(photo)} style={{ borderColor: photos.includes(photo) ? colors.green : colors.line, borderWidth: 2, borderRadius: 12, padding: 3 }}>
            <Photo path={photo} size={76} />{photos.includes(photo) && <Ionicons name="checkmark-circle" color={colors.green} size={22} style={{ position: "absolute", top: 3, right: 3 }} />}
          </Pressable>)}</View>
          <Field label={`${t("instagramCaption")} (${caption.length}/2200)`} multiline maxLength={2200} value={caption} onChangeText={setCaption} style={{ minHeight: 110, textAlignVertical: "top", paddingTop: 8 }} />
          <Button title={t("instagramPreview")} disabled={!photos.length || busy} onPress={() => setPreview(true)} />
        </> : <>
          <View style={styles.row}><Ionicons name="logo-instagram" color={colors.green} size={24} /><Txt>@{selectedAccount.username}</Txt></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>{photos.map(photo => <View key={photo} style={{ marginRight: 8 }}><Photo path={photo} size={230} /></View>)}</ScrollView>
          <Txt>{caption}</Txt>
          <Button title={t("instagramEditDraft")} tone="secondary" onPress={() => setPreview(false)} disabled={busy} />
          <View style={styles.row}><Text style={[styles.text, { flex: 1 }]}>{t("instagramSchedule")}</Text><Switch value={scheduled} onValueChange={setScheduled} disabled={busy} /></View>
          {scheduled && <>
            <Txt>{formatDate(date)}</Txt>
            <Button title={t("instagramSelectDate")} tone="secondary" onPress={() => setPicker("date")} disabled={busy} />
            <Button title={t("instagramSelectTime")} tone="secondary" onPress={() => setPicker("time")} disabled={busy} />
            {picker && <DateTimePicker value={date} mode={picker} minimumDate={picker === "date" ? new Date() : undefined} onChange={(_, selected) => {
              setPicker(null);
              if (!selected) return;
              const next = new Date(date);
              if (picker === "date") next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
              else next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
              setDate(next);
            }} />}
          </>}
          <Button title={t(scheduled ? "instagramSchedulePost" : "instagramPublishNow")} disabled={busy} onPress={submit} />
        </>}
      </>}
    </Card>}

    <Text style={styles.h2}>{t("telegramHistory")}</Text>
    {!jobs.length && <Card><Txt muted>{t("telegramNoJobs")}</Txt></Card>}
    {jobs.map(job => <Card key={job.id}>
      <View style={styles.row}><Photo path={job.imagePath ?? undefined} size={56} /><View style={{ flex: 1 }}><Text style={styles.h2}>{job.productName}</Text><Txt muted>@{job.username} · {t(labels[job.status])}</Txt></View></View>
      <Txt muted>{formatDate(job.publishedAt || job.scheduledAt)}</Txt>
      {job.errorMessage && <Txt muted>{t(job.errorMessage)}</Txt>}
      {job.permalink && <Button title={t("instagramOpenPost")} tone="secondary" onPress={() => void Linking.openURL(job.permalink!)} />}
      {job.status === "failed" && <Button title={t("telegramRetry")} tone="secondary" disabled={busy || !connected.some(account => account.id === job.accountId)} onPress={() => void retry(job)} />}
      {job.status === "pending" && <Button title={t("instagramCancelPost")} tone="secondary" disabled={busy} onPress={() => void cancelPost(job)} />}
    </Card>)}
  </Page>;
}
