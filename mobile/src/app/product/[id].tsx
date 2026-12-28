import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  Redirect,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useApp } from "../../state";
import { can, canCorrectStock, sizeRows } from "../../domain";
import type { ApiMethod } from "../../api-core";
import {
  Button,
  Card,
  colors,
  confirm,
  ErrorBox,
  IconButton,
  Loading,
  Page,
  Photo,
  styles,
  Txt,
  useAction,
} from "../../ui";
export default function Detail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const a = useApp();
  const action = useAction();
  const { width } = useWindowDimensions();
  const photoSize = Math.max(1, Math.min(width - 32, 520));
  const [loading, setLoading] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(id);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const baseProduct = a.products.find((product) => String(product.variantId) === id);
  const articleProducts = baseProduct
    ? a.products.filter((product) => product.artNo === baseProduct.artNo)
    : [];
  const p = articleProducts.find((product) => String(product.variantId) === selectedVariantId) ?? baseProduct;
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void a
        .refresh()
        .catch((e) => action.setError(a.errorText(e)))
        .finally(() => setLoading(false));
    }, [id]),
  );
  if (!a.session) return <Redirect href="/auth" />;
  if (!p)
    return (
      <Page title={a.t("details")} back>
        {loading ? (
          <Loading />
        ) : (
          <ErrorBox
            message={action.error || a.t("notFound")}
            retry={() => void action.run(a.refresh)}
          />
        )}
      </Page>
    );
  const canMutate = can(a.session, "mutateInventory");
  const canSell = can(a.session, "sellProducts");
  const canCorrect = canCorrectStock(a.session);
  const availableSizes = sizeRows(p).filter((row) => row.quantity > 0);
  const unopenedBoxes = (p.boxStock ?? []).filter((box) => Number(box.quantity) > 0);
  const boxCount = unopenedBoxes.reduce((total, box) => total + Number(box.quantity), 0);
  const hasStock = availableSizes.length > 0 || boxCount > 0;
  const mutate = async (
    path: string,
    method: ApiMethod = "POST",
    warning = "confirmAction",
  ) => {
    await action.run(async () => {
      if (
        !(await confirm(
          a.t("confirm"),
          a.t(warning),
          a.t("confirm"),
          a.t("cancel"),
        ))
      )
        return;
      await a.api.request(path, method);
      a.changed();
      await a.refresh();
    });
  };
  return (
    <Page title="" footer={canSell && (
      <Button title={a.t("sell")} tone="green" disabled={action.busy || !hasStock}
        onPress={() => router.push(`/sale/${p.variantId}`)} />
    )}>
      <View style={{ width: photoSize, alignSelf: "center" }}>
        <ScrollView key={p.variantId} horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
          {p.images?.length ? p.images.map((image, index) => (
            <View key={image.id ?? index}>
              <Photo path={image.path} size={photoSize} />
              {p.images.length > 1 && (
                <View style={{ position: "absolute", right: 12, bottom: 12, backgroundColor: colors.surface, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Txt>{index + 1}/{p.images.length}</Txt>
                </View>
              )}
            </View>
          )) : <Photo size={photoSize} />}
        </ScrollView>
        <View pointerEvents="box-none" style={{ position: "absolute", top: 12, left: 12, right: 12, flexDirection: "row", justifyContent: "space-between" }}>
          <IconButton icon="chevron-back" label={a.t("back")} onPress={() => router.back()} />
          {canMutate && (
            <View style={styles.row}>
              <IconButton icon="add" label={a.t("addStock")} tone="primary" disabled={action.busy}
                onPress={() => router.push(`/form?mode=add&id=${p.variantId}`)} />
              <IconButton icon="create-outline" label={a.t("edit")} disabled={action.busy}
                onPress={() => router.push(`/form?mode=edit&id=${p.variantId}`)} />
            </View>
          )}
        </View>
      </View>
      <Card>
        <Txt muted>{a.t("artNo")}: {p.artNo}</Txt>
        <Text style={styles.title}>{p.name}</Text>
        <Txt muted>{a.t("price")}</Txt>
        <Text style={{ color: colors.green, fontWeight: "900", fontSize: 28 }}>{a.money(p.price)}</Text>
        {can(a.session, "viewLandingPrice") && (
          <Txt muted>{a.t("cost")}: {a.money(p.landingPrice)}</Txt>
        )}
      </Card>
      <Card>
        <Text style={styles.h2}>{a.t("variants")}</Text>
        <View style={styles.wrap}>
          {articleProducts.map((variant) => {
            const active = variant.variantId === p.variantId;
            return (
              <Pressable key={variant.variantId} accessibilityRole="button" accessibilityState={{ selected: active }}
                onPress={() => setSelectedVariantId(String(variant.variantId))}
                style={[styles.chip, { minHeight: 44, justifyContent: "center" }, active && { backgroundColor: colors.greenSoft, borderColor: colors.green }]}>
                <Text style={{ fontWeight: active ? "800" : "600", color: active ? colors.green : colors.ink }}>
                  {variant.colour} · {variant.material}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Txt muted>{[p.type, ...p.seasons.map(a.t)].filter(Boolean).join(" · ")}</Txt>
      </Card>
      <ErrorBox message={action.error} />
      <Card>
        <Text style={styles.h2}>{a.t("looseStock")}</Text>
        {availableSizes.length ? (
          <View style={styles.wrap}>
            {availableSizes.map((row) => (
              <View key={row.size} style={{
                flexBasis: "22%", minWidth: 58, borderRadius: 12,
                backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line,
                alignItems: "center", paddingVertical: 10, gap: 4,
              }}>
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: "800" }}>{row.size}</Text>
                <Text style={{ color: colors.green, fontSize: 13, fontWeight: "600" }}>{row.quantity} {a.t("pairs")}</Text>
              </View>
            ))}
          </View>
        ) : <Txt muted>{a.t("noLoosePairs")}</Txt>}
      </Card>
      <Card>
        <Text style={styles.h2}>{a.t("boxes")}</Text>
        <View style={[styles.row, { justifyContent: "space-between" }]}>
          <Txt muted>{a.t("unopenedBoxes")}</Txt>
          <Text style={{ color: colors.green, fontSize: 28, fontWeight: "900" }}>{boxCount}</Text>
        </View>
        {unopenedBoxes.map((box) => (
          <View key={box.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
            <Txt>{box.sizeRange}{unopenedBoxes.length > 1 ? ` · ${box.quantity} ${a.t("boxes")}` : ""}</Txt>
            {canMutate && <Button title={a.t("openBox")} tone="secondary" disabled={action.busy || !box.id}
              onPress={() => void mutate(`/api/box-stock/${box.id}/open`, "POST", "openBoxWarning")} />}
          </View>
        ))}
      </Card>
      {!hasStock && <Txt muted>{a.t("outOfStock")}</Txt>}
      {canMutate && (
        <Card>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: maintenanceOpen }}
            onPress={() => setMaintenanceOpen((value) => !value)} style={[styles.row, { justifyContent: "space-between", minHeight: 44 }]}>
            <Text style={styles.h2}>{a.t("otherActions")}</Text>
            <Ionicons name={maintenanceOpen ? "chevron-up" : "chevron-down"} size={20} color={colors.green} />
          </Pressable>
          {maintenanceOpen && <>
            <Button title={a.t("prices")} tone="secondary" disabled={action.busy}
              onPress={() => router.push(`/form?mode=prices&id=${p.variantId}`)} />
            {canCorrect && <>
              <Button title={a.t("pairStock")} tone="secondary" disabled={action.busy}
                onPress={() => router.push(`/form?mode=pairs&id=${p.variantId}`)} />
              <Button title={a.t("boxStock")} tone="secondary" disabled={action.busy}
                onPress={() => router.push(`/form?mode=boxes&id=${p.variantId}`)} />
            </>}
            <Text style={styles.h2}>{a.t("history")}</Text>
            {p.stockAdditions?.map((h) => (
              <View key={h.id} style={{ gap: 6, paddingVertical: 8 }}>
                <Txt>
                  {h.sizeRange || h.size} · {h.quantity}{" "}
                  {a.t(h.stockType === "box" ? "boxes" : "pairs")}
                </Txt>
                <Txt muted>
                  {h.addedAt} · {h.addedBy}
                </Txt>
                {h.isCancelled ? (
                  <Txt muted>{a.t("cancelled")}</Txt>
                ) : (
                  <Button
                    title={a.t("cancelAddition")}
                    tone="danger"
                    disabled={action.busy}
                    onPress={() =>
                      void mutate(`/api/stock-additions/${h.id}/cancel`)
                    }
                  />
                )}
              </View>
            ))}
            {canCorrect && (
              <Button
                title={a.t("clearStock")}
                tone="danger"
                disabled={action.busy}
                onPress={() =>
                  void mutate(`/api/products/${p.id}`, "DELETE", "clearWarning")
                }
              />
            )}
          </>}
        </Card>
      )}
    </Page>
  );
}
