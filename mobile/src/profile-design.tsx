import { Ionicons } from "@expo/vector-icons";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { initials } from "./domain";

const palette = {
  background: "#101a17",
  surface: "#1a2623",
  accent: "#5aa88a",
  selected: "#253f35",
  border: "#31423c",
  text: "#f1f5f3",
  muted: "#acbab4",
  danger: "#e98c8c",
};

type ProfilePageProps = {
  profile?: {
    shopName: string;
    role: string;
    name: string;
    phone: string | null;
    addPhone?: string;
    email: string | null;
    logoUri?: string;
    pendingRequests: number | null;
  };
  language?: "uz" | "ru";
  labels?: {
    edit: string;
    members: string;
    requests: string;
    integrations: string;
    language: string;
    logout: string;
    logoutAll: string;
  };
  showNavigation?: boolean;
  showEdit?: boolean;
  showManagement?: boolean;
  showTelegram?: boolean;
  busy?: boolean;
  error?: string;
  onEditShop?: () => void;
  onMembers?: () => void;
  onJoinRequests?: () => void;
  onTelegram?: () => void;
  onInstagram?: () => void;
  onAddPhone?: () => void;
  onLanguageChange?: (language: "uz" | "ru") => void;
  onLogout?: () => void;
  onLogoutAll?: () => void;
};

const mockProfile = {
  shopName: "Queen's Walk",
  role: "Egasi",
  name: "Shohrux Shamurotov",
  phone: "+998909014851",
  email: "shoxruh10n816wa@gmail.com",
  pendingRequests: 3,
};

const defaultLabels = {
  edit: "Do'konni tahrirlash",
  members: "Jamoa a'zolari",
  requests: "Kirish so'rovlari",
  integrations: "Integratsiyalar",
  language: "Til",
  logout: "Chiqish",
  logoutAll: "Barcha qurilmalardan chiqish",
};

const tabs = [
  { icon: "cube-outline", label: "Ombor" },
  { icon: "receipt-outline", label: "Sotuvlar" },
  { icon: "person-outline", label: "Profil" },
] as const;

