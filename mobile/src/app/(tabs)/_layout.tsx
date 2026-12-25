import { Tabs, Redirect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../../state";
import { Loading, colors } from "../../ui";
export default function TabsLayout() {
  const a = useApp();
  if (!a.ready) return <Loading />;
  if (!a.session) return <Redirect href="/auth" />;
  if (!a.session.store) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarStyle: { position: "absolute", left: 8, right: 8, bottom: 8, height: 64, paddingBottom: 7, paddingTop: 7, borderTopWidth: 1, borderTopColor: colors.line, borderRadius: 18, backgroundColor: colors.surface, shadowColor: "#000", shadowOpacity: 0.28, shadowRadius: 18, shadowOffset: { width: 0, height: 7 }, elevation: 8 },
        tabBarLabelStyle: { fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: a.t("inventory"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cube-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: a.t("sales"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: a.t("orders"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bag-handle-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Profil",
          tabBarInactiveTintColor: "#acbab4",
          tabBarActiveTintColor: "#5aa88a",
          tabBarActiveBackgroundColor: "#253f35",
          tabBarItemStyle: { borderRadius: 13, marginHorizontal: 4 },
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
