// Trendyol siparişinin paneldeki işleri (kart 0390, karar 0235): hazırlamaya al, Trendyol'a tedarik edilemedi bildir,
// stoğu düzeltip hazırla. Panel ve uçlar çağırır: Trendyol'a istek göndermez (trendyol.ts'i içe aktarmaz, karar 0229).
// Her iş siparişi çekirdekte hemen değiştirir (kanal.ts) ve Trendyol'a gidecek bildirimi aynı işlemde yazıp işi kuyruğa
// koyar; Trendyol kapalıyken de panel işini yapar, bildirim bekler.
import { and, eq, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import type { TrendyolSiparisBildirimTuru } from "../../kayitlar/eklentiler.ts";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis.ts";
import { kanalSiparisi } from "../../moduller/siparis/kanal.ts";
import { siparisler } from "../../moduller/siparis/model.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { eklentiAcikMi } from "../acik.ts";
import { siparisBildiriminiIste } from "./ilanlar.ts";
import { trendyolSiparisBildirimleri } from "./model.ts";

// Bekleyen bildirimi yazar: aynı paketin aynı türü bir kez (gönderilmiş ya da bekleyen satır kalır).
export const siparisBildirimiYaz = async (
  islem: VeritabaniIslemi,
  paket: string,
  tur: TrendyolSiparisBildirimTuru,
): Promise<void> => {
  await islem
    .insert(trendyolSiparisBildirimleri)
    .values({ paket_kimligi: paket, tur })
    .onConflictDoNothing();
  await siparisBildiriminiIste(islem);
};

export const trendyolSiparisIslemleri = (site: Site) => {
  const kanal = kanalSiparisi(site);

  // Siparişin Trendyol paket numarası; Trendyol siparişi değilse ya da eklenti kapalıysa bulunamadı.
  const paketi = async (vt: Veritabani, numara: string): Promise<string> => {
    if (!eklentiAcikMi(site, "trendyol-baglantisi")) throw new BilinenHata("bulunamadi");
    const [s] = await vt
      .select({ paket: siparisler.kanal_numarasi })
      .from(siparisler)
      .where(and(eq(siparisler.numara, numara), eq(siparisler.kaynak, "trendyol")));
    if (s?.paket === null || s?.paket === undefined) throw new BilinenHata("bulunamadi");
    return s.paket;
  };

  const hazirla = async (vt: Veritabani, kim: DegisikligiYapan, numara: string): Promise<void> => {
    const paket = await paketi(vt, numara);
    await vt.transaction(async (islem) => {
      const sonuc = await kanal.hazirlamayaAlIslemde(islem, kim, {
        kanal: "trendyol",
        kanalNumarasi: paket,
      });
      if (sonuc === "alindi") await siparisBildirimiYaz(islem, paket, "hazirla");
    });
  };

  // Tedarik edilemedi: sipariş mağazanın iptaliyle iptal olur (stok yalnız siparişin düşürdüğü kadar döner), bütün
  // paket Trendyol'a "tedarik edilemedi" bildirilir. Kargoya verilmiş sipariş iptal edilemez.
  const tedarikEdilemedi = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    numara: string,
  ): Promise<void> => {
    const paket = await paketi(vt, numara);
    await vt.transaction(async (islem) => {
      const sonuc = await kanal.iptalIslemde(islem, {
        kanal: "trendyol",
        kanalNumarasi: paket,
        kim,
      });
      if (sonuc === "zaten-iptal") {
        throw new BilinenHata("cakisma", [{ alan: "durum", kod: "durum-degisti" }]);
      }
      if (sonuc !== "iptal-edildi") {
        throw new BilinenHata("is-kurali", [{ alan: "islem", kod: "gecis-yok" }]);
      }
      await siparisBildirimiYaz(islem, paket, "tedarik-edilemedi");
    });
  };

  // Stoğu düzeltip hazırla: stok yetmemiş siparişin kalemleri stoktan düşer ve sipariş hazırlamaya alınır.
  const stokuTamamla = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    numara: string,
  ): Promise<void> => {
    const paket = await paketi(vt, numara);
    const { dusukStokEsigi } = await siteninMagazaAyarlari(vt, site);
    await vt.transaction(async (islem) => {
      await kanal.stokuTamamlaIslemde(islem, kim, {
        kanal: "trendyol",
        kanalNumarasi: paket,
        dusukStokEsigi,
      });
      const sonuc = await kanal.hazirlamayaAlIslemde(islem, kim, {
        kanal: "trendyol",
        kanalNumarasi: paket,
      });
      if (sonuc === "alindi") await siparisBildirimiYaz(islem, paket, "hazirla");
    });
  };

  return { hazirla, tedarikEdilemedi, stokuTamamla };
};

// Bekleyen bildirim var mı (Durum sekmesi ve kart): yalnız okur.
export const bekleyenBildirimSayisi = async (vt: Veritabani): Promise<number> => {
  const [satir] = await vt
    .select({ sayi: sql<number>`count(*)::int` })
    .from(trendyolSiparisBildirimleri)
    .where(eq(trendyolSiparisBildirimleri.durum, "bekliyor"));
  return satir?.sayi ?? 0;
};
