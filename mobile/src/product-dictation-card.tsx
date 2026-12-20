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
  const current = useRef<string | null>(null);
  const lastConfirmed = useRef("");
  const latest = useRef({ meta, apply, onRecordingChange });
  useEffect(() => {
    latest.current = { meta, apply, onRecordingChange };
  }, [meta, apply, onRecordingChange]);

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

  const draft = status === "idle" && transcript.trim() ? parseProductDictation(transcript, meta) : undefined;
  const fieldKeys = Object.keys(fieldLabels) as (keyof typeof fieldLabels)[];
  const hasFields = draft && hasDictatedValues(draft);
  const counts = Object.entries(draft?.inventory ?? {});
  const pairsPerBox = counts.reduce((sum, [, count]) => sum + Number(count), 0);
  const boxes = Number(draft?.fields.boxQuantity ?? 0);

  if (Platform.OS !== "android") return null;

  const labels = { idle: "voiceStart", starting: "voicePreparing", listening: "voiceStop", finishing: "voiceFinishing" } as const;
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
