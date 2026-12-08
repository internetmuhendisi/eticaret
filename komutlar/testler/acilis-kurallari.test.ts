// Açılış kontrolünün kuralları (kart 0374, karar 0224): tamam olan mağaza her maddede yeşil, her bozuk örnek
// yalnız kendi maddesini kırmızı yapar.
import { describe, expect, it } from "vitest";
import { yasalMetinKodlari } from "../../cekirdek/kayitlar/yasal-metinler.ts";
import { type AcilisOlcumu, bildirimAlicilariOzeti } from "../../cekirdek/moduller/acilis/olcum.ts";
import { yasalAdresi } from "../../cekirdek/vitrin/adresler.ts";
import {
  type AcilisGirdisi,
  acilisMaddeleri,
  acilisSinirlari,
  altKisimYasalMetinleri,
} from "../acilis-kurallari.mts";

const an = new Date("2026-12-01T12:00:00Z");
const once = (ms: number) => new Date(an.getTime() - ms).toISOString();
const gun = 24 * 60 * 60 * 1000;

const olcum: AcilisOlcumu = {
  eksikBilgiler: [],
  yasalMetinler: yasalMetinKodlari.map((kod) => ({
    kod,
    surumVar: true,
    sablonYok: false,
    eksikler: [],
    sonKaynak: "sablon",
    sablonunYeniSurumuVar: false,
  })),
  iadeTalebiSuresi: 14,
  caymaSuresiGun: 14,
  altKisimAdresleri: altKisimYasalMetinleri.map(yasalAdresi),
  kullanilabilirYontemSayisi: 1,
  girilenKargoAyarlari: ["kargoUcreti", "kargoyaVermeSuresi"],
  sonGonderilenEposta: once(gun),
  ornekUrunSayisi: 0,
  bildirimAlicilari: [
    { kisaltilmis: "d***@posta.ornek.net", alanAdi: "posta.ornek.net" },
    { kisaltilmis: "s***@magaza.com.tr", alanAdi: "magaza.com.tr" },
  ],
  bildirimAlicilariOzeti: bildirimAlicilariOzeti(["deniz@posta.ornek.net", "Satis@magaza.com.tr"]),
  magazaSahipleri: [
    { davetle: true, ikiAsama: true, acilisYolu: "davet" },
    { davetle: false, ikiAsama: false, acilisYolu: "destek" },
  ],
};

const tamam: AcilisGirdisi = {
  an,
  site: {
    tur: "gercek",
    saticisiz: false,
    teslimDurumu: { yurtDisiAktarimBelgeleri: "tamam", hukukcuOnayi: "tamam" },
    aramaMotorlarinaAcik: true,
    epostaGonderenAdresi: "bildirim@magaza.test",
    epostaHizmeti: "resend",
    asilAdres: "https://magaza.test",
    bildirimAlicilariOnayi: bildirimAlicilariOzeti([
      "satis@magaza.com.tr",
      "deniz@posta.ornek.net",
    ]),
  },
  olcum,
  yedek: {
    sorunlar: [],
    sonGece: { zaman: once(gun / 2), sonuc: "basarili" },
    sonProva: { zaman: once(3 * gun), sonuc: "basarili" },
    sonIkinci: { zaman: once(gun / 2), sonuc: "basarili" },
  },
  adresSorunlari: [],
  siteHaritasi: { durum: 200, xml: true },
  epostaKayitlari: { spf: true, dmarc: true, dkim: true },
  alanAdlariPostaAlir: { "posta.ornek.net": true, "magaza.com.tr": true },
};

// Kart 0383: bir metnin son sürümünde şablonun yeni sürümü (kaynağıyla).
const yeniSablonlu = (kaynak: string): AcilisGirdisi =>
  olcumle({
    yasalMetinler: olcum.yasalMetinler.map((m) =>
      m.kod === "kvkk-aydinlatma" ? { ...m, sonKaynak: kaynak, sablonunYeniSurumuVar: true } : m,
    ),
  });

const kirmizilar = (girdi: AcilisGirdisi) =>
  acilisMaddeleri(girdi)
    .filter((m) => !m.gecti)
    .map((m) => m.kod);
const olcumle = (degisiklik: Partial<AcilisOlcumu>): AcilisGirdisi => ({
  ...tamam,
  olcum: { ...olcum, ...degisiklik },
});

