// Uyarılar ekranı (kart 0400, karar 0241; taslak: planlar/tasarim-yonu/sahip-paneli.html, "Uyarılar"). Sunucuda
// çizilir: bekçilerin son çalışması (eskiyse en üstte uyarı), açık uyarılar, son yedi günde kapananlar ve her
// kontrolün son sonucu. Uyarı panelde kapatılmaz: kontrol yeşile dönünce kendiliğinden kapanır.
import { Ikon } from "../../bilesenler/ikonlar/ikon";
import { BosHal } from "../../bilesenler/parcalar/bos-hal";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import {
  Tablo,
  TabloBasHucresi,
  TabloBasligi,
  TabloGovdesi,
  TabloHucresi,
  TabloSatiri,
  TabloUstu,
} from "../../bilesenler/parcalar/tablo";
import { Uyari as UyariKutusu } from "../../bilesenler/parcalar/uyari";
import { goreliZaman, kisaTarihSaat } from "../../cekirdek/metinler/bicimleyici";
import { doldur } from "../../cekirdek/metinler/doldur";
import type { KaynakTeslimi } from "../eposta-teslimi/servis";
import { metin, sahipDili, sahipSaatDilimi } from "../metin";
import { bekciAyari, type KontrolKodu } from "./kontroller";
import type { KontrolSonucu } from "./kurallar";
import type { Uyari, UyarilarVerisi } from "./veri";

const bicim = { dil: sahipDili, saatDilimi: sahipSaatDilimi };
const an = (tarih: Date) => kisaTarihSaat(tarih, bicim);
const kontrolAdi = (kod: string) => metin(`sahip.bekci.kontrol.${kod as KontrolKodu}`);

const sonucRozeti: Record<KontrolSonucu, "basari" | "tehlike" | "ikincil"> = {
  tamam: "basari",
  sorun: "tehlike",
  olculemedi: "ikincil",
};

// "Bildirildi" yalnız hizmetin kabul ettiğini söyler; teslim durumu biliniyorsa yanına yazılır (kart 0430).
const bildirimYazisi = (
  u: Uyari,
  olay: "acilis" | "kapanis",
  teslim: KaynakTeslimi | undefined,
): string => {
  const durum = olay === "acilis" ? u.acilis_bildirimi : u.kapanis_bildirimi;
  if (durum === "gonderildi") {
    const teslimDurumu = teslim?.[olay === "acilis" ? "uyari-acilis" : "uyari-kapanis"];
    return teslimDurumu
      ? doldur(metin("sahip.bekci.ekran.bildirildiTeslim"), {
          durum: metin(`sahip.epostaTeslimi.durum.${teslimDurumu}`),
        })
      : metin("sahip.bekci.ekran.bildirildi");
  }
  if (durum === "gonderilmez") return metin("sahip.bekci.ekran.bildirimsiz");
  if (durum === "gidemedi")
    return doldur(metin("sahip.bekci.ekran.gidemedi"), { hata: u.bildirim_hatasi ?? "" });
  return metin("sahip.bekci.ekran.bildirimBekliyor");
};

function UyariSatiri({
  uyari,
  yerAdi,
  teslim,
}: {
  uyari: Uyari;
  yerAdi: (yer: string) => string;
  teslim: KaynakTeslimi | undefined;
}) {
  const acik = uyari.kapanma === null;
  return (
    <li
      className={`flex flex-col gap-1 rounded-orta border bg-zemin p-4 tablet:flex-row tablet:items-start tablet:justify-between ${
        acik ? "border-tehlike" : "border-kenar"
      }`}
    >
      <div className="min-w-0 tablet:flex-1">
        <p className="font-kalin">
          {doldur(metin("sahip.bekci.ekran.uyariBasligi"), {
            yer: yerAdi(uyari.yer),
            kontrol: kontrolAdi(uyari.kontrol),
          })}
        </p>
        <p className="text-kucuk text-soluk-yazi break-words">
          {acik
            ? uyari.son_neden
            : uyari.kapanma_nedeni === "site-yok"
              ? metin("sahip.bekci.ekran.siteYok")
              : doldur(metin("sahip.bekci.ekran.sonNeden"), { neden: uyari.son_neden })}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1 text-kucuk text-soluk-yazi tablet:items-end tablet:text-right">
        <span>
          {acik
            ? doldur(metin("sahip.bekci.ekran.acildi"), { an: an(uyari.acilma) })
            : doldur(metin("sahip.bekci.ekran.acikKaldi"), {
                acilma: an(uyari.acilma),
                kapanma: an(uyari.kapanma ?? uyari.acilma),
              })}
        </span>
        <span>{bildirimYazisi(uyari, acik ? "acilis" : "kapanis", teslim)}</span>
      </div>
    </li>
  );
}

