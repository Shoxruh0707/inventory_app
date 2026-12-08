import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useApp } from "../state";
import type { Photo, Product, StockBox } from "../models";
import { productSuggestions, whole } from "../domain";
import { unwrapData } from "../api-core";
import { imageReferences, parseBoxComposition } from "../operation";
import { pickPhotos, takePhoto } from "../photos";
import {
  Button,
  Card,
  Chips,
  confirm,
  ErrorBox,
  Field,
  IconButton,
  Loading,
  Page,
  Photo as PhotoView,
  QuantityStepper,
  colors,
  styles,
  Txt,
  useAction,
} from "../ui";
function boxPairCount(value: string) {
  try {
    return parseBoxComposition(value).length;
  } catch {
    return 0;
  }
}
export default function FormRoute() {
  const { mode = "add", id } = useLocalSearchParams<{
    mode: string;
    id?: string;
  }>();
  const a = useApp();
  const action = useAction();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void a
      .refresh()
      .then(() => setReady(true))
      .catch((e) => action.setError(a.errorText(e)));
  }, []);
  if (!a.session) return <Redirect href="/auth" />;
  if (!a.manager)
    return (
      <Page title={a.t("error")} back>
        <ErrorBox message={a.t("forbidden")} />
      </Page>
    );
  if (!ready)
    return (
      <Page title={a.t("loading")} back>
        {action.error ? (
          <ErrorBox
            message={action.error}
            retry={() =>
              void action.run(async () => {
                await a.refresh();
                setReady(true);
              })
            }
          />
        ) : (
          <Loading />
        )}
      </Page>
    );
  const product = a.products.find((p) => String(p.variantId) === id);
  if (id && !product)
    return (
      <Page title={a.t("error")} back>
        <ErrorBox message={a.t("notFound")} />
      </Page>
    );
  return <ProductForm mode={mode} product={product} />;
}
function ProductForm({
  mode,
  product: p,
}: {
  mode: string;
  product?: Product;
}) {
  const a = useApp();
  const action = useAction();
  const meta = a.meta!;
  const [form, setForm] = useState({
    artNo: p?.artNo ?? "",
    name: p?.name ?? "",
    type: p?.type ?? meta.types?.[0] ?? meta.shoeTypes?.[0] ?? "",
    colour: p?.colour ?? "",
    material: p?.material ?? "",
    price: String(p?.price ?? ""),
    landingPrice: String(p?.landingPrice ?? ""),
    boxQuantity: "1",
  });
  const [seasons, setSeasons] = useState(p?.seasons ?? []);
  const [suggestionsVisible, setSuggestionsVisible] = useState(false);
  const [stockType, setStockType] = useState("pairs");
  const [inventory, setInventory] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      meta.sizes.map((size) => [
        size,
        mode === "pairs"
          ? String(
              p?.inventory.find((i) => String(i.size) === size)?.quantity ?? 0,
            )
          : "0",
      ]),
    ),
  );
  const [photos, setPhotos] = useState<Photo[]>(
    mode === "edit" ? (p?.images ?? []) : [],
  );
  const temporaryIds = useRef(new Set<string>());
  useEffect(
    () => () => {
      for (const tempId of temporaryIds.current)
        void a.api
          .request(`/api/uploads/temp/${encodeURIComponent(tempId)}`, "DELETE")
          .catch(() => undefined);
    },
    [a.api],
  );
  const [boxes, setBoxes] = useState<
    (Omit<StockBox, "quantity"> & { quantity: string })[]
  >(p?.boxStock.map((b) => ({ ...b, quantity: String(b.quantity) })) ?? []);
  const isProduct = mode === "add" || mode === "edit";
  const hasPrices = mode === "add" || mode === "prices";
  const hasInventory = mode === "add" || mode === "pairs";
  const field = (key: keyof typeof form, label = key) => ({
    label: a.t(label),
    value: form[key],
    onChangeText: (v: string) => setForm({ ...form, [key]: v }),
  });
  async function save() {
    await action.run(async () => {
      const rows = meta.sizes.map((size) => ({
        size,
        quantity: whole(inventory[size] ?? "0"),
      }));
      if (
        mode === "pairs" &&
        !(await confirm(
          a.t("confirm"),
          a.t("replaceWarning"),
          a.t("save"),
          a.t("cancel"),
        ))
      )
        return;
      if (
        mode === "boxes" &&
        !(await confirm(
          a.t("confirm"),
          a.t("replaceBoxes"),
          a.t("save"),
          a.t("cancel"),
        ))
      )
        return;
      if (
        mode === "prices" &&
        !(await confirm(
          a.t("confirm"),
          a.t("articlePrices"),
          a.t("save"),
          a.t("cancel"),
        ))
      )
        return;
      if (isProduct) {
        if (
          !form.artNo.trim() ||
          !form.type ||
          !form.colour.trim() ||
          !form.material.trim() ||
          !seasons.length
        )
          throw new Error("required");
        const boxQuantity =
          mode === "add" && stockType === "boxes" ? whole(form.boxQuantity) : 0;
        if (
          stockType === "boxes" &&
          mode === "add" &&
          (boxQuantity < 1 || !rows.some((r) => r.quantity > 0))
        )
          throw new Error("invalidNumber");
        if (
          mode === "add" &&
          stockType === "pairs" &&
          !rows.some((r) => r.quantity > 0)
        )
          throw new Error("invalidNumber");
        const body = {
          artNo: form.artNo.trim(),
          name: form.name.trim(),
          type: form.type,
          seasons,
          colour: form.colour.trim(),
          material: form.material.trim(),
          price: whole(form.price),
          landingPrice: whole(form.landingPrice),
          inventory:
            mode === "edit"
              ? p!.inventory.map((i) => ({ ...i, size: String(i.size) }))
              : rows,
          boxQuantity,
          price_unit: "units",
          images: imageReferences(photos),
          ...(p && mode === "edit" ? { variantId: p.variantId } : {}),
        };
        await a.api.request(
          mode === "add" ? "/api/products" : `/api/products/${p!.id}`,
          mode === "add" ? "POST" : "PUT",
          body,
        );
      } else if (mode === "prices")
        await a.api.request("/api/products/prices", "POST", {
          artNo: p!.artNo,
          sellingPrice: whole(form.price),
          landingPriceUpdate: whole(form.landingPrice),
          price_unit: "units",
        });
      else if (mode === "pairs")
        await a.api.request(`/api/products/${p!.id}/pair-inventory`, "PUT", {
          variantId: p!.variantId,
          inventory: rows,
        });
      else if (mode === "boxes") {
        const parsed = boxes.map((b) => {
          const composition = parseBoxComposition(b.sizeRange);
          if (composition.some((size) => !meta.sizes.includes(size)))
            throw new Error("sizeRange");
          return { ...b, quantity: whole(b.quantity) };
        });
        await a.api.request(`/api/products/${p!.id}/box-stock`, "PUT", {
          variantId: p!.variantId,
          boxes: parsed,
        });
      }
      temporaryIds.current.clear();
      a.changed();
      router.back();
    });
  }
  const uploadPhotos = async (selected: Photo[]) => {
    const uploaded: Photo[] = [];
    try {
      for (const photo of selected) {
        const payload = await a.api.request<
          | { tempId: string; path: string }
          | { success: true; data: { tempId: string; path: string } }
        >("/api/uploads/temp", "POST", {
          image: { name: photo.name, type: photo.type, data: photo.data },
        });
        const result = unwrapData(payload);
        temporaryIds.current.add(result.tempId);
        uploaded.push({ tempId: result.tempId, path: result.path, uri: photo.uri });
      }
      return uploaded;
    } catch (error) {
      for (const photo of uploaded)
        if (photo.tempId) {
          temporaryIds.current.delete(photo.tempId);
          await a.api
            .request(`/api/uploads/temp/${encodeURIComponent(photo.tempId)}`, "DELETE")
            .catch(() => undefined);
        }
      throw error;
    }
  };
  const removePhoto = (photo: Photo, index: number) =>
    void action.run(async () => {
      if (photo.tempId && !photo.id) {
        await a.api.request(
          `/api/uploads/temp/${encodeURIComponent(photo.tempId)}`,
          "DELETE",
        );
        temporaryIds.current.delete(photo.tempId);
      }
      setPhotos((current) =>
        current.filter((_, itemIndex) => itemIndex !== index),
      );
    });
  const addCameraPhoto = () =>
    void action.run(async () => {
      const photo = await takePhoto();
      if (photo) {
        const uploaded = await uploadPhotos([photo]);
        setPhotos((current) => [...current, ...uploaded].slice(0, 4));
      }
    });
  const addGalleryPhotos = () =>
    void action.run(async () => {
      const selected = await pickPhotos(4 - photos.length);
      if (selected.length) {
        const uploaded = await uploadPhotos(selected);
        setPhotos((current) => [...current, ...uploaded].slice(0, 4));
      }
    });
  const suggestions =
    mode === "add" && suggestionsVisible
      ? productSuggestions(a.products, form.artNo)
      : [];
  const selectSuggestion = (product: Product) => {
    setForm((current) => ({
      ...current,
      artNo: product.artNo,
      name: product.name,
      type: product.type,
      colour: product.colour,
      material: product.material,
      price: String(product.price),
      landingPrice: String(product.landingPrice ?? ""),
    }));
    setSeasons(product.seasons);
    setSuggestionsVisible(false);
  };
  const title = a.t(
    (
      {
        add: "addStock",
        edit: "edit",
        prices: "prices",
        pairs: "pairStock",
        boxes: "boxStock",
      } as Record<string, string>
    )[mode] ?? "edit",
  );
  return (
    <Page title={title} back>
      <View pointerEvents={action.busy ? "none" : "auto"} style={{ gap: 16 }}>
        {p && (
          <Txt muted>
            {p.artNo} · {p.colour} · {p.material}
          </Txt>
        )}
        <ErrorBox message={action.error} />
        {isProduct && (
          <Card>
            <Field
              {...field("artNo")}
              autoCapitalize="characters"
              onFocus={() => setSuggestionsVisible(true)}
              onBlur={() => setTimeout(() => setSuggestionsVisible(false), 140)}
              onChangeText={(value) => {
                setForm({ ...form, artNo: value });
                setSuggestionsVisible(true);
              }}
            />
            {!!suggestions.length && (
              <View
                accessibilityRole="list"
                style={{
                  borderWidth: 1,
                  borderColor: colors.line,
                  borderRadius: 14,
                  overflow: "hidden",
                }}
              >
                {suggestions.map((product, index) => (
                  <Pressable
                    key={product.variantId}
                    accessibilityRole="button"
                    onPress={() => selectSuggestion(product)}
                    style={({ pressed }) => ({
                      padding: 12,
                      gap: 3,
                      backgroundColor: pressed ? colors.greenSoft : colors.surface,
                      borderTopWidth: index ? 1 : 0,
                      borderTopColor: colors.line,
                    })}
                  >
                    <Text style={{ color: colors.ink, fontWeight: "800" }}>
                      {product.artNo} · {product.name}
                    </Text>
                    <Text style={styles.muted}>
                      {product.colour} · {product.material}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Field {...field("name")} />
            <Txt muted>{a.t("type")}</Txt>
            <Chips
              values={meta.types ?? meta.shoeTypes ?? []}
              value={form.type}
              onChange={(v) => setForm({ ...form, type: v })}
            />
            <Txt muted>{a.t("seasons")}</Txt>
            <Chips
              values={meta.seasons}
              value={seasons}
              multiple
              onChange={(v) =>
                setSeasons(
                  seasons.includes(v)
                    ? seasons.filter((s) => s !== v)
                    : [...seasons, v],
                )
              }
            />
            <Field {...field("colour")} />
            <Chips
              values={meta.colours.slice(0, 12)}
              value={form.colour}
              onChange={(v) => setForm({ ...form, colour: v })}
            />
            <Field {...field("material")} />
            <Chips
              values={meta.materials.slice(0, 12)}
              value={form.material}
              onChange={(v) => setForm({ ...form, material: v })}
            />
          </Card>
        )}
        {hasPrices && (
          <Card>
            {mode === "prices" && <Txt muted>{a.t("articlePrices")}</Txt>}
            <Field {...field("price")} keyboardType="number-pad" />
            <Field
              {...field("landingPrice", "cost" as any)}
              keyboardType="number-pad"
            />
          </Card>
        )}
        {hasInventory && (
          <Card>
            {mode === "add" ? (
              <>
                <Txt muted>{a.t("stockWarning")}</Txt>
                <Chips
                  values={["pairs", "boxes"]}
                  value={stockType}
                  onChange={setStockType}
                />
                {stockType === "boxes" && (
                  <Field
                    {...field("boxQuantity", "boxCount" as any)}
                    keyboardType="number-pad"
                  />
                )}
              </>
            ) : (
              <Txt muted>{a.t("replaceWarning")}</Txt>
            )}
            <Text style={styles.h2}>
              {a.t(stockType === "boxes" ? "perBox" : "looseStock")}
            </Text>
            <View style={styles.wrap}>
              {meta.sizes.map((size) => (
                <QuantityStepper
                  key={size}
                  label={size}
                  value={inventory[size]}
                  onChange={(value) =>
                    setInventory({ ...inventory, [size]: value })
                  }
                />
              ))}
            </View>
          </Card>
        )}
        {mode === "boxes" && (
          <Card>
            <Txt muted>{a.t("replaceBoxes")}</Txt>
            {boxes.map((b, i) => (
              <Card key={b.id ?? `new-${i}`}>
                <Field
                  label={a.t("sizeRange")}
                  value={b.sizeRange}
                  onChangeText={(v) =>
                    setBoxes(
                      boxes.map((x, j) =>
                        i === j ? { ...x, sizeRange: v } : x,
                      ),
                    )
                  }
                />
                <Field
                  label={a.t("quantity")}
                  keyboardType="number-pad"
                  value={b.quantity}
                  onChangeText={(v) =>
                    setBoxes(
                      boxes.map((x, j) =>
                        i === j ? { ...x, quantity: v } : x,
                      ),
                    )
                  }
                />
                {!!boxPairCount(b.sizeRange) && (
                  <Txt muted>
                    {a.t("perBox")}: {boxPairCount(b.sizeRange)}
                  </Txt>
                )}
                <Button
                  title={a.t("remove")}
                  tone="danger"
                  onPress={() => setBoxes(boxes.filter((_, j) => i !== j))}
                />
              </Card>
            ))}
            <Button
              title={a.t("addBox")}
              tone="secondary"
              onPress={() =>
                setBoxes([...boxes, { sizeRange: "", quantity: "1" }])
              }
            />
          </Card>
        )}
        {isProduct && (
          <Card>
            <Text style={styles.h2}>{a.t("photos")}</Text>
            {!!photos.length && (
              <View style={styles.wrap}>
                {photos.map((photo, i) => (
                  <View
                    key={photo.id ?? photo.tempId ?? i}
                    style={{ width: 94, height: 104 }}
                  >
                    <PhotoView path={photo.uri ?? photo.path} size={94} />
                    {i === 0 && (
                      <View
                        style={{
                          position: "absolute",
                          left: 5,
                          bottom: 14,
                          borderRadius: 8,
                          backgroundColor: colors.green,
                          paddingHorizontal: 7,
                          paddingVertical: 3,
                        }}
                      >
                        <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>
                          {a.t("mainImage")}
                        </Text>
                      </View>
                    )}
                    <IconButton
                      icon="close"
                      label={a.t("remove")}
                      tone="danger"
                      size={15}
                      onPress={() => removePhoto(photo, i)}
                      style={{
                        position: "absolute",
                        right: -5,
                        top: -5,
                        width: 30,
                        height: 30,
                        borderRadius: 10,
                      }}
                    />
                    <Text style={{ textAlign: "center", color: colors.muted, fontSize: 11 }}>
                      {i + 1}
                    </Text>
                  </View>
                ))}
              </View>
            )}
            <View style={[styles.row, { alignItems: "stretch" }]}>
              <View style={{ flex: 1 }}>
                <Button
                  title={a.t("camera")}
                  tone="secondary"
                  disabled={action.busy || photos.length >= 4}
                  onPress={addCameraPhoto}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={a.t("gallery")}
                  tone="secondary"
                  disabled={action.busy || photos.length >= 4}
                  onPress={addGalleryPhotos}
                />
              </View>
            </View>
            <Txt muted>{photos.length}/4</Txt>
          </Card>
        )}
        <Button
          title={a.t(action.busy ? "loading" : "save")}
          disabled={action.busy}
          onPress={() => void save()}
        />
      </View>
    </Page>
  );
}
