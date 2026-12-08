// Panelin ayrıntı ekranlarının adresleri (geliştirme taraması ve mağaza sahibinin sınırları, kart 0460).

import { and, asc, eq, isNull } from "drizzle-orm";
import { yoneticiler } from "../../moduller/ekip/model";
import { blogYazilari, sabitSayfalar } from "../../moduller/icerik/model";
import { musteriler } from "../../moduller/musteri/model";
import { siparisler } from "../../moduller/siparis/model";
import { urunler } from "../../moduller/urun/model";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import {
  blogYazisiEkraniAdresi,
  ekipKisiAdresi,
  musteriAyrintisiAdresi,
  sayfaEkraniAdresi,
  siparisAyrintisiAdresi,
  siparisFisiAdresi,
  urunEkraniAdresi,
} from "../../yonetim-paneli/adresler";

// Panelin ayrıntı ekranları: her birinin veritabanındaki ilk silinmemiş kaydı.
export const panelAyrintilari = async (yoneticiEpostasi: string): Promise<string[]> => {
  const vt = baglan(veritabaniAdresi());
  const [urun] = await vt
    .select({ kimlik: urunler.kimlik })
    .from(urunler)
    .where(isNull(urunler.silinme_zamani))
    .orderBy(asc(urunler.kimlik))
    .limit(1);
  const [yazi] = await vt
    .select({ kimlik: blogYazilari.kimlik })
    .from(blogYazilari)
    .where(isNull(blogYazilari.silinme_zamani))
    .limit(1);
  const [sayfa] = await vt
    .select({ kimlik: sabitSayfalar.kimlik })
    .from(sabitSayfalar)
    .where(isNull(sabitSayfalar.silinme_zamani))
    .limit(1);
  const [yonetici] = await vt
    .select({ kimlik: yoneticiler.kimlik })
    .from(yoneticiler)
    .where(and(eq(yoneticiler.eposta, yoneticiEpostasi), isNull(yoneticiler.silinme_zamani)))
    .limit(1);
  const [musteri] = await vt
    .select({ kimlik: musteriler.kimlik })
    .from(musteriler)
    .where(isNull(musteriler.silinme_zamani))
    .limit(1);
  const [siparis] = await vt
    .select({ numara: siparisler.numara })
    .from(siparisler)
    .where(isNull(siparisler.kisisel_veri_silinme_zamani))
    .limit(1);
  return [
    ...(urun ? [urunEkraniAdresi(urun.kimlik)] : []),
    ...(yazi ? [blogYazisiEkraniAdresi(yazi.kimlik)] : []),
    ...(sayfa ? [sayfaEkraniAdresi(sayfa.kimlik)] : []),
    ...(yonetici ? [ekipKisiAdresi(yonetici.kimlik)] : []),
    ...(musteri ? [musteriAyrintisiAdresi(musteri.kimlik)] : []),
    ...(siparis
      ? [siparisAyrintisiAdresi(siparis.numara), siparisFisiAdresi([siparis.numara], false)]
      : []),
  ];
};
