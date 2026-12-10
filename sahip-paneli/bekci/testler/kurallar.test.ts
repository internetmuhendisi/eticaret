// Bekçilerin ölçüm çözümü, karar kuralları ve değerlendirmesi (kart 0400, karar 0241). Saf işlevler: sunucuya,
// siteye ve veritabanına gitmez.
import { describe, expect, it } from "vitest";
import type { SiteDurumu } from "../../../cekirdek/moduller/site-durumu/sema";
import type { YedekKaydi } from "../../sunucu-kayitlari";
import { aramaAdresleri, degerlendir, sahipYeri, siradaMi, siteGirdisi } from "../calistir";
import type { HataSayimKaydi } from "../hata-sayimlari";
import { bekciAyari, kontroller, sunucuYeri } from "../kontroller";
import {
  aramaMotoruKarari,
  bekcilerKarari,
  bellekKarari,
  diskKarari,
  epostaKarari,
  hataArtisiKarari,
  hataliIslerKarari,
  islemciKarari,
  kutularKarari,
  kuyrukKarari,
  provaKarari,
  type SiteGirdisi,
  type SunucuGirdisi,
  sertifikaKarari,
  siteAcikKarari,
  tarifKarari,
  yedekKarari,
  zamanlayicilarKarari,
} from "../kurallar";
import { olcumleriCoz } from "../olcumler";
import { beklenenKutular, kutuHatalari, tanimsizAglar } from "../sunucu-kurallari";

const simdi = new Date("2026-12-03T10:00:00Z");
const anSaniye = Math.floor(simdi.getTime() / 1000);

const durumCevabi = (isler: Partial<SiteDurumu["isler"]> = {}): SiteDurumu =>
  ({
    bicim: 1,
    an: simdi.toISOString(),
    cekirdek: { surum: "0.89.0", iz: "v1:x" },
    eklentiler: [],
    satis: { satista: false, siparisAliyor: true },
    isler: {
      hatali: { toplam: 0, turler: {} },
      bekleyen: { toplam: 0, enEskiSaniye: null },
      ...isler,
    },
    siparisler: {
      paraBirimi: "TRY",
      bugun: { ciro: 0, siparis: 0 },
      yediGun: { ciro: 0, siparis: 0 },
      odemeBekleyen: 0,
      bakilacak: 0,
      iade: 0,
    },
    acilis: null,
  }) as SiteDurumu;

const saglikGovdesi = (surum = "0.89.0") =>
  JSON.stringify({ basarili: true, veri: { cekirdekSurumu: surum, veritabani: "ayakta" } });

const site = (ek: Partial<SiteGirdisi> = {}): SiteGirdisi => ({
  ortam: "deneme",
  kodAdi: "ornek",
  etkinSurum: "0.89.0",
  gercekMagaza: false,
  asilAdresVar: false,
  durum: { sonuc: "tamam", ayrinti: null, cevap: durumCevabi() },
  saglik: { durum: 200, govde: saglikGovdesi() },
  sertifikalar: [{ adres: "ornek.deneme.x", bitis: "2027-02-01T00:00:00Z" }],
  eposta: { hizmet: true, gonderen: true },
  ...ek,
});

