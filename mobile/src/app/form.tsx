import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Switch, Text, View, type TextInput } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useApp } from "../state";
import type { Photo, Product, StockBox } from "../models";
import { canCorrectStock, productSuggestions, whole } from "../domain";
import { ApiError, unwrapData } from "../api-core";
import { imageReferences, parseBoxComposition } from "../operation";
import { pickPhotos, takePhoto } from "../photos";
import { ProductDictationCard } from "../product-dictation-card";
import { projectDictationDraft } from "../live-product-dictation";
import { buildProductVariantInputs, MAX_PRODUCT_VARIANTS, type ProductVariantInput } from "../product-variants";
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
  if (!a.manager || ((mode === "pairs" || mode === "boxes") && !canCorrectStock(a.session)))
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
  const [variants, setVariants] = useState([
    { id: 0, colour: p?.colour ?? "", material: p?.material ?? "" },
  ]);
  const nextVariantId = useRef(1);
  const [sameMaterial, setSameMaterial] = useState(true);
  const [sharedMaterial, setSharedMaterial] = useState(p?.material ?? "");
  const [publishToSocial, setPublishToSocial] = useState(true);
  const [seasons, setSeasons] = useState(p?.seasons ?? []);
  const [suggestionsVisible, setSuggestionsVisible] = useState(false);
  const [typePickerVisible, setTypePickerVisible] = useState(false);
  const sellingPriceInput = useRef<TextInput>(null);
  const costPriceInput = useRef<TextInput>(null);
  const [stockType, setStockType] = useState("pairs");
  const [recording, setRecording] = useState(false);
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
  const dictationSnapshot = () => ({
    form, variants, sameMaterial, sharedMaterial, seasons, stockType, inventory,
  });
  const dictationBaseline = useRef<ReturnType<typeof dictationSnapshot> | null>(null);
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
  const priceField = (key: "price" | "landingPrice", label: string = key) => {
    const inputRef = key === "price" ? sellingPriceInput : costPriceInput;
    const amount = Number(form[key]);
    const suffix = String(Math.trunc(amount) % 1000).padStart(3, "0");
    return {
      label: a.t(label),
      inputRef,
      value: form[key] ? String(Math.floor(amount / 1000)) : "",
      style: { textAlign: "right" as const },
      onChangeText: (value: string) => {
        const digits = value.replace(/\D/g, "");
        setForm((current) => ({ ...current, [key]: digits ? String(Number(digits) * 1000) : "" }));
      },
      right: (
        <Pressable onPress={() => inputRef.current?.focus()}>
          <Text style={{ color: colors.muted, fontSize: 16 }}>{suffix}</Text>
        </Pressable>
      ),
    };
  };
  const updateVariant = (id: number, values: Partial<ProductVariantInput>) => {
    setVariants((rows) => rows.map((row) => row.id === id ? { ...row, ...values } : row));
  };
  const applyFirstVariant = ({ colour, material }: Partial<ProductVariantInput>) => {
    updateVariant(0, {
      ...(colour !== undefined ? { colour } : {}),
      ...(material !== undefined ? { material } : {}),
    });
    if (material !== undefined) setSharedMaterial(material);
  };
  const changeMaterialMode = (share: boolean) => {
    if (share && !sharedMaterial.trim()) setSharedMaterial(variants[0].material);
    if (!share && sharedMaterial.trim()) {
      setVariants((rows) => rows.map((row) =>
        row.material.trim() ? row : { ...row, material: sharedMaterial },
      ));
    }
    setSameMaterial(share);
  };
  const variantField = (key: keyof ProductVariantInput, value: string, change: (value: string) => void) => (
    <>
      <Field label={a.t(key)} value={value} onChangeText={change} />
      <Chips values={(key === "colour" ? meta.colours : meta.materials).slice(0, 12)} value={value} onChange={change} />
    </>
  );
  async function save() {
    if (dictationBaseline.current) return;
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
          (mode === "edit" && (!form.colour.trim() || !form.material.trim())) ||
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
          ...(mode === "add"
            ? { variants: buildProductVariantInputs(variants, sameMaterial, sharedMaterial) }
            : { colour: form.colour.trim(), material: form.material.trim() }),
          price: whole(form.price),
          landingPrice: whole(form.landingPrice),
          inventory:
            mode === "edit"
              ? p!.inventory.map((i) => ({ ...i, size: String(i.size) }))
              : rows,
          boxQuantity,
          price_unit: "units",
          images: imageReferences(photos),
          ...(mode === "add" ? { publish: publishToSocial } : {}),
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
    const uploaded = new Array<Photo | undefined>(selected.length);
    let nextIndex = 0;
    let uploadError: unknown;
    const worker = async () => {
      while (!uploadError && nextIndex < selected.length) {
        const index = nextIndex++;
        const photo = selected[index];
        try {
          const payload = await a.api.request<
            | { tempId: string; path: string }
            | { success: true; data: { tempId: string; path: string } }
          >("/api/uploads/temp", "POST", {
            image: { name: photo.name, type: photo.type, data: photo.data },
          });
          const result = unwrapData(payload);
          temporaryIds.current.add(result.tempId);
          uploaded[index] = { tempId: result.tempId, path: result.path, uri: photo.uri };
        } catch (error) {
          uploadError ??=
            error instanceof ApiError && error.status === 0
              ? new Error("photoUploadFailed")
              : error;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, selected.length) }, () => worker()));
    const completed = uploaded.filter((photo): photo is Photo => Boolean(photo));
    if (uploadError) {
      await Promise.all(completed.map(async (photo) => {
        if (!photo.tempId) return;
        temporaryIds.current.delete(photo.tempId);
        await a.api
          .request(`/api/uploads/temp/${encodeURIComponent(photo.tempId)}`, "DELETE")
          .catch(() => undefined);
      }));
      throw uploadError;
    }
    return completed;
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
        setPhotos((current) => [...current, ...uploaded]);
      }
    });
  const addGalleryPhotos = () =>
    void action.run(async () => {
      const selected = await pickPhotos();
      if (selected.length) {
        const uploaded = await uploadPhotos(selected);
        setPhotos((current) => [...current, ...uploaded]);
      }
    });
  const suggestions =
    mode === "add" && suggestionsVisible
      ? productSuggestions(a.products, form.artNo)
      : [];
  const selectSuggestion = (product: Product) => {
    applyFirstVariant(product);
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
  const title = mode === "add" && !p ? "Yangi mahsulot" : a.t(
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
      <View style={{ gap: 16 }}>
        {p && (
          <Txt muted>
            {p.artNo} · {p.colour} · {p.material}
          </Txt>
        )}
        <ErrorBox message={action.error} />
        {mode === "add" && (
          <ProductDictationCard
            meta={meta}
            onRecordingChange={(active) => {
              dictationBaseline.current = active ? dictationSnapshot() : null;
              setRecording(active);
              if (active) setSuggestionsVisible(false);
            }}
            apply={(draft) => {
              const projected = projectDictationDraft(
                dictationBaseline.current ?? dictationSnapshot(), draft, meta.sizes,
              );
              setForm(projected.form);
              setVariants(projected.variants);
              nextVariantId.current = Math.max(nextVariantId.current, projected.variants.length);
              setSameMaterial(projected.sameMaterial);
              setSharedMaterial(projected.sharedMaterial);
              setSeasons(projected.seasons);
              setStockType(projected.stockType);
              setInventory(projected.inventory);
              setSuggestionsVisible(false);
            }}
          />
        )}
        <View pointerEvents={recording ? "none" : "auto"} style={{ gap: 16 }}>
        {isProduct && (
          <Card>
            {mode === "add" && <>
              <View style={[styles.row, { alignItems: "flex-start" }]}><View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.green, fontSize: 11, fontWeight: "800" }}>01</Text></View><Text style={styles.h2}>Artikul raqami</Text></View>
            </>}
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
            <Pressable onPress={() => setTypePickerVisible(true)} style={[styles.input, styles.row, { justifyContent: "space-between" }]}><Text style={{ color: form.type ? colors.ink : colors.muted }}>{form.type || "Mahsulot turini tanlang"}</Text><Text style={{ color: colors.muted }}>⌄</Text></Pressable>
            <Modal visible={typePickerVisible} transparent animationType="fade" onRequestClose={() => setTypePickerVisible(false)}><Pressable onPress={() => setTypePickerVisible(false)} style={{ flex: 1, backgroundColor: "#0008", justifyContent: "flex-end" }}><Pressable onPress={() => undefined} style={[styles.card, { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: "70%" }]}><Text style={styles.h2}>Turi</Text>{(meta.types ?? meta.shoeTypes ?? []).map((type) => <Pressable key={type} onPress={() => { setForm({ ...form, type }); setTypePickerVisible(false); }} style={[styles.input, { backgroundColor: form.type === type ? colors.greenSoft : colors.surface }]}><Text style={{ color: colors.ink }}>{type}</Text></Pressable>)}</Pressable></Pressable></Modal>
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
            {mode === "edit" && (
              <>
                {variantField("colour", form.colour, field("colour").onChangeText)}
                {variantField("material", form.material, field("material").onChangeText)}
              </>
            )}
          </Card>
        )}
        {mode === "add" && (
          <Card>
            <View style={[styles.row, { alignItems: "flex-start" }]}><View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.green, fontSize: 11, fontWeight: "800" }}>02</Text></View><View><Text style={styles.h2}>Variantlar</Text><Text style={styles.muted}>Har bir rang va material alohida variant hisoblanadi.</Text></View></View>
            <View style={[styles.row, { justifyContent: "space-between", gap: 12 }]}>
              <View style={{ flex: 1 }}><Txt>{a.t("sameMaterialForAll")}</Txt></View>
              <Switch accessibilityLabel={a.t("sameMaterialForAll")} value={sameMaterial} onValueChange={changeMaterialMode} />
            </View>
            {variants.map(({ id, colour, material }) => (
              <Card key={id}>
                {variantField("colour", colour, (value) => updateVariant(id, { colour: value }))}
                {!sameMaterial && variantField("material", material, (value) => updateVariant(id, { material: value }))}
                {id !== 0 && (
                  <Button title={a.t("removeVariant")} tone="danger"
                    onPress={() => setVariants((rows) => rows.filter((row) => row.id !== id))} />
                )}
              </Card>
            ))}
            <View style={{ alignItems: "flex-start" }}><IconButton icon="add" label={a.t("addVariant")} disabled={variants.length >= MAX_PRODUCT_VARIANTS} onPress={() => {
              const id = nextVariantId.current++;
              setVariants((rows) => [...rows, { id, colour: "", material: "" }]);
            }} style={{ width: 52, height: 52, borderRadius: 14 }} /></View>
            {sameMaterial && variantField("material", sharedMaterial, setSharedMaterial)}
          </Card>
        )}
        {hasPrices && (
          <Card>
            {mode === "add" && <View style={[styles.row, { alignItems: "flex-start" }]}><View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.green, fontSize: 11, fontWeight: "800" }}>03</Text></View><Text style={styles.h2}>Narxlar</Text></View>}
            {mode === "prices" && <Txt muted>{a.t("articlePrices")}</Txt>}
            <Field {...priceField("price")} keyboardType="number-pad" />
            <Field
              {...priceField("landingPrice", "cost")}
              keyboardType="number-pad"
            />
          </Card>
        )}
        {hasInventory && (
          <Card>
            {mode === "add" && <View style={[styles.row, { alignItems: "flex-start" }]}><View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: colors.greenSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ color: colors.green, fontSize: 11, fontWeight: "800" }}>04</Text></View><View style={{ flex: 1 }}><Text style={styles.h2}>Boshlang‘ich qoldiq</Text><Text style={styles.muted}>Yopiq qutilar ichidagi juftlar ochiq juftlar soniga qo‘shilmaydi.</Text></View></View>}
            {mode === "add" ? (
              <>
                <Txt muted>{a.t("stockWarning")}</Txt>
                <Txt muted>{a.t("stockPerVariant")}</Txt>
                <Chips
                  values={["pairs", "boxes"]}
                  value={stockType}
                  onChange={setStockType}
                />
                {stockType === "boxes" && (
                  <View style={[styles.row, { gap: 8 }]}>
                    <IconButton
                      icon="remove"
                      label="Qutilar sonini kamaytirish"
                      onPress={() => setForm((current) => ({
                        ...current,
                        boxQuantity: String(Math.max(0, Number(current.boxQuantity || 0) - 1)),
                      }))}
                      style={{ width: 52, height: 52, borderRadius: 14 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Field
                        {...field("boxQuantity", "boxCount" as any)}
                        keyboardType="number-pad"
                      />
                    </View>
                    <IconButton
                      icon="add"
                      label="Qutilar sonini oshirish"
                      onPress={() => setForm((current) => ({
                        ...current,
                        boxQuantity: String(Number(current.boxQuantity || 0) + 1),
                      }))}
                      style={{ width: 52, height: 52, borderRadius: 14 }}
                    />
                  </View>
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
                      disabled={action.busy}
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
                  disabled={action.busy}
                  onPress={addCameraPhoto}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={a.t("gallery")}
                  tone="secondary"
                  disabled={action.busy}
                  onPress={addGalleryPhotos}
                />
              </View>
            </View>
            <Txt muted>{photos.length} ta rasm tanlangan</Txt>
          </Card>
        )}
        {mode === "add" && (
          <Card>
            <View style={[styles.row, { alignItems: "center", justifyContent: "space-between" }]}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.h2}>{a.t("publishOnSocial")}</Text>
                <Txt muted>{a.t("publishOnSocialHint")}</Txt>
              </View>
              <Switch
                accessibilityLabel={a.t("publishOnSocial")}
                value={publishToSocial}
                onValueChange={setPublishToSocial}
              />
            </View>
          </Card>
        )}
        <Button
          title={a.t(action.busy ? "loading" : "save")}
          disabled={action.busy || recording}
          onPress={() => void save()}
        />
        </View>
      </View>
    </Page>
  );
}
