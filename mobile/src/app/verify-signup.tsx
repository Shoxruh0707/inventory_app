import { useEffect, useState } from "react";
import { Redirect, router } from "expo-router";
import { useApp } from "../state";
import { useAuthFlow } from "../auth-flow";
import { resendSeconds, secondsUntilExpiry, validateOtp } from "../domain";
import type { Session } from "../models";
import { Button, Card, ErrorBox, Field, Page, Txt, useAction } from "../ui";

type ChallengeResponse = { challengeId: string; expiresAt: string };

export default function VerifySignup() {
  const a = useApp();
  const flow = useAuthFlow();
  const action = useAction();
  const [code, setCode] = useState("");
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);
  const challenge = flow.state.signup;
  if (!challenge) return <Redirect href="/auth" />;
  const currentTime = now || challenge.sentAt;
  const resendIn = resendSeconds(challenge.sentAt, currentTime);
  const expiresIn = secondsUntilExpiry(challenge.expiresAt, currentTime);
  const verify = async () => {
    await action.run(async () => {
      validateOtp(code);
      const session = await a.api.request<Session>(
        "/api/auth/signup/verify",
        "POST",
        { challengeId: challenge.challengeId, code },
      );
      setCode("");
      flow.dispatch({ type: "signupCompleted" });
      a.setSession(session);
      router.replace("/");
    });
  };
  const resend = async () => {
    await action.run(async () => {
      const next = await a.api.request<ChallengeResponse>(
        "/api/auth/verification/resend",
        "POST",
        { challengeId: challenge.challengeId },
      );
      flow.dispatch({ type: "signupStarted", ...next, sentAt: Date.now() });
      setNow(Date.now());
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
        <Txt muted>
          {expiresIn > 0
            ? `${a.t("codeExpiresIn")} ${expiresIn}s`
            : a.t("codeExpired")}
        </Txt>
        <ErrorBox message={action.error} />
        <Button
          title={a.t(action.busy ? "loading" : "verify")}
          onPress={() => void verify()}
          disabled={action.busy || expiresIn === 0}
        />
        <Button
          title={
            resendIn > 0
              ? `${a.t("resendCode")} (${resendIn}s)`
              : a.t("resendCode")
          }
          tone="secondary"
          onPress={() => void resend()}
          disabled={action.busy || resendIn > 0}
        />
      </Card>
    </Page>
  );
}
