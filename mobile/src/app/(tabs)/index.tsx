import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "../../state";
import { can, filterInventory } from "../../domain";
import {
  Button,
  AppHeader,
  colors,
  ErrorBox,
  Loading,
  Photo,
  styles,
  Txt,
} from "../../ui";
export default function Inventory() {
  const a = useApp();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    if (!a.session?.store) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      await a.refresh();
    } catch (e) {
      setError(a.errorText(e));
    } finally {
      setLoading(false);
    }
  };
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [a.session?.store?.id, a.revision]),
  );
  if (!a.session?.store)
    return (
      <View style={styles.content}>
        <ErrorBox message={a.t("noStore")} />
      </View>
    );
  const list = filterInventory(a.products, query);
  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
      <FlatList
        data={list}
        keyExtractor={(p) => String(p.variantId)}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} />
        }
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <AppHeader
              onAdd={can(a.session, "mutateInventory") ? () => router.push("/form?mode=add") : undefined}
            />
            <View>
              <Text style={styles.h2}>{a.t("inventory")}</Text>
              <Text style={styles.websiteSubtitle}>{a.t("inventorySubtitle")}</Text>
            </View>
            <View style={styles.websiteSearch}>
              <Ionicons name="search-outline" size={18} color="#94a3b8" />
              <TextInput
                accessibilityLabel={a.t("search")}
                value={query}
                onChangeText={setQuery}
                placeholder={a.t("search")}
                placeholderTextColor="#94a3b8"
                style={styles.websiteSearchInput}
              />
            </View>
            <ErrorBox message={error} retry={() => void load()} />
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <Loading />
          ) : (
            <View style={styles.websiteEmpty}>
              <View style={styles.websiteEmptyIcon}>
                <Ionicons name="cube-outline" size={34} color="#94a3b8" />
              </View>
              <Text style={styles.websiteEmptyTitle}>
                {a.t(query ? "noResults" : "empty")}
              </Text>
              <Text style={styles.websiteEmptyText}>{a.t("emptyHint")}</Text>
              {can(a.session, "mutateInventory") && (
                <Button
                  title={a.t("add")}
                  onPress={() => router.push("/form?mode=add")}
                />
              )}
            </View>
          )
        }
        renderItem={({ item: p }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/product/${p.variantId}`)}
          >
            <View
              style={[
                styles.card,
                { padding: 13, borderRadius: 16, gap: 10 },
              ]}
            >
              <View style={styles.row}>
                <Photo path={p.images?.[0]?.path} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.h2}>{p.artNo}</Text>
                  <Txt>{p.name}</Txt>
                  <Txt muted>
                    {p.colour} · {p.material}
                  </Txt>
                </View>
                <Text>›</Text>
              </View>
              <View style={{ ...styles.row, justifyContent: "space-between" }}>
                <Text style={{ fontWeight: "800", color: colors.green }}>
                  {a.money(p.price)}
                </Text>
                <Txt muted>
                  {p.quantity} {a.t("pairs")} ·{" "}
                  {(p.boxStock ?? []).reduce(
                    (n, b) => n + Number(b.quantity),
                    0,
                  )}{" "}
                  {a.t("boxes")}
                </Txt>
              </View>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