export default function ProfilePage({
  profile = mockProfile,
  language = "uz",
  labels = defaultLabels,
  showNavigation = true,
  showEdit = true,
  showManagement = true,
  showTelegram = false,
  busy = false,
  error,
  onEditShop,
  onMembers,
  onJoinRequests,
  onTelegram,
  onInstagram,
  onAddPhone,
  onLanguageChange,
  onLogout,
  onLogoutAll,
}: ProfilePageProps = {}) {
  const [shopFirstWord = "", shopSecondWord = ""] = profile.shopName.trim().split(/\s+/);
  const ownerInfo = [
    { icon: "person-outline", text: profile.name },
    { icon: "call-outline", text: profile.phone || profile.addPhone || "" },
    { icon: "mail-outline", text: profile.email ?? "" },
  ] as const;
  return (
    <ScrollView style={styles.viewport} contentContainerStyle={[styles.screen, !showNavigation && styles.tabScreen, showTelegram && styles.compactScreen]}
      alwaysBounceVertical={false} overScrollMode="auto" showsVerticalScrollIndicator={false}>
      <Text accessibilityRole="header" style={styles.title}>Profil</Text>

      <View style={[styles.card, styles.shopHeader]}>
        <View style={styles.logo} accessibilityLabel={`${profile.shopName} logotipi`}>
          {profile.logoUri ? <Image source={{ uri: profile.logoUri }} style={styles.logoImage} /> : (
            <Text style={styles.logoInitials}>{initials(shopFirstWord, shopSecondWord)}</Text>
          )}
        </View>
        <View style={styles.shopDetails}>
          <Text style={styles.shopName}>{profile.shopName}</Text>
          <Text style={styles.secondaryText}>{profile.role}</Text>
        </View>
        {showEdit && <Pressable
          accessibilityRole="button"
          accessibilityLabel={labels.edit}
          disabled={busy}
          onPress={onEditShop}
          style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
        >
          <Ionicons name="create-outline" size={21} color={palette.accent} />
        </Pressable>}
      </View>

      <View style={[styles.card, styles.ownerCard]}>
        {ownerInfo.filter(({ text }) => Boolean(text)).map(({ icon, text }) => (
          <View key={icon} style={styles.infoRow}>
            <Ionicons name={icon} size={20} color={palette.accent} />
            <Text style={styles.rowText}>{text}</Text>
          </View>
        ))}
      </View>
      {!profile.phone && onAddPhone && <Pressable accessibilityRole="button" onPress={onAddPhone} disabled={busy}
        style={({ pressed }) => [styles.card, styles.compactRow, pressed && styles.pressed]}>
        <Ionicons name="call-outline" size={21} color={palette.accent} />
        <Text style={styles.rowText}>{profile.addPhone}</Text>
        <Ionicons name="chevron-forward" size={18} color={palette.muted} />
      </Pressable>}

      {(showManagement || showTelegram) && <View style={styles.card}>
        {showManagement && <>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onMembers}
            style={({ pressed }) => [styles.listRow, showTelegram && styles.compactRow, pressed && styles.pressed]}
          >
            <Ionicons name="people-outline" size={22} color={palette.accent} />
            <Text style={styles.rowText}>{labels.members}</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onJoinRequests}
            style={({ pressed }) => [styles.listRow, showTelegram && styles.compactRow, pressed && styles.pressed]}
          >
            <Ionicons name="person-add-outline" size={22} color={palette.accent} />
            <Text style={styles.rowText}>{labels.requests}</Text>
            {profile.pendingRequests !== null && profile.pendingRequests > 0 && <View style={styles.badge}>
              <Text style={styles.badgeText}>{profile.pendingRequests}</Text>
            </View>}
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </Pressable>
        </>}
        {showTelegram && <>
          {showManagement && <View style={styles.divider} />}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onTelegram}
            style={({ pressed }) => [styles.listRow, styles.compactRow, pressed && styles.pressed]}
          >
            <Ionicons name="paper-plane-outline" size={22} color={palette.accent} />
            <Text style={styles.rowText}>{labels.integrations} / Telegram</Text>
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </Pressable>
          {onInstagram && <>
            <View style={styles.divider} />
            <Pressable accessibilityRole="button" disabled={busy} onPress={onInstagram}
              style={({ pressed }) => [styles.listRow, styles.compactRow, pressed && styles.pressed]}>
              <Ionicons name="logo-instagram" size={22} color={palette.accent} />
              <Text style={styles.rowText}>{labels.integrations} / Instagram</Text>
              <Ionicons name="chevron-forward" size={18} color={palette.muted} />
            </Pressable>
          </>}
        </>}
      </View>}

      <View style={[styles.card, styles.languageRow]}>
        <Text style={styles.rowText}>{labels.language}</Text>
        <View style={styles.segmentedControl}>
          {(["uz", "ru"] as const).map((value) => {
            const selected = value === language;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                disabled={busy}
                onPress={() => onLanguageChange?.(value)}
                style={[styles.languageSegment, selected && styles.selectedSegment]}
              >
                <Text style={[styles.segmentText, selected && styles.selectedText]}>
                  {value}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.securityActions}>
        {!!error && <Text accessibilityRole="alert" style={styles.logoutAllText}>{error}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onLogout}
          style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
        >
          <Ionicons name="log-out-outline" size={20} color={palette.danger} />
          <Text style={styles.logoutText}>{labels.logout}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={onLogoutAll}
          style={styles.logoutAllButton}
        >
          <Text style={styles.logoutAllText}>{labels.logoutAll}</Text>
        </Pressable>
      </View>

      {showNavigation && <View style={styles.navigation}>
        {tabs.map(({ icon, label }) => {
          const active = label === "Profil";
          return (
            <View key={label} style={[styles.navItem, active && styles.activeNavItem]}>
              <Ionicons name={icon} size={22} color={active ? palette.accent : palette.muted} />
              <Text style={[styles.navLabel, active && styles.activeNavLabel]}>{label}</Text>
            </View>
          );
        })}
      </View>}
    </ScrollView>
  );
}

