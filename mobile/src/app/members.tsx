import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { unwrapData } from "../api-core";
import {
  assignableRoles,
  can,
  canChangeMemberRole,
  canRemoveMember,
} from "../domain";
import type { StoreMember, StoreRole } from "../models";
import { useApp } from "../state";
import {
  Button,
  Card,
  Chips,
  confirm,
  ErrorBox,
  Field,
  Loading,
  Page,
  styles,
  Txt,
  useAction,
} from "../ui";

export default function Members() {
  const a = useApp();
  const action = useAction("members");
  const [items, setItems] = useState<StoreMember[] | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const roles = assignableRoles(a.session).filter((role) => role !== "owner");
  const [inviteRole, setInviteRole] = useState<"manager" | "seller">(
    roles.includes("manager") ? "manager" : "seller",
  );
  const [invitationSent, setInvitationSent] = useState(false);
  const [entryCode, setEntryCode] = useState("");
  const load = useCallback(async () => {
    const response = await a.api.request<
      StoreMember[] | { success: true; data: StoreMember[] }
    >("/api/store/members");
    setItems(unwrapData(response));
  }, [a.api]);
  useEffect(() => { void action.run(load); }, [load]);
  if (!can(a.session, "manageSellers"))
    return <Page title={a.t("members")} back><ErrorBox message={a.t("forbidden")} /></Page>;
  const invite = () => void action.run(async () => {
    if (!/^\+[1-9]\d{6,13}$/.test(phoneNumber.trim())) throw new Error("invalidPhone");
    await a.api.request("/api/store/invitations", "POST", {
      phoneNumber: phoneNumber.trim(),
      role: inviteRole,
    });
    setPhoneNumber("");
    setInvitationSent(true);
  });
  const changeRole = (member: StoreMember, role: StoreRole) => void action.run(async () => {
    await a.api.request(`/api/store/members/${member.userId}`, "PATCH", { role });
    await load();
  });
  const remove = (member: StoreMember) => void action.run(async () => {
    if (!(await confirm(a.t("removeMember"), a.t("confirmAction"), a.t("confirm"), a.t("cancel")))) return;
    await a.api.request(`/api/store/members/${member.userId}`, "DELETE");
    await load();
  });
  const regenerate = () => void action.run(async () => {
    if (!(await confirm(a.t("regenerateCode"), a.t("confirmAction"), a.t("confirm"), a.t("cancel")))) return;
    const response = await a.api.request<
      { entryCode: string } | { success: true; data: { entryCode: string } }
    >("/api/store/entry-code/regenerate", "POST");
    setEntryCode(unwrapData(response).entryCode);
  });
  return (
    <Page title={a.t("members")} back>
      <Card>
        <Text style={styles.h2}>{a.t("inviteMember")}</Text>
        <Field label={a.t("phone")} value={phoneNumber} onChangeText={(value) => { setPhoneNumber(value); setInvitationSent(false); }} keyboardType="phone-pad" />
        <Chips values={roles} value={inviteRole} onChange={(value) => setInviteRole(value as "manager" | "seller")} />
        <Button title={a.t("sendInvitation")} disabled={action.busy} onPress={invite} />
        {invitationSent ? <Txt>{a.t("invitationSent")}</Txt> : null}
      </Card>
      {can(a.session, "regenerateEntryCode") ? (
        <Card>
          <Button title={a.t("regenerateCode")} tone="secondary" disabled={action.busy} onPress={regenerate} />
          {entryCode ? (
            <View style={{ gap: 8 }}>
              <Text selectable style={[styles.title, { letterSpacing: 3 }]}>{entryCode}</Text>
              <Txt muted>{a.t("entryCodeWarning")}</Txt>
            </View>
          ) : null}
        </Card>
      ) : null}
      {action.error ? <ErrorBox message={action.error} retry={() => void action.run(load)} /> : null}
      {items === null && action.busy ? <Loading /> : null}
      {items?.length ? items.map((member) => (
        <Card key={member.userId}>
          <Text style={styles.h2}>{member.fname} {member.lname}</Text>
          <Txt muted>{member.phoneNumber}</Txt>
          <Txt>{a.t(member.role)}</Txt>
          {canChangeMemberRole(a.session, member.role) ? (
            <Chips
              values={["manager", "seller"]}
              value={member.role}
              onChange={(role) => changeRole(member, role as StoreRole)}
            />
          ) : null}
          {canRemoveMember(a.session, member.role) ? (
            <Button title={a.t("removeMember")} tone="danger" disabled={action.busy} onPress={() => remove(member)} />
          ) : null}
        </Card>
      )) : items ? <Card><Txt muted>{a.t("noMembers")}</Txt></Card> : null}
    </Page>
  );
}
