import React from "react";
import { Text, View } from "react-native";
import type { MiniAppOffice } from "./telegram-miniapp";

export default function OrderMapPicker({ mode, offices: _offices, onPin, onOffice }: {
  mode: "yandex" | "uzpost";
  offices: MiniAppOffice[];
  selectedIndex?: string;
  onPin: (latitude: number, longitude: number) => void;
  onOffice: (office: MiniAppOffice) => void;
}) {
  void onPin; void onOffice;
  return <View style={{ minHeight: 150, alignItems: "center", justifyContent: "center", padding: 16 }}><Text style={{ color: "#a2b0a8", textAlign: "center" }}>{mode === "uzpost" ? "UzPost filiallarini tanlash Telegram Mini App web sahifasida mavjud." : "Manzil xaritasi Telegram Mini App web sahifasida mavjud."}</Text></View>;
}
