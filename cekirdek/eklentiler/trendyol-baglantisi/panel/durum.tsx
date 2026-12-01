"use client";
// Trendyol sayfasının Durum sekmesi (kart 0386, karar 0228; taslak planlar/tasarim-yonu/trendyol.html). Bağlı değilken
// entegrasyon bilgilerinin nereden alınacağını söyler; bağlıyken bağlantının durumunu ve Trendyol'un sitede saklanan
// verisini (kategoriler, markalar) yenileme düğmeleriyle gösterir. Stok ve fiyat eşitlemesinin kartı (kart 0388): son
// başarılı gönderim, sırada bekleyen değişiklik, son taramanın uyuşmazlığı ve Trendyol'un hatalı işleri. Yenileme arka
// plan işidir (karar 0229): düğme işi sıraya koyar, sonucu Trendyol'u beklemez.
import { Ikon } from "../../../../bilesenler/ikonlar/ikon";
import { Baglanti } from "../../../../bilesenler/parcalar/baglanti";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import { Kart, KartAciklamasi, KartBasligi, KartUstu } from "../../../../bilesenler/parcalar/kart";
import { Rozet } from "../../../../bilesenler/parcalar/rozet";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import { doldur } from "../../../metinler/doldur";
import { usePanelMetni } from "../../../metinler/panel-metni";
import { hataliIslerAdresi } from "../../../yonetim-paneli/adresler";
import { kodluHataMetni } from "../../../yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { trendyolHataMetinleri, trendyolUclari } from "./tanimlar";
import type { TrendyolDurumVerisi } from "./veri";

