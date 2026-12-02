// Giriş sayfalarının kartlı düzeni (kart 0398; taslak: planlar/tasarim-yonu/sahip-paneli.html, "Giriş"): yüzey
// zeminde ortalı kart, kartın başında işaret ve ad, altında sayfanın içeriği (başlık ve form). Sahip panelinin giriş,
// kod ve kurulum sayfaları kullanır; mağaza panelinin giriş sayfalarının aynı görünüşe geçmesi kart 0306'dadır.
import type { ReactNode } from "react";
import { Kart } from "../../bilesenler/parcalar/kart";
import { type MagazaGorunumu, MagazaIsareti } from "./menu-icerigi";

export function GirisKarti({ magaza, children }: { magaza: MagazaGorunumu; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center bg-yuzey px-4 py-12">
      <Kart className="w-full max-w-form">
        <MagazaIsareti magaza={magaza} />
        {children}
      </Kart>
    </div>
  );
}