describe("ölçümlerin çözümü", () => {
  it("toplayıcının satırlarını okur", () => {
    const o = olcumleriCoz(
      [
        `an ${anSaniye}`,
        "kutu on-kapi running healthy",
        "kutu site-deneme-ornek-3 running -",
        "ag altyapi",
        "disk 42",
        "bellek 8000000 4000000",
        "yuk 0.50 0.40 0.30 4",
        "zamanlayici altyapi-yedek.timer enabled active",
        "sahip 4",
        "bilinmeyen satir",
        "sure 93",
      ].join("\n"),
    );
    expect(o).toEqual({
      an: anSaniye,
      sureMs: 93,
      kutular: [
        { ad: "on-kapi", durum: "running", saglik: "healthy" },
        { ad: "site-deneme-ornek-3", durum: "running", saglik: "-" },
      ],
      aglar: ["altyapi"],
      disk: 42,
      bellek: { toplamKb: 8000000, kullanilabilirKb: 4000000 },
      yuk: { bir: 0.5, bes: 0.4, onBes: 0.3, cekirdek: 4 },
      zamanlayicilar: { "altyapi-yedek.timer": { etkin: "enabled", calisiyor: "active" } },
      sahipEtkin: 4,
      hata: [],
      eksik: [],
    });
  });

  it("hata izleme satırları: proje toplamı ve sorunları; bozuk satır yalnız hata bölümünü eksik yapar (kart 0440)", () => {
    const kimlik = "0b6f7a2e-4c1d-4e8a-9f3b-1a2b3c4d5e6f";
    const o = olcumleriCoz(
      [
        `an ${anSaniye}`,
        "hata deneme ornek 120",
        `hata-sorun deneme ornek ${kimlik} 40`,
        "hata deneme sahip--paneli 3",
      ].join("\n"),
    );
    expect(o.hata).toEqual([
      { ortam: "deneme", proje: "ornek", toplam: 120, sorunlar: [{ kimlik, sayi: 40 }] },
      { ortam: "deneme", proje: "sahip--paneli", toplam: 3, sorunlar: [] },
    ]);
    expect(o.eksik).toEqual([]);
    for (const bozuk of [
      "hata deneme ornek",
      "hata deneme Ornek 3",
      "hata deneme ornek -3",
      `hata-sorun deneme baska ${kimlik} 4`,
      "hata-sorun deneme ornek kimlik-degil 4",
      `hata-sorun deneme ornek ${kimlik}`,
    ]) {
      const b = olcumleriCoz([`an ${anSaniye}`, "hata deneme ornek 1", bozuk].join("\n"));
      expect(b.eksik, bozuk).toEqual(["hata"]);
    }
  });

  it("bozuk satır yalnız kendi bölümünü eksik yapar; toplayıcının eksik satırı ve ansız ölçüm de", () => {
    const o = olcumleriCoz(
      [
        "kutu yarim running",
        "disk 120",
        "bellek 0 0",
        "yuk a b c 4",
        "sahip 0",
        "eksik aglar",
      ].join("\n"),
    );
    expect(o.eksik).toEqual(["aglar", "an", "bellek", "disk", "kutular", "sahip", "yuk"]);
    expect(o.disk).toBeNull();
  });
});

