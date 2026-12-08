import React, { useCallback, useRef, useState } from "react";
import { FlatList, Platform, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useApp } from "../../state";
import {
  can,
  localDate,
  orderSalesNewest,
  selectDate,
  shiftLocalDate,
  totals,
  validDate,
} from "../../domain";
import type { Sale } from "../../models";
import {
  Card,
  colors,
  confirm,
  ErrorBox,
  IconButton,
  Loading,
  Photo,
  styles,
  Txt,
  useAction,
} from "../../ui";
export default function Sales() {
  const a = useApp();
  const action = useAction();
  const [date, setDate] = useState(localDate());
  const [loadedDate, setLoadedDate] = useState(date);
  const [items, setItems] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const [costVisible, setCostVisible] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const load = async () => {
    const token = ++generation.current;
    if (!a.session?.store) {
      setItems([]);
      return;
    }
    if (!validDate(date)) {
      setError(a.t("invalidDate"));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await a.api.request<{
        data: {
          date: string;
          viewer: { canViewLandingPrice: boolean };
          items: Sale[];
        };
      }>(`/api/sold-products?date=${encodeURIComponent(date)}`);
      if (token !== generation.current) return;
      setItems(orderSalesNewest(response.data.items));
      setLoadedDate(response.data.date);
      setCostVisible(
        can(a.session, "viewLandingPrice") &&
          response.data.viewer.canViewLandingPrice,
      );
    } catch (e) {
      if (token === generation.current) {
        setItems([]);
        setError(a.errorText(e));
      }
    } finally {
      if (token === generation.current) setLoading(false);
    }
  };
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        generation.current++;
      };
    }, [a.revision, a.session?.store?.id, date]),
  );
  const summary = totals(items);
  const selectedDate = (() => {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  })();
  const displayDate = new Intl.DateTimeFormat(
    a.language === "uz" ? "uz-UZ" : "ru-RU",
    { day: "2-digit", month: "short", year: "numeric" },
  ).format(selectedDate);
  const cancel = async (s: Sale) => {
    await action.run(async () => {
      if (
        !(await confirm(
          a.t("cancelSale"),
          `${s.artNo} · ${s.quantity} ${a.t(s.saleType === "box" ? "boxes" : "pairs")}`,
          a.t("confirm"),
          a.t("cancel"),
        ))
      )
        return;
      await a.api.request(
        `/api/sold-products/${encodeURIComponent(s.id)}/cancel`,
        "POST",
      );
      a.changed();
      await load();
    });
  };
  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
      <FlatList
        data={items}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={{ gap: 16 }}>
            <Text style={styles.title}>{a.t("sales")}</Text>
            {!a.session?.store && <ErrorBox message={a.t("noStore")} />}
            <Card>
              <View style={[styles.row, { justifyContent: "space-between" }]}>
                <IconButton
                  icon="chevron-back"
                  label={a.t("previousDay")}
                  disabled={loading}
                  onPress={() => setDate(shiftLocalDate(date, -1))}
                />
                {Platform.OS === "web" ? (
                  <View style={{ flex: 1, alignItems: "center" }}>
                    {React.createElement("input", {
                      type: "date",
                      value: date,
                      "aria-label": a.t("chooseDate"),
                      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                        setDate(selectDate(event.currentTarget.value, date)),
                      style: {
                        minHeight: 44,
                        border: `1px solid ${colors.line}`,
                        borderRadius: 12,
                        padding: "0 12px",
                        color: colors.ink,
                        background: colors.surface,
                        fontWeight: 700,
                      },
                    })}
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={a.t("chooseDate")}
                    onPress={() => setPickerVisible(true)}
                    style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ color: colors.ink, fontWeight: "800" }}>
                      {displayDate}
                    </Text>
                  </Pressable>
                )}
                <IconButton
                  icon="chevron-forward"
                  label={a.t("nextDay")}
                  disabled={loading}
                  onPress={() => setDate(shiftLocalDate(date, 1))}
                />
              </View>
              {pickerVisible && Platform.OS !== "web" && (
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display={Platform.OS === "ios" ? "inline" : "default"}
                  accentColor={colors.green}
                  onChange={(_, value) => {
                    setPickerVisible(false);
                    if (value) setDate(localDate(value));
                  }}
                />
              )}
            </Card>
            <Card>
              <Txt muted>
                {loadedDate} · {a.t("revenue")}
              </Txt>
              <Text style={styles.title}>{a.money(summary.revenue)}</Text>
              {can(a.session, "viewLandingPrice") && costVisible && (
                <Txt>
                  {a.t("profit")}: {a.money(summary.profit)}
                </Txt>
              )}
            </Card>
            <ErrorBox message={error} retry={() => void load()} />
            <ErrorBox message={action.error} />
            {loading && <Loading />}
          </View>
        }
        ListEmptyComponent={
          !loading ? (
            <Card>
              <Txt muted>{a.t("noSales")}</Txt>
            </Card>
          ) : null
        }
        renderItem={({ item: s }) => (
          <View style={[styles.card, { padding: 13, opacity: s.isCancelled ? 0.58 : 1 }]}>
            <View style={[styles.row, { alignItems: "flex-start" }]}>
              <Photo path={s.imagePath ?? undefined} size={66} />
              <View style={{ flex: 1, gap: 3 }}>
                <View style={[styles.row, { justifyContent: "space-between", alignItems: "flex-start" }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.h2}>{s.artNo}</Text>
                    {!!s.name && <Txt>{s.name}</Txt>}
                  </View>
                  {!s.isCancelled && can(a.session, "viewAllSales") && (
                    <IconButton
                      icon="close"
                      label={a.t("cancelSale")}
                      tone="danger"
                      size={18}
                      disabled={action.busy}
                      onPress={() => void cancel(s)}
                      style={{ width: 34, height: 34, borderRadius: 10 }}
                    />
                  )}
                </View>
                <Txt muted>{s.colour} · {s.material} · {s.size}</Txt>
              </View>
            </View>
            <View style={[styles.row, { justifyContent: "space-between", alignItems: "flex-end" }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt muted>
                  {s.quantity} {a.t(s.saleType === "box" ? "boxes" : "pairs")} · {s.soldBy}
                </Txt>
                <Txt muted>{s.soldAt.slice(11, 16) || s.soldAt}</Txt>
                {s.isCancelled && <Txt muted>{a.t("cancelled")}</Txt>}
              </View>
              <View style={{ alignItems: "flex-end", gap: 2 }}>
                <Text style={{ color: colors.green, fontWeight: "800", fontSize: 16 }}>
                  {a.money(s.soldPrice)}
                </Text>
                {can(a.session, "viewLandingPrice") && costVisible && s.landingPrice != null && (
                  <Txt muted>{a.t("cost")}: {a.money(s.landingPrice)}</Txt>
                )}
              </View>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}
