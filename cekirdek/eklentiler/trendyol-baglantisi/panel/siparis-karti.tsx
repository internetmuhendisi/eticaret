// Sipariş ayrıntısının Trendyol kartı (kart 0389, 0390; karar 0234, 0235; taslak "Ekran: Trendyol siparişinin
// ayrıntısı"): Trendyol'daki sipariş ve paket numarası, Trendyol'daki durumu, kargonun Trendyol'un anlaşmalı kargosu
// olduğu, Trendyol'a giden bildirimler (sırada, gönderildi, Trendyol'un reddi nedeniyle) ve Trendyol'daki iadeler.
// Sunucuda çizilir; düğmeler (hazırlamaya al, tedarik edilemedi) siparis-eylemleri.tsx'tedir.
import { doldur } from "../../../metinler/doldur";
import type { MetinAnahtari } from "../../../metinler/metin";
import { metin } from "../../../metinler/site-metni";
import { Bilgi, Bolum } from "../../../yonetim-paneli/ayrinti-parcalari";
import type { TrendyolPaketDurumu, TrendyolSiparisKartiVerisi } from "../siparis-karti-verisi";
import { KartOdagi, TedarikEdilemediDugmesi } from "./siparis-eylemleri";

export const paketDurumuYazisi = (durum: TrendyolPaketDurumu): string =>
  "bilinen" in durum
    ? metin(`yonetim.trendyol.paketDurumu.${durum.bilinen}` as MetinAnahtari)
    : durum.yazi;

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
          {paketDurumuYazisi(veri.durum)}
        </Bilgi>
        <Bilgi ad={metin("yonetim.trendyol.siparisKarti.kargo")}>
          {metin("yonetim.trendyol.siparisKarti.kargoTrendyol")}
        </Bilgi>
      </dl>
      {veri.bildirimler.length === 0 ? null : (
        <div className="flex flex-col gap-1">
          <h3 className="text-kucuk font-kalin">
            {metin("yonetim.trendyol.siparisKarti.bildirimler")}
          </h3>
          <ul className="flex flex-col gap-1 text-kucuk">
            {veri.bildirimler.map((b) => (
              <li key={b.tur} className="flex flex-col">
                <span>
                  {doldur(
                    metin(`yonetim.trendyol.siparisKarti.bildirim.${b.durum}` as MetinAnahtari),
                    {
                      ne: metin(
                        `yonetim.trendyol.siparisKarti.bildirimTuru.${b.tur}` as MetinAnahtari,
                      ),
                      zaman: b.zaman ?? "",
                    },
                  )}
                </span>
                {b.hata === null ? null : (
                  <span className={b.durum === "hata" ? "text-tehlike-yazi" : "text-soluk-yazi"}>
                    {doldur(metin("yonetim.trendyol.siparisKarti.trendyolunYaniti"), {
                      metin: b.hata,
                    })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {veri.iadeler.length === 0 ? null : (
        <div className="flex flex-col gap-1">
          <h3 className="text-kucuk font-kalin">
            {metin("yonetim.trendyol.siparisKarti.iadeler")}
          </h3>
          <ul className="flex flex-col gap-1 text-kucuk">
            {veri.iadeler.map((iade) => (
              <li key={`${iade.kimlik}-${iade.durum}`}>
                {doldur(
                  metin(
                    iade.yapildi
                      ? "yonetim.trendyol.siparisKarti.iadeYapildi"
                      : "yonetim.trendyol.siparisKarti.iadeSatiri",
                  ),
                  { kimlik: iade.kimlik, adet: String(iade.adet), durum: iade.durum },
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {/* Stoğu yetmemiş siparişte düğme "Stok yetmedi" uyarısındadır. */}
      {veri.tedarikEdilemediBildirilebilir && !veri.stokTamamlanabilir ? (
        <TedarikEdilemediDugmesi numara={veri.numara} />
      ) : null}
      <p className="text-kucuk text-soluk-yazi">
        {doldur(metin("yonetim.trendyol.siparisKarti.guncellenme"), { zaman: veri.guncellenme })}
      </p>
      <KartOdagi
        hedef="siparis-trendyol"
        surum={JSON.stringify([veri.hazirlanabilir, veri.stokTamamlanabilir, veri.bildirimler])}
      />
    </Bolum>
  );
}
