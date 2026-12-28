import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { NativeModule, requireOptionalNativeModule } from "expo";
import { Keyboard, PermissionsAndroid, Platform } from "react-native";
import type { Meta } from "./models";
import { parseProductDictation } from "./product-dictation";
import { useApp } from "./state";
import { Button, Card, ErrorBox, Field, Txt } from "./ui";

type DictationEvent = {
  id: string;
  state: "partial" | "final" | "error" | "cancelled";
  text: string;
  confirmedText?: string;
};

declare class DictationModule extends NativeModule<{
  onDictation: (event: DictationEvent) => void;
}> {
  start(id: string): Promise<boolean>;
  stop(id: string): Promise<void>;
  cancel(id: string): Promise<void>;
}

const dictation = Platform.OS === "android"
  ? requireOptionalNativeModule<DictationModule>("UzbekDictation")
  : null;
let nextRecording = 0;

type WebDictationMessage = {
  type: string;
  text?: string;
  message?: string;
  received?: number;
  total?: number;
  persistent?: boolean;
  warning?: string;
};

const fieldLabels = {
  artNo: "artNo", name: "name", type: "type", colour: "colour", material: "material",
  price: "price", landingPrice: "cost", boxQuantity: "boxCount", seasons: "seasons", inventory: "stock",
  variants: "variants",
} as const;

function hasDictatedValues(draft: ReturnType<typeof parseProductDictation>) {
  return Object.keys(draft.fields).length > 0 || draft.seasons.length > 0 ||
    !!draft.variants?.length || Object.keys(draft.inventory).length > 0;
}

