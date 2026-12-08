import React, { createContext, useContext, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type ScrollView as NativeScrollView,
  type TextInput as NativeTextInput,
  type TextInputProps,
  type View as NativeView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp, ORIGIN } from "./state";
import { adjustQuantity, initials, roleTranslationKey } from "./domain";
import { operationGate } from "./operation";
export const colors = {
  bg: "#f4f6f3",
  surface: "#ffffff",
  ink: "#17211b",
  muted: "#66736b",
  blue: "#176b4d",
  green: "#176b4d",
  greenSoft: "#e8f4ee",
  navy: "#18312a",
  amber: "#d89a2b",
  line: "#dfe6e1",
  red: "#b43b3b",
};
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  websiteHeader: { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.line, padding: 16, gap: 12, marginHorizontal: -18, marginTop: -18 },
  websiteTitle: { fontSize: 20, fontWeight: "800", color: colors.ink },
  websiteSubtitle: { fontSize: 12, color: colors.muted, marginTop: 2 },
  websiteActions: { flexDirection: "row", gap: 7 },
  websiteSearch: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fff", borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 9, paddingHorizontal: 12, minHeight: 44 },
  websiteSearchInput: { flex: 1, fontSize: 14, color: colors.ink, paddingVertical: 8 },
  websiteEmpty: { backgroundColor: "#fff", borderWidth: 2, borderStyle: "dashed", borderColor: "#cbd5e1", borderRadius: 18, padding: 28, alignItems: "center", gap: 10 },
  websiteEmptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" },
  websiteEmptyTitle: { fontSize: 18, fontWeight: "700", color: colors.ink },
  websiteEmptyText: { fontSize: 14, color: colors.muted, textAlign: "center", marginBottom: 6 },
  content: { padding: 18, gap: 14, paddingBottom: 56 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: "#18312a",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  title: { fontSize: 26, fontWeight: "800", color: colors.ink },
  h2: { fontSize: 18, fontWeight: "700", color: colors.ink },
  text: { fontSize: 15, color: colors.ink, lineHeight: 22 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
    minHeight: 48,
  },
  button: {
    minHeight: 48,
    borderRadius: 12,
    padding: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 15, fontWeight: "700" },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  error: { backgroundColor: "#fef2f2", padding: 14, borderRadius: 12 },
  photo: {
    width: 76,
    height: 76,
    borderRadius: 14,
    backgroundColor: "#e2e8f0",
  },
});

const FocusScrollContext = createContext<((input: NativeTextInput) => void) | null>(null);

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function IconButton({
  icon,
  label,
  tone = "neutral",
  size = 20,
  style,
  ...props
}: Omit<PressableProps, "children"> & {
  icon: IconName;
  label: string;
  tone?: "neutral" | "primary" | "danger";
  size?: number;
}) {
  const foreground =
    tone === "primary" ? "#fff" : tone === "danger" ? colors.red : colors.ink;
  const background =
    tone === "primary"
      ? colors.green
      : tone === "danger"
        ? "#fdecec"
        : colors.surface;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      {...props}
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: background,
          borderWidth: tone === "neutral" ? 1 : 0,
          borderColor: colors.line,
          opacity: props.disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        typeof style === "function" ? style({ pressed }) : style,
      ]}
    >
      <Ionicons name={icon} size={size} color={foreground} />
    </Pressable>
  );
}

export function AppHeader({ onAdd }: { onAdd?: () => void }) {
  const a = useApp();
  const user = a.session?.user;
  const store = a.session?.store;
  if (!user || !store) return null;
  return (
    <View style={styles.websiteHeader}>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.websiteTitle, { color: colors.green }]}>Ombor</Text>
          <Text style={styles.websiteSubtitle} numberOfLines={1}>
            {store.storeName}
          </Text>
        </View>
        {onAdd && (
          <IconButton icon="add" label={a.t("add")} tone="primary" onPress={onAdd} />
        )}
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 14,
            backgroundColor: colors.greenSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.green, fontWeight: "800" }}>
            {initials(user.fname, user.lname)}
          </Text>
        </View>
      </View>
      <View>
        <Text style={{ color: colors.ink, fontWeight: "700" }} numberOfLines={1}>
          {user.fname} {user.lname}
        </Text>
        <Text style={styles.websiteSubtitle}>
          {a.t(roleTranslationKey(store.storeRole))}
        </Text>
      </View>
    </View>
  );
}
export function Txt({
  children,
  muted = false,
}: {
  children: React.ReactNode;
  muted?: boolean;
}) {
  return <Text style={muted ? styles.muted : styles.text}>{children}</Text>;
}
export function Card({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}
export function Button({
  title,
  onPress,
  disabled = false,
  tone = "primary",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "primary" | "secondary" | "danger" | "green";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor:
            tone === "secondary"
              ? "#eaf0ff"
              : tone === "danger"
                ? "#fef2f2"
                : tone === "green"
                  ? colors.green
                  : colors.blue,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          {
            color:
              tone === "secondary"
                ? colors.blue
                : tone === "danger"
                  ? colors.red
                  : "#fff",
          },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({
  label,
  right,
  inputRef,
  ...props
}: TextInputProps & {
  label: string;
  right?: React.ReactNode;
  inputRef?: React.RefObject<NativeTextInput | null>;
}) {
  const [focused, setFocused] = useState(false);
  const focusScroll = useContext(FocusScrollContext);
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.muted, focused && { color: colors.green, fontWeight: "700" }]}>
        {label}
      </Text>
      <View
        style={[
          styles.input,
          { flexDirection: "row", alignItems: "center", paddingVertical: 0 },
          focused && { borderColor: colors.green, borderWidth: 2 },
        ]}
      >
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          placeholderTextColor="#8a9690"
          {...props}
          onFocus={(event) => {
            setFocused(true);
            if (focusScroll && inputRef?.current)
              setTimeout(() => {
                if (inputRef.current) focusScroll(inputRef.current);
              }, 60);
            props.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            props.onBlur?.(event);
          }}
          style={[{ flex: 1, minHeight: 46, fontSize: 16, color: colors.ink }, props.style]}
        />
        {right}
      </View>
    </View>
  );
}