describe("site kuralları", () => {
  it("site açık: her şey yerindeyse tamam", () => {
    expect(siteAcikKarari(site())).toEqual({ sonuc: "tamam", neden: null });
  });

  it("site açık: deneme adresi, durum ucu ve çalışan sürüm ayrı ayrı sorun", () => {
    expect(siteAcikKarari(site({ saglik: { hata: "ECONNREFUSED" } })).neden).toBe(
      "deneme adresi: ECONNREFUSED",
    );
    expect(siteAcikKarari(site({ saglik: { durum: 503, govde: "" } })).neden).toBe(
      "deneme adresi HTTP 503",
    );
    expect(
      siteAcikKarari(site({ saglik: { durum: 200, govde: saglikGovdesi("0.88.0") } })).sonuc,
    ).toBe("sorun");
    const asil = siteAcikKarari(
      site({
        asilAdresVar: true,
        durum: { sonuc: "ulasilamadi", ayrinti: "zaman aşımı", cevap: null },
      }),
    );
    expect(asil).toEqual({ sonuc: "sorun", neden: "asıl adres: ulaşılamadı (zaman aşımı)" });
    const eski = durumCevabi();
    eski.cekirdek.surum = "0.88.0";
    expect(
      siteAcikKarari(site({ durum: { sonuc: "tamam", ayrinti: null, cevap: eski } })).neden,
    ).toBe("çalışan sürüm 0.88.0, yayındaki 0.89.0");
  });

  it("site açık: eski çekirdeğin durum ucu yokluğu sorun değil; yayın kaydı ya da soru yoksa ölçülemedi", () => {
    expect(
      siteAcikKarari(site({ durum: { sonuc: "durum-ucu-yok", ayrinti: null, cevap: null } })).sonuc,
    ).toBe("tamam");
    expect(siteAcikKarari(site({ etkinSurum: null })).sonuc).toBe("olculemedi");
    expect(siteAcikKarari(site({ saglik: null })).sonuc).toBe("olculemedi");
  });

  it("sertifika: 14 günden azı sorun, sınırda tamam, okunamayan ölçülemedi", () => {
    const gun = (n: number) => new Date(simdi.getTime() + n * 86_400_000).toISOString();
    expect(
      sertifikaKarari(site({ sertifikalar: [{ adres: "a", bitis: gun(14) }] }), simdi).sonuc,
    ).toBe("tamam");
    expect(
      sertifikaKarari(site({ sertifikalar: [{ adres: "a", bitis: gun(13) }] }), simdi),
    ).toEqual({ sonuc: "sorun", neden: "a: sertifikanın 13 günü kaldı" });
    expect(sertifikaKarari(site({ sertifikalar: [] }), simdi).sonuc).toBe("olculemedi");
  });

  it("kuyruk: sırası gelmiş en eski iş 15 dakikayı geçince sorun", () => {
    const bekleyen = (enEskiSaniye: number | null) =>
      site({
        durum: {
          sonuc: "tamam",
          ayrinti: null,
          cevap: durumCevabi({ bekleyen: { toplam: 3, enEskiSaniye } }),
        },
      });
    expect(kuyrukKarari(bekleyen(bekciAyari.kuyrukEnEskiSaniye)).sonuc).toBe("tamam");
    expect(kuyrukKarari(bekleyen(bekciAyari.kuyrukEnEskiSaniye + 1)).sonuc).toBe("sorun");
    expect(kuyrukKarari(bekleyen(null)).sonuc).toBe("tamam");
    expect(kuyrukKarari(site({ durum: null })).sonuc).toBe("olculemedi");
  });

  it("hatalı işler: türlerin dökümüyle sorun", () => {
    const g = site({
      durum: {
        sonuc: "tamam",
        ayrinti: null,
        cevap: durumCevabi({ hatali: { toplam: 3, turler: { "eposta-gonder": 2, demo: 1 } } }),
      },
    });
    expect(hataliIslerKarari(g)).toEqual({
      sonuc: "sorun",
      neden: "3 hatalı iş (demo 1, eposta-gonder 2)",
    });
    expect(hataliIslerKarari(site()).sonuc).toBe("tamam");
  });

  it("e-posta: gerçek mağazada ayarlar, her sitede e-posta işinin hatası", () => {
    expect(
      epostaKarari(site({ gercekMagaza: true, eposta: { hizmet: false, gonderen: true } })),
    ).toEqual({ sonuc: "sorun", neden: "e-posta hizmeti ayarlı değil" });
    expect(epostaKarari(site({ gercekMagaza: true, eposta: null })).sonuc).toBe("olculemedi");
    // Demo sitenin ayarı e-postasız olabilir.
    expect(epostaKarari(site({ eposta: { hizmet: false, gonderen: false } })).sonuc).toBe("tamam");
    const hatali = site({
      durum: {
        sonuc: "tamam",
        ayrinti: null,
        cevap: durumCevabi({ hatali: { toplam: 2, turler: { "eposta-gonder": 2 } } }),
      },
    });
    expect(epostaKarari(hatali).neden).toBe("2 e-posta gönderilemedi");
    expect(
      epostaKarari(
        site({ gercekMagaza: true, eposta: { hizmet: false, gonderen: true }, durum: null }),
      ).sonuc,
    ).toBe("sorun");
  });
});

const yedek = (
  tur: string,
  saatOnce: number,
  sonuc = "basarili",
  ek: Partial<YedekKaydi> = {},
) => ({
  zaman: new Date(simdi.getTime() - saatOnce * 3_600_000).toISOString(),
  ortam: "deneme",
  site: "ornek",
  tur,
  sonuc,
  sebep: sonuc === "basarili" ? "" : "depo yok",
  dosya: "",
  boyut: 0,
  ...ek,
});

