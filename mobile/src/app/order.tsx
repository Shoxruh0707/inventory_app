import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import OrderMapPicker from "../order-map-picker";
import { addOrderItem, bootstrapOrder, getOrderContactStatus, getUzpostOffice, getUzpostOffices, initTelegramMiniApp, type MiniAppDraft, type MiniAppOffice, removeOrderItem, requestOrderContact, requestTelegramContact, saveOrderDelivery, submitTelegramOrder } from "../telegram-miniapp";

const C = { bg: "#101a17", card: "#1a2623", ink: "#edf4ef", muted: "#a2b0a8", green: "#5aa88a", soft: "#203c32", line: "#36473f", red: "#ff9c9c" };
function Action({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={{ minHeight: 48, borderRadius: 13, paddingHorizontal: 15, alignItems: "center", justifyContent: "center", backgroundColor: secondary ? C.card : C.green, borderWidth: secondary ? 1 : 0, borderColor: C.line, opacity: disabled ? 0.5 : 1 }}><Text style={{ color: C.ink, fontSize: 15, fontWeight: "800" }}>{title}</Text></Pressable>;
}
function Chip({ title, selected, onPress, disabled = false }: { title: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={{ minHeight: 42, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: selected ? C.green : C.line, backgroundColor: selected ? C.soft : C.card, justifyContent: "center", opacity: disabled ? 0.45 : 1 }}><Text style={{ color: selected ? C.green : C.ink, fontWeight: "700" }}>{title}</Text></Pressable>;
}
export default function TelegramOrder() {
  const [initData, setInitData] = useState("");
  const [draft, setDraft] = useState<MiniAppDraft | null>(null);
  const [stage, setStage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [method, setMethod] = useState<"yandex" | "uzpost" | null>(null);
  const [pin, setPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [address, setAddress] = useState("");
  const [offices, setOffices] = useState<MiniAppOffice[]>([]);
  const [selectedOffice, setSelectedOffice] = useState<MiniAppOffice | null>(null);
  const [completedOrder, setCompletedOrder] = useState<number | null>(null);
  const [selectedVariants, setSelectedVariants] = useState<Record<number, number>>({});
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});
  const setYandexPin = useCallback((latitude: number, longitude: number) => setPin({ latitude, longitude }), []);
  const selectOffice = useCallback(async (office: MiniAppOffice) => {
    setSelectedOffice(office);
    if (!initData || office.name) return;
    try { setSelectedOffice(await getUzpostOffice(initData, office.index)); }
    catch (e) { setError(e instanceof Error ? e.message : "UzPost filiali yuklanmadi."); }
  }, [initData]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const bridge = await initTelegramMiniApp();
        const result = await bootstrapOrder(bridge.initData);
        if (!alive) return;
        setInitData(bridge.initData);
        setDraft(result);
        const first = [...result.products].sort((a, b) => Number(b.jobId === result.activeJobId) - Number(a.jobId === result.activeJobId))[0];
        if (first?.variants[0]) setSelectedVariants({ [first.productId]: first.variants[0].variantId });
      } catch (e) { if (alive) setError(e instanceof Error ? e.message : "Buyurtmani yuklab bo‘lmadi."); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    if (stage !== 1 || method !== "uzpost" || offices.length || !initData) return;
    let alive = true;
    void getUzpostOffices(initData).then(value => { if (alive) setOffices(value); }).catch(e => { if (alive) setError(e instanceof Error ? e.message : "UzPost punktlari yuklanmadi."); });
    return () => { alive = false; };
  }, [stage, method, offices.length, initData]);
  const total = useMemo(() => (draft?.items || []).reduce((sum, item) => sum + item.unitPrice * item.quantity, 0), [draft]);
  const addItem = async (jobId: number, variantId: number, size: string) => {
    if (!draft) return;
    setBusy(true); setError("");
    try { setDraft(await addOrderItem(initData, draft.token, { jobId, variantId, size })); setNotice("Mahsulot savatga qo‘shildi."); }
    catch (e) { setError(e instanceof Error ? e.message : "Mahsulot qo‘shilmadi."); }
    finally { setBusy(false); }
  };
  const shareContact = async () => {
    if (!draft) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await requestOrderContact(initData, draft.token);
      const shared = await requestTelegramContact();
      if (!shared) throw new Error("Telefon raqamini ulash bekor qilindi.");
      for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 1200));
        const latest = await getOrderContactStatus(initData, draft.token);
        if (latest.contactReady) { setDraft(current => current ? { ...current, phoneNumber: latest.phoneNumber, customerName: latest.customerName } : current); setNotice("Telefon raqamingiz qabul qilindi."); return; }
      }
      throw new Error("Kontakt kelmadi. Telegram bilan bot chatini bir marta ochib, qayta urinib ko‘ring.");
    } catch (e) { setError(e instanceof Error ? e.message : "Kontakt olinmadi."); }
    finally { setBusy(false); }
  };
  const saveDelivery = async () => {
    if (!draft || !method) return;
    setBusy(true); setError("");
    try {
      const value = method === "yandex"
        ? pin && { method, ...pin, address }
        : selectedOffice && { method, latitude: selectedOffice.latitude, longitude: selectedOffice.longitude, branchIndex: selectedOffice.index };
      if (!value) throw new Error(method === "yandex" ? "Xaritada manzilni belgilang." : "UzPost filialini tanlang.");
      setDraft(await saveOrderDelivery(initData, draft.token, value));
      setStage(2);
    } catch (e) { setError(e instanceof Error ? e.message : "Yetkazib berish manzili saqlanmadi."); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    if (!draft) return;
    setBusy(true); setError("");
    try { const result = await submitTelegramOrder(initData, draft.token); setCompletedOrder(result.id); }
    catch (e) { setError(e instanceof Error ? e.message : "Buyurtma yuborilmadi."); }
    finally { setBusy(false); }
  };

  const frame = (children: React.ReactNode) => <View style={{ flex: 1, backgroundColor: C.bg }}><ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 16, paddingBottom: 36, gap: 14 }} keyboardShouldPersistTaps="handled">
    <View style={{ gap: 5 }}><Text style={{ color: C.ink, fontSize: 25, fontWeight: "900" }}>Buyurtma</Text>{draft ? <Text style={{ color: C.muted }}>{draft.storeName}</Text> : null}</View>
    {children}
  </ScrollView></View>;
  if (loading) return frame(<View style={{ backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 16, padding: 24, alignItems: "center", gap: 12 }}><ActivityIndicator color={C.green} /><Text style={{ color: C.muted }}>Buyurtma yuklanmoqda…</Text></View>);
  if (error && !draft) return frame(<View style={{ padding: 18, borderRadius: 16, backgroundColor: "#3a2426", gap: 10 }}><Text style={{ color: C.red }}>{error}</Text><Text style={{ color: C.muted }}>Telegram kanalidagi mahsulot e’lonidan Buyurtma berish tugmasi orqali qayta oching.</Text></View>);
  if (completedOrder) return frame(<View style={{ padding: 22, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, gap: 12 }}><Text style={{ color: C.green, fontSize: 22, fontWeight: "900" }}>Buyurtma yuborildi</Text><Text style={{ color: C.ink, fontSize: 17 }}>Buyurtma #{completedOrder}</Text><Text style={{ color: C.muted, lineHeight: 21 }}>Sotuvchi buyurtmani tasdiqlashini kuting. To‘lovni sotuvchi bilan kelishasiz.</Text></View>);
  if (!draft) return null;
  const section = (title: string, child: React.ReactNode) => <View style={{ padding: 14, borderRadius: 17, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, gap: 12 }}><Text style={{ color: C.ink, fontSize: 17, fontWeight: "800" }}>{title}</Text>{child}</View>;
  const imagePath = (path?: string) => path ? `${process.env.EXPO_PUBLIC_API_ORIGIN ?? ""}${path}` : "";
  return frame(<>
    <View style={{ flexDirection: "row", gap: 8 }}>{["Mahsulotlar", "Yetkazish", "To‘lov"].map((title, index) => <View key={title} style={{ flex: 1, alignItems: "center", gap: 6 }}><View style={{ height: 4, width: "100%", backgroundColor: index <= stage ? C.green : C.line, borderRadius: 5 }} /><Text style={{ color: index === stage ? C.ink : C.muted, fontSize: 11 }}>{title}</Text></View>)}</View>
    {error ? <View style={{ padding: 12, borderRadius: 12, borderWidth: 1, borderColor: "#754347", backgroundColor: "#3a2426" }}><Text style={{ color: C.red }}>{error}</Text></View> : null}
    {notice ? <Text style={{ color: C.green }}>{notice}</Text> : null}
    {stage === 0 ? <>
      {section("Mahsulot tanlang", <View style={{ gap: 14 }}>{draft.products.map(product => {
        const variantId = selectedVariants[product.productId] ?? product.variants[0]?.variantId;
        const variant = product.variants.find(value => value.variantId === variantId) || product.variants[0];
        const size = selectedSizes[product.productId] ?? "";
        const inCart = draft.items.some(item => item.productId === product.productId);
        return <View key={product.productId} style={{ paddingTop: 12, borderTopWidth: 1, borderColor: C.line, gap: 9 }}>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>{product.images[0] ? <Image source={{ uri: imagePath(product.images[0]) }} style={{ width: 68, height: 68, borderRadius: 12, backgroundColor: C.soft }} /> : null}<View style={{ flex: 1, gap: 3 }}><Text style={{ color: C.green, fontWeight: "700", fontSize: 12 }}>Art: {product.artNo}</Text><Text style={{ color: C.ink, fontWeight: "800" }}>{product.name}</Text><Text style={{ color: C.muted, fontSize: 12 }}>{product.type}</Text></View></View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{product.variants.map(v => <Chip key={v.variantId} title={`${v.colour} · ${v.material}`} selected={v.variantId === variant?.variantId} onPress={() => { setSelectedVariants(prev => ({ ...prev, [product.productId]: v.variantId })); setSelectedSizes(prev => ({ ...prev, [product.productId]: "" })); }} />)}</View>
          {variant ? <><Text style={{ color: C.green, fontSize: 17, fontWeight: "900" }}>{variant.price.toLocaleString("uz-UZ")} so‘m</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{variant.sizes.map(value => <Chip key={value.size} title={`${value.size} · ${value.quantity}`} selected={size === value.size} disabled={value.quantity < 1 || inCart} onPress={() => setSelectedSizes(prev => ({ ...prev, [product.productId]: value.size }))} />)}</View><Action title={inCart ? "Savatga qo‘shilgan" : "Savatga qo‘shish"} disabled={busy || inCart || !size} onPress={() => void addItem(product.jobId, variant.variantId, size)} /></> : null}
        </View>;
      })}</View>)}
      {section(`Savat · ${draft.items.length}`, draft.items.length ? <View style={{ gap: 8 }}>{draft.items.map(item => <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderColor: C.line, paddingTop: 8 }}><View style={{ flex: 1, gap: 2 }}><Text style={{ color: C.ink, fontWeight: "700" }}>{item.artNo} · {item.name}</Text><Text style={{ color: C.muted }}>{item.colour} · {item.material} · {item.size}</Text><Text style={{ color: C.green }}>{item.unitPrice.toLocaleString("uz-UZ")} so‘m</Text></View><Pressable accessibilityRole="button" onPress={async () => { setBusy(true); try { setDraft(await removeOrderItem(initData, draft.token, item.id)); } catch (e) { setError(e instanceof Error ? e.message : "Olib tashlanmadi."); } finally { setBusy(false); } }} style={{ minWidth: 48, minHeight: 44, justifyContent: "center", alignItems: "center" }}><Text style={{ color: C.red }}>O‘chirish</Text></Pressable></View>)}<Text style={{ color: C.ink, fontWeight: "900", textAlign: "right" }}>Jami: {total.toLocaleString("uz-UZ")} so‘m</Text></View> : <Text style={{ color: C.muted }}>Buyurtmaga mahsulot qo‘shing.</Text>)}
      <Action title="Yetkazishga o‘tish" disabled={!draft.items.length} onPress={() => { setError(""); setStage(1); }} />
    </> : null}
    {stage === 1 ? <>
      {section("Telefon raqami", <>{draft.phoneNumber ? <Text style={{ color: C.green, fontSize: 16, fontWeight: "800" }}>{draft.phoneNumber}</Text> : <Text style={{ color: C.muted }}>Buyurtma uchun Telegram kontaktni ulashing.</Text>}<Action title={draft.phoneNumber ? "Telefon ulandi" : "Telegram kontaktni ulash"} disabled={busy || Boolean(draft.phoneNumber)} onPress={() => void shareContact()} />{busy && !draft.phoneNumber ? <Text style={{ color: C.muted }}>Telegram kontaktini kutyapman…</Text> : null}</>)}
      {section("Yetkazib berish", <><View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Chip title="Yandex" selected={method === "yandex"} onPress={() => { setMethod("yandex"); setSelectedOffice(null); }} /></View><View style={{ flex: 1 }}><Chip title="UzPost" selected={method === "uzpost"} onPress={() => { setMethod("uzpost"); setPin(null); }} /></View></View>
        {method ? <OrderMapPicker mode={method} offices={offices} selectedIndex={selectedOffice?.index} onPin={setYandexPin} onOffice={selectOffice} /> : <Text style={{ color: C.muted }}>Yetkazib berish turini tanlang.</Text>}
        {method === "yandex" ? <><TextInput value={address} onChangeText={setAddress} placeholder="Ko‘cha, uy, xonadon" placeholderTextColor={C.muted} multiline style={{ minHeight: 50, color: C.ink, padding: 12, borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.bg }} />{pin ? <Text style={{ color: C.muted }}>Nuqta: {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}</Text> : null}</> : null}
        {method === "uzpost" && selectedOffice ? <Text style={{ color: C.green }}>{selectedOffice.name || `Pochta bo‘limi ${selectedOffice.index}`} · {selectedOffice.index}{selectedOffice.address ? `\n${selectedOffice.address}` : ""}</Text> : null}
      </>)}
      <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Action title="Orqaga" secondary onPress={() => setStage(0)} /></View><View style={{ flex: 1 }}><Action title="Davom etish" disabled={busy || !draft.phoneNumber || !method || (method === "yandex" && (!pin || address.trim().length < 5)) || (method === "uzpost" && !selectedOffice)} onPress={() => void saveDelivery()} /></View></View>
    </> : null}
    {stage === 2 ? <>
      {section("Buyurtmani tekshiring", <View style={{ gap: 8 }}>{draft.items.map(item => <Text key={item.id} style={{ color: C.ink }}>{item.artNo} · {item.name} · {item.colour} · {item.size} — {item.unitPrice.toLocaleString("uz-UZ")} so‘m</Text>)}<Text style={{ color: C.green, fontSize: 19, fontWeight: "900" }}>Jami: {total.toLocaleString("uz-UZ")} so‘m</Text><Text style={{ color: C.muted }}>Telefon: {draft.phoneNumber}</Text><Text style={{ color: C.muted }}>Yetkazish: {draft.delivery?.method === "yandex" ? `Yandex · ${draft.delivery.address}` : `UzPost · ${draft.delivery?.branchName || ""} · ${draft.delivery?.branchIndex} · ${draft.delivery?.branchAddress || ""}`}</Text></View>)}
      {section("To‘lov", <Text style={{ color: C.muted, lineHeight: 21 }}>Onlayn to‘lov hali ulanmagan. Buyurtmani yuboring; sotuvchi buyurtmani tasdiqlab, to‘lov tartibini siz bilan kelishadi.</Text>)}
      <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Action title="Orqaga" secondary onPress={() => setStage(1)} /></View><View style={{ flex: 1 }}><Action title={busy ? "Yuborilmoqda…" : "Buyurtmani yuborish"} disabled={busy} onPress={() => void submit()} /></View></View>
    </> : null}
  </>);
}
