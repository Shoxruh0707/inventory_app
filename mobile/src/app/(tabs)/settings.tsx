import { router } from "expo-router";
import { Text } from "react-native";
import { useApp } from "../../state";
import { can, roleTranslationKey } from "../../domain";
import {
  Button,
  Card,
  Chips,
  confirm,
  ErrorBox,
  Page,
  Photo,
  styles,
  Txt,
  useAction,
} from "../../ui";

export default function Settings() {
  const a = useApp();
  const action = useAction("settings-security");
  const store = a.session?.store;
  const leave = async (all: boolean) => {
    await action.run(async () => {
      if (!(await confirm(
        a.t(all ? "signoutAll" : "logout"),
        a.t("confirmAction"),
        a.t("confirm"),
        a.t("cancel"),
      ))) return;
      if (all) {
        await a.api.request("/api/auth/signout-all", "POST");
        a.clearSession();
      } else await a.signout();
      router.replace("/auth");
    });
  };
  return (
    <Page title={a.t("storeProfile")}>
      {store ? (
        <Card>
          <Photo path={store.storeImage ?? undefined} size={110} />
          <Text style={styles.h2}>{store.storeName}</Text>
          <Txt muted>{a.t(roleTranslationKey(store.storeRole))}</Txt>
          {store.description ? <Txt>{store.description}</Txt> : null}
          {store.telegramName ? <Txt muted>Telegram: {store.telegramName}</Txt> : null}
          {store.instagram ? <Txt muted>Instagram: {store.instagram}</Txt> : null}
          {can(a.session, "editStore") ? (
            <Button title={a.t("editStoreProfile")} tone="secondary" onPress={() => router.push("/edit-store")} />
          ) : null}
        </Card>
      ) : null}
      <Card>
        <Text style={styles.h2}>
          {a.session?.user.fname} {a.session?.user.lname}
        </Text>
        <Txt muted>{a.session?.user.phoneNumber}</Txt>
        {a.session?.user.email ? <Txt muted>{a.session.user.email}</Txt> : null}
      </Card>
      {can(a.session, "manageSellers") ? (
        <Card>
          <Button title={a.t("members")} onPress={() => router.push("/members")} />
          <Button title={a.t("joinRequests")} tone="secondary" onPress={() => router.push("/join-requests")} />
        </Card>
      ) : null}
      <Card>
        <Text style={styles.h2}>{a.t("language")}</Text>
        <Chips
          values={["uz", "ru"]}
          value={a.language}
          onChange={(value) => void action.run(() => a.setLanguage(value as "uz" | "ru"))}
        />
      </Card>
      <ErrorBox message={action.error} />
      <Button title={a.t("logout")} tone="danger" disabled={action.busy} onPress={() => void leave(false)} />
      <Button title={a.t("signoutAll")} tone="danger" disabled={action.busy} onPress={() => void leave(true)} />
    </Page>
  );
}
