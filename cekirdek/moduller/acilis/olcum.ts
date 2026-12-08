// Açılış kontrolünün sitenin veritabanındaki ölçümleri (kart 0374). Sunucudaki yönetici aracı bunu sitenin kutusunda
// salt okunur bağlantıyla çağırır (acilis-durumu): bağlantının her işlemi veritabanında salt okunurdur, ölçüm bir
// şey yazmaya kalkarsa veritabanı reddeder. Karar burada verilmez: ham ölçüm komutun kurallarına gider
// (komutlar/acilis-kurallari.mts). Kişisel veri taşımaz (yöneticilerin e-postası yok, yalnız durumları).
import { createHash } from "node:crypto";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { ulkeCaymaSuresi } from "../../bolgeler/bolgeler.ts";
import { metniMaskele } from "../../izleme/maskele.ts";
import type { YoneticiAcilisYolu } from "../../kayitlar/oturum.ts";
import {
  type YasalBilgi,
  type YasalMetinKodu,
  yasalBilgiler,
  yasalMetinKodlari,
} from "../../kayitlar/yasal-metinler.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { bolumKutuphanesi } from "../../vitrin/bolum-kutuphanesi/kutuphane.ts";
import { bolumBaglari } from "../../vitrin/bolum-kutuphanesi/tarif.ts";
import { degisiklikKayitlari } from "../degisiklik-kaydi/model.ts";
import { duzenServisi } from "../duzen/servis.ts";
import { roller, yoneticiIkiAsama, yoneticiler, yoneticiRolleri } from "../ekip/model.ts";
import { epostaKayitlari } from "../eposta/model.ts";
import { magazaAyarlari } from "../magaza-ayarlari/model.ts";
import { siteninServisi } from "../magaza-ayarlari/servis.ts";
import { type MenuDali, vitrinMenusu } from "../menu/servis.ts";
import { kullanilabilirYontemler } from "../odeme/yontemler.ts";
import { urunler } from "../urun/model.ts";
import { yasalMetinSurumleri } from "../yasal-metinler/model.ts";
import { sablonDurumu } from "../yasal-metinler/panel.ts";
import { yasalBilgileriOku, yasalMetinDurumu } from "../yasal-metinler/servis.ts";
import { bildirimAlicilari } from "../yonetici-bildirimi/gonderim.ts";

// Panelden girilmiş sayılan kargo ayarları: değişiklik kaydında bir yöneticinin değiştirdiği mağaza ayarı.
export const acilisKargoAyarlari = ["kargoUcreti", "kargoyaVermeSuresi"] as const;
type KargoAyari = (typeof acilisKargoAyarlari)[number];

export type AcilisOlcumu = {
  // Zorunlu yasal bilgilerden boş olanlar (mağaza ve satıcı bilgileri, kayıttaki `zorunlu`).
  eksikBilgiler: YasalBilgi[];
  // Her metin: veritabanında sürümü var mı, şablonu var mı, eksik bilgisi. Sürümü olmayan metin okunmaz (okuma
  // sürüm 1'i yazardı); o zaman şablon ve eksikler bilinmez (null).
  yasalMetinler: {
    kod: YasalMetinKodu;
    surumVar: boolean;
    sablonYok: boolean | null;
    eksikler: YasalBilgi[] | null;
    // Kart 0383: son sürümün kaynağı (şablondan mı, mağaza sahibi mi yazdı) ve çekirdeğin şablonunun bu sitede
    // alınabilecek yeni sürümü var mı (kaynakların listesi yasal metin sürümlerinin veritabanı denetiminde) (panelin işaretiyle aynı kural, sablonDurumu). Sürümü olmayan metinde null.
    sonKaynak: string | null;
    sablonunYeniSurumuVar: boolean | null;
  }[];
  iadeTalebiSuresi: number;
  // Sitenin satış ülkelerinin en uzun cayma süresi (ülkenin verisi); bilinmeyen ülkede null.
  caymaSuresiGun: number | null;
  // Alt kısmın çizilen bölümlerinin menülerindeki adresler (yol olarak).
  altKisimAdresleri: string[];
  kullanilabilirYontemSayisi: number;
  // Bir yöneticinin panelden kaydettiği kargo ayarları.
  girilenKargoAyarlari: KargoAyari[];
  // Son gönderilmiş e-postanın zamanı (ISO), şablonu ne olursa olsun: panelin deneme e-postası seçilen e-postanın
  // kendi şablonuyla gider. Gönderilmiş e-posta göndericinin çalıştığını gösterir.
  sonGonderilenEposta: string | null;
  ornekUrunSayisi: number;
  // Yönetici bildirimlerinin bugünkü alıcıları (kart 0383): gönderimin kuralıyla (ayardaki adresler, boşsa tam yetkili
  // yöneticiler). Adres kısaltılmış (ilk harf ve alan adı), alan adı e-posta kaydı ölçülsün diye ayrı; özet onayın
  // karşılaştırması içindir (küçük harfli, sıralı adreslerin SHA-256'sı). Tam adres ölçümden çıkmaz.
  bildirimAlicilari: { kisaltilmis: string; alanAdi: string }[];
  bildirimAlicilariOzeti: string;
  // Açık tam yetkili yöneticiler: davetle mi açıldı, iki aşamalı girişi kurulu mu.
  // Açık tam yetkili hesaplar. acilisYolu (kart 0461): hesabın nasıl açıldığı (cekirdek/kayitlar/oturum.ts); bu alanı
  // bilmeyen eski çekirdeğin ölçümünde yoktur.
  magazaSahipleri: { davetle: boolean; ikiAsama: boolean; acilisYolu?: YoneticiAcilisYolu }[];
};

