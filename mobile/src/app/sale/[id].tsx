import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useApp } from "../../state";
import { parseBoxComposition } from "../../operation";
import {
  availableBoxes,
  availablePairSizes,
  can,
  saleBody,
  whole,
} from "../../domain";
import { ApiError } from "../../api-core";
import {
  Button,
  Card,
  Chips,
  confirm,
  ErrorBox,
  Field,
  Page,
  Txt,
  useAction,
} from "../../ui";
export default function SaleForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const a = useApp();
  const p = a.products.find((p) => String(p.variantId) === id);
  const action = useAction();
  const [kind, setKind] = useState<"pair" | "box">("pair");
  const [selection, setSelection] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [pairPrice, setPairPrice] = useState(String(p?.price ?? ""));
  const [boxPrice, setBoxPrice] = useState("");
  if (!a.session) return <Redirect href="/auth" />;
  if (!can(a.session, "sellProducts"))
    return (
      <Page title={a.t("sell")} back>
        <ErrorBox message={a.t("forbidden")} />
      </Page>
    );
  if (!p)
    return (
      <Page title={a.t("sell")} back>
        <ErrorBox message={a.t("notFound")} />
      </Page>
    );
  const requestedQuantity = /^\d+$/.test(quantity) ? Number(quantity) : 1;
  const sellableBoxes = availableBoxes(p, requestedQuantity);
  const choices =
    kind === "pair"
      ? availablePairSizes(p, requestedQuantity)
      : sellableBoxes.map((b) => String(b.id));
  const submit = () =>
    action.run(async () => {
      if (!choices.includes(selection)) throw new Error("required");
      const body = saleBody(p, kind, selection, whole(quantity), whole(kind === "box" ? boxPrice : pairPrice));
      try {
        await a.api.request("/api/inventory/sold", "POST", body);
      } catch (e) {
        if (
          e instanceof ApiError &&
          e.status === 409 &&
          e.payload.requiresBoxOpen === true
        ) {
          if (
            !(await confirm(
              a.t("confirm"),
              a.t("openToSell"),
              a.t("confirm"),
              a.t("cancel"),
            ))
          )
            return;
          await a.api.request("/api/inventory/sold", "POST", {
            ...body,
            open_box_if_needed: true,
          });
        } else throw e;
      }
      a.changed();
      router.replace("/(tabs)/sales");
    });
  return (
    <Page title={a.t("sell")} back>
      <Card>
        <Txt>
          {p.artNo} · {p.colour} · {p.material}
        </Txt>
        <Chips
          values={["pairs", "boxes"]}
          value={kind === "pair" ? "pairs" : "boxes"}
          onChange={(v) => {
            setKind(v === "pairs" ? "pair" : "box");
            setSelection("");
            setPairPrice(String(p.price));
            setBoxPrice("");
          }}
        />
        {kind === "pair" ? (
          <>
            <Txt>{a.t("size")}</Txt>
            <Chips values={choices} value={selection} onChange={setSelection} />
          </>
        ) : (
          sellableBoxes.map((b) => (
            <Button
              key={b.id}
              tone={selection === String(b.id) ? "primary" : "secondary"}
              title={`${b.sizeRange} · ${b.quantity} ${a.t("boxes")}`}
              onPress={() => setSelection(String(b.id))}
            />
          ))
        )}
        {kind === "box" && !choices.length && <Txt>{a.t("noStock")}</Txt>}
        <Field
          label={a.t("quantity")}
          keyboardType="number-pad"
          value={quantity}
          onChangeText={setQuantity}
        />
        {kind === "box" ? (() => {
          const selectedBox = sellableBoxes.find((b) => String(b.id) === selection);
          const pairCount = selectedBox ? Math.max(1, parseBoxComposition(selectedBox.sizeRange).length) : 1;
          return <>
            <Field label="Bitta juft narxi" keyboardType="number-pad" value={pairPrice} onChangeText={(value) => { setPairPrice(value); setBoxPrice(String((Number(value) || 0) * pairCount)); }} />
            <Field label="Bitta quti narxi" keyboardType="number-pad" value={boxPrice} onChangeText={(value) => { setBoxPrice(value); setPairPrice(String(Math.round((Number(value) || 0) / pairCount))); }} />
          </>;
        })() : <Field label="Bitta juft narxi" keyboardType="number-pad" value={pairPrice} onChangeText={setPairPrice} />}
        <Txt>
          {a.t("total")}:{" "}
          {a.money((Number(kind === "box" ? boxPrice : pairPrice) || 0) * (Number(quantity) || 0))}
        </Txt>
        <ErrorBox message={action.error} />
        <Button
          title={a.t(action.busy ? "loading" : "sell")}
          tone="green"
          disabled={action.busy || !selection}
          onPress={() => void submit()}
        />
      </Card>
    </Page>
  );
}