export function ProductDictationCard({ meta, apply, onRecordingChange }: {
  meta: Meta;
  apply: (draft: ReturnType<typeof parseProductDictation> | undefined) => void;
  onRecordingChange: (recording: boolean) => void;
}) {
  const { t } = useApp();
  const [status, setStatus] = useState<"idle" | "starting" | "listening" | "finishing">("idle");
  const [transcript, setTranscript] = useState("");
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<"voicePermission" | "voiceFailed" | "voiceEmpty" | "voiceNoFields">();
  const [webModel, setWebModel] = useState<"checking" | "missing" | "downloading" | "loading" | "ready" | "error">("checking");
  const [webProgress, setWebProgress] = useState(0);
  const [webStored, setWebStored] = useState(true);
  const [webMessage, setWebMessage] = useState("");
  const current = useRef<string | null>(null);
  const lastConfirmed = useRef("");
  const webWorker = useRef<Worker | null>(null);
  const webStartResolve = useRef<(() => void) | null>(null);
  const webAudio = useRef<{ stream: MediaStream; context: AudioContext; source: MediaStreamAudioSourceNode; node: AudioWorkletNode; mute: GainNode } | null>(null);
  const latest = useRef({ meta, apply, onRecordingChange });
  useEffect(() => {
    latest.current = { meta, apply, onRecordingChange };
  }, [meta, apply, onRecordingChange]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const worker = new Worker("/tinyasr/worker.js");
    webWorker.current = worker;
    worker.onmessage = ({ data }: MessageEvent<WebDictationMessage>) => {
      if (data.type === "engine-ready") return;
      if (data.type === "model-missing") {
        setWebModel("missing");
        setWebMessage(data.warning ?? "");
      } else if (data.type === "download-progress") {
        setWebModel("downloading");
        setWebProgress(data.total ? Math.min(100, Math.round((100 * (data.received ?? 0)) / data.total)) : 0);
      } else if (data.type === "model-ready") {
        setWebModel("ready");
        setWebStored(data.persistent === true);
        setWebMessage("");
      } else if (data.type === "started") {
        webStartResolve.current?.();
        webStartResolve.current = null;
      } else if (data.type === "transcript") {
        setTranscript(data.text ?? "");
      } else if (data.type === "stopped") {
        const text = data.text?.trim() ?? "";
        setTranscript(text);
        const draft = text ? parseProductDictation(text, latest.current.meta) : undefined;
        latest.current.apply(draft);
        setApplied(!!draft && hasDictatedValues(draft));
        setError(text ? undefined : "voiceEmpty");
        setStatus("idle");
        latest.current.onRecordingChange(false);
      } else if (data.type === "error") {
        setWebModel("error");
        setWebMessage(data.message ?? "TinyASR xatosi.");
        setStatus("idle");
        latest.current.apply(undefined);
        latest.current.onRecordingChange(false);
      }
    };
    worker.onerror = () => {
      setWebModel("error");
      setWebMessage("TinyASR yuklanmadi. Sahifani qayta yuklang.");
    };
    worker.postMessage({ type: "init" });
    return () => {
      const audio = webAudio.current;
      webAudio.current = null;
      audio?.stream.getTracks().forEach((track) => track.stop());
      if (audio) void audio.context.close().catch(() => undefined);
      webWorker.current = null;
      worker.terminate();
    };
  }, []);

  useFocusEffect(useCallback(() => {
    const listener = dictation?.addListener("onDictation", (event) => {
      if (event.id !== current.current) return;
      if (event.state === "partial") {
        setTranscript(event.text);
        const confirmed = event.confirmedText?.trim() ?? "";
        if (confirmed && confirmed !== lastConfirmed.current) {
          lastConfirmed.current = confirmed;
          const draft = parseProductDictation(confirmed, latest.current.meta);
          latest.current.apply(draft);
          setApplied(hasDictatedValues(draft));
        }
        return;
      }
      current.current = null;
      setStatus("idle");
      if (event.state === "final") {
        setTranscript(event.text);
        if (!event.text.trim()) {
          latest.current.apply(undefined);
          setError("voiceEmpty");
        } else {
          const draft = parseProductDictation(event.text, latest.current.meta);
          latest.current.apply(draft);
          setApplied(hasDictatedValues(draft));
        }
      } else {
        latest.current.apply(undefined);
        setApplied(false);
        if (event.state === "error") setError("voiceFailed");
      }
      latest.current.onRecordingChange(false);
    });
    setStatus("idle");
    return () => {
      listener?.remove();
      const id = current.current;
      current.current = null;
      if (id) {
        latest.current.apply(undefined);
        latest.current.onRecordingChange(false);
        void dictation?.cancel(id).catch(() => undefined);
      }
    };
  }, []));

  async function record() {
    if (Platform.OS === "web") {
      await recordWeb();
      return;
    }
    if (!dictation || current.current) return;
    const id = String(++nextRecording);
    current.current = id;
    lastConfirmed.current = "";
    Keyboard.dismiss();
    onRecordingChange(true);
    setStatus("starting");
    setError(undefined);
    try {
      const permission = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (current.current !== id) return;
      if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
        current.current = null;
        setStatus("idle");
        setError("voicePermission");
        latest.current.onRecordingChange(false);
        return;
      }
      setTranscript("");
      setApplied(false);
      const started = await dictation.start(id);
      if (current.current === id) {
        if (started) {
          setStatus("listening");
        } else {
          current.current = null;
          setStatus("idle");
          latest.current.onRecordingChange(false);
        }
      }
    } catch {
      if (current.current !== id) return;
      current.current = null;
      setStatus("idle");
      setError("voiceFailed");
      latest.current.apply(undefined);
      latest.current.onRecordingChange(false);
    }
  }

  async function stop() {
    if (Platform.OS === "web") {
      stopWeb();
      return;
    }
    const id = current.current;
    if (!dictation || !id) return;
    setStatus("finishing");
    try {
      await dictation.stop(id);
    } catch {
      if (current.current !== id) return;
      current.current = null;
      void dictation.cancel(id).catch(() => undefined);
      setStatus("idle");
      setError("voiceFailed");
      latest.current.apply(undefined);
      latest.current.onRecordingChange(false);
    }
  }

  function installWebModel() {
    if (!webWorker.current || webModel === "downloading" || webModel === "loading") return;
    setWebModel("downloading");
    setWebProgress(0);
    setWebMessage("");
    void navigator.storage?.persist?.().catch(() => false);
    webWorker.current.postMessage({ type: "install" });
  }

  async function recordWeb() {
    const worker = webWorker.current;
    if (!worker || webModel !== "ready" || status === "starting" || status === "finishing") return;
    setStatus("starting");
    setError(undefined);
    setTranscript("");
    setApplied(false);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") {
        throw new Error("iPhone Safari’da mikrofon qo‘llab-quvvatlanmaydi. iOS’ni yangilang.");
      }
      const context = new AudioContext();
      await context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      try {
        await context.audioWorklet.addModule("/tinyasr/resample-worklet.js");
        const source = context.createMediaStreamSource(stream);
        const node = new AudioWorkletNode(context, "ombor-tinyasr-resampler");
        const mute = context.createGain();
        mute.gain.value = 0;
        node.port.onmessage = (event: MessageEvent<Float32Array>) => {
          const samples = event.data;
          worker.postMessage({ type: "audio", samples: samples.buffer }, [samples.buffer]);
        };
        webAudio.current = { stream, context, source, node, mute };
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            webStartResolve.current = null;
            reject(new Error("TinyASR yozuvni boshlay olmadi."));
          }, 10000);
          webStartResolve.current = () => {
            clearTimeout(timeout);
            resolve();
          };
          worker.postMessage({ type: "start" });
        });
        source.connect(node);
        node.connect(mute);
        mute.connect(context.destination);
        onRecordingChange(true);
        setStatus("listening");
      } catch (error) {
        stream.getTracks().forEach((track) => track.stop());
        await context.close().catch(() => undefined);
        throw error;
      }
    } catch (error) {
      webAudio.current = null;
      setStatus("idle");
      setWebMessage(error instanceof Error ? error.message : "Mikrofonni ishga tushirib bo‘lmadi.");
      setError("voiceFailed");
      onRecordingChange(false);
    }
  }

  function stopWeb() {
    const audio = webAudio.current;
    if (!audio || !webWorker.current) return;
    setStatus("finishing");
    webAudio.current = null;
    audio.node.port.onmessage = null;
    audio.source.disconnect();
    audio.node.disconnect();
    audio.mute.disconnect();
    audio.stream.getTracks().forEach((track) => track.stop());
    void audio.context.close().catch(() => undefined);
    webWorker.current.postMessage({ type: "stop" });
  }

  const draft = status === "idle" && transcript.trim() ? parseProductDictation(transcript, meta) : undefined;
  const fieldKeys = Object.keys(fieldLabels) as (keyof typeof fieldLabels)[];
  const hasFields = draft && hasDictatedValues(draft);
  const counts = Object.entries(draft?.inventory ?? {});
  const pairsPerBox = counts.reduce((sum, [, count]) => sum + Number(count), 0);
  const boxes = Number(draft?.fields.boxQuantity ?? 0);

  const labels = { idle: "voiceStart", starting: "voicePreparing", listening: "voiceStop", finishing: "voiceFinishing" } as const;
  if (Platform.OS === "web") {
    const modelBusy = webModel === "checking" || webModel === "downloading" || webModel === "loading";
    const modelTitle = webModel === "checking"
      ? t("voiceModelChecking")
      : webModel === "downloading"
        ? `${t("voiceModelDownloading")} ${webProgress}%`
        : webModel === "loading"
          ? t("voiceModelLoading")
          : t("voiceModelDownload");
    return (
      <Card>
        {webModel === "ready" ? (
          <Button
            title={t(labels[status])}
            tone="secondary"
            disabled={status === "starting" || status === "finishing"}
            onPress={status === "listening" ? stop : record}
          />
        ) : (
          <Button title={modelTitle} tone="secondary" disabled={modelBusy || webModel === "error"} onPress={installWebModel} />
        )}
        {webModel === "ready" && <Txt muted>{t(webStored ? "voiceModelSaved" : "voiceModelNotSaved")}</Txt>}
        {webModel === "downloading" && <Txt muted>{webProgress}% · {t("voiceModelFirstDownload")}</Txt>}
        {webMessage ? <ErrorBox message={webMessage} /> : null}
        {status === "listening" && <Txt muted>{t("voiceListening")}</Txt>}
        {status === "finishing" && <Txt muted>{t("voiceFinishing")}</Txt>}
        {error && <ErrorBox message={t(error)} />}
        {!!transcript && (
          <Field
            label={t("voiceTranscript")}
            multiline
            editable={status === "idle"}
            value={transcript}
            onChangeText={(text) => {
              setTranscript(text);
              setApplied(false);
            }}
          />
        )}
        {draft && (
          <>
            {hasFields ? (
              <>
                <Txt>{t("voicePreview")}</Txt>
                {applied && <Txt muted>{t("voiceFilled")}</Txt>}
                {fieldKeys.map((field) => {
                  if (field === "inventory" || field === "variants") return null;
                  const value = field === "seasons" ? draft.seasons.join(", ") : draft.fields[field];
                  return value ? <Txt key={field}>{t(fieldLabels[field])}: {value}</Txt> : null;
                })}
                {draft.variants?.map(({ colour, material }) => (
                  <Txt key={JSON.stringify([colour, material])}>{colour} · {material}</Txt>
                ))}
                {pairsPerBox > 0 && (
                  <>
                    <Txt>{t(boxes ? "perBox" : "looseStock")}: {counts.map(([size, count]) => size + " × " + count).join(", ")}</Txt>
                    {boxes > 0 && <Txt>{t("total")}: {boxes} × {pairsPerBox} = {boxes * pairsPerBox} {t("pairs")}</Txt>}
                  </>
                )}
              </>
            ) : <Txt muted>{t("voiceNoFields")}</Txt>}
            {!!draft.review?.length && (
              <ErrorBox message={t("voiceReview") + " " + draft.review.map((field) => t(fieldLabels[field])).join(", ")} />
            )}
            {hasFields && !applied && (
              <Button title={t("voiceApply")} tone="secondary" onPress={() => {
                apply(draft);
                setError(undefined);
                setApplied(true);
              }} />
            )}
          </>
        )}
      </Card>
    );
  }
  if (Platform.OS !== "android") return null;

  return (
    <Card>
      <Button
        title={t(labels[status])}
        tone="secondary"
        disabled={!dictation || status === "starting" || status === "finishing"}
        onPress={status === "listening" ? () => void stop() : () => void record()}
      />
      {!dictation && <Txt muted>{t("voiceUnavailable")}</Txt>}
      {status === "listening" && <Txt muted>{t("voiceListening")}</Txt>}
      {status === "listening" && applied && <Txt muted>{t("voiceFillingLive")}</Txt>}
      {error && <ErrorBox message={t(error)} />}
      {!!transcript && (
        <Field
          label={t("voiceTranscript")}
          multiline
          editable={status === "idle"}
          value={transcript}
          onChangeText={(text) => {
            setTranscript(text);
            setApplied(false);
          }}
        />
      )}
      {draft && (
        <>
          {hasFields ? (
            <>
              <Txt>{t("voicePreview")}</Txt>
              {applied && <Txt muted>{t("voiceFilled")}</Txt>}
              {fieldKeys.map((field) => {
                if (field === "inventory" || field === "variants") return null;
                const value = field === "seasons" ? draft.seasons.join(", ") : draft.fields[field];
                return value ? <Txt key={field}>{t(fieldLabels[field])}: {value}</Txt> : null;
              })}
              {draft.variants?.map(({ colour, material }) => (
                <Txt key={JSON.stringify([colour, material])}>{colour} · {material}</Txt>
              ))}
              {pairsPerBox > 0 && (
                <>
                  <Txt>{t(boxes ? "perBox" : "looseStock")}: {counts.map(([size, count]) => size + " × " + count).join(", ")}</Txt>
                  {boxes > 0 && <Txt>{t("total")}: {boxes} × {pairsPerBox} = {boxes * pairsPerBox} {t("pairs")}</Txt>}
                </>
              )}
            </>
          ) : <Txt muted>{t("voiceNoFields")}</Txt>}
          {!!draft.review?.length && (
            <ErrorBox message={t("voiceReview") + " " + draft.review.map((field) => t(fieldLabels[field])).join(", ")} />
          )}
          {hasFields && !applied && (
            <Button title={t("voiceApply")} tone="secondary" onPress={() => {
              apply(draft);
              setError(undefined);
              setApplied(true);
            }} />
          )}
        </>
      )}
    </Card>
  );
}