describe("arama motorları (kart 0473)", () => {
  const kapali = { noindex: true, robotsKapali: true };
  const acik = { noindex: false, robotsKapali: false };
  const deneme = "https://ornek.deneme.test";
  const asil = "https://ornek.test";

  it("kapalı site deneme ve asıl adreste kapalıysa tamam; açık site asıl adreste açık", () => {
    expect(
      aramaMotoruKarari(
        site({
          arama: { acik: false, adresler: [{ adres: deneme, tur: "deneme", sonuc: kapali }] },
        }),
      ).sonuc,
    ).toBe("tamam");
    expect(
      aramaMotoruKarari(
        site({
          arama: {
            acik: true,
            adresler: [
              { adres: deneme, tur: "deneme", sonuc: kapali },
              { adres: asil, tur: "asil", sonuc: acik },
            ],
          },
        }),
      ).sonuc,
    ).toBe("tamam");
  });

  it("kapalı site açık görünürse sorun, adres ve nedenle", () => {
    expect(
      aramaMotoruKarari(
        site({
          arama: {
            acik: false,
            adresler: [
              { adres: deneme, tur: "deneme", sonuc: kapali },
              { adres: asil, tur: "asil", sonuc: { noindex: false, robotsKapali: true } },
            ],
          },
        }),
      ),
    ).toEqual({ sonuc: "sorun", neden: `${asil}: ana sayfa noindex demiyor (ayar kapalı)` });
    expect(
      aramaMotoruKarari(
        site({ arama: { acik: false, adresler: [{ adres: deneme, tur: "deneme", sonuc: acik }] } }),
      ).sonuc,
    ).toBe("sorun");
  });

  it("ölçülemeyen adres öteki adresin sorununu örtmez; sorun yoksa ölçülemedi", () => {
    const hata = { hata: "zaman aşımı" };
    expect(
      aramaMotoruKarari(
        site({
          arama: {
            acik: false,
            adresler: [
              { adres: deneme, tur: "deneme", sonuc: hata },
              { adres: asil, tur: "asil", sonuc: acik },
            ],
          },
        }),
      ).sonuc,
    ).toBe("sorun");
    expect(
      aramaMotoruKarari(
        site({ arama: { acik: false, adresler: [{ adres: deneme, tur: "deneme", sonuc: hata }] } }),
      ),
    ).toEqual({ sonuc: "olculemedi", neden: `${deneme}: zaman aşımı` });
    expect(aramaMotoruKarari(site({ arama: null })).sonuc).toBe("olculemedi");
    expect(aramaMotoruKarari(site({ arama: { acik: null, adresler: [] } })).sonuc).toBe(
      "olculemedi",
    );
    expect(aramaMotoruKarari(site({ arama: { acik: false, adresler: [] } })).sonuc).toBe(
      "olculemedi",
    );
  });

  it("adresler: deneme ve varsa asıl adres; aynıysa bir kez", () => {
    const sunucudaki = (adresler: { deneme?: string; canli?: string }) =>
      ({ kimlik: { adresler } }) as unknown as Parameters<typeof aramaAdresleri>[0];
    expect(aramaAdresleri(sunucudaki({ deneme }))).toEqual([{ adres: deneme, tur: "deneme" }]);
    expect(aramaAdresleri(sunucudaki({ deneme, canli: asil }))).toEqual([
      { adres: deneme, tur: "deneme" },
      { adres: asil, tur: "asil" },
    ]);
  });
});

