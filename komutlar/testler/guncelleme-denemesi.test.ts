// Güncelleme denemesinin kararı (kart 0403): sonuç geri dönüş ve nedeni bilerek yapılan bozma olmalı, site ilk yayına
// dönmüş, ilk logoyu veriyor ve sağlıklı olmalı; öteki sitelerin etkin yayını değişmemiş, ayrı süreçteki yoklamalarının
// hiçbiri düşmemiş ve aralarında 15 saniyeden uzun boşluk olmamalı; temizlikten sonra sunucuda kayıt kalmamalı. Her
// kural bozuk örneğiyle yalnız kendisini kırmızı yapar.
import { describe, expect, it } from "vitest";
import {
  type DenemeOlcumu,
  denemeHatalari,
  type YoklamaOzeti,
  yoklamalariOzetle,
} from "../guncelleme-denemesi.mts";

const temizYoklama = (adres: string): YoklamaOzeti => ({
  adres,
  sayi: 120,
  hatalar: [],
  enUzunBoslukMs: 7_000,
});
const yesil: DenemeOlcumu = {
  sonuc: "geri-donuldu",
  neden: "sağlık art arda iki yoklamada düştü: sağlık ucu 503",
  ilkEtkin: 1,
  sondakiEtkin: 1,
  ilkLogo: true,
  saglikli: true,
  otekiYayinlar: [
    { kodAdi: "ornek-magaza", once: 22, sonra: 22 },
    { kodAdi: "toprak-atolye", once: 4, sonra: 4 },
  ],
  yoklamalar: [temizYoklama("ornek-magaza.deneme.ornek.test"), temizYoklama("sahip.ornek.test")],
  kalanlar: [],
};

describe("güncelleme denemesinin kararı", () => {
  it("bütün koşullar tutunca yeşil", () => {
    expect(denemeHatalari(yesil)).toEqual([]);
  });

  const bozuklar: [string, Partial<DenemeOlcumu>, RegExp][] = [
    ["tamam biten güncelleme", { sonuc: "tamam" }, /sonucu tamam/],
    ["yayını düşen güncelleme", { sonuc: "yayin-basarisiz" }, /yayin-basarisiz/],
    ["dönülemeyen güncelleme", { sonuc: "ileri-duzeltilecek" }, /ileri-duzeltilecek/],
    ["duran güncelleme", { sonuc: "durdu" }, /durdu/],
    ["başka nedenle dönüş", { neden: "bekçi uyarısı yedek: yok" }, /bozma değil/],
    ["ilk yayına dönmeyen site", { sondakiEtkin: 2 }, /sondaki etkin yayın 2/],
    ["etkin yayını okunamayan site", { sondakiEtkin: undefined }, /sondaki etkin yayın yok/],
    ["ikinci yayının logosu", { ilkLogo: false }, /logosunu/],
    ["sağlıksız site", { saglikli: false }, /sağlık ucu/],
    ["öteki site yok", { otekiYayinlar: [] }, /öteki site ölçülmedi/],
    [
      "öteki sitenin yayını değişti",
      { otekiYayinlar: [{ kodAdi: "ornek-magaza", once: 22, sonra: 23 }] },
      /ornek-magaza: etkin yayın 22 → 23/,
    ],
    [
      "öteki sitenin yayını okunamadı",
      { otekiYayinlar: [{ kodAdi: "ornek-magaza", once: undefined, sonra: undefined }] },
      /ornek-magaza: etkin yayın yok/,
    ],
    ["yoklama yok", { yoklamalar: [] }, /yoklanan adres yok/],
    [
      "hiç yoklanmayan adres",
      { yoklamalar: [{ adres: "a.test", sayi: 0, hatalar: [], enUzunBoslukMs: 1_000 }] },
      /a\.test: hiç yoklanmadı/,
    ],
    [
      "düşen yoklama",
      {
        yoklamalar: [{ ...temizYoklama("a.test"), hatalar: ["2026-12-04T15:00:00.000Z 502"] }],
      },
      /a\.test: 1 yoklamada sağlık hatası/,
    ],
    [
      "uzun yoklamasız boşluk",
      { yoklamalar: [{ ...temizYoklama("a.test"), enUzunBoslukMs: 15_001 }] },
      /a\.test: 15 saniye yoklanmadı/,
    ],
    ["temizlikte kalan kayıt", { kalanlar: ["/srv/x duruyor"] }, /temizlik: \/srv\/x duruyor/],
  ];
  for (const [ad, bozma, beklenen] of bozuklar) {
    it(`${ad} kırmızı`, () => {
      const hatalar = denemeHatalari({ ...yesil, ...bozma });
      expect(hatalar).toHaveLength(1);
      expect(hatalar[0]).toMatch(beklenen);
    });
  }

  it("15 saniyelik boşluk sınırda geçer", () => {
    expect(
      denemeHatalari({
        ...yesil,
        yoklamalar: [{ ...temizYoklama("a.test"), enUzunBoslukMs: 15_000 }],
      }),
    ).toEqual([]);
  });
});

describe("yoklamanın özeti", () => {
  const satirlar = [
    "1000 a.test 200",
    "1000 b.test 200",
    "3000 a.test 502",
    "3000 b.test 200",
    "9000 a.test yok",
    "bozuk satır",
    "12000 a.test 200",
  ].join("\n");

  it("adres başına sayı, 200 olmayan her yoklama ve en uzun boşluk", () => {
    const [a, b, c] = yoklamalariOzetle(satirlar, ["a.test", "b.test", "c.test"], 500, 13_000);
    expect(a).toEqual({
      adres: "a.test",
      sayi: 4,
      hatalar: [`${new Date(3000).toISOString()} 502`, `${new Date(9000).toISOString()} yok`],
      enUzunBoslukMs: 6_000,
    });
    // Son yoklamadan bitişe kadar olan boşluk da sayılır.
    expect(b?.enUzunBoslukMs).toBe(10_000);
    // Hiç yoklanmayan adreste boşluk bütün aralıktır.
    expect(c).toEqual({ adres: "c.test", sayi: 0, hatalar: [], enUzunBoslukMs: 12_500 });
  });

  it("başlangıçla ilk yoklama arası sayılır", () => {
    const [a] = yoklamalariOzetle("20000 a.test 200", ["a.test"], 0, 20_000);
    expect(a?.enUzunBoslukMs).toBe(20_000);
  });
});
