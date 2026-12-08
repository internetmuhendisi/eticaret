// Açılış kontrolünün kuralları (kart 0374, karar 0224). Ölçümler komuttan gelir (acilis-kontrolu.mts): sitenin
// veritabanındaki ölçüm (cekirdek/moduller/acilis/olcum.ts), sunucudaki yedek, dışarıdan adres ve alan adı
// kayıtları, site klasörü. Kural yalnız burada; teslim komutu (kart 0375) da bunu çağırır.

import type { TeslimAdimiDurumu } from "../cekirdek/kayitlar/site.ts";
import { type YasalMetinKodu, yasalMetinKodlari } from "../cekirdek/kayitlar/yasal-metinler.ts";
import type { AcilisOlcumu } from "../cekirdek/moduller/acilis/olcum.ts";
import { yasalAdresi } from "../cekirdek/vitrin/adresler.ts";
import { gecerlilikSiniri } from "./yedek.mts";

export const acilisSinirlari = {
  // Gönderilmiş e-posta bu kadar yeni olmalı (panelin deneme e-postası da sayılır): gönderici ve alan adı kayıtları
  // sonradan bozulmuş olabilir.
  gonderilenEpostaGun: 30,
  // Geri yükleme provası bu kadar yeni olmalı (karar 0037: prova elle çalışır).
  provaGun: 30,
  // Gece yedeğinin tazeliği sunucu denetimiyle aynı (yedek.mts).
  geceYedegiMs: gecerlilikSiniri,
} as const;

// Alt kısımda bağlantısı istenen metinler: ticari ileti izninin metni formun kutusunda bağlıdır (karar 0220).
export const altKisimYasalMetinleri: readonly YasalMetinKodu[] = yasalMetinKodlari.filter(
  (kod) => kod !== "ticari-ileti",
);

export type YedekKaydiOzeti = { zaman: string; sonuc: string };

export type AcilisGirdisi = {
  an: Date;
  site: {
    tur: "gercek" | "demo";
    // Satıcısız mağaza (kimlikte saticisiz, karar 0227): beyan maddesi uygulanmaz, arama motorlarına kapalılık ölçülür.
    saticisiz: boolean;
    teslimDurumu: { yurtDisiAktarimBelgeleri: TeslimAdimiDurumu; hukukcuOnayi: TeslimAdimiDurumu };
    aramaMotorlarinaAcik: boolean;
    epostaGonderenAdresi: string | undefined;
    // Sitenin e-posta hizmeti (kart 0060): yoksa e-posta müşteriye gitmez.
    epostaHizmeti: string | undefined;
    asilAdres: string | undefined;
    // Kimlikte onaylanmış bildirim alıcı listesinin özeti (kart 0383); onaylanmamışsa undefined.
    bildirimAlicilariOnayi: string | undefined;
  };
  // Sitenin kutusundaki ölçüm; ölçülemediyse nedeni.
  olcum: AcilisOlcumu | { hata: string };
  yedek: {
    // Sunucunun yedek denetiminin bütün siteler için bulduğu sorunlar (yedek.mts yedekDenetimi).
    sorunlar: string[];
    sonGece: YedekKaydiOzeti | undefined;
    sonProva: YedekKaydiOzeti | undefined;
    // İkinci firmadaki kopyanın son kaydı (karar 0224, kart 0380, karar 0226).
    sonIkinci: YedekKaydiOzeti | undefined;
  };
  // Asıl adresin dışarıdan ölçümünün sorunları (on-kapi-olcumleri.mts asilAdresiOlc); asıl adres yoksa ölçülmez.
  adresSorunlari: string[];
  siteHaritasi: { durum: number | null; xml: boolean };
  // Gönderen alan adının kayıtları (SPF hizmetin zarf adresinin alt adında). DKIM seçicisi bilinmiyorsa (sitenin e-posta
  // hizmeti yok) null.
  epostaKayitlari: { spf: boolean; dmarc: boolean; dkim: boolean | null } | null;
  // Bildirim alıcılarının alan adları e-posta alıyor mu (kart 0383; MX kaydı ya da RFC 5321'in örtük MX'i olan adres
  // kaydı): alan adı → evet, hayır ya da ölçülemedi (null).
  alanAdlariPostaAlir: Record<string, boolean | null>;
};