describe("hata artışı (kart 0440, karar 0253)", () => {
  const dk = 60_000;
  const sorun = "0b6f7a2e-4c1d-4e8a-9f3b-1a2b3c4d5e6f";
  const oteki = "7c1e2d3f-0000-4aaa-8bbb-123456789abc";
  // Geçmiş: 7 gün boyunca saatte bir nokta, saatte `oran` olay; sonra son saatte beş dakikada bir sayım.
  const sayimlar = (
    oran: number,
    sonSaat: number,
    { gunler = 7, sorunlar = [] as HataSayimKaydi["sorunlar"] } = {},
  ): HataSayimKaydi[] => {
    const once = simdi.getTime() - 60 * dk;
    const liste: HataSayimKaydi[] = [];
    for (let s = gunler * 24; s >= 1; s--)
      liste.push({
        an: new Date(once - s * 60 * dk),
        toplam: 1000 + (gunler * 24 - s) * oran,
        sorunlar: [],
      });
    const baz = 1000 + gunler * 24 * oran;
    liste.push({ an: new Date(once), toplam: baz, sorunlar: [] });
    for (let d = 5; d <= 60; d += 5)
      liste.push({
        an: new Date(once + d * dk),
        toplam: baz + Math.round((sonSaat * d) / 60),
        sorunlar: d === 60 ? sorunlar : [],
      });
    return liste;
  };
  const karar = (hata: SiteGirdisi["hata"]) => hataArtisiKarari(site({ hata }), simdi);

  it("eşikte sorun: 20 olay ve ortalamanın tam 10 katı; en çok artan sorunun araçtaki adresi", () => {
    const k = karar(
      sayimlar(2, 20, {
        sorunlar: [
          { kimlik: oteki, sayi: 3 },
          { kimlik: sorun, sayi: 17 },
        ],
      }),
    );
    expect(k.sonuc).toBe("sorun");
    expect(k.neden).toBe(
      `son bir saatte 20 olay (önceki 7 günde saatte ortalama 2); en çok artan sorun 17 olayla: araçta /issues/issue/${sorun}/events/`,
    );
  });

  it("eşiğin altında tamam: 19 olay, ya da 10 katın altında", () => {
    expect(karar(sayimlar(0, 19)).sonuc).toBe("tamam");
    expect(karar(sayimlar(3, 29)).sonuc).toBe("tamam");
    expect(karar(sayimlar(3, 30)).sonuc).toBe("sorun");
  });

  it("hiç olay yokken tamam; olağan düzeyde yüksek ama sabit akış tamam", () => {
    expect(karar(sayimlar(0, 0))).toEqual({ sonuc: "tamam", neden: null });
    expect(karar(sayimlar(50, 60)).sonuc).toBe("tamam");
  });

  it("araç okunamazken ölçülemedi: okuma hatası, sayım yok, son sayım eski", () => {
    expect(karar(null)).toEqual({ sonuc: "olculemedi", neden: "hata izleme sayımları okunamadı" });
    expect(karar([]).sonuc).toBe("olculemedi");
    expect(karar(undefined).sonuc).toBe("olculemedi");
    const eski = sayimlar(0, 100).filter((k) => k.an.getTime() <= simdi.getTime() - 20 * dk);
    expect(karar(eski)).toMatchObject({
      sonuc: "olculemedi",
      neden: "hata izleme aracı 20 dakikadır okunamadı",
    });
  });

  it("yeni site: bir saatlik sayım yoksa ölçülemedi; bir saatlik geçmişte ortalama sıfır, 20 olay sorun", () => {
    const yeni = sayimlar(0, 25, { gunler: 0 });
    expect(karar(yeni.slice(1)).sonuc).toBe("olculemedi");
    expect(karar(yeni)).toMatchObject({
      sonuc: "sorun",
      neden: "son bir saatte 25 olay (önceki sayım yok)",
    });
    expect(karar(sayimlar(0, 19, { gunler: 0 })).sonuc).toBe("tamam");
    // Bir saatten kısa geçmiş (yarım saatte 15 olay) ortalama sayılmaz.
    const yarim = sayimlar(0, 25, { gunler: 0 });
    const once = yarim[0] as HataSayimKaydi;
    yarim.unshift({
      an: new Date(once.an.getTime() - 30 * dk),
      toplam: once.toplam - 15,
      sorunlar: [],
    });
    expect(karar(yarim)).toMatchObject({
      sonuc: "sorun",
      neden: "son bir saatte 25 olay (önceki sayım yok)",
    });
  });

  it("en çok artan sorun bir saat önceki sayısı düşülerek bulunur", () => {
    const liste = sayimlar(0, 60, {
      sorunlar: [
        { kimlik: oteki, sayi: 500 },
        { kimlik: sorun, sayi: 50 },
      ],
    });
    const birSaatOnce = liste.find(
      (k) => k.an.getTime() === simdi.getTime() - 60 * dk,
    ) as HataSayimKaydi;
    birSaatOnce.sorunlar = [{ kimlik: oteki, sayi: 490 }];
    expect(karar(liste).neden).toContain(
      `en çok artan sorun 50 olayla: araçta /issues/issue/${sorun}/events/`,
    );
  });

  it("kısa geçmişte ortalama saatle yazılır", () => {
    expect(karar(sayimlar(1, 40, { gunler: 0.25 })).neden).toBe(
      "son bir saatte 40 olay (önceki 6 saatte saatte ortalama 1)",
    );
  });

  it("araç yeniden kurulup sayaç geriye giderse ölçülemedi; geçmişteki sıfırlanmadan sonrası sayılır", () => {
    const geri = sayimlar(0, 0);
    (geri.at(-1) as HataSayimKaydi).toplam = 5;
    expect(karar(geri).sonuc).toBe("olculemedi");
    // Üç gün önce araç yeniden kuruldu: öncesinde saatte 50 olay vardı, sonrasında saatte 1.
    const sifir = sayimlar(1, 15).map((k) =>
      k.an.getTime() < simdi.getTime() - 3 * 24 * 60 * dk
        ? { ...k, toplam: k.toplam + 1_000_000 }
        : k,
    );
    expect(karar(sifir).sonuc).toBe("tamam");
    expect(karar(sayimlar(1, 15).map((k) => k)).sonuc).toBe("tamam");
    const sifirSonra = sayimlar(1, 25).map((k) =>
      k.an.getTime() < simdi.getTime() - 3 * 24 * 60 * dk
        ? { ...k, toplam: k.toplam + 1_000_000 }
        : k,
    );
    expect(karar(sifirSonra)).toMatchObject({ sonuc: "sorun" });
    expect(karar(sifirSonra).neden).toContain("önceki 3 günde");
  });

  it("son bir saatin sayımında boşluk varsa ölçülemedi", () => {
    const bosluklu = sayimlar(0, 50).filter(
      (k) =>
        k.an.getTime() <= simdi.getTime() - 90 * dk || k.an.getTime() >= simdi.getTime() - 5 * dk,
    );
    expect(karar(bosluklu)).toMatchObject({
      sonuc: "olculemedi",
      neden: "son bir saatin sayımında boşluk var",
    });
  });
});

