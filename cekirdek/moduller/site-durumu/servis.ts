// Sitenin durumu (kart 0399, karar 0012 ve 0239): sahip panelinin yoklaması bunu birkaç dakikada bir sorar. Yalnız sayı
// ve tutar döner. Ağır sorgu göndermez: her parça indeksli sayımdır ya da raporun ve panonun kendi sorgusudur.

import { count, eq, min, sql } from "drizzle-orm";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import { satistaMi, siparisAlinirMi } from "../../ayar-semasi/satis.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { hatayiKaydet } from "../../izleme/hata-katmani.ts";
import { isDurumu } from "../../kayitlar/arka-plan.ts";
import { cekirdekIziDegiskeni } from "../../kayitlar/site.ts";
import { gunEkle, takvimGunu } from "../../metinler/bicimleyici.ts";
import { cekirdekSurumu } from "../../surum.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { acilisOlcumu } from "../acilis/olcum.ts";
import { destekDurumu } from "../ekip/destek.ts";
import { satisRaporu } from "../rapor/satis.ts";
import { siparisler } from "../siparis/model.ts";
import { siparisYonetimi } from "../siparis/yonetim.ts";
import { durumBicimi, type SiteDurumu } from "./sema.ts";

// Yayının kutuya verdiği parmak izi (komutlar/yayin.mts); yerelde ve eski yayında yoktur.
const cekirdekIzi = (): string | null => process.env[cekirdekIziDegiskeni] || null;

export const siteDurumu = async (
  vt: Veritabani,
  site: Site,
  simdi: Date = new Date(),
): Promise<SiteDurumu> => {
  const { saatDilimi, paraBirimi } = site.ayarlar;
  const bugun = takvimGunu(simdi, saatDilimi);
  const rapor = satisRaporu(site);

  const [hatalilar, bekleyen, bugunOzeti, yediGunOzeti, sayilar, odemeBekleyen, acilis, destek] =
    await Promise.all([
      vt
        .select({ tur: arkaPlanIsleri.tur, adet: count() })
        .from(arkaPlanIsleri)
        .where(eq(arkaPlanIsleri.durum, isDurumu.hata))
        .groupBy(arkaPlanIsleri.tur),
      vt
        .select({ adet: count(), enEski: min(arkaPlanIsleri.calisma_zamani) })
        .from(arkaPlanIsleri)
        .where(
          sql`${arkaPlanIsleri.durum} = ${isDurumu.bekliyor} and ${arkaPlanIsleri.calisma_zamani} <= ${simdi}`,
        ),
      rapor.ozet(vt, { baslangic: bugun, bitis: bugun }),
      rapor.ozet(vt, { baslangic: gunEkle(bugun, -6), bitis: bugun }),
      siparisYonetimi(site).panoSayilari(vt, 0),
      vt.select({ adet: count() }).from(siparisler).where(eq(siparisler.durum, "odeme-bekleniyor")),
      // Açılış ölçümü okunamazsa durumun geri kalanı yine gider.
      acilisOlcumu(vt, site).catch((hata: unknown) => {
        // Yoklama birkaç dakikada bir sorar: hata her seferinde araca gitmez, günlüğe yazılır.
        hatayiKaydet(hata, { islem: "site-durumu-acilis" }, "hata", { izlemeAracina: false });
        return null;
      }),
      destekDurumu(vt, site),
    ]);

  const enEski = bekleyen[0]?.enEski ?? null;
  return {
    bicim: durumBicimi,
    an: simdi.toISOString(),
    cekirdek: { surum: cekirdekSurumu, iz: cekirdekIzi() },
    eklentiler: [...site.ayarlar.eklentiler],
    satis: { satista: satistaMi(site, simdi), siparisAliyor: siparisAlinirMi(site, simdi) },
    isler: {
      hatali: {
        toplam: hatalilar.reduce((toplam, satir) => toplam + satir.adet, 0),
        turler: Object.fromEntries(hatalilar.map((satir) => [satir.tur, satir.adet])),
      },
      bekleyen: {
        toplam: bekleyen[0]?.adet ?? 0,
        enEskiSaniye:
          enEski === null
            ? null
            : Math.max(0, Math.floor((simdi.getTime() - new Date(enEski).getTime()) / 1000)),
      },
    },
    siparisler: {
      paraBirimi,
      bugun: { ciro: bugunOzeti.netSatis, siparis: bugunOzeti.siparisSayisi },
      yediGun: { ciro: yediGunOzeti.netSatis, siparis: yediGunOzeti.siparisSayisi },
      odemeBekleyen: odemeBekleyen[0]?.adet ?? 0,
      bakilacak: sayilar.bakilacak.adet,
      iade: sayilar.iade.adet,
    },
    acilis,
    destek,
  };
};
