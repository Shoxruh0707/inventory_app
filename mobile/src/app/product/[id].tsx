import { useCallback, useState } from "react";
import { ScrollView, Text, View } from "react-native";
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
  const p = a.products.find((p) => String(p.variantId) === id);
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
            onPress={() => router.push(`/sale/${id}`)}
          />
        ) : !hasStock ? (
          <Txt muted>{a.t("outOfStock")}</Txt>
        ) : null}
      </Card>
      <ErrorBox message={action.error} />
      <Card>
        <Text style={styles.h2}>{a.t("looseStock")}</Text>
        <View style={styles.wrap}>
          {sizeRows(p).map((row) => (
            <View key={row.size} style={styles.chip}>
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
            {(["add", "edit", "prices", "pairs", "boxes"] as const).map(
              (mode, i) => (
                <Button
                  key={mode}
                  title={a.t(
                    ["addStock", "edit", "prices", "pairStock", "boxStock"][i],
                  )}
                  tone="secondary"
                  disabled={action.busy}
                  onPress={() => router.push(`/form?mode=${mode}&id=${id}`)}
                />
              ),
            )}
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