describe("açılış kuralları", () => {
  it("alt kısımda ticari ileti dışındaki bütün yasal metinler istenir (karar 0220)", () => {
    expect(altKisimYasalMetinleri).not.toContain("ticari-ileti");
    expect([...altKisimYasalMetinleri, "ticari-ileti"].toSorted()).toEqual(
      [...yasalMetinKodlari].toSorted(),
    );
  });

  it("tamam olan mağaza her maddede yeşil, her madde bir kez", () => {
    const maddeler = acilisMaddeleri(tamam);
    expect(maddeler.filter((m) => !m.gecti)).toEqual([]);
    expect(new Set(maddeler.map((m) => m.kod)).size).toBe(maddeler.length);
    expect(maddeler.length).toBe(16);
  });

  // Her bozuk örnek: [beklenen kırmızı madde, girdi, nedende geçen yazı].
  const bozuklar: [string, AcilisGirdisi, RegExp][] = [
    ["site-turu", { ...tamam, site: { ...tamam.site, tur: "demo" } }, /gerçek mağaza/],
    ["magaza-bilgileri", olcumle({ eksikBilgiler: ["vergiNumarasi"] }), /vergiNumarasi/],
    [
      "yasal-metinler",
      olcumle({
        yasalMetinler: olcum.yasalMetinler.map((m, i) =>
          i === 0 ? { ...m, surumVar: false, sablonYok: null, eksikler: null } : m,
        ),
      }),
      /hiç yayınlanmamış/,
    ],
    [
      "yasal-metinler",
      olcumle({
        yasalMetinler: olcum.yasalMetinler.map((m, i) => (i === 1 ? { ...m, sablonYok: true } : m)),
      }),
      /şablon yok/,
    ],
    [
      "yasal-metinler",
      olcumle({
        yasalMetinler: olcum.yasalMetinler.map((m, i) =>
          i === 2 ? { ...m, eksikler: ["telefon"] } : m,
        ),
      }),
      /telefon/,
    ],
    ["iade-suresi", olcumle({ iadeTalebiSuresi: 13 }), /13 gün, en az 14/],
    ["iade-suresi", olcumle({ caymaSuresiGun: null }), /bilinmiyor/],
    [
      "alt-kisim",
      olcumle({ altKisimAdresleri: olcum.altKisimAdresleri.slice(1) }),
      new RegExp(yasalAdresi(altKisimYasalMetinleri[0] ?? "mesafeli-satis")),
    ],
    ["odeme-ve-kargo", olcumle({ kullanilabilirYontemSayisi: 0 }), /ödeme yöntemi yok/],
    ["odeme-ve-kargo", olcumle({ girilenKargoAyarlari: ["kargoUcreti"] }), /kargoyaVermeSuresi/],
    ["ornek-urun", olcumle({ ornekUrunSayisi: 2 }), /2 örnek ürün/],
    [
      "sahip-hesabi",
      olcumle({ magazaSahipleri: [{ davetle: false, ikiAsama: true, acilisYolu: "destek" }] }),
      /davetle açılmış mağaza sahibi hesabı yok/,
    ],
    [
      "sahip-hesabi",
      olcumle({ magazaSahipleri: [{ davetle: true, ikiAsama: false }] }),
      /iki aşamalı/,
    ],
    // Kart 0461: sunucunun açtığı hesap açık kalmaz, destek hesabı tektir; açılış yolunu bilmeyen eski çekirdekte
    // davetle gelmemiş hesap altyapıya aittir.
    [
      "altyapi-hesabi",
      olcumle({
        magazaSahipleri: [
          ...olcum.magazaSahipleri,
          { davetle: false, ikiAsama: true, acilisYolu: "sunucu" },
        ],
      }),
      /1 altyapı hesabı açık/,
    ],
    [
      "altyapi-hesabi",
      olcumle({
        magazaSahipleri: [
          ...olcum.magazaSahipleri,
          { davetle: false, ikiAsama: false, acilisYolu: "destek" },
        ],
      }),
      /2 destek hesabı açık/,
    ],
    [
      "altyapi-hesabi",
      olcumle({
        magazaSahipleri: [
          { davetle: true, ikiAsama: true },
          { davetle: false, ikiAsama: false },
        ],
      }),
      /1 altyapı hesabı açık/,
    ],
    ["eposta", { ...tamam, site: { ...tamam.site, epostaGonderenAdresi: undefined } }, /gönderen/],
    // Kart 0060: hizmeti olmayan mağazanın e-postası gitmez.
    [
      "eposta",
      { ...tamam, site: { ...tamam.site, epostaHizmeti: undefined } },
      /hizmeti bağlı değil/,
    ],
    [
      "eposta",
      olcumle({ sonGonderilenEposta: once((acilisSinirlari.gonderilenEpostaGun + 1) * gun) }),
      /gönderilmiş e-posta yok/,
    ],
    ["eposta", olcumle({ sonGonderilenEposta: null }), /gönderilmiş e-posta yok/],
    ["eposta", { ...tamam, epostaKayitlari: { spf: false, dmarc: true, dkim: true } }, /SPF/],
    ["eposta", { ...tamam, epostaKayitlari: { spf: true, dmarc: false, dkim: true } }, /DMARC/],
    [
      "eposta",
      { ...tamam, epostaKayitlari: { spf: true, dmarc: true, dkim: false } },
      /DKIM kaydı/,
    ],
    ["eposta", { ...tamam, epostaKayitlari: { spf: true, dmarc: true, dkim: null } }, /seçicisi/],
    ["eposta", { ...tamam, epostaKayitlari: null }, /ölçülemedi/],
    ["yedek", { ...tamam, yedek: { ...tamam.yedek, sorunlar: ["depo görünmüyor"] } }, /depo/],
    [
      "yedek",
      {
        ...tamam,
        yedek: { ...tamam.yedek, sonGece: { zaman: once(27 * 60 * 60 * 1000), sonuc: "basarili" } },
      },
      /gece yedeği/,
    ],
    [
      "yedek",
      {
        ...tamam,
        yedek: { ...tamam.yedek, sonGece: { zaman: once(gun / 2), sonuc: "basarisiz" } },
      },
      /gece yedeği/,
    ],
    ["yedek", { ...tamam, yedek: { ...tamam.yedek, sonGece: undefined } }, /gece yedeği/],
    [
      "yedek",
      {
        ...tamam,
        yedek: { ...tamam.yedek, sonProva: { zaman: once(31 * gun), sonuc: "basarili" } },
      },
      /provası/,
    ],
    [
      "yedek",
      { ...tamam, yedek: { ...tamam.yedek, sonProva: { zaman: once(gun), sonuc: "basarisiz" } } },
      /provası/,
    ],
    ["yedek", { ...tamam, yedek: { ...tamam.yedek, sonIkinci: undefined } }, /ikinci firmadaki/],
    // Kart 0380: başarısız ve 26 saatten eski ikinci kopya da kırmızıdır.
    [
      "yedek",
      {
        ...tamam,
        yedek: { ...tamam.yedek, sonIkinci: { zaman: once(gun / 2), sonuc: "basarisiz" } },
      },
      /ikinci firmadaki/,
    ],
    [
      "yedek",
      {
        ...tamam,
        yedek: {
          ...tamam.yedek,
          sonIkinci: { zaman: once(27 * 60 * 60 * 1000), sonuc: "basarili" },
        },
      },
      /ikinci firmadaki/,
    ],
    ["asil-adres", { ...tamam, site: { ...tamam.site, asilAdres: undefined } }, /asıl adres yok/],
    ["asil-adres", { ...tamam, adresSorunlari: ["sertifika 3 gün"] }, /sertifika/],
    ["arama-motoru", { ...tamam, site: { ...tamam.site, aramaMotorlarinaAcik: false } }, /kapalı/],
    ["arama-motoru", { ...tamam, siteHaritasi: { durum: 404, xml: false } }, /404/],
    ["arama-motoru", { ...tamam, siteHaritasi: { durum: 200, xml: false } }, /site haritası/],
    ["arama-motoru", { ...tamam, siteHaritasi: { durum: null, xml: false } }, /bağlanılamadı/],
    [
      "beyanlar",
      {
        ...tamam,
        site: {
          ...tamam.site,
          teslimDurumu: { ...tamam.site.teslimDurumu, yurtDisiAktarimBelgeleri: "bekliyor" },
        },
      },
      /aktarım/,
    ],
    [
      "beyanlar",
      {
        ...tamam,
        site: {
          ...tamam.site,
          teslimDurumu: { ...tamam.site.teslimDurumu, hukukcuOnayi: "gerekmez" },
        },
      },
      /hukukçu/,
    ],
    // Kart 0383: şablondan alınmış metinde şablonun yeni sürümü.
    ["yasal-sablon", yeniSablonlu("sablon"), /şablonun yeni sürümü var: kvkk-aydinlatma/],
    // Kart 0383: alıcı onaylanmamış, onaydan sonra değişmiş, e-posta almayan, ölçülemeyen ve denemeye ayrılmış alan adı,
    // alıcı yok.
    [
      "bildirim-alicilari",
      { ...tamam, site: { ...tamam.site, bildirimAlicilariOnayi: undefined } },
      /onaylanmadı: d\*\*\*@posta\.ornek\.net, s\*\*\*@magaza\.com\.tr; doğruysa pnpm acilis-kontrolu .* --alicilari-onayla/,
    ],
    [
      "bildirim-alicilari",
      olcumle({ bildirimAlicilariOzeti: bildirimAlicilariOzeti(["deniz@posta.ornek.net"]) }),
      /onaydan sonra değişti/,
    ],
    [
      "bildirim-alicilari",
      { ...tamam, alanAdlariPostaAlir: { ...tamam.alanAdlariPostaAlir, "magaza.com.tr": false } },
      /s\*\*\*@magaza\.com\.tr: alan adı e-posta almıyor/,
    ],
    [
      "bildirim-alicilari",
      { ...tamam, alanAdlariPostaAlir: { "posta.ornek.net": true } },
      /magaza\.com\.tr: alan adının e-posta kaydı ölçülemedi/,
    ],
    [
      "bildirim-alicilari",
      {
        ...olcumle({
          bildirimAlicilari: [
            { kisaltilmis: "s***@magaza.example.com", alanAdi: "magaza.example.com" },
          ],
        }),
        alanAdlariPostaAlir: { "magaza.example.com": true },
      },
      /denemeye ayrılmış alan adı/,
    ],
    ["bildirim-alicilari", olcumle({ bildirimAlicilari: [] }), /alıcı yok/],
  ];
  it.each(bozuklar.map(([kod, girdi, neden], sira) => ({ sira, kod, girdi, neden })))(
    "bozuk örnek $sira yalnız $kod maddesini kırmızı yapar",
    ({ kod, girdi, neden }) => {
      expect(kirmizilar(girdi)).toEqual([kod]);
      expect(acilisMaddeleri(girdi).find((m) => m.kod === kod)?.neden).toMatch(neden);
    },
  );

  it("mağaza sahibinin kendi yazdığı metinde şablonun yeni sürümü uyarıdır, madde geçer (kart 0383)", () => {
    const girdi = yeniSablonlu("magaza");
    expect(kirmizilar(girdi)).toEqual([]);
    const madde = acilisMaddeleri(girdi).find((m) => m.kod === "yasal-sablon");
    expect(madde?.uyari).toMatch(/kendi yazdığı metinde .*kvkk-aydinlatma/);
    expect(acilisMaddeleri(tamam).some((m) => m.uyari !== undefined)).toBe(false);
  });

  it("alıcıların onayı sıradan ve harf büyüklüğünden bağımsızdır (kart 0383)", () => {
    expect(bildirimAlicilariOzeti(["B@x.com", "a@y.com", "b@x.com"])).toBe(
      bildirimAlicilariOzeti(["a@y.com", "b@x.com"]),
    );
  });

  it("eski çekirdek iki yeni maddeyi ölçemez, nedeniyle kırmızı (kart 0383)", () => {
    const { bildirimAlicilari: _a, bildirimAlicilariOzeti: _o, ...eski } = olcum;
    const girdi = {
      ...tamam,
      olcum: {
        ...eski,
        yasalMetinler: olcum.yasalMetinler.map(
          ({ sonKaynak: _k, sablonunYeniSurumuVar: _y, ...m }) => m,
        ),
      } as unknown as AcilisOlcumu,
    };
    expect(kirmizilar(girdi)).toEqual(["yasal-sablon", "bildirim-alicilari"]);
    expect(acilisMaddeleri(girdi).find((m) => m.kod === "bildirim-alicilari")?.neden).toMatch(
      /0\.91\.0'dan eski/,
    );
  });

  it("gönderen adresi yokken alan adının kayıtları ayrıca söylenmez", () => {
    const girdi = {
      ...tamam,
      site: { ...tamam.site, epostaGonderenAdresi: undefined },
      epostaKayitlari: null,
    };
    expect(acilisMaddeleri(girdi).find((m) => m.kod === "eposta")?.neden).toBe(
      "gönderen e-posta adresi yok",
    );
  });

  it("sınırda: 26 saatlik gece yedeği ve 30 günlük prova ile deneme e-postası geçer", () => {
    const sinirda: AcilisGirdisi = {
      ...olcumle({ sonGonderilenEposta: once(acilisSinirlari.gonderilenEpostaGun * gun) }),
      yedek: {
        ...tamam.yedek,
        sonGece: { zaman: once(acilisSinirlari.geceYedegiMs), sonuc: "basarili" },
        sonProva: { zaman: once(acilisSinirlari.provaGun * gun), sonuc: "basarili" },
        sonIkinci: { zaman: once(acilisSinirlari.geceYedegiMs), sonuc: "basarili" },
      },
    };
    expect(kirmizilar(sinirda)).toEqual([]);
  });

  it("kutu ölçemeyince kutunun sekiz maddesi ve e-posta nedeniyle kırmızı", () => {
    const girdi = { ...tamam, olcum: { hata: "site açılışını bitirmemiş" } };
    expect(kirmizilar(girdi)).toEqual([
      "magaza-bilgileri",
      "yasal-metinler",
      "iade-suresi",
      "alt-kisim",
      "odeme-ve-kargo",
      "ornek-urun",
      "sahip-hesabi",
      "altyapi-hesabi",
      "yasal-sablon",
      "bildirim-alicilari",
      "eposta",
    ]);
    expect(acilisMaddeleri(girdi).find((m) => m.kod === "yasal-metinler")?.neden).toMatch(
      /ölçülemedi: site açılışını bitirmemiş/,
    );
  });
  // Karar 0227: satıcısız mağazada beyanlar uygulanmaz, arama motorlarına kapalılık ölçülür, öteki maddeler aynen.
  const saticisizSite: AcilisGirdisi = {
    ...tamam,
    site: {
      ...tamam.site,
      saticisiz: true,
      aramaMotorlarinaAcik: false,
      teslimDurumu: { yurtDisiAktarimBelgeleri: "bekliyor", hukukcuOnayi: "gerekmez" },
    },
    siteHaritasi: { durum: 404, xml: false },
  };

  it("satıcısız mağazada beyanlar uygulanmaz, arama motorlarına kapalı site geçer", () => {
    expect(kirmizilar(saticisizSite)).toEqual([]);
    const uygulanmayanlar = acilisMaddeleri(saticisizSite).filter(
      (m) => m.uygulanmaz !== undefined,
    );
    expect(uygulanmayanlar.map((m) => m.kod)).toEqual(["beyanlar"]);
    expect(uygulanmayanlar[0]?.uygulanmaz).toMatch(/satıcısız mağaza/);
  });

  it("satıcısız mağaza arama motorlarına açıksa kırmızı", () => {
    const girdi = { ...saticisizSite, site: { ...saticisizSite.site, aramaMotorlarinaAcik: true } };
    expect(kirmizilar(girdi)).toEqual(["arama-motoru"]);
    expect(acilisMaddeleri(girdi).find((m) => m.kod === "arama-motoru")?.neden).toMatch(/açık/);
  });

  it("satıcısız mağaza işareti öteki maddeleri değiştirmez", () => {
    const girdi: AcilisGirdisi = {
      ...olcumle({ ornekUrunSayisi: 3, kullanilabilirYontemSayisi: 0 }),
      site: { ...saticisizSite.site, asilAdres: undefined },
      yedek: { ...tamam.yedek, sonIkinci: undefined },
    };
    expect(kirmizilar(girdi)).toEqual(["odeme-ve-kargo", "ornek-urun", "yedek", "asil-adres"]);
  });

  it("satıcısız mağaza değilken uygulanmayan madde yoktur", () => {
    expect(acilisMaddeleri(tamam).some((m) => m.uygulanmaz !== undefined)).toBe(false);
  });
});
