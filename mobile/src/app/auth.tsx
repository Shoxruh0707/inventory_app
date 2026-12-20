import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useApp } from "../state";
import { useAuthFlow } from "../auth-flow";
import { validateVerifiedSignup } from "../domain";
import type { Session } from "../models";
import {
  Button,
  Card,
  Chips,
  colors,
  ErrorBox,
  Field,
  Page,
  styles,
  Txt,
  useAction,
} from "../ui";

type SignupChallenge = { challengeId: string; expiresAt: string };

export default function Auth() {
  const a = useApp();
  const flow = useAuthFlow();
  const action = useAction();
  const [signup, setSignup] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const fnameRef = useRef<TextInput>(null);
  const lnameRef = useRef<TextInput>(null);
  const emailRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmationRef = useRef<TextInput>(null);
  const [form, setForm] = useState({
    fname: "",
    lname: "",
    email: "",
    phoneNumber: "+998",
    password: "",
    passwordConfirmation: "",
  });
  if (a.session) return <Redirect href="/" />;
  const field = (key: keyof typeof form) => ({
    label: a.t(key === "phoneNumber" ? "phone" : key),
    value: form[key],
    onChangeText: (value: string) =>
      setForm((current) => ({ ...current, [key]: value })),
  });
  async function submit() {
    await action.run(async () => {
      if (signup) {
        const body = {
          fname: form.fname.trim(),
          lname: form.lname.trim(),
          email: form.email.trim().toLocaleLowerCase(),
          phoneNumber: form.phoneNumber.trim(),
          password: form.password,
          passwordConfirmation: form.passwordConfirmation,
        };
        validateVerifiedSignup(body);
        const challenge = await a.api.request<SignupChallenge>(
          "/api/auth/signup/start",
          "POST",
          body,
        );
        setForm((current) => ({
          ...current,
          password: "",
          passwordConfirmation: "",
        }));
        flow.dispatch({
          type: "signupStarted",
          ...challenge,
          sentAt: Date.now(),
        });
        router.push("/verify-signup");
        return;
      }
      if (!form.phoneNumber.trim() || !form.password)
        throw new Error("required");
      const session = await a.api.request<Session>(
        "/api/auth/login",
        "POST",
        { phoneNumber: form.phoneNumber.trim(), password: form.password },
      );
      setForm((current) => ({ ...current, password: "" }));
      a.setSession(session);
      router.replace("/");
    });
  }
  return (
    <Page title="">
      <View style={{ paddingTop: 10, paddingBottom: 8, gap: 10 }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 17,
            backgroundColor: colors.greenSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="cube-outline" size={27} color={colors.green} />
        </View>
        <Text style={[styles.title, { color: colors.navy }]}>Ombor</Text>
        <Text style={[styles.h2, { fontSize: 17 }]}>{a.t("welcome")}</Text>
        <Txt muted>{a.t("subtitle")}</Txt>
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            padding: 3,
            borderRadius: 12,
            backgroundColor: colors.surface,
          }}
        >
          {([false, true] as const).map((value) => {
            const active = signup === value;
            return (
              <Pressable
                key={String(value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setSignup(value);
                  action.setError("");
                }}
                style={{
                  paddingHorizontal: 15,
                  paddingVertical: 9,
                  borderRadius: 10,
                  backgroundColor: active ? colors.greenSoft : "transparent",
                }}
              >
                <Text
                  style={{
                    color: active ? colors.green : colors.muted,
                    fontWeight: "700",
                  }}
                >
                  {a.t(value ? "signup" : "login")}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Chips
          values={["uz", "ru"]}
          value={a.language}
          onChange={(value) => void a.setLanguage(value as "uz" | "ru")}
        />
      </View>
      <Card>
        <Text style={styles.h2}>
          {a.t(signup ? "createAccount" : "welcomeBack")}
        </Text>
        {signup && (
          <>
            <Field
              {...field("fname")}
              inputRef={fnameRef}
              returnKeyType="next"
              onSubmitEditing={() => lnameRef.current?.focus()}
              maxLength={20}
            />
            <Field
              {...field("lname")}
              inputRef={lnameRef}
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              maxLength={20}
            />
            <Field
              {...field("email")}
              inputRef={emailRef}
              returnKeyType="next"
              onSubmitEditing={() => phoneRef.current?.focus()}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              maxLength={254}
            />
          </>
        )}
        <Field
          {...field("phoneNumber")}
          inputRef={phoneRef}
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          keyboardType="phone-pad"
          autoComplete="tel"
          autoCapitalize="none"
        />
        <Field
          {...field("password")}
          inputRef={passwordRef}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={signup ? "new-password" : "current-password"}
          returnKeyType={signup ? "next" : "done"}
          onSubmitEditing={() =>
            signup ? confirmationRef.current?.focus() : void submit()
          }
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={a.t(
                showPassword ? "hidePassword" : "showPassword",
              )}
              hitSlop={10}
              onPress={() => setShowPassword((value) => !value)}
              style={{ padding: 8 }}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={21}
                color={colors.muted}
              />
            </Pressable>
          }
        />
        {signup && (
          <Field
            {...field("passwordConfirmation")}
            inputRef={confirmationRef}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
        {!signup && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/password-reset")}
          >
            <Text style={{ color: colors.green, fontWeight: "700" }}>
              {a.t("forgotPassword")}
            </Text>
          </Pressable>
        )}
        <ErrorBox message={action.error} />
        <Button
          title={a.t(action.busy ? "loading" : signup ? "sendCode" : "login")}
          onPress={() => void submit()}
          disabled={action.busy}
        />
      </Card>
    </Page>
  );
}
