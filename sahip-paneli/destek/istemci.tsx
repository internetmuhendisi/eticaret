"use client";
// Site ayrıntısının destek kartı (kart 0461, karar 0261): erişimin durumu (yoklamanın son cevabından) ve "Panele gir".
// Yan pencere nedeni sorar; site erişim açıksa tek kullanımlık giriş bağlantısı pencerede görünür ve yeni sekmede açılır
// (iki dakika geçerli). Bağlantı saklanmaz; pencere kapanınca kaybolur.
import { useState } from "react";
import { Baglanti } from "../../bilesenler/parcalar/baglanti";
import { Dugme } from "../../bilesenler/parcalar/dugme";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { UzunMetinAlani } from "../../bilesenler/parcalar/uzun-metin-alani";
import {
  YanPencere,
  YanPencereAciklamasi,
  YanPencereBasligi,
  YanPencereIcerigi,
  YanPencereUstu,
} from "../../bilesenler/parcalar/yan-pencere";
import type { MetinAnahtari } from "../../cekirdek/metinler/metin";
import { usePanelMetni } from "../../cekirdek/metinler/panel-metni";
import {
  KaydetCubugu,
  PanelAlani,
  PanelFormu,
  usePanelFormu,
} from "../../cekirdek/yonetim-paneli/form/panel-formu";
import { kodluAlanHatalari, kodluHataMetni } from "../../cekirdek/yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../../cekirdek/yonetim-paneli/panel-islemi";
import type { PanelHatasi } from "../../cekirdek/yonetim-paneli/panel-istegi";
import { destekGirisiUcu } from "../adresler";

const kodMetinleri = {
  too_small: "sahip.destek.hata.nedenGerekli",
  too_big: "sahip.destek.hata.uzun",
  "neden-gerekli": "sahip.destek.hata.nedenGerekli",
  "destek-kapali": "sahip.destek.hata.kapali",
  "site-kapali": "sahip.destek.hata.siteKapali",
  "adres-yok": "sahip.destek.hata.adresYok",
  "eposta-kullanimda": "sahip.destek.hata.epostaKullanimda",
  "destek-ucu-yok": "sahip.destek.hata.ucYok",
} as const satisfies Record<string, MetinAnahtari>;
const hataMetni = (hata: PanelHatasi): MetinAnahtari =>
  hata.kod === "bulunamadi" ? "sahip.destek.hata.bulunamadi" : kodluHataMetni(kodMetinleri)(hata);

export function DestekGirisi({ yer }: { yer: string }) {
  const metin = usePanelMetni();
  const [acik, setAcik] = useState(false);
  const kapat = () => {
    setAcik(false);
    window.setTimeout(() => document.querySelector<HTMLElement>("[data-destek-gir]")?.focus(), 0);
  };
  return (
    <>
      <Dugme tur="cerceveli" data-destek-gir="" onClick={() => setAcik(true)}>
        {metin("sahip.destek.dugme")}
      </Dugme>
      <YanPencere open={acik} onOpenChange={(yeni) => (yeni ? setAcik(true) : kapat())}>
        {acik ? (
          <YanPencereIcerigi
            kapatEtiketi={metin("ortak.parca.kapat")}
            className="tablet:max-w-form"
          >
            <YanPencereUstu>
              <YanPencereBasligi>{metin("sahip.destek.pencereBaslik")}</YanPencereBasligi>
              <YanPencereAciklamasi>{metin("sahip.destek.aciklama")}</YanPencereAciklamasi>
            </YanPencereUstu>
            <DestekFormu yer={yer} vazgec={kapat} />
          </YanPencereIcerigi>
        ) : null}
      </YanPencere>
    </>
  );
}

function DestekFormu({ yer, vazgec }: { yer: string; vazgec: () => void }) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(hataMetni);
  const [neden, setNeden] = useState("");
  const [adres, setAdres] = useState<string | null>(null);
  const pf = usePanelFormu({ degisti: neden !== "" && adres === null });
  const gonder = async () => {
    if (neden.trim() === "") {
      pf.hatalariGoster({ neden: metin("sahip.destek.hata.nedenGerekli") });
      return;
    }
    const sonuc = await pf.isle(() =>
      islem<{ adres: string }>(destekGirisiUcu, { yer, neden }, "sahip.destek.hazir", {
        formda: true,
        bildirim: () => null,
      }),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      pf.temizle();
      setAdres(sonuc.veri.adres);
      return;
    }
    const alanlar = kodluAlanHatalari(kodMetinleri, sonuc, ["neden"]);
    pf.hatalariGoster(
      Object.fromEntries(Object.entries(alanlar).map(([alan, a]) => [alan, metin(a)])),
      Object.keys(alanlar).length > 0 ? [] : [metin(hataMetni(sonuc))],
    );
  };
  if (adres !== null) {
    return (
      <div className="flex flex-col gap-4">
        <Uyari tur="basari" baslik={metin("sahip.destek.hazir")}>
          {metin("sahip.destek.hazirAciklama")}
        </Uyari>
        <Baglanti href={adres} target="_blank" rel="noopener noreferrer">
          {metin("sahip.destek.paneliAc")}
        </Baglanti>
      </div>
    );
  }
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <PanelAlani
        ad="neden"
        etiket={metin("sahip.destek.neden")}
        aciklama={metin("sahip.destek.nedenAciklama")}
        zorunlu
      >
        {(o) => (
          <UzunMetinAlani
            {...o}
            value={neden}
            onChange={(e) => {
              setNeden(e.target.value);
              pf.alaniTemizle("neden");
            }}
          />
        )}
      </PanelAlani>
      <KaydetCubugu kaydetEtiketi={metin("sahip.destek.gir")} vazgec={vazgec} />
    </PanelFormu>
  );
}