describe("yedek ve prova", () => {
  const yer = { ortam: "deneme", kodAdi: "ornek" };
  it("yedek: sunucu denetiminin kuralı, yalnız o yerin satırları, önek olmadan", () => {
    const tam = [yedek("gece", 2), yedek("dosya", 2), yedek("ikinci", 2)];
    expect(yedekKarari(yer, tam, simdi).sonuc).toBe("tamam");
    expect(
      yedekKarari(yer, [yedek("gece", 2), yedek("dosya", 27), yedek("ikinci", 2)], simdi),
    ).toEqual({
      sonuc: "sorun",
      neden: `son dosya yedeği 26 saatten eski (${yedek("dosya", 27).zaman})`,
    });
    // Başka sitenin sorunu bu yeri kırmızı yapmaz.
    const baska = [...tam, yedek("gece", 2, "basarisiz", { site: "baska" })];
    expect(yedekKarari(yer, baska, simdi).sonuc).toBe("tamam");
    expect(yedekKarari(yer, null, simdi).sonuc).toBe("olculemedi");
  });

  it("prova: son başarılı prova 8 günden yeniyse tamam; eski, başarısız ya da hiç yoksa sorun", () => {
    const gun = (n: number) => n * 24;
    expect(provaKarari(yer, [yedek("prova", gun(8))], simdi).sonuc).toBe("tamam");
    expect(provaKarari(yer, [yedek("prova", gun(9))], simdi)).toEqual({
      sonuc: "sorun",
      neden: "son başarılı prova 9 gün önce",
    });
    expect(
      provaKarari(yer, [yedek("prova", gun(1)), yedek("prova-ikinci", 1, "basarisiz")], simdi),
    ).toEqual({ sonuc: "sorun", neden: "son prova başarısız (prova-ikinci: depo yok)" });
    expect(provaKarari(yer, [yedek("gece", 1)], simdi).neden).toBe("hiç prova yapılmamış");
  });

  it("prova: bir kaynağın başarısız son provasını başka kaynağın sonraki başarısı örtmez (kart 0411)", () => {
    const gun = (n: number) => n * 24;
    expect(
      provaKarari(yer, [yedek("prova-sunucusu", gun(1), "basarisiz"), yedek("prova", 2)], simdi),
    ).toMatchObject({ sonuc: "sorun", neden: "son prova başarısız (prova-sunucusu: depo yok)" });
    // Aynı kaynağın sonraki başarısı düzeltir.
    expect(
      provaKarari(
        yer,
        [yedek("prova-sunucusu", gun(2), "basarisiz"), yedek("prova-sunucusu", gun(1))],
        simdi,
      ).sonuc,
    ).toBe("tamam");
    // Sınırdan eski başarısız prova (kaynak artık kullanılmıyor) sorun değildir.
    expect(
      provaKarari(yer, [yedek("prova-ikinci", gun(9), "basarisiz"), yedek("prova", 1)], simdi)
        .sonuc,
    ).toBe("tamam");
    expect(provaKarari(yer, [yedek("prova", gun(1), "basarisiz")], simdi).sonuc).toBe("sorun");
  });
});

const olcum = (ek: string[] = [], { saniyeOnce = 60 } = {}) =>
  olcumleriCoz(
    [
      `an ${anSaniye - saniyeOnce}`,
      "disk 40",
      "bellek 8000000 4000000",
      "yuk 1 1 1 4",
      "zamanlayici altyapi-yedek.timer enabled active",
      "sahip 4",
      ...ek,
    ].join("\n"),
  );

const tamKutular = [
  "on-kapi",
  "on-kapi-yoklama",
  "hata-izleme-deneme",
  "veritabani-deneme",
  "site-deneme-ornek-3",
  "site-deneme-ornek-3-arka-plan",
  "altyapi--sahip-4",
].map((ad) => `kutu ${ad} running healthy`);
const sunucu = (o = olcum(tamKutular)): SunucuGirdisi => ({
  olcumler: o,
  siteler: [{ ortam: "deneme", kodAdi: "ornek", etkin: 3 }],
});

