// Bekçilerin karar kuralları (kart 0400, karar 0241). Her kontrol ölçülmüş veriyi alır, sonucunu verir: tamam, sorun ya
// da olculemedi (ölçülemeyen kontrol uyarı açmaz, kapatmaz). Kurallar sunucuya ve siteye gitmez; ölçüm calistir.ts'te,
// ortak kurallar sunucu denetimiyle aynı dosyalardadır (sunucu-kurallari.ts, ../sunucu-kayitlari.ts).

import { kisaTarihSaat } from "../../cekirdek/metinler/bicimleyici";
import { doldur } from "../../cekirdek/metinler/doldur";
import { adresAcikligiHatalari } from "../../cekirdek/moduller/gorunurluk/dizin";
import type { SiteDurumu } from "../../cekirdek/moduller/site-durumu/sema";
import { beklenenCalisma, raporGeldiMi } from "../denetim/kural";
import { ulasilamayanDurumlar } from "../eposta-teslimi/kayit";
import type { TeslimBilgisi } from "../eposta-teslimi/servis";
import { metin, sahipDili, sahipSaatDilimi } from "../metin";
import { type YedekKaydi, yedekKayitHatalari } from "../sunucu-kayitlari";
import type { YoklamaSonucu } from "../yoklama/kayit";
import type { AramaSonucu } from "../yoklama/sor";
import type { HataSayimKaydi } from "./hata-sayimlari";
import { bekciAyari, type KontrolKodu } from "./kontroller";
import type { Olcumler } from "./olcumler";
import {
  beklenenKutular,
  diskDolulukSiniri,
  type EtkinSite,
  kalanGun,
  kutuHatalari,
  saglikCoz,
  saglikHatasi,
  sertifikaSiniri,
  tanimsizAglar,
} from "./sunucu-kurallari";

export type KontrolSonucu = "tamam" | "sorun" | "olculemedi";
export type Karar = { sonuc: KontrolSonucu; neden: string | null };

const tamam: Karar = { sonuc: "tamam", neden: null };
const olculemedi = (neden: string): Karar => ({ sonuc: "olculemedi", neden });
const sorunlar = (liste: string[]): Karar =>
  liste.length === 0 ? tamam : { sonuc: "sorun", neden: liste.join("; ") };

// --- Site ---

export type SiteGirdisi = {
  ortam: string;
  kodAdi: string;
  // Etkin yayının sürümü; yayın kaydı okunamazsa null.
  etkinSurum: string | null;
  gercekMagaza: boolean;
  asilAdresVar: boolean;
  // Geçerli adresin durum ucuna sorunun sonucu (yoklama).
  durum: { sonuc: YoklamaSonucu; ayrinti: string | null; cevap: SiteDurumu | null } | null;
  // Deneme adresinin sağlık ucu: HTTP durumu ve gövdesi, ya da bağlantı hatası.
  saglik: { durum: number; govde: string } | { hata: string } | null;
  // Ölçülen sertifikaların bitişi, adresle.
  sertifikalar: { adres: string; bitis: string }[];
  // Sitenin ayarlarından e-postanın iki ayarı (etkin yayının site klasörü); okunamazsa null.
  eposta: { hizmet: boolean; gonderen: boolean } | null;
  // Hata izleme aracının bu siteye ait sayımları, eskiden yeniye (kart 0440); okunamadıysa null.
  hata?: HataSayimKaydi[] | null | undefined;
  // Arama motorlarına açıklık (kart 0473): sitenin ayarı (okunamazsa null) ve deneme ile asıl adresin ölçümü.
  arama?:
    | {
        acik: boolean | null;
        adresler: { adres: string; tur: "deneme" | "asil"; sonuc: AramaSonucu }[];
      }
    | null
    | undefined;
};

const durumSorunu: Record<Exclude<YoklamaSonucu, "tamam" | "durum-ucu-yok">, string> = {
  reddedildi: "durum ucu anahtarı kabul etmedi",
  bakimda: "bakımda (503)",
  ulasilamadi: "ulaşılamadı",
  "gecersiz-cevap": "durum ucu geçersiz cevap verdi",
};

