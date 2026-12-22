import { useState } from "react";
import { router } from "expo-router";
import { Button, Card, ErrorBox, Field, Page, Txt, useAction } from "../ui";
import { useApp } from "../state";

export default function ProfilePhone() {
  const a = useApp();
  const action = useAction("profile-phone");
  const [phoneNumber, setPhoneNumber] = useState(a.session?.user.phoneNumber ?? "");
  const save = async () => action.run(async () => {
    const normalized = phoneNumber.trim();
    if (!/^\+[1-9]\d{6,13}$/.test(normalized)) throw new Error("invalidPhone");
    await a.api.request("/api/auth/phone", "PATCH", { phoneNumber: normalized });
    await a.refreshSession();
    router.back();
  });
  return <Page title={a.t("phone")} back><Card>
    <Txt muted>{a.t("phoneOptional")}</Txt>
    <Field label={a.t("phone")} value={phoneNumber} onChangeText={setPhoneNumber} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
    <ErrorBox message={action.error} />
    <Button title={a.t(action.busy ? "loading" : "savePhone")} onPress={() => void save()} disabled={action.busy} />
  </Card></Page>;
}
