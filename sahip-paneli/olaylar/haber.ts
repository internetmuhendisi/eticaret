// Mağaza sahibine olay haberi (kart 0442, karar 0253, 0258). Haberi Claude şablondan hazırlar, altyapı sahibi
// pencerede onaylayınca bu servis gönderir; kendiliğinden giden haber yoktur.
// - Site açıksa haber sitenin ucuna (`/kapi/sahip/olay-haberi`) bu siteye özel anahtarla yazılır: panelin zilinde
//   mağaza sahibine bir satır ve tam yetkili yöneticilere sitenin göndericisiyle e-posta. Sitenin göndericisi yoksa
//   e-postayı sahip paneli gönderir.
// - Site kapalıysa (ulaşılamadı, bakımda) e-postayı sahip paneli sitenin son okunan alıcılarına gönderir; panel
//   satırı "bekliyor"dur, site açılınca aynı haber kimliğiyle yalnız panele yazılır (bekleyenHaberleriYaz).
// - Sitenin çekirdeği ucu taşımıyorsa (404) haber yalnız e-postadır, panel satırı yazılamaz ("yok").
// - Demo sitede haber yoktur (karar 0253); sitenin ucu da reddeder.
// Haber önce gönderilir, sonra kaydedilir: kayıt düşerse haber gitmiş olabilir, yeniden gönderim yeni kimlikle gider.
// Konu ve metin olay notundan kopyalanmaz, kişisel veri taşıyamaz (kisiselVeriVarMi).

import { randomUUID } from "node:crypto";
import { eq, inArray, notInArray } from "drizzle-orm";
import { z } from "zod";
import { BilinenHata } from "../../cekirdek/kapi/zarf.ts";
import type { OlayHaberiTuru } from "../../cekirdek/kayitlar/yonetici-bildirimi.ts";
import { htmlKacir } from "../../cekirdek/metinler/html-kacir.ts";
import type { EpostaGondericisi } from "../../cekirdek/moduller/eposta/gonderici.ts";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { epostayiKaydet } from "../eposta-teslimi/servis.ts";
import { metin } from "../metin.ts";
import type { SiteCevabi } from "../yoklama/sor.ts";
import { kisiselVeriVarMi } from "./kayit.ts";
import { haberAlicilari, olayHaberleri, olaylar } from "./model.ts";
import { haberiKaydet } from "./servis.ts";

const yerTutucuKalibi = /\[[^\]\n]*\]/;

export const haberYolu = "/kapi/sahip/olay-haberi";
export const haberAlicilariYolu = "/kapi/sahip/olay-haberi-alicilari";

// Sitenin bilgisi: yer ("<ortam>/<kod adı>"), görünen ad, türü ve sorulacak adresi.
// satista: sitenin son cevabının satış durumu (yoklama, site_durumlari); hiç cevap vermediyse null. Haber yalnız
// satıştaki gerçek mağazaya gider (karar 0253).
export type HaberSitesi = {
  yer: string;
  ad: string;
  tur: string | null;
  adres: string | null;
  satista: boolean | null;
};

export type HaberBaglami = {
  siteler: () => Promise<HaberSitesi[]>;
  // Siteye bu siteye özel anahtarla istek (anahtarı bağlam türetir).
  iste: (site: HaberSitesi, yol: string, govde?: unknown) => Promise<SiteCevabi>;
  gonder: EpostaGondericisi | undefined;
  gonderen: string | null;
};

const yazildiSemasi = z.object({
  panel: z.enum(["yazildi", "zaten-yazildi", "alici-yok"]),
  eposta: z.enum(["kuyrukta", "gidemez", "istenmedi"]),
  alicilar: z.array(z.string()),
});
const alicilarSemasi = z.object({ alicilar: z.array(z.string()) });

const zarfVerisi = <T>(sema: z.ZodType<T>, govde: string): T | null => {
  try {
    const zarf = JSON.parse(govde) as { basarili?: unknown; veri?: unknown };
    const okunan = sema.safeParse(zarf.basarili === true ? zarf.veri : undefined);
    return okunan.success ? okunan.data : null;
  } catch {
    return null;
  }
};

// Sitenin ucunun reddi (422): satıştaki olmayan ya da demo site. Bilinmeyen ayrıntı demo sayılır.
const siteninReddi = (govde: string): "satista-degil" | "demo-site" => {
  try {
    const { hata } = JSON.parse(govde) as { hata?: { ayrinti?: unknown } };
    return hata?.ayrinti === "satista-degil" ? "satista-degil" : "demo-site";
  } catch {
    return "demo-site";
  }
};

const siteyiBul = async (baglam: HaberBaglami, yer: string): Promise<HaberSitesi> => {
  const site = (await baglam.siteler()).find((s) => s.yer === yer);
  if (site === undefined) throw new BilinenHata("bulunamadi");
  if (site.tur !== "gercek")
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "demo-site" }]);
  if (site.satista !== true)
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "satista-degil" }]);
  return site;
};

