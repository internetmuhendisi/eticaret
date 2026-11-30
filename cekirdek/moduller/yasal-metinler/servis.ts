// Yasal metinler (kart 0063, 0368; karar 0215, 0216, 0217). Metin bilgi işaretleriyle saklanır ve gösterilirken
// mağaza bilgileriyle, satıcı bilgileriyle ve ayarlarla dolar. Şablon hukukçu onayından geçmemiş örnektir:
// doğruluğu mağaza sahibinin hukukçusuna bağlıdır.
//
// Kurallar:
// - Geçerli metin veritabanındaki son sürümdür (yasal_metin_surumleri, model.ts). Bir metnin hiç sürümü yoksa ülkenin
//   şablonu (cekirdek/bolgeler/yasal/<ülke>.json) ilk okumada bir kez sürüm 1 olarak yazılır. Çekirdekteki şablon
//   sonradan değişirse siteye kendiliğinden geçmez: panel söyler, mağaza sahibi "Şablona dön" ile alır.
// - {bilgi} bilginin değeriyle (HTML'e kaçırılarak) dolar. Zorunlu bilgi boşsa yerinde köşeli parantezli adı görünür
//   ve metin eksik sayılır; {?bilgi}...{/} parçası bilgi boşsa hiç görünmez. Kayıtta olmayan bilgi adı hatadır.
// - Dolmuş metin vitrinin biçimli metin temizliğinden (aciklamayiTemizle) geçer. Bölüm başlıkları (h3) sayfanın
//   h1'inin altında h2 olur ve içindekiler için sırasıyla kimlik alır.
// - Onay satırı sürümün kimliğini ve onay anında gösterilen dolu metnin kopyasını taşır (onayMetniniKaydet).
import { createHash } from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { adresYazisi } from "../../bolgeler/adres-yazisi.ts";
import trSablonlari from "../../bolgeler/yasal/tr.json" with { type: "json" };
import { cerezTercihi } from "../../kayitlar/cerezler.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { epostaHizmetleri } from "../../kayitlar/eposta.ts";
import {
  type MusteriOnayTuru,
  musteriOnayTurleri,
  siparisOnayTurKodlari,
} from "../../kayitlar/musteri-onaylari.ts";
import {
  type YasalBilgi,
  type YasalMetinKodu,
  yasalBilgiler,
  yasalMetinKodlari,
  yasalMetinler,
} from "../../kayitlar/yasal-metinler.ts";
import { doldur } from "../../metinler/doldur.ts";
import { type MetinAnahtari, metinOkuyucu } from "../../metinler/metin.ts";
import { siteninBicimleyicisi } from "../../metinler/site-metni.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { htmlKacir } from "../eposta/sablon.ts";
import { olcumDurumu } from "../gorunurluk/olcum.ts";
import { siteninServisi } from "../magaza-ayarlari/servis.ts";
import { aciklamayiTemizle, bicimliMetninDuzYazisi } from "../urun/aciklama.ts";
import { yasalBilgiMi } from "./isaretler.ts";
import { yasalMetinKopyalari, yasalMetinSurumleri } from "./model.ts";

type SablonSurumu = { surum: number; tarih: string; ozet: string };
export type YasalSablon = { surumler: SablonSurumu[]; html: string };
type UlkeSablonlari = Record<YasalMetinKodu, YasalSablon>;

// Şablonu olan ülkeler. Yeni ülke <ülke kodu>.json dosyasıyla gelir ve buraya eklenir.
export const yasalSablonlar: Record<string, UlkeSablonlari> = {
  TR: trSablonlari as UlkeSablonlari,
};

// Sitenin şablonunun ülkesi: ilk satış ülkesi. Şablonu olmayan ülkede metin yoktur (site doğrulaması değil, açılış
// kontrolü bunu söyler).
export const sablonUlkesi = (site: Site): string | undefined => site.ayarlar.satisUlkeleri[0];