// Uygulanmayan madde geçmiş sayılır, nedeni `uygulanmaz`'da yazar (karar 0227).
export type AcilisMaddesi = {
  kod: string;
  ad: string;
  gecti: boolean;
  neden: string;
  uygulanmaz?: string;
  // Geçen maddenin de söylediği uyarı (kart 0383: mağaza sahibinin kendi yazdığı metinde şablonun yeni sürümü).
  uyari?: string;
};

const saticisizdaUygulanmaz = "satıcısız mağaza (kimlikte saticisiz, karar 0227)";
const uygulanmayan = (kod: string, ad: string): AcilisMaddesi => ({
  kod,
  ad,
  gecti: true,
  neden: "",
  uygulanmaz: saticisizdaUygulanmaz,
});

const madde = (kod: string, ad: string, sorunlar: string[]): AcilisMaddesi => ({
  kod,
  ad,
  gecti: sorunlar.length === 0,
  neden: sorunlar.join("; "),
});

const gunMs = 24 * 60 * 60 * 1000;
const yeniMi = (zaman: string | undefined, an: Date, ms: number): boolean =>
  zaman !== undefined && an.getTime() - new Date(zaman).getTime() <= ms;

// Ölçümü kutudan gelen maddeler: kutu ölçemediyse hepsi aynı nedenle kırmızıdır.
const olcumMaddeleri = (girdi: AcilisGirdisi): AcilisMaddesi[] => {
  const { olcum } = girdi;
  const adlar = {
    "magaza-bilgileri": "mağaza ve satıcı bilgilerinin zorunlu alanları dolu",
    "yasal-metinler": "yasal metinler yayınlanmış bir sürümde, eksik bilgisiz",
    "iade-suresi": "iade talebi süresi cayma süresinden kısa değil",
    "alt-kisim": "alt kısımda yasal metinlerin bağlantıları var",
    "odeme-ve-kargo": "kullanılabilir ödeme yöntemi var, kargo ayarları panelden girildi",
    "ornek-urun": "örnek ürün kalmadı",
    "sahip-hesabi": "mağaza sahibinin hesabı davetle açıldı, iki aşamalı girişi kurulu",
    "altyapi-hesabi": "altyapıya ait açık tam yetkili hesap yalnız tek destek hesabı",
  } as const;
  if ("hata" in olcum) {
    return Object.entries(adlar).map(([kod, ad]) => madde(kod, ad, [`ölçülemedi: ${olcum.hata}`]));
  }
  const yasal = olcum.yasalMetinler.flatMap((metin) => {
    if (!metin.surumVar) return [`${metin.kod} hiç yayınlanmamış`];
    if (metin.sablonYok) return [`${metin.kod} için şablon yok`];
    return (metin.eksikler ?? []).length > 0
      ? [`${metin.kod} eksik: ${(metin.eksikler ?? []).join(", ")}`]
      : [];
  });
  const eksikAdresler = altKisimYasalMetinleri
    .map(yasalAdresi)
    .filter((adres) => !olcum.altKisimAdresleri.includes(adres));
  const sahipler = olcum.magazaSahipleri;
  return [
    madde(
      "magaza-bilgileri",
      adlar["magaza-bilgileri"],
      olcum.eksikBilgiler.length === 0 ? [] : [`eksik: ${olcum.eksikBilgiler.join(", ")}`],
    ),
    madde("yasal-metinler", adlar["yasal-metinler"], yasal),
    madde(
      "iade-suresi",
      adlar["iade-suresi"],
      olcum.caymaSuresiGun === null
        ? ["satış ülkesinin cayma süresi bilinmiyor"]
        : olcum.iadeTalebiSuresi < olcum.caymaSuresiGun
          ? [
              `iade talebi süresi ${olcum.iadeTalebiSuresi} gün, en az ${olcum.caymaSuresiGun} gün olmalı`,
            ]
          : [],
    ),
    madde(
      "alt-kisim",
      adlar["alt-kisim"],
      eksikAdresler.length === 0 ? [] : [`bağlantısı yok: ${eksikAdresler.join(", ")}`],
    ),
    madde("odeme-ve-kargo", adlar["odeme-ve-kargo"], [
      ...(olcum.kullanilabilirYontemSayisi === 0 ? ["kullanılabilir ödeme yöntemi yok"] : []),
      ...(["kargoUcreti", "kargoyaVermeSuresi"] as const)
        .filter((ayar) => !olcum.girilenKargoAyarlari.includes(ayar))
        .map((ayar) => `${ayar} panelden girilmedi`),
    ]),
    madde(
      "ornek-urun",
      adlar["ornek-urun"],
      olcum.ornekUrunSayisi === 0 ? [] : [`${olcum.ornekUrunSayisi} örnek ürün var`],
    ),
    madde(
      "sahip-hesabi",
      adlar["sahip-hesabi"],
      sahipler.some((sahip) => sahip.davetle && sahip.ikiAsama)
        ? []
        : sahipler.some((sahip) => sahip.davetle)
          ? ["davetle açılan mağaza sahibinin iki aşamalı girişi kurulu değil"]
          : ["davetle açılmış mağaza sahibi hesabı yok"],
    ),
    madde("altyapi-hesabi", adlar["altyapi-hesabi"], altyapiHesabiSorunlari(sahipler)),
  ];
};