export const siteAcikKarari = (g: SiteGirdisi): Karar => {
  if (g.etkinSurum === null) return olculemedi("yayın kaydı okunamadı");
  if (g.saglik === null || g.durum === null) return olculemedi("site sorulmadı");
  const liste: string[] = [];
  if ("hata" in g.saglik) liste.push(`deneme adresi: ${g.saglik.hata}`);
  else if (g.saglik.durum !== 200) liste.push(`deneme adresi HTTP ${g.saglik.durum}`);
  else {
    const hata = saglikHatasi(saglikCoz(g.saglik.govde), g.etkinSurum);
    if (hata) liste.push(hata);
  }
  if (g.durum.sonuc !== "tamam" && g.durum.sonuc !== "durum-ucu-yok") {
    const yer = g.asilAdresVar ? "asıl adres" : "durum ucu";
    const ayrinti = g.durum.ayrinti ? ` (${g.durum.ayrinti})` : "";
    liste.push(`${yer}: ${durumSorunu[g.durum.sonuc]}${ayrinti}`);
  }
  const calisan = g.durum.cevap?.cekirdek.surum;
  if (calisan !== undefined && calisan !== g.etkinSurum)
    liste.push(`çalışan sürüm ${calisan}, yayındaki ${g.etkinSurum}`);
  return sorunlar(liste);
};

// Arama motorlarına kapalı site kapalı kalır (kart 0473, karar 0222): deneme adresi her zaman, asıl adres ayar
// kapalıyken noindex der ve robots.txt'si siteyi kapatır; açık sitenin asıl adresi açıktır. Kural sunucu denetimiyle
// ortaktır (adresAcikligiHatalari). Ölçülemeyen adres öteki adresin sorununu örtmez; sorun yoksa ölçülemedi.
export const aramaMotoruKarari = (g: SiteGirdisi): Karar => {
  if (g.arama === null || g.arama === undefined) return olculemedi("site sorulmadı");
  const { acik, adresler } = g.arama;
  if (acik === null) return olculemedi("sitenin ayarı okunamadı");
  if (adresler.length === 0) return olculemedi("sitenin adresi yok");
  const liste: string[] = [];
  const olculemeyen: string[] = [];
  for (const { adres, tur, sonuc } of adresler) {
    if ("hata" in sonuc) olculemeyen.push(`${adres}: ${sonuc.hata}`);
    else
      for (const hata of adresAcikligiHatalari(acik, { tur, ...sonuc }))
        liste.push(`${adres}: ${hata}`);
  }
  if (liste.length === 0 && olculemeyen.length > 0) return olculemedi(olculemeyen.join("; "));
  return sorunlar(liste);
};

export const sertifikaKarari = (g: SiteGirdisi, simdi: Date): Karar => {
  if (g.sertifikalar.length === 0) return olculemedi("sertifika okunamadı");
  return sorunlar(
    g.sertifikalar.flatMap(({ adres, bitis }) => {
      const gun = kalanGun(bitis, simdi);
      return gun < sertifikaSiniri ? [`${adres}: sertifikanın ${gun} günü kaldı`] : [];
    }),
  );
};

export const yedekKarari = (
  yer: { ortam: string; kodAdi: string },
  kayitlar: YedekKaydi[] | null,
  simdi: Date,
): Karar => {
  if (kayitlar === null) return olculemedi("yedek kaydı okunamadı");
  const onek = `${yer.ortam}/${yer.kodAdi}:`;
  return sorunlar(
    yedekKayitHatalari(kayitlar, [yer], simdi.getTime())
      .filter((h) => h.startsWith(onek))
      .map((h) => h.slice(onek.length).trim()),
  );
};

// Prova kaydı: asıl depodan elle "prova", ikinci kopyadan elle "prova-ikinci" (karar 0226), prova sunucusundan
// "prova-sunucusu" (kart 0411, karar 0248). Her kaynağın son provası ayrı okunur: son sınır içindeki (8 gün) provası
// başarısız olan kaynak sorundur, başka kaynağın sonraki başarısı onu örtmez (asıl depoyu sınayan elle prova ikinci
// kopyanın bozukluğunu düzeltmez). En yeni başarılı provanın yaşı da ölçülür.
export const provaKarari = (
  yer: { ortam: string; kodAdi: string },
  kayitlar: YedekKaydi[] | null,
  simdi: Date,
): Karar => {
  if (kayitlar === null) return olculemedi("yedek kaydı okunamadı");
  const provalar = kayitlar.filter(
    (k) => k.ortam === yer.ortam && k.site === yer.kodAdi && k.tur.startsWith("prova"),
  );
  if (provalar.length === 0) return sorunlar(["hiç prova yapılmamış"]);
  const yas = (k: YedekKaydi) => Math.floor((simdi.getTime() - Date.parse(k.zaman)) / 86_400_000);
  // Kayıt zaman sırasındadır (yedek kaydı yazıldıkça büyür, provalariKat sıralar): her kaynağın sonuncusu kalır.
  const sonlar = new Map(provalar.map((k) => [k.tur, k]));
  const basarisizlar = [...sonlar.values()].filter(
    (k) => k.sonuc !== "basarili" && yas(k) <= bekciAyari.provaEnEskiGun,
  );
  if (basarisizlar.length > 0)
    return sorunlar(basarisizlar.map((k) => `son prova başarısız (${k.tur}: ${k.sebep})`));
  const basarililar = provalar.filter((k) => k.sonuc === "basarili");
  if (basarililar.length === 0) return sorunlar(["hiç başarılı prova yok"]);
  const gun = Math.min(...basarililar.map(yas));
  return gun > bekciAyari.provaEnEskiGun ? sorunlar([`son başarılı prova ${gun} gün önce`]) : tamam;
};

