import { useState } from "react";
import { router } from "expo-router";
import { Button, Card, ErrorBox, Field, Page, Txt, useAction } from "../ui";
import { useApp } from "../state";

export default function JoinStore() {
  const a = useApp();
  const action = useAction();
  const [entryCode, setEntryCode] = useState("");
  const [pending, setPending] = useState(false);
  const submit = () => void action.run(async () => {
    const code = entryCode.trim().toUpperCase();
    if (!/^[A-F0-9]{10}$/.test(code)) throw new Error("required");
    await a.api.request("/api/store/join-requests", "POST", { entryCode: code });
    setPending(true);
  });
  const refresh = () => void action.run(async () => {
    const session = await a.refreshSession();
    if (session.store) router.replace("/");
  });
  return (
    <Page title={a.t("joinStore")} back>
      <Card>
        <Txt muted>{a.t("joinRequestHint")}</Txt>
        <Field label={a.t("entryCode")} value={entryCode} onChangeText={setEntryCode} autoCapitalize="characters" maxLength={10} editable={!pending} autoFocus />
        {pending ? <Txt>{a.t("requestPending")}</Txt> : null}
      </Card>
      {action.error ? <ErrorBox message={action.error} /> : null}
      <Button title={pending ? a.t("checkAccess") : a.t("requestAccess")} disabled={action.busy} onPress={pending ? refresh : submit} />
    </Page>
  );
}