// Kart 0461 (karar 0261): kullanılmayan tam yetkili altyapı hesabı açık kalmaz. Davetle gelmeyen ve destek hesabı
// olmayan açık tam yetkili hesap altyapıya aittir (sunucu aracının açtığı, panel denemesinin geçici hesabı). Açılış
// yolunu bilmeyen eski çekirdekte davetle gelmemiş her hesap altyapıya ait sayılır. Destek hesabı en çok bir tanedir.
export const altyapiHesabiSorunlari = (
  sahipler: readonly { davetle: boolean; acilisYolu?: string }[],
): string[] => {
  const altyapi = sahipler.filter((sahip) =>
    sahip.acilisYolu === undefined ? !sahip.davetle : sahip.acilisYolu === "sunucu",
  ).length;
  const destek = sahipler.filter((sahip) => sahip.acilisYolu === "destek").length;
  return [
    ...(altyapi === 0
      ? []
      : [`${altyapi} altyapı hesabı açık (pnpm sunucu-yonetici-kapat ile kapatılır)`]),
    ...(destek > 1 ? [`${destek} destek hesabı açık, en çok bir olmalı`] : []),
  ];
};

// Yalnız denemeye ayrılmış alan adları (RFC 2606, RFC 6761): bunlara e-posta hiç gitmez.
const denemeAlanAdiMi = (alan: string): boolean =>
  /(^|\.)example\.(com|net|org)$/i.test(alan) ||
  /\.(test|example|invalid|localhost|local)$/i.test(alan);

export const alicilariOnaylaKomutu = (klasor: string): string =>
  `pnpm acilis-kontrolu ${klasor} --alicilari-onayla`;

// Kart 0383: yasal metinlerde çekirdeğin şablonunun yeni sürümü. Metnin son sürümü şablondan alınmışsa kırmızı (panelde
// metnin ekranından yeni şablon alınır); mağaza sahibi kendisi yazdıysa madde geçer, uyarı yazılır (kullanıcı kararı,
// 2026-12-03): kendi metni onun sorumluluğudur.
const yasalSablonMaddesi = (olcum: AcilisGirdisi["olcum"]): AcilisMaddesi => {
  const ad = "yasal metinler çekirdeğin güncel şablonunda";
  if ("hata" in olcum) return madde("yasal-sablon", ad, [`ölçülemedi: ${olcum.hata}`]);
  if (olcum.yasalMetinler.some((m) => m.sablonunYeniSurumuVar === undefined)) {
    return madde("yasal-sablon", ad, [
      "ölçülemedi: sitenin çekirdeği bu ölçümü yapmıyor (0.91.0'dan eski)",
    ]);
  }
  const yeni = olcum.yasalMetinler.filter((m) => m.sablonunYeniSurumuVar === true);
  const sablondan = yeni.filter((m) => m.sonKaynak === "sablon").map((m) => m.kod);
  const magazanin = yeni.filter((m) => m.sonKaynak !== "sablon").map((m) => m.kod);
  return {
    ...madde(
      "yasal-sablon",
      ad,
      sablondan.length === 0
        ? []
        : [
            `şablonun yeni sürümü var: ${sablondan.join(", ")} (panelde Yasal metinler › metin › şablonun yeni sürümünü al)`,
          ],
    ),
    ...(magazanin.length === 0
      ? {}
      : {
          uyari: `mağaza sahibinin kendi yazdığı metinde şablonun yeni sürümü var: ${magazanin.join(", ")} (mağaza sahibine söyleyin)`,
        }),
  };
};

