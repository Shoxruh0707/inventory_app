import { router } from "expo-router";
import { Button, Card, ErrorBox, Page, Txt, useAction } from "../ui";
import { useApp } from "../state";

export default function Onboarding() {
  const a = useApp();
  const action = useAction();
  const refresh = () =>
    void action.run(async () => {
      const session = await a.refreshSession();
      if (session.store) router.replace("/");
    });
  return (
    <Page title={a.t("onboardingTitle")}>
      <Card>
        <Txt>{a.t("onboardingHint")}</Txt>
        <Button title={a.t("createNewStore")} onPress={() => router.push("/create-store")} />
        <Button title={a.t("joinStore")} tone="secondary" onPress={() => router.push("/join-store")} />
        <Button title={a.t("invitations")} tone="secondary" onPress={() => router.push("/store-invitations")} />
      </Card>
      {action.error ? <ErrorBox message={action.error} /> : null}
      <Button title={a.t("checkAccess")} tone="secondary" disabled={action.busy} onPress={refresh} />
      <Button
        title={a.t("logout")}
        tone="danger"
        disabled={action.busy}
        onPress={() => void action.run(async () => {
          await a.signout();
          router.replace("/auth");
        })}
      />
    </Page>
  );
}
