import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import * as Linking from "expo-linking";
import { Redirect, useFocusEffect } from "expo-router";
import { useApp } from "../state";
import { operationGate } from "../operation";
import {
  connectTelegram, disconnectTelegram, getTelegramJobs, getTelegramStatus,
  retryTelegramJob, retryTelegramJobEdit, setTelegramAutoPublish,
  type TelegramIntegration, type TelegramJob, type TelegramVerificationLink,
} from "../telegram-integration";
import { Button, Card, colors, confirm, ErrorBox, Field, Loading, Page, Photo, styles, Txt } from "../ui";

const jobLabels = {
  pending: "telegramJobPending",
  processing: "telegramJobProcessing",
  published: "telegramJobPublished",
  failed: "telegramJobFailed",
} as const;

const editLabels = {
  pending: "telegramEditPending",
  processing: "telegramEditProcessing",
  synced: "telegramEditSynced",
  warning: "telegramEditWarning",
  failed: "telegramEditFailed",
} as const;

export default function TelegramIntegrationRoute() {
  const a = useApp();
  if (!a.ready) return <Loading />;
  if (!a.session) return <Redirect href="/auth" />;
  if (a.session.store?.storeRole !== "owner") {
    return <Page title="Telegram" back><ErrorBox message={a.t("telegramOwnerOnly")} /></Page>;
  }
  return <TelegramSettings key={`${a.session.user.id}:${a.session.store.id}`} storeId={a.session.store.id} />;
}

