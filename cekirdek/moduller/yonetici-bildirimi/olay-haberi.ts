// Mağaza sahibine olay haberi (kart 0442, karar 0253, 0258). Altyapı sahibi sahip panelinde onaylayınca sahip paneli
// sitenin ucuna (`/kapi/sahip/olay-haberi`) bu siteye özel anahtarla yazar. Haber panelin zilinde mağaza ayarlarını
// görenlere (yalnız mağaza sahibi) bir satır, istenirse tam yetkili yöneticilere sitenin göndericisiyle bir e-posta
// olur. E-posta yönetici bildirimlerinin ayarına bakmaz: haberi altyapı sahibi onaylamıştır, kapatılamaz ve alıcısı
// değiştirilemez. Aynı haber (sahip panelinin haber kimliği) ikinci kez yazılmaz: site kapalıyken e-postayı sahip
// paneli kendisi gönderir, site açılınca aynı kimlikle yalnız panel satırını yazar (eposta: false).
// Demo sitede ve satışta olmayan gerçek mağazada haber yazılmaz (karar 0253): uç is-kurali verir (`demo-site`,
// `satista-degil`). Alıcılar satışa açılmadan da okunur.

import { count, eq, sql } from "drizzle-orm";
import { satistaMi } from "../../ayar-semasi/satis.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { type OlayHaberiTuru, panelBildirimIzni } from "../../kayitlar/yonetici-bildirimi.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { izniOlanYoneticiler, tamYetkiliYoneticiEpostalari } from "../ekip/servis.ts";
import { epostaGidebilirMi } from "../eposta/gonderici.ts";
import { epostaGonder } from "../eposta/servis.ts";
import { aliciOzeti } from "./gonderim.ts";
import { panelBildirimleri } from "./model.ts";
import { panelBildirimiYaz } from "./panel.ts";

export type OlayHaberiGirdisi = {
  // Sahip panelinin haber kaydının kimliği: tekrarın anahtarı.
  kimlik: string;
  tur: OlayHaberiTuru;
  konu: string;
  metin: string;
  // Sahip paneli e-postayı kendisi göndermediyse true.
  eposta: boolean;
};

// eposta: kuyrukta (bu istekte ya da önceki aynı istekte yazıldı), gidemez (sitenin göndericisi ya da gönderen adresi
// yok; sahip paneli kendisi gönderir), istenmedi. alicilar: tam yetkili yöneticilerin e-postaları (karar 0258: sahip
// paneli saklar).
export type OlayHaberiSonucu = {
  panel: "yazildi" | "zaten-yazildi" | "alici-yok";
  eposta: "kuyrukta" | "gidemez" | "istenmedi";
  alicilar: string[];
};

export const olayHaberiAnahtari = (kimlik: string): string => `olay-haberi:${kimlik.toLowerCase()}`;

const demoDegil = (site: Site): void => {
  if (site.kimlik.tur === "demo") throw new BilinenHata("is-kurali", "demo-site");
};

export const olayHaberiAlicilari = async (vt: Veritabani, site: Site): Promise<string[]> => {
  demoDegil(site);
  return tamYetkiliYoneticiEpostalari(vt);
};

export const olayHaberiYaz = async (
  vt: Veritabani,
  site: Site,
  g: OlayHaberiGirdisi,
): Promise<OlayHaberiSonucu> => {
  demoDegil(site);
  // Haber yalnız satıştaki mağazaya (karar 0253); sahip paneli de denetler, site bugünkü ayarıyla yeniden sorar.
  if (!satistaMi(site)) throw new BilinenHata("is-kurali", "satista-degil");
  const anahtar = olayHaberiAnahtari(g.kimlik);
  const gidebilir = epostaGidebilirMi(site.ayarlar);
  return vt.transaction(async (islem) => {
    // Aynı haberin aynı anda iki isteği sırayla yazılır: sayım ikincisinde "zaten" der.
    await islem.execute(sql`select pg_advisory_xact_lock(hashtext(${anahtar}))`);
    const sayi = async () =>
      (
        await islem
          .select({ sayi: count() })
          .from(panelBildirimleri)
          .where(eq(panelBildirimleri.anahtar, anahtar))
      )[0]?.sayi ?? 0;
    const once = await sayi();
    await panelBildirimiYaz(islem, {
      bildirim: "olay-haberi",
      anahtar,
      kayit: null,
      ozet: { tur: g.tur, konu: g.konu, metin: g.metin },
    });
    const sonra = await sayi();
    const alicilar = await tamYetkiliYoneticiEpostalari(islem);
    if (g.eposta && gidebilir) {
      for (const alici of alicilar) {
        await epostaGonder(islem, {
          kime: alici,
          sablon: "yonetici-olay-haberi",
          veri: { tur: g.tur, konu: g.konu, metin: g.metin },
          olayAnahtari: `${anahtar}:${aliciOzeti(alici)}`,
        });
      }
    }
    const panelAlicisiVar =
      sonra > 0 || (await izniOlanYoneticiler(islem, panelBildirimIzni("olay-haberi"))).length > 0;
    return {
      panel: !panelAlicisiVar ? "alici-yok" : sonra > once ? "yazildi" : "zaten-yazildi",
      eposta: !g.eposta ? "istenmedi" : gidebilir ? "kuyrukta" : "gidemez",
      alicilar,
    };
  });
};
