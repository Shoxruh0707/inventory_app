import React, { useCallback, useState } from "react";
import { FlatList, Linking, Platform, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "../../state";
import type { TelegramOrder } from "../../models";
import { Button, Card, colors, ErrorBox, Loading, Photo, styles, Txt, useAction } from "../../ui";

type Filter = "all" | TelegramOrder["status"];
export default function Orders() {
  const a = useApp();
  const action = useAction("telegram-order-status");
  const [filter, setFilter] = useState<Filter>("pending");
  const [items, setItems] = useState<TelegramOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await a.api.request<{ data: TelegramOrder[] }>(`/api/orders?status=${filter}`);
      setItems(response.data);
    } catch (e) {
      setItems([]);
      setError(a.errorText(e));
    } finally { setLoading(false); }
  };
  useFocusEffect(useCallback(() => { void load(); }, [filter, a.revision, a.session?.store?.id]));
  const setStatus = (order: TelegramOrder, status: "confirmed" | "rejected") => {
    void action.run(async () => {
      await a.api.request(`/api/orders/${order.id}`, "PATCH", { status });
      a.changed();
      await load();
    });
  };
  const openYandexMaps = async (latitude: number, longitude: number) => {
    const point = `${longitude},${latitude}`;
    const appUrl = `yandexmaps://maps.yandex.com/?ll=${point}&z=16`;
    const webUrl = `https://yandex.com/maps/?ll=${point}&z=16`;
    if (Platform.OS === "web") {
      await Linking.openURL(webUrl).catch(() => undefined);
      return;
    }
    try { await Linking.openURL(appUrl); }
    catch { await Linking.openURL(webUrl).catch(() => undefined); }
  };
  const filters: Filter[] = ["pending", "confirmed", "rejected", "all"];
  const label = (status: Filter) => a.t(status === "all" ? "allOrders" : `order_${status}`);
  return <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
    <FlatList
      data={items}
      keyExtractor={order => String(order.id)}
      contentContainerStyle={styles.content}
      ListHeaderComponent={<View style={{ gap: 14 }}>
        <Text style={styles.title}>{a.t("orders")}</Text>
        <View style={styles.wrap}>{filters.map(status => <Pressable key={status} accessibilityRole="button" onPress={() => setFilter(status)} style={[styles.chip, filter === status && { backgroundColor: colors.greenSoft, borderColor: colors.green }]}><Text style={{ color: filter === status ? colors.green : colors.muted, fontWeight: "700" }}>{label(status)}</Text></Pressable>)}</View>
        <ErrorBox message={error || action.error} retry={() => void load()} />
        {loading && <Loading />}
      </View>}
      ListEmptyComponent={!loading ? <Card><Txt muted>{a.t("orders_empty")}</Txt></Card> : null}
      renderItem={({ item }) => <Card>
        <View style={[styles.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.h2}>#{item.id} · {item.customerName}</Text>
            <Txt>{item.phoneNumber}</Txt>
          </View>
          <Text style={{ color: item.status === "pending" ? colors.amber : colors.green, fontWeight: "800" }}>{label(item.status)}</Text>
        </View>
        <View style={{ gap: 8 }}>{item.items.map((product, index) => <View key={`${product.variantId}-${product.size}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: index ? 1 : 0, borderColor: colors.line, paddingTop: index ? 8 : 0 }}>
          <Photo path={product.imagePath ?? undefined} size={68} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.text, { fontWeight: "700" }]}>{product.artNo} · {product.name}</Text>
            <Txt muted>{product.colour} · {product.material} · {product.size}-o‘lcham · {product.quantity} juft</Txt>
            <Txt>{a.money(product.lineTotal)}</Txt>
          </View>
        </View>)}</View>
        <View style={{ borderTopWidth: 1, borderColor: colors.line, paddingTop: 10, gap: 5 }}>
          <View style={[styles.row, { justifyContent: "space-between" }]}><Txt muted>{a.t("order_total")}</Txt><Text style={{ color: colors.green, fontSize: 17, fontWeight: "800" }}>{a.money(item.total)}</Text></View>
          <Txt muted>{item.deliveryMethod === "yandex" ? "Yandex orqali yetkazish manzili" : item.deliveryMethod === "uzpost" ? "Tanlangan UzPost filiali" : a.t("order_location")}</Txt>
          {item.deliveryMethod === "yandex" && item.deliveryAddress ? <Txt>{item.deliveryAddress}</Txt> : null}
          {item.deliveryMethod === "uzpost" ? <View style={{ gap: 3 }}>
            <Txt>{item.uzpostBranchName || "UzPost filiali"}{item.uzpostBranchIndex ? ` · ${item.uzpostBranchIndex}` : ""}</Txt>
            {item.uzpostBranchAddress ? <Txt muted>{item.uzpostBranchAddress}</Txt> : null}
          </View> : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="Google Maps" tone="secondary" onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`).catch(() => undefined)} /></View>
            <View style={{ flex: 1 }}><Button title="Yandex Maps" tone="secondary" onPress={() => void openYandexMaps(item.latitude, item.longitude)} /></View>
          </View>
          <Txt muted>{a.t("order_received")}: {item.createdAt}</Txt>
        </View>
        {item.status === "pending" && <View style={{ flexDirection: "row", gap: 9 }}>
          <View style={{ flex: 1 }}><Button title={a.t("order_confirm")} disabled={action.busy} onPress={() => setStatus(item, "confirmed")} /></View>
          <View style={{ flex: 1 }}><Button title={a.t("order_reject")} tone="danger" disabled={action.busy} onPress={() => setStatus(item, "rejected")} /></View>
        </View>}
      </Card>}
    />
  </SafeAreaView>;
}