export const yasalSablonu = (site: Site, kod: YasalMetinKodu): YasalSablon | undefined => {
  const ulke = sablonUlkesi(site);
  return ulke === undefined ? undefined : yasalSablonlar[ulke]?.[kod];
};

const sonSurum = (sablon: YasalSablon): SablonSurumu => {
  const son = sablon.surumler.at(-1);
  if (son === undefined) throw new Error("Yasal metin şablonunun sürümü yok.");
  return son;
};

// Şablonun sürümünün adı: "<ülke>-<sürüm>" ("tr-1"). Şablon yoksa undefined.
export const sablonSurumuAdi = (site: Site, kod: YasalMetinKodu): string | undefined => {
  const sablon = yasalSablonu(site, kod);
  const ulke = sablonUlkesi(site);
  return sablon === undefined || ulke === undefined
    ? undefined
    : `${ulke.toLowerCase()}-${sonSurum(sablon).surum}`;
};

type Vt = Veritabani | VeritabaniIslemi;
export type YasalMetinSurumu = typeof yasalMetinSurumleri.$inferSelect;

// Bir metnin sürümleri aynı anda yazılmasın: başlangıç sürümü, yayın ve şablona dönüş aynı kilidi alır.
export const yasalMetinKilidiAl = (islem: VeritabaniIslemi, kod: YasalMetinKodu) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext(${`yasal-metin:${kod}`}))`);

export const sonYasalSurum = async (
  vt: Vt,
  kod: YasalMetinKodu,
): Promise<YasalMetinSurumu | undefined> => {
  const [satir] = await vt
    .select()
    .from(yasalMetinSurumleri)
    .where(eq(yasalMetinSurumleri.metin, kod))
    .orderBy(desc(yasalMetinSurumleri.sira))
    .limit(1);
  return satir;
};

const baslangicYazari: DegisikligiYapan = { tur: "sistem", ad: "yasal-metin-baslangic" };

// Kilit alınmış işlemin içinde: metnin sürümü yoksa ülkenin şablonunu sürüm 1 olarak yazar. Şablon yoksa undefined.
export const baslangicliSonSurum = async (
  islem: VeritabaniIslemi,
  site: Site,
  kod: YasalMetinKodu,
): Promise<YasalMetinSurumu | undefined> => {
  const son = await sonYasalSurum(islem, kod);
  if (son !== undefined) return son;
  const sablon = yasalSablonu(site, kod);
  const ad = sablonSurumuAdi(site, kod);
  if (sablon === undefined || ad === undefined) return undefined;
  const [yazilan] = await islem
    .insert(yasalMetinSurumleri)
    .values({ metin: kod, sira: 1, sablon: sablon.html, kaynak: "sablon", sablon_surumu: ad })
    .returning();
  if (yazilan === undefined) throw new Error("Yasal metnin ilk sürümü yazılamadı.");
  await degisikligiKaydet(islem, {
    kim: baslangicYazari,
    islem: "yasal-metin.baslangic",
    kayit: { tur: "yasal-metin", kimlik: yazilan.kimlik },
    eski: null,
    yeni: { metin: kod, sira: 1, kaynak: "sablon", sablonSurumu: ad },
  });
  return yazilan;
};

// Metnin geçerli sürümü. Sürüm yoksa şablon bir kez yazılır; şablonu olmayan ülkede undefined.
export const gecerliYasalSurum = async (
  vt: Vt,
  site: Site,
  kod: YasalMetinKodu,
): Promise<YasalMetinSurumu | undefined> => {
  const son = await sonYasalSurum(vt, kod);
  if (son !== undefined) return son;
  if (yasalSablonu(site, kod) === undefined) return undefined;
  return vt.transaction(async (islem) => {
    await yasalMetinKilidiAl(islem, kod);
    return baslangicliSonSurum(islem, site, kod);
  });
};

// Dolu metnin özeti (SHA-256): kopyanın tekil anahtarı ve ödeme adımında müşterinin gördüğü metnin karşılaştırması
// (kart 0369).
export const yasalMetinOzeti = (html: string): string =>
  createHash("sha256").update(html).digest("hex");

// Bir yasal metnin geçerli sürümünün dolu hâlini kopya olarak yazar; aynı sürümün aynı dolu hâli bir kez yazılır.
// Şablonu olmayan ülkede null. Onay satırları (müşterinin ve siparişin onayları) kopyanın kimliğini taşır.
export const yasalMetinKopyasiniKaydet = async (
  islem: VeritabaniIslemi,
  site: Site,
  kod: YasalMetinKodu,
): Promise<{ surum: string; kopya: string; ozet: string } | null> => {
  const metin = await yasalMetniOku(islem, site, kod);
  if (metin === null) return null;
  const ozet = yasalMetinOzeti(metin.html);
  await islem
    .insert(yasalMetinKopyalari)
    .values({ surum_kimligi: metin.surum.kimlik, ozet, html: metin.html })
    .onConflictDoNothing({ target: [yasalMetinKopyalari.surum_kimligi, yasalMetinKopyalari.ozet] });
  const [kopya] = await islem
    .select({ kimlik: yasalMetinKopyalari.kimlik })
    .from(yasalMetinKopyalari)
    .where(
      and(
        eq(yasalMetinKopyalari.surum_kimligi, metin.surum.kimlik),
        eq(yasalMetinKopyalari.ozet, ozet),
      ),
    );
  if (kopya === undefined) throw new Error("Yasal metnin kopyası yazılamadı.");
  return { surum: metin.surum.kimlik, kopya: kopya.kimlik, ozet };
};

// Onay satırına yazılacaklar (musteri-onaylari.ts). Yasal metne bağlı onayda sürümün kimliği ve onay anında
// gösterilen dolu metnin kopyası. Şablonu olmayan ülkede "sablon-yok" ve kopyasız: gerçek mağaza o ülkede açılmaz
// (yasalMetinDurumu kırmızı), demo sitede kayıt yine yapılır.
export const sablonYokSurumu = "sablon-yok";
export const onayMetniniKaydet = async (
  islem: VeritabaniIslemi,
  site: Site,
  tur: MusteriOnayTuru,
): Promise<{ metinSurumu: string; metinKopyasi: string | null }> => {
  const kopya = await yasalMetinKopyasiniKaydet(islem, site, musteriOnayTurleri[tur].yasalMetin);
  return kopya === null
    ? { metinSurumu: sablonYokSurumu, metinKopyasi: null }
    : { metinSurumu: kopya.surum, metinKopyasi: kopya.kopya };
};

// Onayların kopyaları, metnin kodu ve sürümün sırasıyla (siparişin ayrıntısı ve e-postası, kart 0369). Bulunmayan
// kopya listede yoktur.
export type OnayKopyasi = {
  kimlik: string;
  metin: YasalMetinKodu;
  sira: number;
  html: string;
};
export const onayKopyalari = async (
  vt: Vt,
  kopyalar: readonly string[],
): Promise<Map<string, OnayKopyasi>> => {
  if (kopyalar.length === 0) return new Map();
  const satirlar = await vt
    .select({
      kimlik: yasalMetinKopyalari.kimlik,
      metin: yasalMetinSurumleri.metin,
      sira: yasalMetinSurumleri.sira,
      html: yasalMetinKopyalari.html,
    })
    .from(yasalMetinKopyalari)
    .innerJoin(
      yasalMetinSurumleri,
      eq(yasalMetinSurumleri.kimlik, yasalMetinKopyalari.surum_kimligi),
    )
    .where(inArray(yasalMetinKopyalari.kimlik, [...kopyalar]));
  return new Map(
    satirlar.map((s) => [s.kimlik, { ...s, metin: s.metin as YasalMetinKodu }] as const),
  );
};

// Bir onayın gösterdiği metin: onay anındaki dolu hâli, aynen. Kopyası olmayan (eski) onayda null.
export const onayinMetni = async (vt: Vt, kopya: string): Promise<string | null> => {
  const [satir] = await vt
    .select({ html: yasalMetinKopyalari.html })
    .from(yasalMetinKopyalari)
    .where(eq(yasalMetinKopyalari.kimlik, kopya));
  return satir?.html ?? null;
};

// Siparişin onaylanan metinleri (kart 0369): ön bilgilendirme formu ve mesafeli satış sözleşmesi, onay anındaki dolu
// hâliyle, metnin sırasıyla. Kopyası olmayan (kart 0369'dan önceki) onay listede yoktur. beyan: metinleri müşteri
// değil, siparişi panelden giren yönetici iletti (karar 0148).
export type SiparisSozlesmesi = {
  metin: YasalMetinKodu;
  sira: number;
  html: string;
  beyan: boolean;
};
export const siparisinSozlesmeleri = async (
  vt: Vt,
  onaylar: readonly { tur: string; metinKopyasi?: string; beyan?: string }[],
): Promise<SiparisSozlesmesi[]> => {
  const secilenler = siparisOnayTurKodlari.flatMap((tur) => {
    const onay = onaylar.find((o) => o.tur === tur);
    return onay?.metinKopyasi === undefined ? [] : [onay as typeof onay & { metinKopyasi: string }];
  });
  const kopyalar = await onayKopyalari(
    vt,
    secilenler.map((onay) => onay.metinKopyasi),
  );
  return secilenler.flatMap((onay) => {
    const kopya = kopyalar.get(onay.metinKopyasi);
    return kopya === undefined
      ? []
      : [
          {
            metin: kopya.metin,
            sira: kopya.sira,
            html: kopya.html,
            beyan: onay.beyan !== undefined,
          },
        ];
  });
};

export type YasalBilgiDegerleri = { [B in YasalBilgi]?: string | undefined };

const yasalBilgiKodlari = Object.keys(yasalBilgiler) as YasalBilgi[];
const kosulluParca = /\{\?([a-zA-Z]+)\}([\s\S]*?)\{\/\}/g;
const bilgiParcasi = /\{([a-zA-Z]+)\}/g;

// Şablonu bilgilerle doldurur. Döner: temizlenmiş HTML, başlıklar (içindekiler) ve eksik zorunlu bilgiler.
export const yasalMetniDoldur = (
  html: string,
  degerler: YasalBilgiDegerleri,
  bilgiEtiketi: (bilgi: YasalBilgi) => string,
): { html: string; basliklar: { kimlik: string; baslik: string }[]; eksikler: YasalBilgi[] } => {
  const eksikler = new Set<YasalBilgi>();
  const bilgi = (ad: string): YasalBilgi => {
    if (!yasalBilgiMi(ad)) throw new Error(`Yasal metin şablonunda kayıtta olmayan bilgi: ${ad}.`);
    return ad;
  };
  const dolu = (ad: YasalBilgi) => (degerler[ad] ?? "").trim() !== "";
  const kosulsuz = html.replace(kosulluParca, (_, ad: string, ic: string) =>
    dolu(bilgi(ad)) ? ic : "",
  );
  // İç içe ya da kapanmamış koşullu parça vitrine işaret olarak düşerdi: şablonun hatasıdır.
  if (/\{\?|\{\/\}/.test(kosulsuz))
    throw new Error("Yasal metin şablonunda kapanmamış koşullu parça.");
  const doldurulmus = kosulsuz.replace(bilgiParcasi, (_, ad: string) => {
    const b = bilgi(ad);
    if (dolu(b)) return htmlKacir(degerler[b] ?? "");
    if (yasalBilgiler[b].zorunlu) eksikler.add(b);
    return htmlKacir(`[${bilgiEtiketi(b)}]`);
  });
  const temiz = aciklamayiTemizle(doldurulmus) ?? "";
  const basliklar: { kimlik: string; baslik: string }[] = [];
  const kimlikli = temiz.replace(/<h3>([\s\S]*?)<\/h3>/g, (_, ic: string) => {
    const kimlik = `bolum-${basliklar.length + 1}`;
    basliklar.push({ kimlik, baslik: bicimliMetninDuzYazisi(ic) });
    return `<h2 id="${kimlik}">${ic}</h2>`;
  });
  return { html: kimlikli, basliklar, eksikler: yasalBilgiKodlari.filter((b) => eksikler.has(b)) };
};

// Bilgilerin değerleri: mağaza ayarlarından, satıcı bilgilerinden ve site ayarlarından, sitenin diliyle biçimlenmiş.
export const yasalBilgileriOku = async (vt: Vt, site: Site): Promise<YasalBilgiDegerleri> => {
  const metin = metinOkuyucu(site.ayarlar.dil);
  const bicim = siteninBicimleyicisi(site.ayarlar);
  // Kayıt işleminin içinden de okunur: mağaza adı ayardan, yoksa kimlikten (magazaninAdi ile aynı kural).
  const ayarlar = await siteninServisi(site).oku(vt);
  const ad = ayarlar.magazaAdi ?? site.kimlik.gorunenAd;
  const satici = ayarlar.saticiBilgileri;
  const olcum = olcumDurumu(site, ayarlar.olcumKodlari);
  const gun = (sayi: number, anahtar: MetinAnahtari) =>
    doldur(metin(anahtar), { gun: bicim.sayi(sayi) });
  return {
    magazaAdi: ad,
    saticiUnvani: satici?.unvan,
    saticiAdresi:
      ayarlar.magazaAdresi === undefined
        ? undefined
        : adresYazisi(ayarlar.magazaAdresi, bicim.ulkeAdi),
    telefon: ayarlar.iletisimTelefonu,
    eposta: ayarlar.iletisimEpostasi,
    vergiDairesi: satici?.vergiDairesi,
    vergiNumarasi: satici?.vergiNumarasi,
    mersisNumarasi: satici?.mersisNumarasi,
    ticaretSicilNumarasi: satici?.ticaretSicilNumarasi,
    kepAdresi: satici?.kepAdresi,
    siteAdresi: siteAdresi(site.kimlik),
    kargoyaVermeSuresi:
      ayarlar.kargoyaVermeSuresi === 0
        ? metin("vitrin.yasal.sure.ayniGun")
        : gun(ayarlar.kargoyaVermeSuresi, "vitrin.yasal.sure.isGunu"),
    iadeTalebiSuresi: gun(ayarlar.iadeTalebiSuresi, "vitrin.yasal.sure.gun"),
    iadeKargosu: metin(`vitrin.yasal.iadeKargosu.${ayarlar.iadeKargosu}`),
    // Boş liste boş yazıdır: çerez politikasının video bölümü görünmez.
    videoSiteleri: bicim.veListesi(
      site.ayarlar.videoSiteleri.map((kod) => metin(`vitrin.yasal.videoSitesi.${kod}`)),
    ),
    // Kart 0060, karar 0225: e-posta hizmeti olmayan sitede boştur, cümle görünmez.
    epostaHizmetiUlkesi:
      site.ayarlar.epostaHizmeti === undefined
        ? undefined
        : bicim.ulkeAdi(epostaHizmetleri[site.ayarlar.epostaHizmeti].veriUlkesi),
    saklamaSuresi: doldur(metin("vitrin.yasal.sure.yil"), {
      yil: bicim.sayi(site.ayarlar.kisiselVeriSaklamaYili),
    }),
    // Çerez politikası (kart 0370): sitede yüklenebilen ölçüm araçları ve grupları; yoksa "kullanmaz".
    olcumCerezleri: metin(
      olcum.araclar.length === 0 ? "vitrin.yasal.olcum.yok" : "vitrin.yasal.olcum.var",
    ),
    olcumAraclari: bicim.veListesi(
      olcum.araclar.map(({ arac, grup }) =>
        doldur(metin("vitrin.yasal.olcum.arac"), {
          arac: metin(`cerez.arac.${arac}`),
          grup: metin(`cerez.grup.${grup}`).toLocaleLowerCase(site.ayarlar.dil),
        }),
      ),
    ),
    cerezSecimSuresi: doldur(metin("vitrin.yasal.sure.ay"), {
      ay: bicim.sayi(Math.round(cerezTercihi.saniye / (30 * 24 * 60 * 60))),
    }),
  };
};

export type YasalMetin = {
  kod: YasalMetinKodu;
  baslik: string;
  html: string;
  basliklar: { kimlik: string; baslik: string }[];
  surum: YasalMetinSurumu;
  eksikler: YasalBilgi[];
};

export const yasalMetinBasligi = (site: Site, kod: YasalMetinKodu): string =>
  metinOkuyucu(site.ayarlar.dil)(`vitrin.yasal.metin.${kod}`);

// Bilginin panelde ve metinde boşken görünen adı.
export const yasalBilgiAdi = (site: Site, bilgi: YasalBilgi): string =>
  metinOkuyucu(site.ayarlar.dil)(`vitrin.yasal.bilgi.${bilgi}`);

// Bir sürümün metni, sitenin bugünkü bilgileriyle dolu.
export const yasalSurumuDoldur = (
  site: Site,
  surum: YasalMetinSurumu,
  degerler: YasalBilgiDegerleri,
) => yasalMetniDoldur(surum.sablon, degerler, (b) => yasalBilgiAdi(site, b));

// Bir metnin geçerli sürümü, sitenin bilgileriyle dolu. Şablonu olmayan ülkede ve sürümü yoksa null.
export const yasalMetniOku = async (
  vt: Vt,
  site: Site,
  kod: YasalMetinKodu,
  degerler?: YasalBilgiDegerleri,
): Promise<YasalMetin | null> => {
  const surum = await gecerliYasalSurum(vt, site, kod);
  if (surum === undefined) return null;
  const dolu = yasalSurumuDoldur(site, surum, degerler ?? (await yasalBilgileriOku(vt, site)));
  return { kod, baslik: yasalMetinBasligi(site, kod), surum, ...dolu };
};

// Vitrinin adres adından metnin kodu.
export const adresAdindanYasalMetin = (adresAdi: string): YasalMetinKodu | undefined =>
  yasalMetinKodlari.find((kod) => yasalMetinler[kod].adresAdi === adresAdi);

// Metinlerin hazır olup olmadığı (yer tutucu kontrolü): her metnin eksik zorunlu bilgileri, şablonu olmayan metinler.
// Gerçek mağazada eksik bilgi ya da şablonu olmayan metin varsa kırmızıdır; demo sitede yalnız bilgi verir. Satışa
// açılıştan önceki kontrol (kart 0374) bunu çağırır.
export type YasalMetinDurumu = {
  metinler: { kod: YasalMetinKodu; eksikler: YasalBilgi[]; sablonYok: boolean }[];
  eksikBilgiler: YasalBilgi[];
  kirmizi: boolean;
};
export const yasalMetinDurumu = async (vt: Vt, site: Site): Promise<YasalMetinDurumu> => {
  const degerler = await yasalBilgileriOku(vt, site);
  const metinler = await Promise.all(
    yasalMetinKodlari.map(async (kod) => {
      const metin = await yasalMetniOku(vt, site, kod, degerler);
      return { kod, eksikler: metin?.eksikler ?? [], sablonYok: metin === null };
    }),
  );
  const eksik = new Set(metinler.flatMap((m) => m.eksikler));
  const eksikBilgiler = yasalBilgiKodlari.filter((b) => eksik.has(b));
  return {
    metinler,
    eksikBilgiler,
    kirmizi:
      site.kimlik.tur === "gercek" &&
      (eksikBilgiler.length > 0 || metinler.some((m) => m.sablonYok)),
  };
};