export const kuyrukKarari = (g: SiteGirdisi): Karar => {
  const cevap = g.durum?.cevap;
  if (!cevap) return olculemedi("durum ucu cevap vermedi");
  const enEski = cevap.isler.bekleyen.enEskiSaniye;
  return enEski !== null && enEski > bekciAyari.kuyrukEnEskiSaniye
    ? sorunlar([
        `sırası gelmiş en eski iş ${Math.round(enEski / 60)} dakikadır bekliyor (${cevap.isler.bekleyen.toplam} iş)`,
      ])
    : tamam;
};

export const hataliIslerKarari = (g: SiteGirdisi): Karar => {
  const cevap = g.durum?.cevap;
  if (!cevap) return olculemedi("durum ucu cevap vermedi");
  const { toplam, turler } = cevap.isler.hatali;
  if (toplam === 0) return tamam;
  const dokum = Object.entries(turler)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tur, sayi]) => `${tur} ${sayi}`)
    .join(", ");
  return sorunlar([`${toplam} hatalı iş (${dokum})`]);
};

export const epostaIsTuru = "eposta-gonder";

export const epostaKarari = (g: SiteGirdisi): Karar => {
  const liste: string[] = [];
  if (g.gercekMagaza) {
    if (g.eposta === null) return olculemedi("sitenin ayarları okunamadı");
    if (!g.eposta.hizmet) liste.push("e-posta hizmeti ayarlı değil");
    if (!g.eposta.gonderen) liste.push("gönderen adresi ayarlı değil");
  }
  const cevap = g.durum?.cevap;
  if (!cevap) {
    return liste.length > 0 ? sorunlar(liste) : olculemedi("durum ucu cevap vermedi");
  }
  const hatali = cevap.isler.hatali.turler[epostaIsTuru] ?? 0;
  if (hatali > 0) liste.push(`${hatali} e-posta gönderilemedi`);
  return sorunlar(liste);
};

// --- Sunucu ---

export type SunucuGirdisi = {
  // Ölçümler; dosya yoksa ya da okunamazsa null.
  olcumler: Olcumler | null;
  siteler: EtkinSite[];
  // Haftalık denetimin son raporunun anı (kart 0425): hiç rapor yoksa null, okunamadıysa undefined.
  sonDenetim?: Date | null;
  // Sahip panelinin durumu bilinen son e-postası (kart 0430): hiç yoksa null, okunamadıysa undefined.
  sonTeslim?: TeslimBilgisi | null | undefined;
};

// Ölçümler tazeyse null, değilse nedeni.
const olcumBayatligi = (olcumler: Olcumler | null, simdi: Date): string | null => {
  if (olcumler === null) return "bekçilerin ölçümü yok";
  if (olcumler.an === null) return "ölçümün anı okunamadı";
  const yas = Math.round(simdi.getTime() / 1000 - olcumler.an);
  return yas > bekciAyari.olcumEnEskiSaniye
    ? `son ölçüm ${Math.round(yas / 60)} dakika önce`
    : null;
};

export const bekcilerKarari = (g: SunucuGirdisi, simdi: Date): Karar => {
  const bayat = olcumBayatligi(g.olcumler, simdi);
  return bayat === null ? tamam : sorunlar([bayat]);
};

// Ölçümün bölümü okunamadıysa ya da ölçüm eskiyse kontrol ölçülemedi.
const olcumle = (
  g: SunucuGirdisi,
  simdi: Date,
  bolum: string,
  karar: (o: Olcumler) => Karar,
): Karar => {
  const bayat = olcumBayatligi(g.olcumler, simdi);
  if (bayat !== null || g.olcumler === null) return olculemedi(bayat ?? "ölçüm yok");
  if (g.olcumler.eksik.includes(bolum)) return olculemedi(`${bolum} okunamadı`);
  return karar(g.olcumler);
};