export function UyarilarEkrani({
  veri,
  yerAdi,
  simdi,
}: {
  veri: UyarilarVerisi;
  yerAdi: (yer: string) => string;
  simdi: Date;
}) {
  const bayat =
    veri.sonCalisma === null ||
    simdi.getTime() - veri.sonCalisma.getTime() > bekciAyari.olcumEnEskiSaniye * 1000;
  return (
    <div className="flex flex-col gap-6">
      {bayat ? (
        <UyariKutusu tur="tehlike" baslik={metin("sahip.bekci.ekran.durduBaslik")}>
          {veri.sonCalisma === null
            ? metin("sahip.bekci.ekran.hicCalismadi")
            : doldur(metin("sahip.bekci.ekran.durdu"), { an: an(veri.sonCalisma) })}
        </UyariKutusu>
      ) : (
        <p className="flex items-center gap-2 text-kucuk text-soluk-yazi">
          <Ikon ad="guvenlik" />
          {doldur(metin("sahip.bekci.ekran.sonCalisma"), {
            zaman: goreliZaman(veri.sonCalisma ?? simdi, simdi, bicim),
          })}
        </p>
      )}

      <section aria-labelledby="bekci-acik" className="flex flex-col gap-3">
        <h2 id="bekci-acik" className="text-buyuk font-kalin">
          {doldur(metin("sahip.bekci.ekran.acikBaslik"), { sayi: String(veri.aciklar.length) })}
        </h2>
        {veri.aciklar.length === 0 ? (
          <BosHal
            ikon="guvenlik"
            duzey={3}
            baslik={metin("sahip.bekci.ekran.bosBaslik")}
            aciklama={metin("sahip.bekci.ekran.bosAciklama")}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {veri.aciklar.map((u) => (
              <UyariSatiri
                key={u.kimlik}
                uyari={u}
                yerAdi={yerAdi}
                teslim={veri.teslimler.get(u.kimlik)}
              />
            ))}
          </ul>
        )}
      </section>

      {veri.kapananlar.length > 0 ? (
        <section aria-labelledby="bekci-kapanan" className="flex flex-col gap-3">
          <h2 id="bekci-kapanan" className="text-buyuk font-kalin">
            {doldur(metin("sahip.bekci.ekran.kapananBaslik"), {
              sayi: String(veri.kapananlar.length),
            })}
          </h2>
          <ul className="flex flex-col gap-3">
            {veri.kapananlar.map((u) => (
              <UyariSatiri
                key={u.kimlik}
                uyari={u}
                yerAdi={yerAdi}
                teslim={veri.teslimler.get(u.kimlik)}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {veri.sonRaporlar.length > 0 ? (
        <section aria-labelledby="bekci-rapor" className="flex flex-col gap-3">
          <h2 id="bekci-rapor" className="text-buyuk font-kalin">
            {metin("sahip.bekci.ekran.raporBaslik")}
          </h2>
          <section
            aria-labelledby="bekci-rapor"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: kayan tablonun kabı klavyeyle kaydırılır (WCAG 2.1.1).
            tabIndex={0}
            className="relative min-w-0 overflow-x-auto rounded-orta border border-kenar bg-zemin"
          >
            <Tablo className="min-w-full">
              <TabloBasligi className="sr-only">
                {metin("sahip.bekci.ekran.raporBaslik")}
              </TabloBasligi>
              <TabloUstu>
                <TabloSatiri>
                  {(["yer", "kontrol", "sonuc", "neden", "an"] as const).map((sutun) => (
                    <TabloBasHucresi
                      key={sutun}
                      scope="col"
                      className="px-3 py-2 text-left text-kucuk text-soluk-yazi"
                    >
                      {metin(`sahip.bekci.ekran.sutun.${sutun}`)}
                    </TabloBasHucresi>
                  ))}
                </TabloSatiri>
              </TabloUstu>
              <TabloGovdesi>
                {veri.sonRaporlar.map((r) => (
                  <TabloSatiri key={`${r.kontrol} ${r.yer}`}>
                    <TabloBasHucresi scope="row" className="px-3 py-2 text-left font-normal">
                      {yerAdi(r.yer)}
                    </TabloBasHucresi>
                    <TabloHucresi className="px-3 py-2">{kontrolAdi(r.kontrol)}</TabloHucresi>
                    <TabloHucresi className="px-3 py-2">
                      <Rozet tur={sonucRozeti[r.sonuc]}>
                        {metin(`sahip.bekci.ekran.sonuc.${r.sonuc}`)}
                      </Rozet>
                    </TabloHucresi>
                    <TabloHucresi className="px-3 py-2 text-kucuk break-words">
                      {r.neden ?? ""}
                    </TabloHucresi>
                    <TabloHucresi className="px-3 py-2 text-kucuk whitespace-nowrap">
                      {an(r.an)}
                    </TabloHucresi>
                  </TabloSatiri>
                ))}
              </TabloGovdesi>
            </Tablo>
          </section>
        </section>
      ) : null}
    </div>
  );
}
