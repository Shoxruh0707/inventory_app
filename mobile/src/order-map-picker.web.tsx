import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import type { MiniAppOffice } from "./telegram-miniapp";

const ink = "#edf4ef", muted = "#a2b0a8", green = "#5aa88a", line = "#36473f", surface = "#1a2623";
let leafletPromise: Promise<void> | null = null;
function loadLeaflet(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.L && window.LMarkerClusterReady) return Promise.resolve();
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const addCss = (href: string) => { if (document.querySelector(`link[href="${href}"]`)) return; const link = document.createElement("link"); link.rel = "stylesheet"; link.href = href; document.head.appendChild(link); };
    addCss("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css");
    addCss("https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.css");
    addCss("https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css");
    const load = (src: string) => new Promise<void>((done, fail) => { const s = document.createElement("script"); s.src = src; s.async = true; s.onload = () => done(); s.onerror = () => fail(new Error("Xarita kutubxonasi yuklanmadi.")); document.head.appendChild(s); });
    void load("https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js").then(() => load("https://cdn.jsdelivr.net/npm/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js")).then(() => { window.LMarkerClusterReady = true; resolve(); }).catch(reject);
  });
  return leafletPromise;
}
type Props = { mode: "yandex" | "uzpost"; offices: MiniAppOffice[]; selectedIndex?: string; onPin: (latitude: number, longitude: number) => void; onOffice: (office: MiniAppOffice) => void };
export default function OrderMapPicker({ mode, offices, selectedIndex, onPin, onOffice }: Props) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const mapInstance = useRef<any>(null);
  const markerLayer = useRef<any>(null);
  const pickedMarker = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void loadLeaflet().then(() => {
      if (!active || !mapRef.current || mapInstance.current) return;
      const L = window.L;
      const map = L.map(mapRef.current, { preferCanvas: true, zoomControl: true }).setView([41.3, 64.5], 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      mapInstance.current = map;
      map.on("click", (event: any) => {
        const { lat, lng } = event.latlng;
        if (pickedMarker.current) pickedMarker.current.setLatLng([lat, lng]);
        else pickedMarker.current = L.marker([lat, lng], { draggable: true }).addTo(map);
        pickedMarker.current.on("dragend", () => { const point = pickedMarker.current.getLatLng(); onPin(point.lat, point.lng); });
        onPin(lat, lng);
      });
      setReady(true);
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : "Xarita ochilmadi."));
    return () => { active = false; if (mapInstance.current) { mapInstance.current.remove(); mapInstance.current = null; markerLayer.current = null; pickedMarker.current = null; } };
  }, [onPin]);
  useEffect(() => {
    if (!ready || !mapInstance.current || mode !== "uzpost" || !window.L?.markerClusterGroup) return;
    const L = window.L;
    if (markerLayer.current) markerLayer.current.clearLayers();
    else markerLayer.current = L.markerClusterGroup({ chunkedLoading: true, chunkInterval: 120, chunkDelay: 20, animate: false, removeOutsideVisibleBounds: true });
    for (const office of offices) {
      const marker = L.circleMarker([office.latitude, office.longitude], { radius: selectedIndex === office.index ? 9 : 6, color: "#d6f2e4", weight: 2, fillColor: green, fillOpacity: 0.95 });
      marker.bindTooltip(`UzPost ${office.index}`);
      marker.on("click", () => onOffice(office));
      markerLayer.current.addLayer(marker);
    }
    mapInstance.current.addLayer(markerLayer.current);
  }, [ready, mode, offices, selectedIndex, onOffice]);
  const filtered = offices.filter(office => !search || office.index.includes(search) || (office.name || "").toLocaleLowerCase().includes(search.toLocaleLowerCase()) || (office.address || "").toLocaleLowerCase().includes(search.toLocaleLowerCase())).slice(0, 80);
  return <View style={{ gap: 9 }}>
    {error ? <Text style={{ color: "#ff9c9c" }}>{error}</Text> : null}
    <View style={{ height: 250, borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: line, backgroundColor: surface, justifyContent: "center", alignItems: "center" }}>
      {!ready && !error ? <ActivityIndicator color={green} /> : null}
      {React.createElement("div", { ref: mapRef, style: { width: "100%", height: "100%", position: "absolute", inset: 0 } })}
    </View>
    {mode === "uzpost" ? <>
      <TextInput value={search} onChangeText={setSearch} placeholder="Filial nomi yoki pochta indeksi" placeholderTextColor={muted} style={{ color: ink, backgroundColor: surface, borderWidth: 1, borderColor: line, borderRadius: 12, padding: 12, minHeight: 46 }} />
      <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {filtered.map(office => <Pressable key={office.index} onPress={() => { onOffice(office); mapInstance.current?.setView([office.latitude, office.longitude], 13); }} style={{ minHeight: 54, paddingVertical: 9, paddingHorizontal: 10, borderBottomWidth: 1, borderColor: line, backgroundColor: office.index === selectedIndex ? "#203c32" : "transparent" }}>
          <Text style={{ color: ink, fontWeight: "700" }}>{office.name || `Pochta bo‘limi ${office.index}`}</Text><Text style={{ color: muted, fontSize: 12 }}>{office.index}{office.address ? ` · ${office.address}` : " · tanlash uchun bosing"}</Text>
        </Pressable>)}
      </ScrollView>
    </> : <Text style={{ color: muted, fontSize: 12 }}>Xaritada kerakli manzilga bosib nuqtani belgilang. Nuqtani surib aniqlashtirishingiz mumkin.</Text>}
  </View>;
}
