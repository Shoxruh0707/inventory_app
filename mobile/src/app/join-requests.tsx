import { useCallback, useEffect, useState } from "react";
import { Text } from "react-native";
import { unwrapData } from "../api-core";
import { assignableRoles, can } from "../domain";
import type { JoinRequest } from "../models";
import { useApp } from "../state";
import { Button, Card, Chips, ErrorBox, Loading, Page, styles, Txt, useAction } from "../ui";

export default function JoinRequests() {
  const a = useApp();
  const action = useAction("join-requests");
  const roles = assignableRoles(a.session).filter((role) => role !== "owner") as ("manager" | "seller")[];
  const [items, setItems] = useState<JoinRequest[] | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<Record<number, "manager" | "seller">>({});
  const load = useCallback(async () => {
    const response = await a.api.request<
      JoinRequest[] | { success: true; data: JoinRequest[] }
    >("/api/store/join-requests");
    setItems(unwrapData(response));
  }, [a.api]);
  useEffect(() => { void action.run(load); }, [load]);
  if (!can(a.session, "manageSellers"))
    return <Page title={a.t("joinRequests")} back><ErrorBox message={a.t("forbidden")} /></Page>;
  const approve = (request: JoinRequest) => void action.run(async () => {
    await a.api.request(`/api/store/join-requests/${request.id}/approve`, "POST", {
      role: selectedRoles[request.id] ?? roles[0] ?? "seller",
    });
    await load();
  });
  const reject = (request: JoinRequest) => void action.run(async () => {
    await a.api.request(`/api/store/join-requests/${request.id}/reject`, "POST");
    await load();
  });
  return (
    <Page title={a.t("joinRequests")} back>
      {action.error ? <ErrorBox message={action.error} retry={() => void action.run(load)} /> : null}
      {items === null && action.busy ? <Loading /> : null}
      {items?.length ? items.map((request) => (
        <Card key={request.id}>
          <Text style={styles.h2}>{request.fname} {request.lname}</Text>
          <Txt muted>{request.phoneNumber}</Txt>
          <Txt muted>{request.requestedAt}</Txt>
          <Chips
            values={roles}
            value={selectedRoles[request.id] ?? roles[0] ?? "seller"}
            onChange={(role) => setSelectedRoles((current) => ({ ...current, [request.id]: role as "manager" | "seller" }))}
          />
          <Button title={a.t("approve")} disabled={action.busy} onPress={() => approve(request)} />
          <Button title={a.t("reject")} tone="danger" disabled={action.busy} onPress={() => reject(request)} />
        </Card>
      )) : items ? <Card><Txt muted>{a.t("noJoinRequests")}</Txt></Card> : null}
    </Page>
  );
}