export function QuantityStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View
      style={{
        width: "48%",
        minWidth: 146,
        flexBasis: "45%",
        flexGrow: 1,
        gap: 7,
        padding: 10,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.surface,
      }}
    >
      <Text style={{ textAlign: "center", fontWeight: "800", color: colors.navy }}>
        {label}
      </Text>
      <View style={[styles.row, { gap: 6, justifyContent: "center" }]}>
        <IconButton
          icon="remove"
          label={`${label} −`}
          disabled={value === "0"}
          onPress={() => onChange(adjustQuantity(value, -1))}
          style={{ width: 44, height: 44, borderRadius: 12 }}
        />
        <TextInput
          accessibilityLabel={label}
          value={value}
          selectTextOnFocus
          keyboardType="number-pad"
          onChangeText={onChange}
          style={{
            minWidth: 42,
            height: 38,
            textAlign: "center",
            color: colors.ink,
            fontWeight: "800",
            borderBottomWidth: 1,
            borderBottomColor: colors.line,
          }}
        />
        <IconButton
          icon="add"
          label={`${label} +`}
          onPress={() => onChange(adjustQuantity(value, 1))}
          style={{ width: 44, height: 44, borderRadius: 12 }}
        />
      </View>
    </View>
  );
}
export function Chips({
  values,
  value,
  onChange,
  multiple = false,
}: {
  values: string[];
  value: string | string[];
  onChange: (v: string) => void;
  multiple?: boolean;
}) {
  const { t } = useApp();
  return (
    <View style={styles.wrap}>
      {values.map((v) => {
        const active = multiple ? (value as string[]).includes(v) : value === v;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            key={v}
            onPress={() => onChange(v)}
            style={[
              styles.chip,
              active && { backgroundColor: "#dbeafe", borderColor: "#93c5fd" },
            ]}
          >
            <Text
              style={{
                color: active ? colors.blue : colors.ink,
                fontWeight: active ? "700" : "400",
              }}
            >
              {t(v)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Page({
  title,
  children,
  back = false,
}: {
  title: string;
  children: React.ReactNode;
  back?: boolean;
}) {
  const { t } = useApp();
  const scrollRef = useRef<NativeScrollView>(null);
  const contentRef = useRef<NativeView>(null);
  const scrollToFocused = (input: NativeTextInput) => {
    input.measureLayout(
      contentRef.current as unknown as number,
      (_x, y) => {
        const viewportHeight = Dimensions.get("window").height;
        scrollRef.current?.scrollTo({
          y: Math.max(0, y - Math.min(120, viewportHeight * 0.15)),
          animated: true,
        });
      },
      () => undefined,
    );
  };
  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
      <FocusScrollContext.Provider value={scrollToFocused}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <ScrollView
            ref={scrollRef}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
            contentContainerStyle={styles.content}
          >
            <View ref={contentRef} style={{ gap: 14 }}>
              {back && (
                <Pressable accessibilityRole="button" onPress={() => router.back()}>
                  <Text style={{ color: colors.blue, fontSize: 16 }}>
                    ‹ {t("back")}
                  </Text>
                </Pressable>
              )}
              {!!title && <Text style={styles.title}>{title}</Text>}
              {children}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </FocusScrollContext.Provider>
    </SafeAreaView>
  );
}
export function ErrorBox({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  const { t } = useApp();
  if (!message) return null;
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <Text style={{ color: colors.red, lineHeight: 22 }}>{message}</Text>
      {retry && <Button title={t("retry")} onPress={retry} tone="secondary" />}
    </View>
  );
}
export function Loading() {
  return (
    <ActivityIndicator
      size="large"
      color={colors.blue}
      style={{ padding: 30 }}
    />
  );
}
export function Photo({ path, size = 76 }: { path?: string; size?: number }) {
  return path ? (
    <Image
      source={{ uri: path.startsWith("/") ? ORIGIN + path : path }}
      style={[styles.photo, { width: size, height: size }]}
      resizeMode="cover"
    />
  ) : (
    <View
      style={[
        styles.photo,
        {
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
        },
      ]}
    >
      <Text style={{ fontSize: 30, color: "#94a3b8" }}>◇</Text>
    </View>
  );
}
export function useAction(operationKey = "global") {
  const { errorText } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return {
    busy,
    error,
    setError,
    run: async (fn: () => Promise<void>) => {
      if (!operationGate.acquire(operationKey)) return;
      setBusy(true);
      setError("");
      try {
        await fn();
      } catch (e) {
        setError(errorText(e));
      } finally {
        operationGate.release(operationKey);
        setBusy(false);
      }
    },
  };
}
export function confirm(
  title: string,
  message: string,
  yes: string,
  no: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (Platform.OS === "web") {
      resolve(globalThis.confirm(message));
      return;
    }
    Alert.alert(
      title,
      message,
      [
        { text: no, style: "cancel", onPress: () => resolve(false) },
        { text: yes, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