const fontFamily = Platform.select({ android: "Roboto", web: "Inter, Roboto, sans-serif", default: "System" });

const styles = StyleSheet.create({
  viewport: { flex: 1, backgroundColor: palette.background },
  screen: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 390,
    alignSelf: "center",
    backgroundColor: palette.background,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    gap: 12,
  },
  tabScreen: { paddingBottom: 84 },
  compactScreen: { gap: 8, paddingTop: 12 },
  title: {
    color: palette.text,
    fontFamily,
    fontWeight: "700",
    fontSize: 26,
    lineHeight: 32,
    marginBottom: 2,
  },
  card: { backgroundColor: palette.surface, borderColor: palette.border, borderWidth: 1, borderRadius: 18 },
  shopHeader: { flexDirection: "row", alignItems: "center", padding: 14, gap: 12 },
  logo: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#29483c", borderWidth: 1, borderColor: "#426b5a", alignItems: "center", justifyContent: "center" },
  logoInitials: { fontFamily, color: "#c4e6d8", fontSize: 20, fontWeight: "700", letterSpacing: -1 },
  logoImage: { width: 56, height: 56, borderRadius: 28 },
  shopDetails: { flex: 1, gap: 5 },
  shopName: { fontFamily, color: palette.text, fontSize: 19, fontWeight: "700" },
  secondaryText: { fontFamily, color: palette.muted, fontSize: 14 },
  editButton: { width: 44, height: 44, borderRadius: 13, backgroundColor: palette.selected, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.68 },
  ownerCard: { paddingVertical: 4, paddingHorizontal: 15 },
  infoRow: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 },
  rowText: { flex: 1, color: palette.text, fontFamily, fontSize: 15, fontWeight: "500" },
  listRow: { minHeight: 55, flexDirection: "row", alignItems: "center", paddingHorizontal: 15, gap: 12 },
  compactRow: { minHeight: 48 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: palette.border, marginLeft: 49, marginRight: 15 },
  badge: { minWidth: 25, height: 25, paddingHorizontal: 7, borderRadius: 13, backgroundColor: palette.accent, alignItems: "center", justifyContent: "center" },
  badgeText: { color: palette.background, fontFamily, fontSize: 13, fontWeight: "700" },
  languageRow: { flexDirection: "row", alignItems: "center", minHeight: 62, paddingHorizontal: 15, gap: 10 },
  segmentedControl: { flexDirection: "row", backgroundColor: palette.background, padding: 3, borderRadius: 14, gap: 3 },
  languageSegment: { width: 52, minHeight: 44, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  selectedSegment: { backgroundColor: palette.selected },
  segmentText: { fontFamily, color: palette.muted, fontWeight: "600", fontSize: 14 },
  selectedText: { color: palette.accent, fontWeight: "700" },
  securityActions: { marginTop: "auto", gap: 2 },
  logoutButton: { minHeight: 46, borderRadius: 14, borderWidth: 1, borderColor: "#684849", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  logoutText: { fontFamily, color: palette.danger, fontWeight: "600", fontSize: 15 },
  logoutAllButton: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  logoutAllText: { fontFamily, color: palette.danger, fontSize: 13, fontWeight: "500" },
  navigation: { flexDirection: "row", alignItems: "center", backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, padding: 6, gap: 5 },
  navItem: { flex: 1, minHeight: 58, alignItems: "center", justifyContent: "center", borderRadius: 13, gap: 5 },
  activeNavItem: { backgroundColor: palette.selected },
  navLabel: { fontFamily, color: palette.muted, fontSize: 12, fontWeight: "600" },
  activeNavLabel: { color: palette.accent, fontWeight: "700" },
});
