import { useState } from "react";
import { router } from "expo-router";
import { useApp } from "../state";
import { useAuthFlow } from "../auth-flow";
import { Button, Card, ErrorBox, Field, Page, Txt, useAction } from "../ui";

type ResetStartResponse = {
  accepted: true;
  challengeId?: string;
  expiresAt?: string;
};

export default function PasswordReset() {
  const a = useApp();
  const flow = useAuthFlow();
  const action = useAction();
  const [email, setEmail] = useState("");
  const [accepted, setAccepted] = useState(false);
  const submit = async () => {
    await action.run(async () => {
      const normalized = email.trim().toLocaleLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))
        throw new Error("invalidEmail");
      const response = await a.api.request<ResetStartResponse>(
        "/api/auth/password-reset/start",
        "POST",
        { email: normalized },
      );
      setEmail("");
      setAccepted(true);
      if (response.challengeId && response.expiresAt) {
        flow.dispatch({
          type: "resetStarted",
          challengeId: response.challengeId,
          expiresAt: response.expiresAt,
          sentAt: Date.now(),
        });
        router.push("/verify-reset");
      }
    });
  };
  return (
    <Page title={a.t("resetPassword")} back>
      <Card>
        {!accepted ? (
          <>
            <Txt>{a.t("resetStartHint")}</Txt>
            <Field
              label={a.t("email")}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
            />
            <ErrorBox message={action.error} />
            <Button
              title={a.t(action.busy ? "loading" : "sendCode")}
              onPress={() => void submit()}
              disabled={action.busy}
            />
          </>
        ) : (
          <>
            <Txt>{a.t("resetAccepted")}</Txt>
            <Txt muted>{a.t("resetServerLimitation")}</Txt>
            <Button title={a.t("backToLogin")} onPress={() => router.replace("/auth")} />
          </>
        )}
      </Card>
    </Page>
  );
}
