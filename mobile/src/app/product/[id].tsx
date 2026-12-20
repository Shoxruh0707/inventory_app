import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import {
  Redirect,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useApp } from "../../state";
import { can, sizeRows } from "../../domain";
import type { ApiMethod } from "../../api-core";
import {
  Button,
  Card,
  colors,
  confirm,
  ErrorBox,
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
  const hasStock =
    sizeRows(p).some((row) => row.quantity > 0) ||
    (p.boxStock ?? []).some((box) => Number(box.quantity) > 0);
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
    <Page title={p.artNo} back>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12 }}
      >
        {p.images?.length ? (
          p.images.map((im, i) => (
            <Photo key={im.id ?? i} path={im.path} size={220} />
          ))
        ) : (
          <Photo size={220} />
        )}
      </ScrollView>
      {articleProducts.length > 1 && (
        <Card>
          <Text style={styles.h2}>{a.t("variants")}</Text>
          <View style={styles.wrap}>
            {articleProducts.map((variant) => {
              const active = variant.variantId === p.variantId;
              return (
                <Pressable
                  key={variant.variantId}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setSelectedVariantId(String(variant.variantId))}
                  style={[styles.chip, active && { backgroundColor: colors.greenSoft, borderColor: colors.green }]}
                >
                  <Text style={{ fontWeight: active ? "800" : "600", color: active ? colors.green : colors.ink }}>
                    {variant.colour} · {variant.material}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}
      <Card>
        <Text style={styles.h2}>{p.name}</Text>
        <Txt muted>
          {p.colour} · {p.material} · {p.type}
        </Txt>
        <Txt muted>{p.seasons.map(a.t).join(" · ")}</Txt>
        <Text style={styles.title}>{a.money(p.price)}</Text>
        {can(a.session, "viewLandingPrice") && (
          <Txt muted>
            {a.t("cost")}: {a.money(p.landingPrice)}
          </Txt>
        )}
        {canSell && hasStock ? (
          <Button
            title={a.t("sell")}
            tone="green"
            disabled={action.busy}
            onPress={() => router.push(`/sale/${p.variantId}`)}
          />
        ) : !hasStock ? (
          <Txt muted>{a.t("outOfStock")}</Txt>
        ) : null}
      </Card>
      <ErrorBox message={action.error} />
      <Card>
        <Text style={styles.h2}>{a.t("looseStock")}</Text>
        <View style={styles.wrap}><View style={styles.chip}><Txt>{sizeRows(p).reduce((sum, row) => sum + row.quantity, 0)} juft</Txt></View><View style={styles.chip}><Txt>{(p.boxStock ?? []).reduce((sum, box) => sum + Number(box.quantity), 0)} quti</Txt></View></View>
        <View style={styles.wrap}>
          {sizeRows(p).map((row) => (
            <View key={row.size} style={[styles.chip, row.quantity < 1 && { opacity: 0.45 }]}>
              <Txt>
                {row.size}: {row.quantity}
              </Txt>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <Text style={styles.h2}>{a.t("boxes")}</Text>
        {p.boxStock?.map((box) => (
          <View key={box.id} style={{ gap: 8 }}>
            <Txt>
              {box.sizeRange} — {box.quantity} {a.t("boxes")}
            </Txt>
            {canMutate && (
              <Button
                title={a.t("openBox")}
                tone="secondary"
                disabled={action.busy}
                onPress={() => void mutate(`/api/box-stock/${box.id}/open`)}
              />
            )}
          </View>
        ))}
      </Card>
      {canMutate && (
        <>
          <Card>
            {(["add", "edit", "prices"] as const).map(
              (mode, i) => (
                <Button
                  key={mode}
                  title={a.t(
                    ["addStock", "edit", "prices"][i],
                  )}
                  tone="secondary"
                  disabled={action.busy}
                  onPress={() => router.push(`/form?mode=${mode}&id=${p.variantId}`)}
                />
              ),
            )}
            <Pressable onPress={() => setMaintenanceOpen((value) => !value)} style={[styles.row, { justifyContent: "space-between" }]}><Text style={styles.h2}>Boshqa amallar</Text><Text style={{ color: colors.green }}>{maintenanceOpen ? "⌃" : "⌄"}</Text></Pressable>
            {maintenanceOpen && <View style={{ gap: 10 }}>
              {(["pairs", "boxes"] as const).map((mode, i) => <Button key={mode} title={[a.t("pairStock"), a.t("boxStock")][i]} tone="secondary" disabled={action.busy} onPress={() => router.push(`/form?mode=${mode}&id=${p.variantId}`)} />)}
            </View>}
          </Card>
          <Card>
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
          </Card>
          <Button
            title={a.t("clearStock")}
            tone="danger"
            disabled={action.busy}
            onPress={() =>
              void mutate(`/api/products/${p.id}`, "DELETE", "clearWarning")
            }
          />
        </>
      )}
    </Page>
  );
}