describe("sunucu kuralları", () => {
  it("bekçiler: ölçüm yoksa ya da 15 dakikadan eskiyse sorun", () => {
    expect(bekcilerKarari(sunucu(), simdi).sonuc).toBe("tamam");
    expect(bekcilerKarari({ ...sunucu(), olcumler: null }, simdi).sonuc).toBe("sorun");
    expect(
      bekcilerKarari(sunucu(olcum([], { saniyeOnce: bekciAyari.olcumEnEskiSaniye + 60 })), simdi)
        .neden,
    ).toBe("son ölçüm 16 dakika önce");
  });

  it("eski ya da eksik ölçümle öteki kontroller ölçülemedi (uyarı açmaz)", () => {
    const eski = sunucu(olcum(tamKutular, { saniyeOnce: bekciAyari.olcumEnEskiSaniye + 60 }));
    for (const kural of [kutularKarari, diskKarari, bellekKarari, islemciKarari]) {
      expect(kural(eski, simdi).sonuc).toBe("olculemedi");
    }
    expect(diskKarari(sunucu(olcum(["eksik disk"])), simdi).sonuc).toBe("olculemedi");
    expect(kutularKarari(sunucu(olcum([...tamKutular, "sahip 0"])), simdi).sonuc).toBe(
      "olculemedi",
    );
  });

  it("kutular: eksik, durmuş, sağlıksız ve tanımsız kutu sorun; geçici kutu sayılmaz", () => {
    expect(kutularKarari(sunucu(), simdi).sonuc).toBe("tamam");
    const bozuk = tamKutular
      .filter((k) => !k.includes("on-kapi-yoklama"))
      .map((k) =>
        k.includes("arka-plan")
          ? "kutu site-deneme-ornek-3-arka-plan exited -"
          : k.includes("veritabani")
            ? "kutu veritabani-deneme running unhealthy"
            : k,
      );
    expect(
      kutularKarari(
        sunucu(olcum([...bozuk, "kutu eski-kutu running -", "kutu yedek-prova-12 running -"])),
        simdi,
      ).neden,
    ).toBe(
      "on-kapi-yoklama yok; veritabani-deneme sağlıksız; site-deneme-ornek-3-arka-plan exited; tanımsız kutu eski-kutu",
    );
  });

  it("tarif: tanımsız ağ sorun", () => {
    const aglar = [
      "bridge",
      "host",
      "none",
      "altyapi",
      "altyapi-hata-izleme-deneme",
      "altyapi-sahip-deneme",
      "site-deneme-ornek",
    ];
    expect(tarifKarari(sunucu(olcum(aglar.map((a) => `ag ${a}`))), simdi).sonuc).toBe("tamam");
    expect(
      tarifKarari(sunucu(olcum([...aglar, "site-deneme-kaldirilan"].map((a) => `ag ${a}`))), simdi)
        .neden,
    ).toContain("site-deneme-kaldirilan");
  });

  it("disk, bellek, işlemci: sınırların iki yanı", () => {
    expect(diskKarari(sunucu(olcum(["disk 84"])), simdi).sonuc).toBe("tamam");
    expect(diskKarari(sunucu(olcum(["disk 85"])), simdi).neden).toBe("disk yüzde 85 dolu");
    expect(bellekKarari(sunucu(olcum(["bellek 1000 100"])), simdi).sonuc).toBe("tamam");
    expect(bellekKarari(sunucu(olcum(["bellek 1000 99"])), simdi).sonuc).toBe("sorun");
    expect(islemciKarari(sunucu(olcum(["yuk 9 9 6 4"])), simdi).sonuc).toBe("tamam");
    expect(islemciKarari(sunucu(olcum(["yuk 9 9 6.01 4"])), simdi).sonuc).toBe("sorun");
  });

  it("zamanlayıcı: gece yedeğinin zamanlayıcısı kapalı ya da duruksa sorun", () => {
    expect(zamanlayicilarKarari(sunucu(), simdi).sonuc).toBe("tamam");
    expect(
      zamanlayicilarKarari(
        sunucu(olcum(["zamanlayici altyapi-yedek.timer disabled inactive"])),
        simdi,
      ).neden,
    ).toBe("gece yedeğinin zamanlayıcısı disabled, inactive");
  });

  it("ortak kurallar: beklenen kutular, kutu hataları ve tanımsız ağlar", () => {
    expect(beklenenKutular([], null)).toEqual([
      "on-kapi",
      "on-kapi-yoklama",
      "hata-izleme-deneme",
      "veritabani-deneme",
    ]);
    expect(kutuHatalari([{ ad: "xy_ab", durum: "running", saglik: "-" }], [])).toEqual([]);
    expect(tanimsizAglar(["bridge", "x"], [])).toEqual(["tanımsız ağ x"]);
  });
});

