import { useState } from "react";
import { router } from "expo-router";
import { Button, Card, ErrorBox, Field, Page, useAction } from "../ui";
import { useApp } from "../state";

export default function CreateStore() {
  const a = useApp();
  const action = useAction();
  const [storeName, setStoreName] = useState("");
  const [description, setDescription] = useState("");
  const [telegramName, setTelegramName] = useState("");
  const [telegramLink, setTelegramLink] = useState("");
  const [instagram, setInstagram] = useState("");
  const submit = () => void action.run(async () => {
    if (!storeName.trim() || storeName.trim().length > 50) throw new Error("required");
    await a.api.request("/api/store", "POST", {
      storeName: storeName.trim(),
      description: description.trim() || null,
      telegramName: telegramName.trim() || null,
      telegramLink: telegramLink.trim() || null,
      instagram: instagram.trim() || null,
    });
    await a.refreshSession();
    router.replace("/");
  });
  return (
    <Page title={a.t("createNewStore")} back>
      <Card>
        <Field label={a.t("storeName")} value={storeName} onChangeText={setStoreName} maxLength={50} autoFocus />
        <Field label={a.t("storeDescription")} value={description} onChangeText={setDescription} multiline />
        <Field label={a.t("telegramName")} value={telegramName} onChangeText={setTelegramName} autoCapitalize="none" />
        <Field label={a.t("telegramLink")} value={telegramLink} onChangeText={setTelegramLink} autoCapitalize="none" keyboardType="url" />
        <Field label={a.t("instagram")} value={instagram} onChangeText={setInstagram} autoCapitalize="none" />
      </Card>
      {action.error ? <ErrorBox message={action.error} /> : null}
      <Button title={a.t("createAndContinue")} disabled={action.busy} onPress={submit} />
    </Page>
  );
}
