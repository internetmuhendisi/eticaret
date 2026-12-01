// Sipariş ayrıntısının Trendyol kartı (kart 0389, karar 0234; taslak "Ekran: Trendyol siparişinin ayrıntısı"):
// Trendyol'daki sipariş ve paket numarası, Trendyol'daki durumu, kargonun Trendyol'un anlaşmalı kargosu olduğu ve son
// görülme anı. Sunucuda çizilir; işlem yoktur (hazırlama ve kargo kart 0390).

import { doldur } from "../../../metinler/doldur";
import type { MetinAnahtari } from "../../../metinler/metin";
import { metin } from "../../../metinler/site-metni";
import { Bilgi, Bolum } from "../../../yonetim-paneli/ayrinti-parcalari";
import type { TrendyolSiparisKartiVerisi } from "../siparis-karti-verisi";

export function TrendyolSiparisKarti({ veri }: { veri: TrendyolSiparisKartiVerisi }) {
  return (
    <Bolum baslik={metin("yonetim.trendyol.siparisKarti.baslik")} kimlik="siparis-trendyol">
      <dl className="flex flex-col gap-2">
        <Bilgi ad={metin("yonetim.trendyol.siparisKarti.siparisNumarasi")}>
          {veri.siparisNumarasi}
        </Bilgi>
        <Bilgi ad={metin("yonetim.trendyol.siparisKarti.paketNumarasi")}>
          {veri.paketNumarasi}
        </Bilgi>
        <Bilgi ad={metin("yonetim.trendyol.siparisKarti.durum")}>
          {"bilinen" in veri.durum
            ? metin(`yonetim.trendyol.paketDurumu.${veri.durum.bilinen}` as MetinAnahtari)
            : veri.durum.yazi}
        </Bilgi>
        <Bilgi ad={metin("yonetim.trendyol.siparisKarti.kargo")}>
          {metin("yonetim.trendyol.siparisKarti.kargoTrendyol")}
        </Bilgi>
      </dl>
      <p className="text-kucuk text-soluk-yazi">
        {doldur(metin("yonetim.trendyol.siparisKarti.guncellenme"), { zaman: veri.guncellenme })}
      </p>
    </Bolum>
  );
}
