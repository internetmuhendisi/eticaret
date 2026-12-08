"use client";
// Destek girişi sayfası (kart 0461, karar 0261). Sahip paneli tek kullanımlık giriş adresini açar; anahtar adresin #
// sonrasındadır, sunucuda çizilirken bilinmez. Kod yüklenince okunur, adresten silinir ve bir kez kapıya gönderilir;
// geçerliyse destek oturumu açılır ve panele geçilir. Geçersiz, kullanılmış ve süresi dolmuş anahtar aynı cevabı alır;
// erişim kapalıysa nedeni yazar. Form yoktur: kimlik ve iki aşamalı giriş sahip panelinde doğrulanmıştır.
import { useEffect, useRef, useState } from "react";
import { Baglanti } from "../../bilesenler/parcalar/baglanti";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { YukleniyorGostergesi } from "../../bilesenler/parcalar/yukleniyor";
import { kapiyaIstek } from "../kapi/istemci";
import type { MetinAnahtari } from "../metinler/metin";
import { usePanelMetni } from "../metinler/panel-metni";
import { anahtarParametresi } from "../moduller/oturum/sifirlama-adresleri";
import { girisAdresi, panelAdresi } from "./adresler";

const girisUcu = "/kapi/herkese-acik/destek-girisi";

type Durum = { tur: "giriliyor" } | { tur: "hata"; metin: MetinAnahtari };

const hataMetni = (kod: string | undefined, alanKodu: string | undefined): MetinAnahtari => {
  if (alanKodu === "destek-kapali") return "yonetim.destekGirisi.kapali";
  if (kod === "is-kurali") return "yonetim.destekGirisi.gecersiz";
  if (kod === "istek-siniri") return "yonetim.destekGirisi.sinir";
  return "yonetim.destekGirisi.hata";
};

// gec: panele geçiş (testte sahte; jsdom gezinmeyi yapamaz).
export function DestekGirisi({
  gec = (adres) => window.location.assign(adres),
}: {
  gec?: (adres: string) => void;
}) {
  const metin = usePanelMetni();
  const [durum, setDurum] = useState<Durum>({ tur: "giriliyor" });
  // StrictMode'un ikinci çağrısı tek kullanımlık anahtarı ikinci kez göndermesin.
  const gonderildi = useRef(false);

  useEffect(() => {
    if (gonderildi.current) return;
    gonderildi.current = true;
    const anahtar = new URLSearchParams(window.location.hash.slice(1)).get(anahtarParametresi);
    // Anahtar adres çubuğunda ve tarayıcı geçmişinde kalmasın.
    if (window.location.hash !== "")
      window.history.replaceState(null, "", window.location.pathname);
    if (anahtar === null || anahtar === "") {
      setDurum({ tur: "hata", metin: "yonetim.destekGirisi.gecersiz" });
      return;
    }
    void (async () => {
      try {
        const yanit = await kapiyaIstek(girisUcu, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ anahtar }),
        });
        if (yanit.ok) {
          gec(panelAdresi);
          return;
        }
        const govde = (await yanit.json().catch(() => null)) as {
          hata?: { kod?: string; ayrinti?: { kod?: string }[] };
        } | null;
        setDurum({
          tur: "hata",
          metin: hataMetni(govde?.hata?.kod, govde?.hata?.ayrinti?.[0]?.kod),
        });
      } catch {
        setDurum({ tur: "hata", metin: "yonetim.destekGirisi.hata" });
      }
    })();
  }, [gec]);

  return (
    <main className="flex flex-col gap-4">
      <h1 className="font-baslik text-baslik-3 font-baslik-kalinligi">
        {metin("yonetim.destekGirisi.baslik")}
      </h1>
      {durum.tur === "giriliyor" ? (
        <YukleniyorGostergesi etiket={metin("yonetim.destekGirisi.giriliyor")} />
      ) : (
        <>
          <Uyari tur="tehlike">{metin(durum.metin)}</Uyari>
          <Baglanti href={girisAdresi}>{metin("yonetim.destekGirisi.girise")}</Baglanti>
        </>
      )}
    </main>
  );
}
