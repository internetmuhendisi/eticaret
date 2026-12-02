// Giriş, kod ve kurulum sayfalarının düzeni (kart 0398): taslaktaki kart, başında altyapının işareti ve adı. Mağaza
// adı yoktur; altyapı adı kartın başındadır, alt köşede ayrıca yazılmaz.
import type { ReactNode } from "react";
import { altyapiAdi } from "../../../cekirdek/kayitlar/altyapi";
import { GirisKarti } from "../../../cekirdek/yonetim-paneli/giris-karti";

export default function GirisDuzeni({ children }: { children: ReactNode }) {
  return (
    <GirisKarti magaza={{ ad: altyapiAdi, isaret: altyapiAdi.slice(0, 1) }}>{children}</GirisKarti>
  );
}
