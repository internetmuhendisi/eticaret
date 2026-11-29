// demo2 (VOLTIS, elektronik; kart 0349): paket boş bir veritabanına kurulunca belgesindeki (cekirdek/demolar/demo2/
// KURALLAR.md) her durum çekirdeğin kendi işlevleriyle gerçekten o durumda görünür. Site geçici bir
// klasörde demo2'yi önerilen temasıyla (Keskin Çizgi) kullanır. Zaman sabit verilir.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { hataIzlemeAraciniBagla, type IzlenenHata } from "../../../izleme/hata-katmani.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { urunKaynagiAnahtari } from "../../../vitrin/bolum-kutuphanesi/urun-kaynagi.ts";
import { kaynaklarinUrunleri } from "../../../vitrin/urun-kaynagi.ts";
import { gorselHazirMi } from "../../dosya/servis.ts";
import { duzenServisi } from "../../duzen/servis.ts";
import { fiyatGosterimServisi } from "../../fiyat/gosterim.ts";
import { blogBaslangiciniKur } from "../../icerik/baslangic.ts";
import { sayfaBaslangiciniKur } from "../../icerik/sayfa-kurulumu.ts";
import { kuponBaslangiciniKur } from "../../kampanya/baslangic.ts";
import { kategorileriOku } from "../../kategori/servis.ts";
import { menuBaslangiciniKur } from "../../menu/baslangic.ts";
import { ozellikServisi } from "../../ozellik/servis.ts";
import { siteninStokDurumlari } from "../../stok/durum.ts";
import { temaServisi } from "../../tema/servis.ts";
import { katalogBaslangiciniKur } from "../../urun/baslangic.ts";
import { birimGorseli } from "../../urun/galeri.ts";
import { ilgiliUrunleriGetir } from "../../urun/ilgili.ts";
import { urunler } from "../../urun/model.ts";
import { siteninUrunServisi, type Urun } from "../../urun/servis.ts";
import { anaSayfaYorumlari } from "../../yorum/servis.ts";
import { demoIcerikSayilari } from "../paket.ts";

const proje = join(import.meta.dirname, "..", "..", "..", "..");
const paket = join(proje, "cekirdek", "demolar", "demo2");

// Geçici depo düzeni: <kök>/siteler/demo2-deneme ve <kök>/cekirdek/demolar (gerçek paketlere bağ). Site, paketin
// tanımına uyan (TRY, %20) en küçük ayarlarla demo2'yi önerilen temasıyla kullanır.
const kok = mkdtempSync(join(tmpdir(), "demo2-"));
const siteKlasoru = join(kok, "siteler", "demo2-deneme");
mkdirSync(join(siteKlasoru, "baslangic"), { recursive: true });
mkdirSync(join(kok, "cekirdek"));
symlinkSync(join(proje, "cekirdek", "demolar"), join(kok, "cekirdek", "demolar"));
const yaz = (dosya: string, veri: unknown) =>
  writeFileSync(join(siteKlasoru, dosya), JSON.stringify(veri));
yaz("kimlik.json", {
  kodAdi: "demo2-deneme",
  gorunenAd: "Deneme Dükkanı",
  tur: "gercek",
  adresler: { canli: "https://deneme.example" },
  cekirdekSurumu: "1.2.3",
  teslimDurumu: { magazaSahibiHesabi: "tamam", yurtDisiAktarimBelgeleri: "bekliyor" },
});
yaz("ayarlar.json", {
  paraBirimi: "TRY",
  temalar: ["keskin-cizgi"],
  baslangicDemosu: "demo2",
});
yaz("baslangic/tema.json", { tema: "keskin-cizgi", ayarlar: { koyuTema: false } });
yaz("baslangic/vergi.json", {
  siniflar: [{ ad: "%20", kargo: true, oranlar: [{ ulke: "TR", oran: "20" }] }],
});
yaz("baslangic/ayarlar.json", {
  magazaAdresi: {
    ulke: "TR",
    il: "TR-06",
    ilce: "TR-06-007",
    adres: "Deneme Sokak No: 1",
    postaKodu: "06420",
  },
  vergiAdi: "KDV",
  blogAcik: true,
});
const site = siteKlasorunuOku(siteKlasoru);
const urunServisi = siteninUrunServisi(site);
const duzen = duzenServisi(() => site);

const izlenenler: IzlenenHata[] = [];
hataIzlemeAraciniBagla((olay) => izlenenler.push(olay));