export const kutularKarari = (g: SunucuGirdisi, simdi: Date): Karar =>
  olcumle(g, simdi, "kutular", (o) =>
    o.eksik.includes("sahip")
      ? olculemedi("sahip panelinin etkin yayını okunamadı")
      : sorunlar(kutuHatalari(o.kutular, beklenenKutular(g.siteler, o.sahipEtkin))),
  );

export const tarifKarari = (g: SunucuGirdisi, simdi: Date): Karar =>
  olcumle(g, simdi, "aglar", (o) => sorunlar(tanimsizAglar(o.aglar, g.siteler)));

export const diskKarari = (g: SunucuGirdisi, simdi: Date): Karar =>
  olcumle(g, simdi, "disk", (o) =>
    o.disk === null
      ? olculemedi("disk okunamadı")
      : sorunlar(o.disk >= diskDolulukSiniri ? [`disk yüzde ${o.disk} dolu`] : []),
  );

export const bellekKarari = (g: SunucuGirdisi, simdi: Date): Karar =>
  olcumle(g, simdi, "bellek", (o) => {
    if (o.bellek === null) return olculemedi("bellek okunamadı");
    const oran = o.bellek.kullanilabilirKb / o.bellek.toplamKb;
    return sorunlar(
      oran < bekciAyari.bellekEnAzOran
        ? [`kullanılabilir bellek yüzde ${Math.round(oran * 100)}`]
        : [],
    );
  });

export const islemciKarari = (g: SunucuGirdisi, simdi: Date): Karar =>
  olcumle(g, simdi, "yuk", (o) => {
    if (o.yuk === null) return olculemedi("yük okunamadı");
    return sorunlar(
      o.yuk.onBes > o.yuk.cekirdek * bekciAyari.yukSiniri
        ? [`son 15 dakikanın yükü ${o.yuk.onBes} (${o.yuk.cekirdek} çekirdek)`]
        : [],
    );
  });

export const yedekZamanlayicisi = "altyapi-yedek.timer";

export const zamanlayicilarKarari = (g: SunucuGirdisi, simdi: Date): Karar =>
  olcumle(g, simdi, "zamanlayicilar", (o) => {
    const z = o.zamanlayicilar[yedekZamanlayicisi];
    if (z === undefined) return olculemedi("zamanlayıcı okunamadı");
    return sorunlar(
      z.etkin === "enabled" && z.calisiyor === "active"
        ? []
        : [`gece yedeğinin zamanlayıcısı ${z.etkin}, ${z.calisiyor}`],
    );
  });

// Kontrolün kodundan kuralına (site ve sunucu ayrı).
// Hata izlemede ani artış (kart 0440, karar 0253). Son bir saatin olayı, son sayım ile en az bir saat önceki son
// sayımın farkıdır. Önceki günlerin saatlik ortalaması o sayımdan geriye, en çok hataArtisiGecmisGun günlük, sayacın
// geriye gitmediği (araç yeniden kurulmadığı) aralıktan hesaplanır; bir saatten kısa geçmişte ortalama sıfırdır
// (yeni site). Son bir saatte en az hataArtisiEnAzOlay olay ve ortalamanın en az hataArtisiKat katıysa "sorun".
export const hataArtisiKarari = (g: SiteGirdisi, simdi: Date): Karar => {
  if (g.hata === null) return olculemedi("hata izleme sayımları okunamadı");
  const kayitlar = g.hata ?? [];
  const son = kayitlar.at(-1);
  if (son === undefined) return olculemedi("hata izleme aracında bu sitenin sayımı yok");
  const yas = simdi.getTime() - son.an.getTime();
  if (yas > bekciAyari.olcumEnEskiSaniye * 1000)
    return olculemedi(`hata izleme aracı ${Math.round(yas / 60_000)} dakikadır okunamadı`);
  const saat = 3_600_000;
  const onceSira = kayitlar.findLastIndex((k) => k.an.getTime() <= son.an.getTime() - saat);
  const once = kayitlar[onceSira];
  if (once === undefined) return olculemedi("henüz bir saatlik sayım yok");
  if (son.an.getTime() - once.an.getTime() > saat + 15 * 60_000)
    return olculemedi("son bir saatin sayımında boşluk var");
  const sonSaat = son.toplam - once.toplam;
  if (sonSaat < 0)
    return olculemedi("hata izleme aracının sayacı geriye gitti (araç yeniden kurulmuş)");
  const sinir = once.an.getTime() - bekciAyari.hataArtisiGecmisGun * 86_400_000;
  let ilkSira = onceSira;
  while (ilkSira > 0) {
    const onceki = kayitlar[ilkSira - 1] as HataSayimKaydi;
    if (onceki.an.getTime() < sinir || onceki.toplam > (kayitlar[ilkSira] as HataSayimKaydi).toplam)
      break;
    ilkSira--;
  }
  const ilk = kayitlar[ilkSira] as HataSayimKaydi;
  const gecmisSaat = (once.an.getTime() - ilk.an.getTime()) / saat;
  const ortalama = gecmisSaat < 1 ? 0 : (once.toplam - ilk.toplam) / gecmisSaat;
  if (sonSaat < bekciAyari.hataArtisiEnAzOlay || sonSaat < bekciAyari.hataArtisiKat * ortalama)
    return tamam;
  const onceki = new Map(once.sorunlar.map((s) => [s.kimlik, s.sayi]));
  const enCok = son.sorunlar
    .map((s) => ({ kimlik: s.kimlik, artis: s.sayi - (onceki.get(s.kimlik) ?? 0) }))
    .filter((s) => s.artis > 0)
    .sort((a, b) => b.artis - a.artis)[0];
  const ortalamaYazisi =
    gecmisSaat < 1
      ? "önceki sayım yok"
      : `önceki ${gecmisSaat < 24 ? `${Math.floor(gecmisSaat)} saatte` : `${Math.round(gecmisSaat / 24)} günde`} saatte ortalama ${ortalama < 1 ? "1'den az" : Math.round(ortalama)}`;
  return sorunlar([
    `son bir saatte ${sonSaat} olay (${ortalamaYazisi})`,
    ...(enCok === undefined
      ? []
      : [`en çok artan sorun ${enCok.artis} olayla: araçta /issues/issue/${enCok.kimlik}/events/`]),
  ]);
};

