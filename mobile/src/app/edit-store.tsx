import { useState } from "react";
import { router } from "expo-router";
import { can } from "../domain";
import type { Photo as PhotoType } from "../models";
import { pickPhoto } from "../photos";
import { useApp } from "../state";
import { Button, Card, ErrorBox, Field, Page, Photo, useAction } from "../ui";

export default function EditStore() {
  const a = useApp();
  const action = useAction("edit-store");
  const store = a.session?.store;
  const [storeName, setStoreName] = useState(store?.storeName ?? "");
  const [description, setDescription] = useState(store?.description ?? "");
  const [telegramName, setTelegramName] = useState(store?.telegramName ?? "");
  const [telegramLink, setTelegramLink] = useState(store?.telegramLink ?? "");
  const [telegramId, setTelegramId] = useState(store?.telegramId ?? "");
  const [instagram, setInstagram] = useState(store?.instagram ?? "");
  const [photo, setPhoto] = useState<PhotoType | null>(null);
  if (!store || !can(a.session, "editStore"))
    return <Page title={a.t("editStoreProfile")} back><ErrorBox message={a.t("forbidden")} /></Page>;
  const save = () => void action.run(async () => {
    if (!storeName.trim() || storeName.trim().length > 50) throw new Error("required");
    await a.api.request("/api/store", "PUT", {
      storeName: storeName.trim(),
      description: description.trim() || null,
      telegramName: telegramName.trim() || null,
      telegramLink: telegramLink.trim() || null,
      telegramId: telegramId.trim() || null,
      instagram: instagram.trim() || null,
      ...(photo ? { storeImage: { name: photo.name, type: photo.type, data: photo.data } } : {}),
    });
    await a.refreshSession();
    router.back();
  });
  return (
    <Page title={a.t("editStoreProfile")} back>
      <Card>
        <Photo path={photo?.uri ?? store.storeImage ?? undefined} size={130} />
        <Button
          title={a.t("photoStore")}
          tone="secondary"
          disabled={action.busy}
          onPress={() => void action.run(async () => {
            const selected = await pickPhoto();
            if (selected) setPhoto(selected);
          })}
        />
        <Field label={a.t("storeName")} value={storeName} onChangeText={setStoreName} maxLength={50} />
        <Field label={a.t("description")} value={description} onChangeText={setDescription} multiline />
        <Field label={a.t("telegramName")} value={telegramName} onChangeText={setTelegramName} autoCapitalize="none" />
        <Field label={a.t("telegramLink")} value={telegramLink} onChangeText={setTelegramLink} autoCapitalize="none" keyboardType="url" />
        <Field label={a.t("telegramId")} value={telegramId} onChangeText={setTelegramId} autoCapitalize="none" />
        <Field label={a.t("instagram")} value={instagram} onChangeText={setInstagram} autoCapitalize="none" />
      </Card>
      {action.error ? <ErrorBox message={action.error} /> : null}
      <Button title={a.t("save")} disabled={action.busy} onPress={save} />
    </Page>
  );
}
