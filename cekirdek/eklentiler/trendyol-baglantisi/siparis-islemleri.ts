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

// Paketin fatura bildiriminin durumu (yoksa undefined). Kilitlenir: iş satırı tutamaz, kanca değiştiremez.
const faturaBildirimi = async (islem: VeritabaniIslemi, paket: string) =>
  (
    await islem
      .select({ durum: trendyolSiparisBildirimleri.durum })
      .from(trendyolSiparisBildirimleri)
      .where(
        and(
          eq(trendyolSiparisBildirimleri.paket_kimligi, paket),
          eq(trendyolSiparisBildirimleri.tur, "fatura"),
        ),
      )
      .for("update")
  )[0]?.durum;

// Hazırlamaya alınınca Picking bildirilir; faturası yazılmış pakette fatura onu kendisi gönderir (Invoiced'tan sonra
// giden Picking reddedilirdi).
const hazirlamaBildir = async (islem: VeritabaniIslemi, paket: string) => {
  if ((await faturaBildirimi(islem, paket)) === undefined) {
    await siparisBildirimiYaz(islem, paket, "hazirla");
  }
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
      if (sonuc === "alindi") await hazirlamaBildir(islem, paket);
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
      // Faturası Trendyol'a gitmiş (ya da yolda) paket Trendyol'da faturalanmıştır: buradan iptal edilmez, Trendyol
      // reddeder ve sipariş sitede iptal olup Trendyol'da açık kalırdı.
      const fatura = await faturaBildirimi(islem, paket);
      if (fatura === "gonderiliyor" || fatura === "gonderildi") {
        throw new BilinenHata("is-kurali", [{ alan: "islem", kod: "faturalandi" }]);
      }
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

  // Stoğu düzeltip hazırla: stok yetmemiş siparişin kalemleri stoktan düşer; hazırlanan sipariş hazırlamaya alınır.
  // Kanalda kargoya verilmiş ya da teslim edilmiş siparişte yalnız stok düşer (ürün elden gönderilmiştir).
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
      const [s] = await islem
        .select({ durum: siparisler.durum })
        .from(siparisler)
        .where(and(eq(siparisler.kaynak, "trendyol"), eq(siparisler.kanal_numarasi, paket)));
      if (s?.durum !== "hazirlaniyor") return;
      const sonuc = await kanal.hazirlamayaAlIslemde(islem, kim, {
        kanal: "trendyol",
        kanalNumarasi: paket,
      });
      if (sonuc === "alindi") await hazirlamaBildir(islem, paket);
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