// İstanbul saatiyle 1 Aralık 00:00: indirimler başlar. 20 Kasım öğlen: başlamamıştır.
const kasim = new Date("2026-11-20T09:00:00Z");
const aralik = new Date("2026-11-30T21:00:00Z");
const aralikOncesi = new Date(aralik.getTime() - 1);
// 28 Şubat 23:59 ve 31 Mart 23:59 İstanbul: mouse'un ve öteki iki indirimin bitişi.
const subatSonu = new Date("2027-02-28T20:59:00Z");
const martSonu = new Date("2027-03-31T20:59:00Z");

let vt: Veritabani;
let sil: () => Promise<void>;
const klasor = mkdtempSync(join(tmpdir(), "demo2-dosyalar-"));
const urunlerim = new Map<string, Urun>();

beforeAll(async () => {
  ({ vt, sil } = await denemeSitesiAc("demo2"));
  expect(await katalogBaslangiciniKur(vt, site, () => klasor)).toBe(true);
  expect(await sayfaBaslangiciniKur(vt, site)).toBe(true);
  expect(await menuBaslangiciniKur(vt, site)).toBe(true);
  expect(await duzen.baslangiciKur(vt, () => klasor)).toBe(true);
  expect(await blogBaslangiciniKur(vt, site, () => klasor)).toBe(true);
  expect((await kuponBaslangiciniKur(vt, site)).sonuc).toBe("yazildi");
  for (const satir of await vt.select({ kimlik: urunler.kimlik }).from(urunler)) {
    const urun = await urunServisi.urunuOku(vt, satir.kimlik);
    if (urun !== undefined) urunlerim.set(urun.adresAdi, urun);
  }
}, 300_000);
afterAll(async () => {
  await sil();
  rmSync(klasor, { recursive: true, force: true });
  rmSync(kok, { recursive: true, force: true });
});

const urun = (adresAdi: string): Urun => {
  const bulunan = urunlerim.get(adresAdi);
  if (bulunan === undefined) throw new Error(`${adresAdi} katalogda yok.`);
  return bulunan;
};
// Birleşimler kataloğun sırasıyla yazılır: renkli üründe ilk birim ilk renktir (Gri, Siyah).
const renkSirasi: Record<string, number> = { Gri: 0, Mavi: 1, Siyah: 0, Gümüş: 1 };
const birimi = (adresAdi: string, renk?: string) => {
  const bulunan = urun(adresAdi).birimler.toSorted((a, b) => a.sira - b.sira)[
    renk === undefined ? 0 : (renkSirasi[renk] ?? -1)
  ];
  if (bulunan === undefined) throw new Error(`${adresAdi} ${renk ?? ""} birimi yok.`);
  return bulunan.kimlik;
};
const stokDurumu = async (kimlik: string) =>
  (await siteninStokDurumlari(vt, site, [kimlik])).get(kimlik);
const firsatlar = async (an: Date) =>
  (
    (await kaynaklarinUrunleri(vt, site, [{ tur: "firsat", adet: 4 }], an))[
      urunKaynagiAnahtari({ tur: "firsat", adet: 4 })
    ] ?? []
  ).map((kart) => kart.kimlik);

describe("paket", () => {
  it("Keskin Çizgi önerilir, site onunla açılır", async () => {
    expect(JSON.parse(readFileSync(join(paket, "paket.json"), "utf8")).onerilenTema).toBe(
      "keskin-cizgi",
    );
    expect((await temaServisi(() => site).temaDurumu(vt)).tema).toBe("keskin-cizgi");
  });

  it("içerik sayıları: 12 ürün, 4 kategori, 3 blog yazısı, 3 sayfa, 3 kupon", () => {
    expect(demoIcerikSayilari(paket)).toEqual({
      urun: 12,
      kategori: 4,
      blogYazisi: 3,
      sayfa: 3,
      kupon: 3,
    });
  });
});