const dallarinAdresleri = (dallar: readonly MenuDali[], kok: string | undefined): string[] =>
  dallar.flatMap((dal) => {
    const altlar = dallarinAdresleri(dal.altlar, kok);
    if (dal.hedef.tur !== "adres") return altlar;
    const adres = dal.hedef.adres;
    if (adres.startsWith("/")) return [adres, ...altlar];
    // Sitenin kendi tam adresiyle yazılmış bağlantı da sayılır.
    if (kok !== undefined && URL.canParse(adres) && new URL(adres).origin === new URL(kok).origin) {
      return [new URL(adres).pathname, ...altlar];
    }
    return altlar;
  });

// Alıcı listesinin özeti (kart 0383): adreslerin küçük harfli, tekrarsız ve sıralı hâlinin SHA-256'sı. Açılış kontrolü
// onaylanan listenin özetini kimlikte saklar; adresler site klasörüne yazılmaz.
export const bildirimAlicilariOzeti = (alicilar: readonly string[]): string =>
  createHash("sha256")
    .update([...new Set(alicilar.map((a) => a.toLowerCase()))].sort().join("\n"))
    .digest("hex");

const caymaSuresi = (ulkeler: readonly string[]): number | null => {
  const sureler = ulkeler.map(ulkeCaymaSuresi);
  if (sureler.length === 0 || sureler.some((sure) => sure === undefined)) return null;
  return Math.max(...(sureler as number[]));
};