describe("değerlendirme", () => {
  it("her sitede site kontrolleri, sahip panelinde yedek, sunucuda sunucu kontrolleri", () => {
    const sonuc = degerlendir({
      siteler: [site()],
      yedekKayitlari: [],
      sunucu: sunucu(),
      simdi,
      sonAnlar: new Map(),
    });
    const yerler = (yer: string) =>
      sonuc
        .filter((d) => d.yer === yer)
        .map((d) => d.kontrol)
        .sort();
    expect(yerler("deneme/ornek")).toEqual(
      kontroller
        .filter((k) => k.kapsam === "site")
        .map((k) => k.kod)
        .sort(),
    );
    expect(yerler(sahipYeri)).toEqual(["yedek"]);
    expect(yerler(sunucuYeri)).toEqual(
      kontroller
        .filter((k) => k.kapsam === "sunucu")
        .map((k) => k.kod)
        .sort(),
    );
  });

  it("prova kontrolü prova kaydını, yedek kontrolü yalnız yedek kaydını okur (kart 0411)", () => {
    const prova = degerlendir({
      siteler: [site()],
      yedekKayitlari: [],
      provaKayitlari: [yedek("prova-sunucusu", 1)],
      sunucu: sunucu(),
      simdi,
      sonAnlar: new Map(),
    }).find((d) => d.kontrol === "prova" && d.yer === "deneme/ornek");
    expect(prova?.karar.sonuc).toBe("tamam");
  });

  it("aralığı dolmamış kontrol atlanır: prova saatte bir, ötekiler her çalışmada", () => {
    const yirmiDakikaOnce = new Date(simdi.getTime() - 20 * 60_000);
    const sonuc = degerlendir({
      siteler: [site()],
      yedekKayitlari: [],
      sunucu: sunucu(),
      simdi,
      sonAnlar: new Map([
        ["prova deneme/ornek", yirmiDakikaOnce],
        ["disk sunucu", new Date(simdi.getTime() - 5 * 60_000)],
      ]),
    });
    expect(sonuc.some((d) => d.kontrol === "prova")).toBe(false);
    expect(sonuc.some((d) => d.kontrol === "disk")).toBe(true);
    // Yoklama biraz erken gelse de beş dakikalık kontrol atlanmaz.
    expect(siradaMi({ aralikSaniye: 300 }, new Date(simdi.getTime() - 200_000), simdi)).toBe(true);
    expect(siradaMi({ aralikSaniye: 3600 }, new Date(simdi.getTime() - 3_000_000), simdi)).toBe(
      false,
    );
  });

  it("site girdisi: asıl adresin ve ayrı deneme adresinin sertifikası", () => {
    const sunucudaki = {
      anahtar: "deneme/ornek",
      ortam: "deneme",
      kodAdi: "ornek",
      etkin: 3,
      etkinSurum: "0.89.0",
      kimlik: {
        gorunenAd: "Örnek",
        tur: "gercek",
        cekirdekSurumu: "0.89.0",
        adresler: { deneme: "https://ornek.deneme.x", canli: "https://ornek.com" },
        teslimDurumu: null,
        teslimTarihi: null,
      },
      yayinlar: [],
      okunamayan: [],
    };
    const g = siteGirdisi(
      sunucudaki,
      {
        sonuc: "tamam",
        ayrinti: null,
        cevap: null,
        sureMs: 1,
        sertifikaBitis: "2027-01-01T00:00:00.000Z",
      },
      { durum: 200, govde: "", sertifikaBitis: "2027-02-01T00:00:00.000Z" },
      null,
    );
    expect(g.gercekMagaza).toBe(true);
    expect(g.asilAdresVar).toBe(true);
    expect(g.sertifikalar).toEqual([
      { adres: "https://ornek.com", bitis: "2027-01-01T00:00:00.000Z" },
      { adres: "https://ornek.deneme.x", bitis: "2027-02-01T00:00:00.000Z" },
    ]);
  });
});
