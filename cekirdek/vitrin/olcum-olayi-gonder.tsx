"use client";
// Sunucunun çizdiği satış olayını sayfa açılınca bir kez kuyruğa yazar (kart 0474): ürün sayfası (görme) ve sipariş
// alındı (satın alma). Olayın verisi sunucuda kurulur; burada hesap yoktur.
import { useEffect, useRef } from "react";
import type { OlcumOlayi } from "../kayitlar/olcum-olaylari";
import { olcumOlayiBildir } from "./olcum-olayi";

export function OlcumOlayiGonder({ olay }: { olay: OlcumOlayi }) {
  const gitti = useRef(false);
  useEffect(() => {
    if (gitti.current) return;
    gitti.current = true;
    olcumOlayiBildir(olay);
  }, [olay]);
  return null;
}