// Kart 0383: yönetici bildirimlerinin gerçek alıcıları. E-posta almayan ya da denemeye ayrılmış alan adı kırmızı;
// gerisi kısaltılmış listeyle altyapı sahibinin onayına gösterilir, onaylanan listenin özeti kimlikte durur (liste
// değişince yeniden sorulur; kullanıcı kararı, 2026-12-03). Hizmetin geri dönen adres bilgisi alınamıyor: sitelerin
// anahtarı yalnız gönderme yetkilidir, gönderim SMTP ile ve hizmetin ileti kimliği saklanmaz.
const alicilarMaddesi = (girdi: AcilisGirdisi, klasor: string): AcilisMaddesi => {
  const ad = "yönetici bildirimlerinin alıcıları e-posta alıyor ve onaylandı";
  const { olcum } = girdi;
  if ("hata" in olcum) return madde("bildirim-alicilari", ad, [`ölçülemedi: ${olcum.hata}`]);
  if (olcum.bildirimAlicilari === undefined) {
    return madde("bildirim-alicilari", ad, [
      "ölçülemedi: sitenin çekirdeği bu ölçümü yapmıyor (0.91.0'dan eski)",
    ]);
  }
  if (olcum.bildirimAlicilari.length === 0) {
    return madde("bildirim-alicilari", ad, [
      "alıcı yok (ayarda adres yok, tam yetkili yönetici yok)",
    ]);
  }
  const posta = alicilarinSorunlari(girdi);
  if (posta.length > 0) return madde("bildirim-alicilari", ad, posta);
  const liste = olcum.bildirimAlicilari.map((a) => a.kisaltilmis).join(", ");
  return madde(
    "bildirim-alicilari",
    ad,
    girdi.site.bildirimAlicilariOnayi === olcum.bildirimAlicilariOzeti
      ? []
      : [
          `${girdi.site.bildirimAlicilariOnayi === undefined ? "onaylanmadı" : "onaydan sonra değişti"}: ${liste}; doğruysa ${alicilariOnaylaKomutu(klasor)}`,
        ],
  );
};

// Onaydan önce de ölçülen alan adı sorunları (onay bunlar varken yazılmaz).
export const alicilarinSorunlari = (girdi: AcilisGirdisi): string[] => {
  const { olcum } = girdi;
  if ("hata" in olcum || olcum.bildirimAlicilari === undefined) return ["alıcılar ölçülemedi"];
  return olcum.bildirimAlicilari.flatMap(({ kisaltilmis, alanAdi }) => {
    if (denemeAlanAdiMi(alanAdi)) return [`${kisaltilmis}: denemeye ayrılmış alan adı`];
    const alir = girdi.alanAdlariPostaAlir[alanAdi];
    if (alir === false) return [`${kisaltilmis}: alan adı e-posta almıyor (MX kaydı yok)`];
    if (alir !== true) return [`${kisaltilmis}: alan adının e-posta kaydı ölçülemedi`];
    return [];
  });
};