export const acilisOlcumu = async (vt: Veritabani, site: Site): Promise<AcilisOlcumu> => {
  const ayarlar = await siteninServisi(site).oku(vt);
  const bilgiler = await yasalBilgileriOku(vt, site);
  const eksikBilgiler = (Object.keys(yasalBilgiler) as YasalBilgi[]).filter((bilgi) => {
    const deger = bilgiler[bilgi];
    return yasalBilgiler[bilgi].zorunlu && (deger === undefined || deger.trim() === "");
  });

  const surumlu = new Set(
    (await vt.selectDistinct({ metin: yasalMetinSurumleri.metin }).from(yasalMetinSurumleri)).map(
      (satir) => satir.metin,
    ),
  );
  const hepsiSurumlu = yasalMetinKodlari.every((kod) => surumlu.has(kod));
  const durum = hepsiSurumlu ? await yasalMetinDurumu(vt, site) : undefined;
  const butunSurumler = await vt
    .select()
    .from(yasalMetinSurumleri)
    .orderBy(asc(yasalMetinSurumleri.metin), asc(yasalMetinSurumleri.sira));
  const yasalMetinler = yasalMetinKodlari.map((kod) => {
    const metin = durum?.metinler.find((m) => m.kod === kod);
    const surumler = butunSurumler.filter((s) => s.metin === kod);
    const son = surumler.at(-1);
    return {
      kod,
      surumVar: surumlu.has(kod),
      sablonYok: metin?.sablonYok ?? null,
      eksikler: metin?.eksikler ?? null,
      sonKaynak: son?.kaynak ?? null,
      sablonunYeniSurumuVar:
        son === undefined ? null : sablonDurumu(site, kod, surumler).yeniSurumVar,
    };
  });

  const altBolumler = await duzenServisi(() => site).cizilecekBolumler(vt, "alt-kisim");
  const menuKodlari = new Set<string>();
  for (const bolum of altBolumler) {
    const tarif = Object.hasOwn(bolumKutuphanesi, bolum.tur)
      ? bolumKutuphanesi[bolum.tur]
      : undefined;
    if (tarif === undefined) continue;
    for (const kod of bolumBaglari(tarif, bolum.degerler).menu.keys()) menuKodlari.add(kod);
  }
  const kok = site.kimlik.adresler.canli ?? site.kimlik.adresler.deneme;
  const altKisimAdresleri = (
    await Promise.all(
      [...menuKodlari].map(async (kod) =>
        dallarinAdresleri((await vitrinMenusu(vt, kod, { blogAcik: ayarlar.blogAcik })) ?? [], kok),
      ),
    )
  ).flat();

  const kargoSatirlari = await vt
    .selectDistinct({ anahtar: magazaAyarlari.anahtar })
    .from(magazaAyarlari)
    .innerJoin(degisiklikKayitlari, eq(degisiklikKayitlari.kayit_kimligi, magazaAyarlari.kimlik))
    .where(
      and(
        inArray(magazaAyarlari.anahtar, [...acilisKargoAyarlari]),
        eq(degisiklikKayitlari.islem, "magaza-ayari.degisti"),
        eq(degisiklikKayitlari.kim_turu, "yonetici"),
      ),
    );
  const girilenKargoAyarlari = acilisKargoAyarlari.filter((ayar) =>
    kargoSatirlari.some((satir) => satir.anahtar === ayar),
  );

  const [deneme] = await vt
    .select({ zaman: epostaKayitlari.gonderilme_zamani })
    .from(epostaKayitlari)
    .where(
      and(eq(epostaKayitlari.durum, "gonderildi"), isNotNull(epostaKayitlari.gonderilme_zamani)),
    )
    .orderBy(desc(epostaKayitlari.gonderilme_zamani))
    .limit(1);

  const [ornek] = await vt
    .select({ sayi: count() })
    .from(urunler)
    .where(and(isNotNull(urunler.ice_aktarma_kimligi), isNull(urunler.silinme_zamani)));

  const sahipler = await vt
    .selectDistinct({ kimlik: yoneticiler.kimlik, acilisYolu: yoneticiler.acilis_yolu })
    .from(yoneticiler)
    .innerJoin(yoneticiRolleri, eq(yoneticiRolleri.yonetici_kimligi, yoneticiler.kimlik))
    .innerJoin(roller, eq(roller.kimlik, yoneticiRolleri.rol_kimligi))
    .where(and(eq(roller.tam_yetki, true), isNull(yoneticiler.silinme_zamani)));
  const kimlikler = sahipler.map((s) => s.kimlik);
  const [davetliler, ikiAsamalilar] =
    kimlikler.length === 0
      ? [[], []]
      : await Promise.all([
          vt
            .selectDistinct({ kimlik: degisiklikKayitlari.kim_kimligi })
            .from(degisiklikKayitlari)
            .where(
              and(
                eq(degisiklikKayitlari.islem, "yonetici-daveti.kabul-edildi"),
                inArray(degisiklikKayitlari.kim_kimligi, kimlikler),
              ),
            ),
          vt
            .select({ kimlik: yoneticiIkiAsama.yonetici_kimligi })
            .from(yoneticiIkiAsama)
            .where(inArray(yoneticiIkiAsama.yonetici_kimligi, kimlikler)),
        ]);

  const alicilar = [...new Set(await bildirimAlicilari(vt, ayarlar))].sort();

  return {
    eksikBilgiler,
    yasalMetinler,
    iadeTalebiSuresi: ayarlar.iadeTalebiSuresi,
    caymaSuresiGun: caymaSuresi(site.ayarlar.satisUlkeleri),
    altKisimAdresleri,
    kullanilabilirYontemSayisi: kullanilabilirYontemler(site, ayarlar).length,
    girilenKargoAyarlari,
    sonGonderilenEposta: deneme?.zaman?.toISOString() ?? null,
    ornekUrunSayisi: ornek?.sayi ?? 0,
    bildirimAlicilari: alicilar.map((alici) => ({
      kisaltilmis: metniMaskele(alici),
      alanAdi: alici.slice(alici.lastIndexOf("@") + 1),
    })),
    bildirimAlicilariOzeti: bildirimAlicilariOzeti(alicilar),
    magazaSahipleri: sahipler.map(({ kimlik, acilisYolu }) => ({
      davetle: davetliler.some((d) => d.kimlik === kimlik),
      ikiAsama: ikiAsamalilar.some((i) => i.kimlik === kimlik),
      acilisYolu: acilisYolu as YoneticiAcilisYolu,
    })),
  };
};

// Kontrolün bağlantısı: veritabanı her işlemi salt okunur açar, ölçüm yanlışlıkla bir şey yazmaya kalkarsa reddeder.
export const saltOkunurAdres = (adres: string): string => {
  const url = new URL(adres);
  url.searchParams.set("options", "-c default_transaction_read_only=on");
  return url.toString();
};