describe("katalog", () => {
  it("on iki VOLTIS ürünü, dört kategori", async () => {
    expect(urunlerim.size).toBe(12);
    for (const u of urunlerim.values()) expect(u.ad, u.adresAdi).toMatch(/^VOLTIS /);
    expect((await kategorileriOku(vt)).map((k) => k.ad)).toEqual([
      "Ses",
      "Şarj ve Güç",
      "Bilgisayar Aksesuarları",
      "Akıllı Yaşam",
    ]);
  });

  it("dört türde özellik; Bağlantı filtrede", async () => {
    const tanimlar = await ozellikServisi.hepsiniOku(vt);
    expect(tanimlar.map((t) => [t.ad, t.tur, t.filtrede])).toEqual([
      ["Bağlantı", "liste", true],
      ["Garanti süresi", "sayi", false],
      ["Suya dayanıklı", "evet-hayir", false],
      ["Kutu içeriği", "metin", false],
    ]);
  });

  it("renk seçenekli ürünler: her birleşim kendi görselini gösterir", async () => {
    for (const [adresAdi, renkler] of [
      ["voltis-boom-s", ["Gri", "Mavi"]],
      ["voltis-orbit", ["Siyah", "Gümüş"]],
    ] as const) {
      const galeri = urun(adresAdi).galeri;
      expect(galeri).toHaveLength(2);
      for (const [sira, renk] of renkler.entries()) {
        // Birimin kendi seçimi (ilk görsele düşmeden) ve vitrinin gösterdiği görsel.
        const birim = urun(adresAdi).birimler.find((b) => b.kimlik === birimi(adresAdi, renk));
        expect(birim?.gorsel, `${adresAdi} ${renk}`).toBe(galeri[sira]?.kimlik);
        expect(birimGorseli(urun(adresAdi), birimi(adresAdi, renk))?.kimlik).toBe(
          galeri[sira]?.kimlik,
        );
      }
    }
  });

  it("iki görselli ürün (Aura 700): kulaklık ve katlanmış hâli", () => {
    expect(urun("voltis-aura-700").galeri.map((oge) => oge.tur)).toEqual(["gorsel", "gorsel"]);
  });

  it("tükenmiş birleşim (Orbit Gümüş) satılamaz, Siyah satılır", async () => {
    expect(await stokDurumu(birimi("voltis-orbit", "Gümüş"))).toMatchObject({
      satilabilir: false,
      tukendi: true,
    });
    expect(await stokDurumu(birimi("voltis-orbit", "Siyah"))).toMatchObject({ satilabilir: true });
  });

  it("tükenmiş ürün (Akıllı Priz)", async () => {
    expect(await stokDurumu(birimi("voltis-akilli-priz"))).toMatchObject({
      satilabilir: false,
      tukendi: true,
    });
  });

  it("düşük stok: Boom S Mavi (sitenin eşiği) ve View 1080p (ürünün eşiği 5)", async () => {
    expect(await stokDurumu(birimi("voltis-boom-s", "Mavi"))).toMatchObject({
      miktar: 2,
      dusukStok: true,
      gosterim: { tur: "son-adet", adet: 2 },
    });
    expect(urun("voltis-view-1080p").dusukStokEsigi).toBe(5);
    expect(await stokDurumu(birimi("voltis-view-1080p"))).toMatchObject({
      miktar: 3,
      dusukStok: true,
    });
    expect(await stokDurumu(birimi("voltis-boom-s", "Gri"))).toMatchObject({ dusukStok: false });
  });

  it("süresiz indirim (Volt 10000): 899,90 yerine 749,90", async () => {
    const kimlik = birimi("voltis-volt-10000");
    const fiyat = (
      await fiyatGosterimServisi(site).gosterilecekFiyatlar(vt, [kimlik], { an: martSonu })
    ).get(kimlik);
    expect(fiyat).toMatchObject({ tutar: 74990, indirimde: true });
  });

  it("tarihli indirimler 1 Aralık 00:00'da başlar; mouse 28 Şubat, öteki ikisi 31 Mart sonunda biter", async () => {
    const gosterim = fiyatGosterimServisi(site);
    const tutar = async (adresAdi: string, an: Date) => {
      const kimlik = birimi(adresAdi);
      return (await gosterim.gosterilecekFiyatlar(vt, [kimlik], { an })).get(kimlik)?.tutar;
    };
    expect(await tutar("voltis-pulse-tws", aralikOncesi)).toBe(129990);
    expect(await tutar("voltis-pulse-tws", aralik)).toBe(99990);
    expect(await tutar("voltis-65w-gan", aralik)).toBe(64990);
    expect(await tutar("voltis-glide", aralik)).toBe(44990);
    expect(await tutar("voltis-glide", subatSonu)).toBe(54990);
    expect(await tutar("voltis-pulse-tws", martSonu)).toBe(129990);
  });

  it("fırsatlar: katalog 1 Aralık'tan önce kurulduysa üç ürün, en yakın biten önce; sonra kurulduysa boş (kart 0357)", async () => {
    expect(await firsatlar(kasim)).toEqual([]);
    const sure = await firsatlar(new Date("2026-12-10T09:00:00Z"));
    if (Date.now() < aralik.getTime()) {
      // En yakın biten önce: mouse 28 Şubat'ta, öteki ikisi aynı anda biter.
      expect(sure[0]).toBe(urun("voltis-glide").kimlik);
      expect(sure.toSorted()).toEqual(
        ["voltis-glide", "voltis-pulse-tws", "voltis-65w-gan"]
          .map((adresAdi) => urun(adresAdi).kimlik)
          .toSorted(),
      );
    } else {
      expect(sure).toEqual([]);
    }
    expect(await firsatlar(martSonu)).toEqual([]);
  });

  it("ilgili ürünler (Trio): saat, kulaklık ve adaptör, sırasıyla", async () => {
    expect(
      await ilgiliUrunleriGetir(vt, urun("voltis-trio").kimlik, {
        an: aralik,
        tukenenUrun: "goster",
      }),
    ).toEqual(
      ["voltis-orbit", "voltis-pulse-tws", "voltis-65w-gan"].map(
        (adresAdi) => urun(adresAdi).kimlik,
      ),
    );
  });

  it("ana sayfa yorumları üç ürünün işaretli yorumu (kısa adla)", async () => {
    const yorumlar = await anaSayfaYorumlari(vt, { isaretlenenler: true, adet: 6, an: aralik });
    expect(yorumlar.map((y) => y.ad).toSorted()).toEqual(["Burak Ş.", "Deniz K.", "Selin D."]);
  });
});

