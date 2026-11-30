"use client";
// Yasal metinler listesi (kart 0368, karar 0217; taslak: planlar/tasarim-yonu/yasal.html, "Panel: yasal metinler").
// Kısa, sabit bir listedir (ülkenin şablonundaki metinler), liste motoruna girmez: her satırda metnin adı (ekranına
// bağlantı), kaynağı (şablon ya da değiştirildi), boş bilgi ve şablonun yeni sürümü işaretleri, sürüm, nerede
// onaylandığı ve vitrindeki adresi. Metin eklenmez, silinmez. Başta "hukukçu onayından geçmemiş şablon" uyarısı.
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { Rozet } from "../../../bilesenler/parcalar/rozet";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import { doldur } from "../../metinler/doldur";
import { usePanelMetni } from "../../metinler/panel-metni";
import { yasalMetinAdresi } from "../adresler";
import type { YasalMetinListeSatiri } from "./veri";

export function HukukcuUyarisi() {
  const metin = usePanelMetni();
  return (
    <Uyari tur="uyari" baslik={metin("yonetim.yasalMetin.hukukcuBaslik")}>
      {metin("yonetim.yasalMetin.hukukcu")}
    </Uyari>
  );
}

export function YasalMetinlerListesi({ satirlar }: { satirlar: YasalMetinListeSatiri[] }) {
  const metin = usePanelMetni();
  const ayrac = metin("yonetim.sabitSayfa.bilgiAyraci");
  return (
    <div className="flex flex-col gap-4">
      <HukukcuUyarisi />
      <ul
        aria-label={metin("yonetim.sayfa.yasalMetinler.ad")}
        className="m-0 flex list-none flex-col rounded-orta border border-kenar bg-zemin p-0"
      >
        {satirlar.map((satir) => (
          <li
            key={satir.kod}
            data-yasal-metin={satir.kod}
            className="flex min-w-0 flex-col gap-1 border-b border-kenar p-3 break-words last:border-b-0 tablet:px-4"
          >
            <span className="flex flex-wrap items-center gap-2">
              <Baglanti href={yasalMetinAdresi(satir.kod)} className="font-kalin">
                {satir.baslik}
              </Baglanti>
              <Rozet tur={satir.kaynak === "magaza" ? "cerceveli" : "ikincil"}>
                {metin(`yonetim.yasalMetin.kaynak.${satir.kaynak}`)}
              </Rozet>
              {satir.eksik ? (
                <Rozet tur="tehlike">{metin("yonetim.yasalMetin.eksikRozet")}</Rozet>
              ) : null}
              {satir.sablonunYeniSurumuVar ? (
                <Rozet tur="uyari">{metin("yonetim.yasalMetin.yeniSablonRozet")}</Rozet>
              ) : null}
            </span>
            <span className="text-kucuk text-soluk-yazi">
              {[
                doldur(metin("yonetim.yasalMetin.surum"), { sira: String(satir.sira) }),
                metin(`yonetim.yasalMetin.kullanim.${satir.kod}`),
                satir.vitrinAdresi,
              ].join(ayrac)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
