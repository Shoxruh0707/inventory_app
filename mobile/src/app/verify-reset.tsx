import { useState } from "react";
import { Redirect, router } from "expo-router";
import { useApp } from "../state";
import { useAuthFlow } from "../auth-flow";
import { validateOtp } from "../domain";
import { Button, Card, ErrorBox, Field, Page, Txt, useAction } from "../ui";

export default function VerifyReset() {
  const a = useApp();
  const flow = useAuthFlow();
  const action = useAction();
  const [code, setCode] = useState("");
  const challenge = flow.state.reset;
  if (!challenge) return <Redirect href="/password-reset" />;
  const verify = async () => {
    await action.run(async () => {
      validateOtp(code);
      const response = await a.api.request<{ resetToken: string }>(
        "/api/auth/password-reset/verify",
        "POST",
        { challengeId: challenge.challengeId, code },
      );
      setCode("");
      flow.dispatch({ type: "resetVerified", resetToken: response.resetToken });
      router.push("/new-password");
    });
  };
  return (
    <Page title={a.t("verifyEmail")} back>
      <Card>
        <Txt>{a.t("verificationCodeHint")}</Txt>
        <Field
          label={a.t("verificationCode")}
          value={code}
          onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={6}
          returnKeyType="done"
          onSubmitEditing={() => void verify()}
        />
        <ErrorBox message={action.error} />
        <Button title={a.t(action.busy ? "loading" : "verify")} onPress={() => void verify()} disabled={action.busy} />
      </Card>
    </Page>
  );
}
