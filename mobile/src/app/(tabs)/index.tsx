import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../../state";
import { groupInventoryByArticle } from "../../domain";
import { Button, colors, ErrorBox, Loading, Photo, styles } from "../../ui";

export default function Inventory() {
  const a = useApp();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    if (!a.session?.store) { setLoading(false); return; }
    setLoading(true); setError("");
    try { await a.refresh(); } catch (e) { setError(a.errorText(e)); } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { void load(); }, [a.session?.store?.id, a.revision]));
  if (!a.session?.store) return <View style={styles.content}><ErrorBox message={a.t("noStore")} /></View>;
  const groups = groupInventoryByArticle(a.products, query);
  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
      <FlatList
        data={groups}
        keyExtractor={(group) => group.artNo}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
        ListHeaderComponent={<View style={{ gap: 16 }}>
          <View style={[styles.row, { justifyContent: "space-between", alignItems: "center" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: "#214238", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="cube-outline" size={24} color={colors.green} />
              </View>
              <View>
                <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>OMBOR BOSHQARUVI</Text>
                <Text style={{ color: colors.ink, fontSize: 23, fontWeight: "900" }}>Ombor</Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={() => router.push("/form?mode=add")} style={{ width: 48, height: 48, borderRadius: 16, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="add" size={28} color={colors.green} />
            </Pressable>
          </View>
          <View><Text style={styles.h2}>Mahsulotlar</Text><Text style={styles.websiteSubtitle}>{a.t("inventorySubtitle")}</Text></View>
          <View style={styles.websiteSearch}><Ionicons name="search-outline" size={18} color="#94a3b8" /><TextInput accessibilityLabel={a.t("search")} value={query} onChangeText={setQuery} placeholder={a.t("search")} placeholderTextColor="#94a3b8" style={styles.websiteSearchInput} /></View>
          <ErrorBox message={error} retry={() => void load()} />
        </View>}
        ListEmptyComponent={loading ? <Loading /> : <View style={styles.websiteEmpty}><View style={styles.websiteEmptyIcon}><Ionicons name="cube-outline" size={26} color={colors.green} /></View><View style={styles.connectionChip}><View style={[styles.connectionDot, { backgroundColor: colors.green }]} /><Text style={styles.connectionText}>API ulanishini kutmoqda</Text></View><Text style={styles.websiteEmptyTitle}>{query ? a.t("noResults") : "Mahsulotlar hali yuklanmadi"}</Text><Text style={styles.websiteEmptyText}>{a.t("emptyHint")}</Text>{!query && <Button title="Mahsulot qo'shish" onPress={() => router.push("/form?mode=add")} />}<Text style={styles.websiteSubtitle}>Backend ulanishi kerak</Text></View>}
        renderItem={({ item: group }) => {
          const first = group.products[0];
          return <Pressable accessibilityRole="button" onPress={() => router.push(`/product/${first.variantId}`)}>
            <View style={[styles.card, styles.row, { padding: 13, borderRadius: 16, gap: 12 }]}>
              <Photo path={first.images?.[0]?.path} />
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.muted}>{a.t("artNo")}: {group.artNo}</Text>
                <Text style={styles.h2}>{first.name}</Text>
                <Text style={{ color: colors.green, fontSize: 17, fontWeight: "800" }}>{a.money(first.price)}</Text>
              </View>
            </View>
          </Pressable>;
        }}
      />
    </SafeAreaView>
  );
}
