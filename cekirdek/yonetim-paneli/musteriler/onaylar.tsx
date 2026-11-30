"use client";
// Müşteri ayrıntısının onayları (kart 0371, karar 0220; taslak planlar/tasarim-yonu/yasal.html, "Panel: müşterinin
// onayları"): her onay satırı, metnin sürümü, verildi ya da geri alındı, nerede ve ne zaman; eskiden yeniye. Sürüme
// basınca müşterinin onayladığı metin onay anındaki hâliyle pencerede açılır. Metinler bir kez gelir, satırlar
// kopyanın kimliğiyle başvurur (aynı metin birçok onayda ortaktır). Sipariş onayları siparişin numarasıyla, siparişin
// ayrıntısına bağlantıdır. Telefonda her onay bir karttır, tablette ve üstünde tablo (kabı klavyeyle kaydırılır).
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { Rozet } from "../../../bilesenler/parcalar/rozet";
import {
  Tablo,
  TabloBasHucresi,
  TabloBasligi,
  TabloGovdesi,
  TabloHucresi,
  TabloSatiri,
  TabloUstu,
} from "../../../bilesenler/parcalar/tablo";
import { musteriPanelSinirlari } from "../../kayitlar/musteri-paneli";
import { doldur } from "../../metinler/doldur";
import { usePanelMetni } from "../../metinler/panel-metni";
import { YasalMetinPenceresi } from "../../vitrin/yasal/metin-penceresi";
import { siparisAyrintisiAdresi } from "../adresler";
import type { MusteriAyrintisiVerisi, OnayGecmisiSatiriVerisi } from "./veri";

const durumRozetleri = {
  verildi: { tur: "basari", metin: "yonetim.musteri.onaylar.verildi" },
  "geri-alindi": { tur: "ikincil", metin: "yonetim.musteri.onaylar.geriAlindi" },
  verilmedi: { tur: "ikincil", metin: "yonetim.musteri.onaylar.verilmedi" },
  bilgilendirildi: { tur: "ikincil", metin: "yonetim.musteri.onaylar.bilgilendirildi" },
} as const satisfies Record<OnayGecmisiSatiriVerisi["durum"], { tur: string; metin: string }>;

export function MusteriOnaylari({
  onaylar,
  metinler,
  kesildi,
}: {
  onaylar: MusteriAyrintisiVerisi["onaylar"];
  metinler: MusteriAyrintisiVerisi["onayMetinleri"];
  kesildi: boolean;
}) {
  const metin = usePanelMetni();
  if (onaylar.length === 0) {
    return <p className="text-soluk-yazi">{metin("yonetim.musteri.onaylar.bos")}</p>;
  }
  const yerYazisi = (onay: OnayGecmisiSatiriVerisi) =>
    metin(`yonetim.musteri.onaylar.yer.${onay.yer ?? "yok"}`);
  const surumu = (onay: OnayGecmisiSatiriVerisi, ad: string) => {
    const html = onay.kopya === null ? undefined : metinler[onay.kopya];
    if (onay.sira === null) return metin("yonetim.musteri.onaylar.eskiSurum");
    if (html === undefined) {
      return doldur(metin("yonetim.musteri.onaylar.surumNo"), { sira: onay.sira });
    }
    return (
      <YasalMetinPenceresi
        tetikleyici={doldur(metin("yonetim.musteri.onaylar.surumNo"), { sira: onay.sira })}
        tetikleyiciEtiketi={doldur(metin("yonetim.musteri.onaylar.surumAc"), {
          metin: ad,
          sira: onay.sira,
        })}
        baslik={ad}
        surum={doldur(metin("yonetim.musteri.onaylar.pencereSurum"), {
          sira: onay.sira,
          tarih: onay.zaman,
          yer: yerYazisi(onay),
        })}
        html={html}
        yoksa={metin("yonetim.musteri.onaylar.metinYok")}
        kapat={metin("ortak.parca.kapat")}
        kapatEtiketi={metin("ortak.parca.kapat")}
        metinEtiketi={ad}
      />
    );
  };
  const rozeti = (onay: OnayGecmisiSatiriVerisi) => {
    const rozet = durumRozetleri[onay.durum];
    return <Rozet tur={rozet.tur}>{metin(rozet.metin)}</Rozet>;
  };
  const yeri = (onay: OnayGecmisiSatiriVerisi) =>
    onay.siparis === null ? (
      yerYazisi(onay)
    ) : (
      <Baglanti href={siparisAyrintisiAdresi(onay.siparis)}>
        {doldur(metin("yonetim.musteri.onaylar.yerSiparis"), {
          yer: yerYazisi(onay),
          numara: onay.siparis,
        })}
      </Baglanti>
    );
  // Satırların kimliği yoktur, değişmezler: sıra anahtardır.
  return (
    <>
      {/* Telefonda her onay bir kart (panelin kuralı): beş sütun 390 px'e sığmıyordu. */}
      <ul
        aria-label={metin("yonetim.musteri.onaylar.tablo")}
        className="flex flex-col divide-y divide-kenar tablet:hidden"
      >
        {onaylar.map((onay, sira) => {
          const ad = metin(`vitrin.yasal.metin.${onay.metin}`);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: satırlar değişmez, sırası sabittir.
            <li key={sira} className="flex flex-col gap-1 py-3">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <strong>{ad}</strong>
                {rozeti(onay)}
              </span>
              <span>{surumu(onay, ad)}</span>
              <span className="flex flex-wrap items-center gap-x-3 text-kucuk text-soluk-yazi">
                <span>{yeri(onay)}</span>
                <span>{onay.zaman}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <section
        aria-label={metin("yonetim.musteri.onaylar.bolge")}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: kayan tablonun kabı klavyeyle kaydırılır (WCAG 2.1.1).
        tabIndex={0}
        className="relative hidden min-w-0 overflow-x-auto tablet:block"
      >
        <Tablo className="min-w-full">
          <TabloBasligi className="sr-only">{metin("yonetim.musteri.onaylar.tablo")}</TabloBasligi>
          <TabloUstu>
            <TabloSatiri>
              {(["metin", "surum", "durum", "nerede", "tarih"] as const).map((sutun) => (
                <TabloBasHucresi key={sutun} scope="col" className="py-2 pr-3">
                  {metin(`yonetim.musteri.onaylar.${sutun}`)}
                </TabloBasHucresi>
              ))}
            </TabloSatiri>
          </TabloUstu>
          <TabloGovdesi>
            {onaylar.map((onay, sira) => {
              const ad = metin(`vitrin.yasal.metin.${onay.metin}`);
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: satırlar değişmez, sırası sabittir.
                <TabloSatiri key={sira}>
                  <TabloHucresi className="py-2 pr-3">{ad}</TabloHucresi>
                  <TabloHucresi className="py-2 pr-3">{surumu(onay, ad)}</TabloHucresi>
                  <TabloHucresi className="py-2 pr-3">{rozeti(onay)}</TabloHucresi>
                  <TabloHucresi className="py-2 pr-3">{yeri(onay)}</TabloHucresi>
                  <TabloHucresi className="py-2">{onay.zaman}</TabloHucresi>
                </TabloSatiri>
              );
            })}
          </TabloGovdesi>
        </Tablo>
      </section>
      {kesildi ? (
        <p className="text-kucuk text-soluk-yazi">
          {doldur(metin("yonetim.musteri.onaylar.kesildi"), {
            sayi: String(musteriPanelSinirlari.ayrintiOnay),
          })}
        </p>
      ) : null}
    </>
  );
}