export const siteKurallari = {
  "site-acik": (g: SiteGirdisi) => siteAcikKarari(g),
  sertifika: (g: SiteGirdisi, s: Date) => sertifikaKarari(g, s),
  "arama-motoru": (g: SiteGirdisi) => aramaMotoruKarari(g),
  kuyruk: (g: SiteGirdisi) => kuyrukKarari(g),
  "hatali-isler": (g: SiteGirdisi) => hataliIslerKarari(g),
  eposta: (g: SiteGirdisi) => epostaKarari(g),
  "hata-artisi": (g: SiteGirdisi, s: Date) => hataArtisiKarari(g, s),
} satisfies Partial<Record<KontrolKodu, (g: SiteGirdisi, simdi: Date) => Karar>>;

// Haftalık denetimin raporu (kart 0425): kural denetim servisinde (raporGeldiMi), burada yalnız karara çevrilir.
export const denetimKarari = (g: SunucuGirdisi, simdi: Date): Karar => {
  if (g.sonDenetim === undefined) return olculemedi("denetimin raporları okunamadı");
  const geldi = raporGeldiMi(g.sonDenetim, simdi);
  if (geldi === null) return olculemedi("henüz rapor gelmedi");
  return geldi
    ? tamam
    : sorunlar([
        `${beklenenCalisma(simdi).toISOString().slice(0, 10)} tarihli denetimin raporu gelmedi`,
      ]);
};

// Durumu bilinen son e-posta alıcıya ulaşmadıysa kırmızı (kart 0430). Neden hangi e-postanın (tür ve an) neden
// teslim edilemediğini ve kısaltılmış alıcıyı söyler. Sonraki teslim edilen e-posta kontrolü yeşile döndürür.
export const epostaTeslimiKarari = (g: SunucuGirdisi): Karar => {
  if (g.sonTeslim === undefined) return olculemedi("e-postaların durumu okunamadı");
  if (g.sonTeslim === null) return olculemedi("durumu bilinen e-posta yok");
  const t = g.sonTeslim;
  if (!ulasilamayanDurumlar.includes(t.durum)) return tamam;
  return {
    sonuc: "sorun",
    neden: doldur(metin("sahip.bekci.epostaTeslimi.neden"), {
      tur: metin(`sahip.epostaTeslimi.tur.${t.tur}`),
      an: kisaTarihSaat(t.gonderim, { dil: sahipDili, saatDilimi: sahipSaatDilimi }),
      durum: metin(`sahip.epostaTeslimi.durum.${t.durum}`),
      alici: t.alici,
    }),
  };
};

export const sunucuKurallari = {
  kutular: kutularKarari,
  tarif: tarifKarari,
  disk: diskKarari,
  bellek: bellekKarari,
  islemci: islemciKarari,
  zamanlayicilar: zamanlayicilarKarari,
  bekciler: bekcilerKarari,
  denetim: denetimKarari,
  "eposta-teslimi": epostaTeslimiKarari,
} satisfies Partial<Record<KontrolKodu, (g: SunucuGirdisi, simdi: Date) => Karar>>;
