import { useState } from "react";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useApp } from "../../state";
import { boxSalePrices, parseBoxComposition } from "../../operation";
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
  const [loosePairPrice, setLoosePairPrice] = useState(String(p?.price ?? ""));
  const [boxPriceInput, setBoxPriceInput] = useState<{ basis: "pair" | "box"; value: string }>({ basis: "pair", value: "" });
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
  const boxPairSizes = [...new Set(
    p.boxStock
      .filter((box) => Number(box.quantity) > 0)
      .flatMap((box) => {
        try { return parseBoxComposition(box.sizeRange); } catch { return []; }
      }),
  )];
  const choices =
    kind === "pair"
      ? [...new Set([...availablePairSizes(p, requestedQuantity), ...boxPairSizes])]
      : sellableBoxes.map((b) => String(b.id));
  const selectedBox = sellableBoxes.find((box) => String(box.id) === selection);
  let pairCount = 0;
  if (kind === "box" && selectedBox) {
    try {
      pairCount = parseBoxComposition(selectedBox.sizeRange).length;
    } catch {
      pairCount = 0;
    }
  }
  const { pairPrice, boxPrice } = boxSalePrices(boxPriceInput.basis, boxPriceInput.value, pairCount);
  const salePrice = kind === "box" ? boxPrice : loosePairPrice;
  const submit = () =>
    action.run(async () => {
      if (!choices.includes(selection)) throw new Error("required");
      if (kind === "box" && !pairCount) throw new Error("sizeRange");
      const body = saleBody(p, kind, selection, whole(quantity), whole(salePrice),
        kind === "box" ? whole(pairPrice) : Number(p.price));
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
            setLoosePairPrice(String(p.price));
            setBoxPriceInput({ basis: "pair", value: "" });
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
        {kind === "box" ? (
          <>
            {pairCount > 0 && <Txt muted>{a.t("perBox")}: {pairCount}</Txt>}
            {selectedBox && !pairCount && <ErrorBox message={a.t("sizeRange")} />}
            <Field label="Bitta juft narxi" keyboardType="number-pad" value={pairPrice}
              onChangeText={(value) => setBoxPriceInput({ basis: "pair", value: value.replace(/\D/g, "") })} />
            <Field label="Bitta quti narxi" keyboardType="number-pad" value={boxPrice}
              onChangeText={(value) => setBoxPriceInput({ basis: "box", value: value.replace(/\D/g, "") })} />
          </>
        ) : <Field label="Bitta juft narxi" keyboardType="number-pad" value={loosePairPrice} onChangeText={setLoosePairPrice} />}
        <Txt>
          {a.t("total")}:{" "}
          {a.money((Number(salePrice) || 0) * (Number(quantity) || 0))}
        </Txt>
        <ErrorBox message={action.error} />
        <Button
          title={a.t(action.busy ? "loading" : "sell")}
          tone="green"
          disabled={action.busy || !choices.includes(selection) || !salePrice || (kind === "box" && (!pairCount || !pairPrice))}
          onPress={() => void submit()}
        />
      </Card>
    </Page>
  );
}