export function TrendyolDurumu({
  veri,
  yenileyebilir,
}: {
  veri: TrendyolDurumVerisi;
  // trendyol.eslestir izni.
  yenileyebilir: boolean;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  if (veri.hazirlik === "bagli-degil") {
    return (
      <Uyari tur="bilgi" baslik={metin("yonetim.trendyol.baglantiYok.baslik")}>
        <p>{metin("yonetim.trendyol.baglantiYok.aciklama")}</p>
        <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
          <li>{metin("yonetim.trendyol.baglantiYok.adim1")}</li>
          <li>{metin("yonetim.trendyol.baglantiYok.adim2")}</li>
          <li>{metin("yonetim.trendyol.baglantiYok.adim3")}</li>
        </ol>
      </Uyari>
    );
  }
  const bekleyen = veri.esitleme.stok.bekleyen + veri.esitleme.fiyat.bekleyen;
  const esitlemeSatiri = (o: { son: string | null; bekleyen: number; bekleyenYazi: string }) => {
    const son =
      o.son === null
        ? metin("yonetim.trendyol.esitleme.henuzYok")
        : doldur(metin("yonetim.trendyol.esitleme.sonBasarili"), { an: o.son });
    return o.bekleyen === 0
      ? son
      : `${son} · ${doldur(metin("yonetim.trendyol.esitleme.bekleyen"), { sayi: o.bekleyenYazi })}`;
  };
  const satirlar = [
    { kod: "kategoriler", ozet: veri.kategoriler },
    { kod: "markalar", ozet: veri.markalar },
  ] as const;
  return (
    <div className="flex flex-col gap-4">
      {veri.baglanti === "ulasilamiyor" ? (
        <Uyari tur="uyari" baslik={metin("yonetim.trendyol.durum.ulasilamiyor")}>
          {doldur(metin("yonetim.trendyol.durum.ulasilamiyorAciklama"), {
            an: veri.sonBasarili ?? metin("yonetim.trendyol.durum.bilinmiyor"),
          })}
          {bekleyen > 0
            ? ` ${doldur(metin("yonetim.trendyol.esitleme.ulasilamiyorBekleyen"), {
                sayi: veri.esitleme.bekleyenToplamYazi,
              })}`
            : null}
        </Uyari>
      ) : null}
      <section aria-labelledby="trendyol-baglanti">
        <Kart>
          <KartUstu className="items-center">
            <KartBasligi duzey={2} id="trendyol-baglanti">
              {metin("yonetim.trendyol.durum.baslik")}
            </KartBasligi>
            <Rozet
              tur={
                veri.baglanti === "bagli"
                  ? "basari"
                  : veri.baglanti === "ulasilamiyor"
                    ? "tehlike"
                    : "ikincil"
              }
            >
              {metin(`yonetim.trendyol.durum.${veri.baglanti}`)}
            </Rozet>
          </KartUstu>
          <KartAciklamasi>
            {veri.baglanti === "bilinmiyor"
              ? metin("yonetim.trendyol.durum.bilinmiyorAciklama")
              : veri.sonBasarili === null
                ? null
                : doldur(metin("yonetim.trendyol.durum.sonBasarili"), { an: veri.sonBasarili })}
          </KartAciklamasi>
        </Kart>
      </section>
      <section aria-labelledby="trendyol-esitleme">
        <Kart>
          <KartUstu className="items-center">
            <KartBasligi duzey={2} id="trendyol-esitleme">
              {metin("yonetim.trendyol.esitleme.baslik")}
            </KartBasligi>
            <Rozet
              tur={
                veri.baglanti === "ulasilamiyor" ? "tehlike" : bekleyen > 0 ? "birincil" : "basari"
              }
            >
              {metin(
                veri.baglanti === "ulasilamiyor"
                  ? "yonetim.trendyol.esitleme.bekliyor"
                  : bekleyen > 0
                    ? "yonetim.trendyol.esitleme.siraya"
                    : "yonetim.trendyol.esitleme.guncel",
              )}
            </Rozet>
          </KartUstu>
          <dl className="m-0 flex flex-col gap-1">
            {[
              {
                kod: "stok",
                ad: metin("yonetim.trendyol.esitleme.stok"),
                deger: esitlemeSatiri(veri.esitleme.stok),
              },
              {
                kod: "fiyat",
                ad: metin("yonetim.trendyol.esitleme.fiyat"),
                deger: esitlemeSatiri(veri.esitleme.fiyat),
              },
              {
                kod: "siparisler",
                ad: metin("yonetim.trendyol.esitleme.siparisler"),
                deger: (
                  <>
                    {veri.esitleme.siparisler.son === null
                      ? metin("yonetim.trendyol.esitleme.henuzYok")
                      : doldur(metin("yonetim.trendyol.esitleme.siparisSatiri"), {
                          an: veri.esitleme.siparisler.son,
                          sayi: veri.esitleme.siparisler.bugunYazi,
                        })}
                    {veri.esitleme.siparisler.kurulamayan === 0 ? null : (
                      <span className="block text-tehlike-yazi">
                        {doldur(metin("yonetim.trendyol.esitleme.kurulamayan"), {
                          sayi: veri.esitleme.siparisler.kurulamayanYazi,
                        })}
                      </span>
                    )}
                  </>
                ),
              },
              {
                kod: "tarama",
                ad: metin("yonetim.trendyol.esitleme.tarama"),
                deger:
                  veri.esitleme.tarama === null
                    ? metin("yonetim.trendyol.esitleme.henuzYok")
                    : doldur(metin("yonetim.trendyol.esitleme.taramaSonucu"), veri.esitleme.tarama),
              },
              {
                kod: "hataliIs",
                ad: metin("yonetim.trendyol.esitleme.hataliIs"),
                deger:
                  veri.esitleme.hataliIs === 0 ? (
                    metin("yonetim.trendyol.esitleme.hataliIsYok")
                  ) : (
                    <Baglanti href={hataliIslerAdresi}>
                      {doldur(metin("yonetim.trendyol.esitleme.hataliIsSayisi"), {
                        sayi: veri.esitleme.hataliIsYazi,
                      })}
                    </Baglanti>
                  ),
              },
            ].map(({ kod, ad, deger }) => (
              <div key={kod} className="flex flex-wrap items-center gap-x-3">
                <dt className="text-soluk-yazi">{ad}</dt>
                <dd className="m-0">{deger}</dd>
              </div>
            ))}
          </dl>
          <KartAciklamasi>{metin("yonetim.trendyol.esitleme.aciklama")}</KartAciklamasi>
        </Kart>
      </section>
      <section aria-labelledby="trendyol-veri">
        <Kart>
          <KartUstu>
            <KartBasligi duzey={2} id="trendyol-veri">
              {metin("yonetim.trendyol.durum.veri")}
            </KartBasligi>
          </KartUstu>
          <KartAciklamasi>{metin("yonetim.trendyol.durum.veriAciklama")}</KartAciklamasi>
          <ul className="m-0 flex list-none flex-col rounded-orta border border-kenar p-0">
            {satirlar.map(({ kod, ozet }) => (
              <li
                key={kod}
                className="flex flex-wrap items-center gap-3 border-b border-kenar p-3 last:border-b-0"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="font-kalin">{metin(`yonetim.trendyol.durum.${kod}`)}</span>
                  <span className="text-kucuk text-soluk-yazi">
                    {ozet === null
                      ? metin("yonetim.trendyol.durum.alinmadi")
                      : doldur(metin("yonetim.trendyol.durum.sayiVeAn"), ozet)}
                  </span>
                </div>
                {yenileyebilir ? (
                  <Dugme
                    tur="cerceveli"
                    aria-label={doldur(metin("yonetim.trendyol.durum.yenileAdli"), {
                      ne: metin(`yonetim.trendyol.durum.${kod}`),
                    })}
                    onClick={() =>
                      void islem(
                        trendyolUclari.yenile,
                        { ne: kod },
                        "yonetim.trendyol.durum.yenilemeIstendi",
                      )
                    }
                  >
                    <Ikon ad="yenile" />
                    {metin("yonetim.trendyol.durum.yenile")}
                  </Dugme>
                ) : null}
              </li>
            ))}
          </ul>
        </Kart>
      </section>
    </div>
  );
}