describe("düzen", () => {
  it("marka logoları olmadan dolu ana sayfa, hiçbir bağ düşmez", async () => {
    const { duzen: kayitli } = await duzen.duzenOku(vt);
    expect(kayitli["ana-sayfa"].map((bolum) => bolum.tur)).toEqual([
      "kayan-afis",
      "guven-seridi",
      "kampanya-afisleri",
      "kategori-kutulari",
      "urun-vitrini",
      "firsatlar",
      "sekmeli-vitrin",
      "kampanya-afisleri",
      "musteri-yorumlari",
      "genis-afis",
      "blog-yazilari",
      "bulten-kaydi",
    ]);
    expect(izlenenler).toEqual([]);
  });

  // Kataloğun son dört ürünü, son eklenen önce (kart 0127); tükenmiş ürün aralarında değildir.
  it("yeni gelenler View 1080p, Hub, Glide ve K75; hepsi satılabilir", async () => {
    const yeni = { tur: "yeni", adet: 4 } as const;
    const kartlar =
      (await kaynaklarinUrunleri(vt, site, [yeni], aralik))[urunKaynagiAnahtari(yeni)] ?? [];
    expect(kartlar.map((kart) => kart.kimlik)).toEqual(
      ["voltis-view-1080p", "voltis-hub-7", "voltis-glide", "voltis-k75"].map(
        (adresAdi) => urun(adresAdi).kimlik,
      ),
    );
  });

  it("bölümlerin on üç görseli (üçü kayan afişin telefon görseli) dört boyutuyla kaydedilmiş, vitrin görseli ucu onları verir", async () => {
    const bolumler = (await duzen.duzenOku(vt)).duzen["ana-sayfa"];
    const deger = (sira: number, alan: string): unknown =>
      Object.entries(bolumler[sira]?.degerler ?? {}).find(([ad]) => ad === alan)?.[1];
    const listedekiler = (sira: number, alan: string) =>
      ((deger(sira, alan) ?? []) as { gorsel?: string }[]).map((oge) => oge.gorsel);
    const gorseller = [
      ...listedekiler(0, "slaytlar"),
      ...((deger(0, "slaytlar") ?? []) as { darEkranGorseli?: string }[]).map(
        (oge) => oge.darEkranGorseli,
      ),
      ...listedekiler(2, "afisler"),
      deger(4, "yanGorsel"),
      ...listedekiler(7, "afisler"),
      deger(9, "gorsel"),
    ] as string[];
    expect(gorseller).toHaveLength(13);
    expect(new Set(gorseller).size).toBe(13);
    const vitrindekiler = await duzen.vitrindekiGorseller(vt);
    for (const gorsel of gorseller) {
      expect(await vt.transaction((islem) => gorselHazirMi(islem, gorsel))).toBe("hazir");
      expect(vitrindekiler.has(gorsel)).toBe(true);
    }
  });
});
