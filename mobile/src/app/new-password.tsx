import { useState } from "react";
import { Redirect, router } from "expo-router";
import { useApp } from "../state";
import { useAuthFlow } from "../auth-flow";
import { validatePasswordPair } from "../domain";
import { Button, Card, ErrorBox, Field, Page, useAction } from "../ui";

export default function NewPassword() {
  const a = useApp();
  const flow = useAuthFlow();
  const action = useAction();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  if (!flow.state.resetToken) return <Redirect href="/password-reset" />;
  const submit = async () => {
    await action.run(async () => {
      validatePasswordPair(password, confirmation);
      await a.api.request(
        "/api/auth/password-reset/complete",
        "POST",
        {
          resetToken: flow.state.resetToken,
          password,
          passwordConfirmation: confirmation,
        },
      );
      setPassword("");
      setConfirmation("");
      flow.dispatch({ type: "resetCompleted" });
      a.clearSession();
      router.replace("/auth");
    });
  };
  return (
    <Page title={a.t("newPassword")} back>
      <Card>
        <Field label={a.t("newPassword")} value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
        <Field label={a.t("passwordConfirmation")} value={confirmation} onChangeText={setConfirmation} secureTextEntry autoComplete="new-password" returnKeyType="done" onSubmitEditing={() => void submit()} />
        <ErrorBox message={action.error} />
        <Button title={a.t(action.busy ? "loading" : "savePassword")} onPress={() => void submit()} disabled={action.busy} />
      </Card>
    </Page>
  );
}
