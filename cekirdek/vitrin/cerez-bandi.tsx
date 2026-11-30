"use client";
// Çerez bandı ve alt kısımdaki "Çerez tercihleri" (kart 0370, karar 0219). Bandın kendisi (şerit, ayarlar penceresi,
// ölçüm aracının yüklenmesi) ayrı parçadadır ve yalnız çizilince yüklenir (React lazy): bandı olmayan sitenin sayfaları
// onun kodunu indirmez (vitrinin kod sınırı, karar 0152). Sunucuda yine çizilir, bant ilk karede görünür. Metinler
// sunucudan gelir (cerez-metinleri.ts), vitrinin metin dosyasına girmez.
import { lazy, Suspense } from "react";
import { Dugme } from "../../bilesenler/parcalar/dugme";
import type { CerezBandiVerisi } from "./cerez-bandi-icerigi";
import { cerezAyarlariOlayi, cerezTercihleriDugmesiKimligi } from "./cerez-olayi";

export type { CerezBandiVerisi };

const Icerik = lazy(() =>
  import("./cerez-bandi-icerigi").then((parca) => ({ default: parca.CerezBandiIcerigi })),
);

// Kendi Suspense sınırının içindedir: sayfanın geri kalanı bandın parçası inmeden bağlanır.
export function CerezBandi({ veri }: { veri: CerezBandiVerisi }) {
  return (
    <Suspense fallback={null}>
      <Icerik veri={veri} />
    </Suspense>
  );
}

// Alt kısımdaki "Çerez tercihleri": bandın ayarlar penceresini açar.
export function CerezTercihleriDugmesi({ yazi }: { yazi: string }) {
  return (
    <Dugme
      id={cerezTercihleriDugmesiKimligi}
      tur="baglanti"
      className="min-h-11 text-kucuk text-alt-kisim-soluk"
      onClick={() => window.dispatchEvent(new Event(cerezAyarlariOlayi))}
    >
      {yazi}
    </Dugme>
  );
}
