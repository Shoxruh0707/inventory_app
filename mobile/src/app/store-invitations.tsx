import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { unwrapData } from "../api-core";
import type { StoreInvitation } from "../models";
import { Button, Card, ErrorBox, Loading, Page, Txt, useAction } from "../ui";
import { useApp } from "../state";

export default function StoreInvitations() {
  const a = useApp();
  const action = useAction();
  const [items, setItems] = useState<StoreInvitation[] | null>(null);
  const load = useCallback(async () => {
    const payload = await a.api.request<StoreInvitation[] | { success: true; data: StoreInvitation[] }>("/api/auth/store-invitations");
    setItems(unwrapData(payload));
  }, [a.api]);
  useEffect(() => { void action.run(load); }, [load]);
  const decide = (id: number, decision: "accept" | "reject") => void action.run(async () => {
    await a.api.request(`/api/auth/store-invitations/${id}/${decision}`, "POST");
    if (decision === "accept") {
      await a.refreshSession();
      router.replace("/");
    } else await load();
  });
  if (items === null && action.busy) return <Loading />;
  return (
    <Page title={a.t("invitations")} back>
      {action.error ? <ErrorBox message={action.error} /> : null}
      {items?.length ? items.map((item) => (
        <Card key={item.id}>
          <Txt>{item.storeName}</Txt>
          <Txt muted>{a.t(item.role)}</Txt>
          <Button title={a.t("accept")} disabled={action.busy} onPress={() => decide(item.id, "accept")} />
          <Button title={a.t("reject")} tone="secondary" disabled={action.busy} onPress={() => decide(item.id, "reject")} />
        </Card>
      )) : <Card><Txt muted>{a.t("noInvitations")}</Txt></Card>}
      <Button title={a.t("refresh")} tone="secondary" disabled={action.busy} onPress={() => void action.run(load)} />
    </Page>
  );
}