export const acilisMaddeleri = (
  girdi: AcilisGirdisi,
  klasor = "<site klasörü>",
): AcilisMaddesi[] => {
  const { an, site, olcum, yedek } = girdi;
  const gercek = site.tur === "gercek" ? [] : ["yalnız gerçek mağaza satışa açılır"];
  const sonEposta = "hata" in olcum ? undefined : (olcum.sonGonderilenEposta ?? undefined);
  const eposta = [
    ...(site.epostaGonderenAdresi ? [] : ["gönderen e-posta adresi yok"]),
    ...(site.epostaHizmeti ? [] : ["e-posta hizmeti bağlı değil (epostaHizmeti ayarı yok)"]),
    ...("hata" in olcum
      ? [`ölçülemedi: ${olcum.hata}`]
      : yeniMi(sonEposta, an, acilisSinirlari.gonderilenEpostaGun * gunMs)
        ? []
        : [
            `son ${acilisSinirlari.gonderilenEpostaGun} günde gönderilmiş e-posta yok (panelin E-postalar ekranından deneme e-postası gönderin)`,
          ]),
    ...(girdi.epostaKayitlari === null
      ? // Gönderen adresi yoksa alan adı da yoktur: neden yukarıda yazıldı.
        site.epostaGonderenAdresi
        ? ["gönderen alan adının kayıtları ölçülemedi"]
        : []
      : [
          ...(girdi.epostaKayitlari.spf ? [] : ["SPF kaydı yok"]),
          ...(girdi.epostaKayitlari.dmarc ? [] : ["DMARC kaydı yok"]),
          ...(girdi.epostaKayitlari.dkim === null
            ? ["DKIM seçicisi bilinmiyor (sitenin e-posta hizmeti yok)"]
            : girdi.epostaKayitlari.dkim
              ? []
              : ["DKIM kaydı yok"]),
        ]),
  ];
  const yedekSorunlari = [
    ...yedek.sorunlar,
    ...(yedek.sonGece?.sonuc === "basarili" &&
    yeniMi(yedek.sonGece.zaman, an, acilisSinirlari.geceYedegiMs)
      ? []
      : ["son gece yedeği başarılı ve 26 saatten yeni değil"]),
    ...(yedek.sonProva?.sonuc === "basarili" &&
    yeniMi(yedek.sonProva.zaman, an, acilisSinirlari.provaGun * gunMs)
      ? []
      : [`son ${acilisSinirlari.provaGun} günde başarılı geri yükleme provası yok`]),
    ...(yedek.sonIkinci?.sonuc === "basarili" &&
    yeniMi(yedek.sonIkinci.zaman, an, acilisSinirlari.geceYedegiMs)
      ? []
      : ["ikinci firmadaki kopya başarılı ve 26 saatten yeni değil"]),
  ];
  return [
    madde("site-turu", "site gerçek mağaza", gercek),
    ...olcumMaddeleri(girdi),
    yasalSablonMaddesi(girdi.olcum),
    alicilarMaddesi(girdi, klasor),
    madde(
      "eposta",
      "gerçek e-posta göndericisi bağlı, alan adı kayıtları yerinde, deneme e-postası gitti",
      eposta,
    ),
    madde("yedek", "gece yedeği, geri yükleme provası ve ikinci kopya yerinde", yedekSorunlari),
    madde(
      "asil-adres",
      "asıl adres şifreli açılıyor, deneme adresi yönleniyor",
      site.asilAdres === undefined
        ? ["asıl adres yok (kimlikte canlı adres)"]
        : girdi.adresSorunlari,
    ),
    // Satıcısız mağaza arama motorlarına kapalı kalır: uydurma satıcı bilgileri dizine girmesin (karar 0227).
    site.saticisiz
      ? madde(
          "arama-motoru",
          "satıcısız mağaza arama motorlarına kapalı",
          site.aramaMotorlarinaAcik ? ["aramaMotorlarinaAcik ayarı açık"] : [],
        )
      : madde("arama-motoru", "arama motorlarına açık, site haritası erişilebilir", [
          ...(site.aramaMotorlarinaAcik ? [] : ["aramaMotorlarinaAcik ayarı kapalı"]),
          ...(girdi.siteHaritasi.durum === 200 && girdi.siteHaritasi.xml
            ? []
            : [`site haritası açılmıyor (${girdi.siteHaritasi.durum ?? "bağlanılamadı"})`]),
        ]),
    site.saticisiz
      ? uygulanmayan("beyanlar", "yurt dışı aktarım belgeleri ve hukukçu onayı tamam")
      : madde("beyanlar", "yurt dışı aktarım belgeleri ve hukukçu onayı tamam", [
          ...(site.teslimDurumu.yurtDisiAktarimBelgeleri === "tamam"
            ? []
            : ["yurt dışı aktarım belgeleri tamam değil"]),
          ...(site.teslimDurumu.hukukcuOnayi === "tamam" ? [] : ["hukukçu onayı tamam değil"]),
        ]),
  ];
};
