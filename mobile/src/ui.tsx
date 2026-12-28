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
import { adjustQuantity } from "./domain";
import { operationGate } from "./operation";
export const colors = {
  bg: "#111a16",
  surface: "#1b2722",
  ink: "#f0f5f1",
  muted: "#a2b0a8",
  blue: "#58a989",
  green: "#58a989",
  greenSoft: "#203c32",
  navy: "#f0f5f1",
  amber: "#d89a2b",
  line: "#36473f",
  red: "#b43b3b",
};
export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  websiteHeader: { backgroundColor: colors.bg, borderBottomWidth: 1, borderBottomColor: colors.line, padding: 16, gap: 11, marginHorizontal: -18, marginTop: -18 },
  websiteTitle: { fontSize: 20, fontWeight: "800", color: colors.ink, letterSpacing: -0.7 },
  websiteSubtitle: { fontSize: 11, color: colors.muted, marginTop: 2 },
  websiteActions: { flexDirection: "row", gap: 7 },
  connectionChip: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.greenSoft },
  connectionDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  connectionText: { color: colors.green, fontSize: 11, fontWeight: "700" },
  websiteSearch: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 12, minHeight: 48 },
  websiteSearchInput: { flex: 1, fontSize: 14, color: colors.ink, paddingVertical: 8 },
  websiteEmpty: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 24, alignItems: "center", gap: 10, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 18, elevation: 4 },
  websiteEmptyIcon: { width: 56, height: 56, borderRadius: 17, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" },
  websiteEmptyTitle: { fontSize: 18, fontWeight: "700", color: colors.ink },
  websiteEmptyText: { fontSize: 14, color: colors.muted, textAlign: "center", marginBottom: 6 },
  content: { padding: 16, gap: 14, paddingBottom: 104 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: "#18312a",
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 7 },
    elevation: 3,
  },
  title: { fontSize: 22, fontWeight: "800", color: colors.ink, letterSpacing: -0.7 },
  h2: { fontSize: 17, fontWeight: "700", color: colors.ink },
  text: { fontSize: 15, color: colors.ink, lineHeight: 22 },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
    minHeight: 46,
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
  error: { backgroundColor: "#3a2426", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#6b3b3d" },
  photo: {
    width: 76,
    height: 76,
    borderRadius: 14,
    backgroundColor: colors.greenSoft,
  },
  bottomNavigation: { position: "absolute", left: 8, right: 8, bottom: 8, flexDirection: "row", gap: 4, padding: 7, borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface, elevation: 8 },
  navItem: { flex: 1, alignItems: "center", justifyContent: "center", gap: 3, minHeight: 50, borderRadius: 12, paddingVertical: 5 },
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
                ? "#3a2426"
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
        <View style={[styles.row, { flex: 1 }]}>
          <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="cube-outline" size={21} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.websiteSubtitle, { textTransform: "uppercase", letterSpacing: 1, fontWeight: "800" }]}>Ombor boshqaruvi</Text>
            <Text style={styles.websiteTitle}>Ombor</Text>
          </View>
        </View>
        {onAdd && <IconButton icon="add" label={a.t("add")} onPress={onAdd} />}
        <View style={[styles.connectionChip, { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.line }]}><View style={[styles.connectionDot, { backgroundColor: colors.muted }]} /><Text style={[styles.connectionText, { color: colors.muted }]}>API manzili sozlanmagan</Text></View>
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
              ? colors.greenSoft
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
                  : colors.ink,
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
          style={{ width: 52, height: 52, borderRadius: 14 }}
        />
        <TextInput
          accessibilityLabel={label}
          value={value}
          selectTextOnFocus
          keyboardType="number-pad"
          onChangeText={onChange}
          style={{
            minWidth: 52,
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
          style={{ width: 52, height: 52, borderRadius: 14 }}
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
              active && { backgroundColor: colors.greenSoft, borderColor: colors.green },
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
  footer,
}: {
  title: string;
  children: React.ReactNode;
  back?: boolean;
  footer?: React.ReactNode;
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
            contentContainerStyle={[styles.content, footer ? { paddingBottom: 16 } : undefined]}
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
          {footer && (
            <SafeAreaView edges={["bottom"]} style={{ backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line }}>
              <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 }}>{footer}</View>
            </SafeAreaView>
          )}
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