const alicilariSakla = async (vt: Veritabani, yer: string, alicilar: string[], an: Date) => {
  await vt
    .insert(haberAlicilari)
    .values({ yer, alicilar, an })
    .onConflictDoUpdate({ target: haberAlicilari.yer, set: { alicilar, an } });
};

const kayitliAlicilar = async (vt: Veritabani, yer: string): Promise<string[]> =>
  (await vt.select().from(haberAlicilari).where(eq(haberAlicilari.yer, yer)))[0]?.alicilar ?? [];

export type AliciDurumu = { sayi: number; kaynak: "site" | "kayit" | "yok"; an: Date | null };

// Pencerenin gösterdiği alıcılar: site açıksa siteden okunur ve saklanır, değilse son okunan liste.
export const haberAlicilariniOku = async (
  vt: Veritabani,
  baglam: HaberBaglami,
  yer: string,
  simdi: Date,
): Promise<AliciDurumu> => {
  const site = await siteyiBul(baglam, yer);
  if (site.adres !== null) {
    const cevap = await baglam.iste(site, haberAlicilariYolu);
    const veri =
      "durum" in cevap && cevap.durum === 200 ? zarfVerisi(alicilarSemasi, cevap.govde) : null;
    if (veri !== null) {
      await alicilariSakla(vt, yer, veri.alicilar, simdi);
      return { sayi: veri.alicilar.length, kaynak: "site", an: simdi };
    }
  }
  const [kayit] = await vt.select().from(haberAlicilari).where(eq(haberAlicilari.yer, yer));
  return kayit === undefined
    ? { sayi: 0, kaynak: "yok", an: null }
    : { sayi: kayit.alicilar.length, kaynak: "kayit", an: kayit.an };
};

export type HaberGirdisi = {
  olay: string;
  surum: number;
  yer: string;
  tur: OlayHaberiTuru;
  konu: string;
  metin: string;
};

export type HaberSonucu = {
  kimlik: string;
  panel: "yazildi" | "bekliyor" | "yok";
  eposta: "site" | "sahip-paneli";
  alici: number;
};

// Sahip panelinin göndericisiyle her alıcıya bir e-posta; hiçbiri gitmezse haber gitmemiştir.
const sahiptenGonder = async (
  vt: Veritabani,
  baglam: HaberBaglami,
  site: HaberSitesi,
  g: { kimlik: string; konu: string; metin: string },
  alicilar: string[],
): Promise<number> => {
  if (alicilar.length === 0)
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "alici-bilinmiyor" }]);
  const { gonder, gonderen } = baglam;
  if (gonder === undefined || gonderen === null)
    throw new BilinenHata("is-kurali", [{ alan: "", kod: "eposta-gidemez" }]);
  const paragraflar = g.metin
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
  const alt = metin("sahip.olay.haber.epostaAlt");
  let giden = 0;
  for (const [sira, alici] of alicilar.entries()) {
    try {
      const kabul = await gonder({
        kimden: { ad: site.ad, adres: gonderen },
        kime: alici,
        konu: g.konu,
        metin: [...paragraflar, alt].join("\n\n"),
        html: paragraflar
          .map((p) => `<p>${htmlKacir(p)}</p>`)
          .concat(`<p><small>${htmlKacir(alt)}</small></p>`)
          .join(""),
        mesajKimligi: `<${g.kimlik}-${sira}@${gonderen.split("@")[1] ?? "sahip"}>`,
      });
      await epostayiKaydet(vt, {
        tur: "olay-haberi",
        kaynak: g.kimlik,
        alici,
        hizmetKimligi: kabul?.hizmetKimligi ?? null,
      });
      giden++;
    } catch {
      // Gidemeyen alıcı sayılmaz; hiçbiri gitmezse aşağıda hata.
    }
  }
  if (giden === 0) throw new BilinenHata("is-kurali", [{ alan: "", kod: "eposta-gidemedi" }]);
  return giden;
};