function TelegramSettings({ storeId }: { storeId: number }) {
  const { api, t, errorText, language } = useApp();
  const [status, setStatus] = useState<TelegramIntegration | null>(null);
  const [jobs, setJobs] = useState<TelegramJob[] | null>(null);
  const [channel, setChannel] = useState("");
  const [link, setLink] = useState<TelegramVerificationLink | null>(null);
  const [statusError, setStatusError] = useState<unknown>(null);
  const [jobsError, setJobsError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== "background");
  const [now, setNow] = useState(Date.now);
  const running = useRef(false);

  // Serialize status reads and writes so polling cannot overwrite a newer mutation.
  const run = useCallback(async (work: () => Promise<void>, clearError = true) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    if (clearError) setActionError(null);
    try {
      await work();
    } catch (error) {
      setActionError(error);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const next = await getTelegramStatus(api);
      setStatus(next);
      setStatusError(null);
      setLink((current) => current && next.verification?.status === "pending" &&
        Date.parse(current.expiresAt) === Date.parse(next.verification.expiresAt) ? current : null);
    } catch (error) {
      setStatusError(error);
    } finally {
      setNow(Date.now());
    }
  }, [api]);

  const loadJobs = useCallback(async () => {
    try {
      setJobs(await getTelegramJobs(api));
      setJobsError(null);
    } catch (error) {
      setJobsError(error);
    }
  }, [api]);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadStatus(), loadJobs()]);
  }, [loadStatus, loadJobs]);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    setNow(Date.now());
    setForeground(AppState.currentState !== "background");
    void run(refreshAll);
    const subscription = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state === "active") {
        setNow(Date.now());
        void run(refreshAll, false);
      }
    });
    return () => {
      setFocused(false);
      subscription.remove();
    };
  }, [refreshAll, run]));

  const verification = status?.verification;
  const pending = verification?.status === "pending";
  const expired = !!verification && Date.parse(verification.expiresAt) <= now;
  useEffect(() => {
    if (!focused || !foreground || !pending || expired) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      void run(loadStatus, false);
    }, 5000);
    return () => clearInterval(timer);
  }, [focused, foreground, pending, expired, loadStatus, run]);

  const refresh = () => void run(refreshAll);
  const mutate = (work: () => Promise<void>) => void run(async () => {
    const operationKey = `telegram-integration:${storeId}`;
    if (!operationGate.acquire(operationKey)) throw new Error("telegramOperationPending");
    try {
      await work();
    } finally {
      // Reconcile even when a write fails or its outcome is unknown.
      try {
        await refreshAll();
      } finally {
        operationGate.release(operationKey);
      }
    }
  });
  const openBot = async (verificationLink: TelegramVerificationLink) => {
    if (Date.parse(verificationLink.expiresAt) <= Date.now()) {
      setNow(Date.now());
      throw new Error("telegramVerificationExpired");
    }
    try {
      await Linking.openURL(verificationLink.verificationUrl);
    } catch {
      throw new Error("telegramOpenFailed");
    }
  };
  const connect = () => mutate(async () => {
    const next = await connectTelegram(api, channel);
    setLink(next);
    await openBot(next);
  });
  const disconnect = () => mutate(async () => {
    if (!await confirm(t("telegramDisconnect"), t("telegramDisconnectConfirm"), t("confirm"), t("cancel"))) return;
    await disconnectTelegram(api);
    setLink(null);
    setChannel("");
  });
  const retry = (job: TelegramJob) => mutate(async () => {
    const latest = (await getTelegramJobs(api)).find((item) => item.id === job.id);
    if (!latest || latest.status !== "failed" || latest.retryCount !== job.retryCount) return;
    const confirmed = latest.uncertain && await confirm(t("telegramRetry"), t("telegramRetryConfirm"), t("telegramConfirmAbsent"), t("cancel"));
    await retryTelegramJob(api, latest, confirmed);
  });
  const retryEdit = (job: TelegramJob) => mutate(async () => {
    const latest = (await getTelegramJobs(api)).find((item) => item.id === job.id);
    if (!latest || latest.editStatus !== "failed" || latest.editRetryCount !== job.editRetryCount) return;
    await retryTelegramJobEdit(api, latest);
  });

  const date = (value: string) => new Date(value.replace(" ", "T")).toLocaleString(language === "uz" ? "uz-UZ" : "ru-RU");
  const connection = status?.connection;
  const controlsDisabled = busy || !!statusError || !status?.configured;
  const usableLink = pending && !expired ? link : null;

  return (
    <Page title="Telegram" back>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}><Txt muted>{t("telegramOwnerOnly")}</Txt></View>
        <Button title={t("telegramCheckStatus")} tone="secondary" disabled={busy} onPress={refresh} />
      </View>
      {actionError != null && <ErrorBox message={errorText(actionError)} />}
      {statusError != null && <ErrorBox message={errorText(statusError)} retry={busy ? undefined : refresh} />}
      {status === null && statusError === null && <Loading />}
      {status && <Card>
        <Text style={[styles.h2, { color: connection ? colors.green : colors.ink }]}>
          {t(connection ? "telegramConnected" : "telegramDisconnected")}
        </Text>
        {status.botUsername && <Txt muted>{t("telegramBot")} · @{status.botUsername.replace(/^@/, "")}</Txt>}
        {!status.configured && <Txt muted>{t("telegramNotConfigured")}</Txt>}
        {connection && <>
          <Text style={styles.h2}>{connection.title}</Text>
          {connection.username && <Txt muted>@{connection.username.replace(/^@/, "")}</Txt>}
          {!!connection.connectedAt && <Txt muted>{t("telegramConnectedAt")} · {date(connection.connectedAt)}</Txt>}
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.h2}>{t("telegramAutoPublish")}</Text>
              <Txt muted>{t("telegramAutoPublishHint")}</Txt>
            </View>
            <Switch accessibilityLabel={t("telegramAutoPublish")} value={connection.autoPublish}
              disabled={controlsDisabled} onValueChange={(value) => mutate(() => setTelegramAutoPublish(api, value))}
              trackColor={{ false: colors.line, true: colors.green }} />
          </View>
          <Button title={t("telegramDisconnect")} tone="danger" disabled={busy || !!statusError} onPress={disconnect} />
        </>}
        {status.configured && !connection && <>
          <Txt muted>{t("telegramInstructions")}</Txt>
          {verification && <View style={{ gap: 6 }}>
            <Text style={[styles.h2, { color: pending && !expired ? colors.amber : colors.ink }]}>
              {t(pending ? (expired ? "telegramVerificationExpired" : "telegramVerificationPending") : "telegramVerificationFailed")}
            </Text>
            {pending && !expired && <>
              <Txt muted>{t("telegramExpiresAt")} · {date(verification.expiresAt)}</Txt>
              <Txt muted>{t("telegramVerificationHint")}</Txt>
            </>}
            {verification.error && <ErrorBox message={t(verification.error)} />}
          </View>}
          {usableLink ? <>
            <Button title={t("telegramOpenBot")} disabled={controlsDisabled}
              onPress={() => void run(() => openBot(usableLink))} />
            <Button title={t("telegramChangeChannel")} tone="secondary" disabled={controlsDisabled}
              onPress={() => { setLink(null); setActionError(null); }} />
          </> : <>
            <Field label={t("telegramChannel")} placeholder="@channel" autoCapitalize="none" autoCorrect={false}
              value={channel} editable={!controlsDisabled} onChangeText={(value) => { setChannel(value); setActionError(null); }} />
            <Button title={t(verification ? "telegramNewLink" : "telegramConnect")} disabled={controlsDisabled || !channel.trim()} onPress={connect} />
          </>}
        </>}
      </Card>}

      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Text style={[styles.h2, { flex: 1 }]}>{t("telegramHistory")}</Text>
        <Button title={t("refresh")} tone="secondary" disabled={busy} onPress={refresh} />
      </View>
      {jobsError != null && <ErrorBox message={errorText(jobsError)} retry={busy ? undefined : refresh} />}
      {jobs === null && jobsError === null && <Loading />}
      {jobs?.length === 0 && <Card><Txt muted>{t("telegramNoJobs")}</Txt></Card>}
      {jobs?.map((job) => <Card key={job.id}>
        <View style={styles.row}>
          <Photo path={job.imagePath ?? undefined} size={56} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.h2}>{job.productName}</Text>
            <Text style={styles.muted}>Telegram</Text>
            <Text style={[styles.muted, { color: job.status === "published" ? colors.green : job.status === "failed" ? "#e98c8c" : colors.amber }]}>
              {t(jobLabels[job.status])}
            </Text>
          </View>
        </View>
        <Txt muted>{t("telegramJobCreatedAt")} · {date(job.createdAt)}</Txt>
        {job.publishedAt && <Txt muted>{t("telegramJobPublishedAt")} · {date(job.publishedAt)}</Txt>}
        <Txt muted>{t("telegramRetryCount")} · {job.retryCount}</Txt>
        {job.errorMessage && <ErrorBox message={t(job.errorMessage)} />}
        {job.uncertain && <Text style={[styles.text, { color: colors.amber }]}>{t("telegramUncertain")}</Text>}
        {job.status === "failed" && <Button title={t("telegramRetry")} tone="secondary"
          disabled={controlsDisabled || !connection || !!jobsError} onPress={() => retry(job)} />}
        {job.editStatus && <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, gap: 4 }}>
          <Text style={[styles.muted, { color: job.editStatus === "synced" ? colors.green : job.editStatus === "failed" ? "#e98c8c" : colors.amber }]}>
            {t("telegramEditStatus")} · {t(editLabels[job.editStatus])}
          </Text>
          {job.editedAt && <Txt muted>{t("telegramEditedAt")} · {date(job.editedAt)}</Txt>}
          {job.editRetryCount !== undefined && <Txt muted>{t("telegramEditRetryCount")} · {job.editRetryCount}</Txt>}
          {job.editStatus === "warning" && <Text style={[styles.muted, { color: colors.amber }]}>{t("telegramEditPhotoCountWarning")}</Text>}
          {job.editError && (job.editStatus === "warning"
            ? <Text style={[styles.muted, { color: colors.amber }]}>{t(job.editError)}</Text>
            : <ErrorBox message={t(job.editError)} />)}
          {job.editStatus === "failed" && <Button title={t("telegramRetryEdit")} tone="secondary"
            disabled={controlsDisabled || !connection || !!jobsError} onPress={() => retryEdit(job)} />}
        </View>}
      </Card>)}
    </Page>
  );
}
