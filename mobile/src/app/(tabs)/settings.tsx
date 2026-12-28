import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ORIGIN, useApp } from "../../state";
import { can, roleTranslationKey } from "../../domain";
import { unwrapData } from "../../api-core";
import type { JoinRequest } from "../../models";
import ProfilePage from "../../profile-design";
import { confirm, useAction } from "../../ui";

export default function Settings() {
  const a = useApp();
  const action = useAction("settings-security");
  const store = a.session?.store;
  const user = a.session?.user;
  const canManage = can(a.session, "manageSellers");
  const [pendingRequests, setPendingRequests] = useState<number | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPendingRequests(null);
    if (canManage && store?.id) {
      void a.api.request<JoinRequest[] | { success: true; data: JoinRequest[] }>("/api/store/join-requests")
        .then((response) => {
          if (active) setPendingRequests(unwrapData(response).length);
        })
        .catch(() => undefined);
    }
    return () => { active = false; };
  }, [a.api, canManage, store?.id]));
  const leave = async (all: boolean) => {
    await action.run(async () => {
      if (!(await confirm(
        a.t(all ? "signoutAll" : "logout"),
        a.t("confirmAction"),
        a.t("confirm"),
        a.t("cancel"),
      ))) return;
      if (all) {
        await a.api.request("/api/auth/signout-all", "POST");
        a.clearSession();
      } else await a.signout();
      router.replace("/auth");
    });
  };
  if (!store || !user) return null;
  const logoUri = store.storeImage?.startsWith("/") ? ORIGIN + store.storeImage : store.storeImage ?? undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#101a17" }} edges={["top", "left", "right"]}>
      <ProfilePage
        profile={{ shopName: store.storeName, role: a.t(roleTranslationKey(store.storeRole)),
          name: `${user.fname} ${user.lname}`, phone: user.phoneNumber, addPhone: a.t("phoneOptional"), email: user.email,
          logoUri, pendingRequests }}
        language={a.language}
        labels={{ edit: a.t("editStoreProfile"), members: a.t("members"), requests: a.t("joinRequests"),
          integrations: a.t("integrations"), language: a.t("language"), logout: a.t("logout"), logoutAll: a.t("signoutAll") }}
        showNavigation={false}
        showEdit={can(a.session, "editStore")}
        showManagement={canManage}
        showTelegram={store.storeRole === "owner"}
        busy={action.busy}
        error={action.error}
        onEditShop={() => router.push("/edit-store")}
        onMembers={() => router.push("/members")}
        onJoinRequests={() => router.push("/join-requests")}
        onTelegram={() => router.push("/telegram-integration")}
        onInstagram={() => router.push("/instagram-integration")}
        onAddPhone={() => router.push("/profile-phone")}
        onLanguageChange={(value) => void action.run(() => a.setLanguage(value))}
        onLogout={() => void leave(false)}
        onLogoutAll={() => void leave(true)}
      />
    </SafeAreaView>
  );
}