export const haberGonder = async (
  vt: Veritabani,
  baglam: HaberBaglami,
  g: HaberGirdisi,
  simdi: Date,
): Promise<HaberSonucu> => {
  // Şablonun doldurulmamış yeri köşeli parantezle kalır: öyle haber gitmez.
  const sorunlar = (["konu", "metin"] as const).flatMap((alan) =>
    kisiselVeriVarMi(g[alan])
      ? [{ alan, kod: "kisisel-veri" }]
      : yerTutucuKalibi.test(g[alan])
        ? [{ alan, kod: "yer-tutucu" }]
        : [],
  );
  if (sorunlar.length > 0) throw new BilinenHata("dogrulama", sorunlar);
  const [olay] = await vt.select().from(olaylar).where(eq(olaylar.kimlik, g.olay));
  if (olay === undefined) throw new BilinenHata("bulunamadi");
  if (olay.surum !== g.surum) throw new BilinenHata("cakisma", [{ alan: "", kod: "olay-degisti" }]);
  if (!olay.siteler.includes(g.yer))
    throw new BilinenHata("dogrulama", [{ alan: "yer", kod: "olayin-sitesi-degil" }]);
  const site = await siteyiBul(baglam, g.yer);
  const kimlik = randomUUID();
  const haber = { kimlik, tur: g.tur, konu: g.konu, metin: g.metin };

  let panel: HaberSonucu["panel"];
  let eposta: HaberSonucu["eposta"] = "site";
  let alici: number;
  const cevap: SiteCevabi =
    site.adres === null
      ? { hata: "adres yok" }
      : await baglam.iste(site, haberYolu, { ...haber, eposta: true });
  const veri =
    "durum" in cevap && cevap.durum === 200 ? zarfVerisi(yazildiSemasi, cevap.govde) : null;
  if ("durum" in cevap && cevap.durum === 422)
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod: siteninReddi(cevap.govde) }]);
  if (veri !== null) {
    await alicilariSakla(vt, g.yer, veri.alicilar, simdi);
    panel = veri.panel === "alici-yok" ? "yok" : "yazildi";
    alici = veri.alicilar.length;
    if (veri.eposta === "gidemez") {
      alici = await sahiptenGonder(vt, baglam, site, haber, veri.alicilar);
      eposta = "sahip-paneli";
    } else if (veri.alicilar.length === 0 && panel === "yok") {
      throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "alici-bilinmiyor" }]);
    }
  } else {
    // Site kapalı (ulaşılamadı, bakımda, beklenmeyen cevap) ya da eski çekirdek (404): e-posta sahip panelinden.
    panel = "durum" in cevap && cevap.durum === 404 ? "yok" : "bekliyor";
    alici = await sahiptenGonder(vt, baglam, site, haber, await kayitliAlicilar(vt, g.yer));
    eposta = "sahip-paneli";
  }
  await vt.transaction(async (islem) =>
    haberiKaydet(islem, g.olay, {
      ...haber,
      kanal: panel === "yazildi" ? "panel-ve-eposta" : "eposta",
      an: simdi,
      yer: g.yer,
      panel,
      eposta,
    }),
  );
  return { kimlik, panel, eposta, alici };
};

// Site kapalıyken giden haberlerin panel satırı: site açılınca aynı kimlikle, e-postasız yazılır. Yoklamadan sonra
// çalışır; siteye ulaşılamazsa satır beklemeye devam eder. Sunucudan kalkan sitenin alıcıları silinir.
export const bekleyenHaberleriYaz = async (
  vt: Veritabani,
  baglam: HaberBaglami,
): Promise<{ yazilan: number; bekleyen: number }> => {
  const siteler = await baglam.siteler();
  const yerler = siteler.map((s) => s.yer);
  await vt
    .delete(haberAlicilari)
    .where(yerler.length === 0 ? undefined : notInArray(haberAlicilari.yer, yerler));
  const bekleyenler = await vt
    .select()
    .from(olayHaberleri)
    .where(eq(olayHaberleri.panel, "bekliyor"))
    .orderBy(olayHaberleri.an);
  let yazilan = 0;
  for (const haber of bekleyenler) {
    const site = siteler.find((s) => s.yer === haber.yer);
    if (site === undefined || site.adres === null) {
      // Site kalktı: panel satırı artık yazılamaz.
      if (site === undefined) {
        await vt
          .update(olayHaberleri)
          .set({ panel: "yok" })
          .where(eq(olayHaberleri.kimlik, haber.kimlik));
      }
      continue;
    }
    const cevap = await baglam.iste(site, haberYolu, {
      kimlik: haber.kimlik,
      tur: haber.tur,
      konu: haber.konu,
      metin: haber.metin,
      eposta: false,
    });
    const veri =
      "durum" in cevap && cevap.durum === 200 ? zarfVerisi(yazildiSemasi, cevap.govde) : null;
    const yeni =
      veri !== null
        ? veri.panel === "alici-yok"
          ? "yok"
          : "yazildi"
        : "durum" in cevap && (cevap.durum === 404 || cevap.durum === 422)
          ? "yok"
          : null;
    if (yeni === null) continue;
    await vt
      .update(olayHaberleri)
      .set({ panel: yeni })
      .where(eq(olayHaberleri.kimlik, haber.kimlik));
    if (veri !== null) await alicilariSakla(vt, haber.yer, veri.alicilar, new Date());
    if (yeni === "yazildi") yazilan++;
  }
  const kalan = await vt
    .select({ kimlik: olayHaberleri.kimlik })
    .from(olayHaberleri)
    .where(inArray(olayHaberleri.panel, ["bekliyor"]));
  return { yazilan, bekleyen: kalan.length };
};

// Açık gerçek sitelerin alıcılarını yeniler (karar 0258: site açıkken her okumada).
export const alicilariYenile = async (
  vt: Veritabani,
  baglam: HaberBaglami,
  acikYerler: Set<string>,
  simdi: Date,
): Promise<void> => {
  for (const site of await baglam.siteler()) {
    if (site.tur !== "gercek" || site.adres === null || !acikYerler.has(site.yer)) continue;
    const cevap = await baglam.iste(site, haberAlicilariYolu);
    const veri =
      "durum" in cevap && cevap.durum === 200 ? zarfVerisi(alicilarSemasi, cevap.govde) : null;
    if (veri !== null) await alicilariSakla(vt, site.yer, veri.alicilar, simdi);
  }
};
