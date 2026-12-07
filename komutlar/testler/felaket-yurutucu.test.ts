// Kart 0445: yedeklerden sunucu kurmanın akışı sahte işlerle. Hiçbir sunucuya bağlanmaz.
import { describe, expect, it } from "vitest";
import type { FelaketDurumu, SitePlani } from "../felaket-kurulumu.mts";
import { type FelaketIsleri, felaketiYurut, sureSatirlari } from "../felaket-yurutucu.mts";

const plan = (kodAdi: string, g: Partial<SitePlani> = {}): SitePlani => ({
  ortam: "deneme",
  kodAdi,
  yedek: { ad: "20261208T020000Z-veritabani.dump.age", ozetli: true },
  cekirdek: { no: 3, kayit: "a".repeat(40), siteKaydi: "a".repeat(40), surum: "0.94.0" },
  ...g,
});

const planlar = [
  plan("altyapi--sahip"),
  plan("ornek-magaza"),
  plan("toprak-atolye"),
  plan("yayinsiz", { cekirdek: undefined }),
  plan("yedeksiz", { yedek: undefined }),
];

const sahteIsler = (gunluk: string[], dusur?: { is: string; site?: string }): FelaketIsleri => {
  const kaydet = (is: string, site?: string) => {
    if (dusur && dusur.is === is && (dusur.site === undefined || dusur.site === site))
      throw new Error(`${is} düştü`);
    gunluk.push(site ? `${is} ${site}` : is);
  };
  let kilit = false;
  const kilitle = async (is: string) => {
    if (kilit) throw new Error(`${is}: yayın kilidi dolu`);
    kilit = true;
    await new Promise((r) => setTimeout(r, 5));
    kilit = false;
    kaydet(is);
  };
  return {
    sunucuyuAc: async () => {
      kaydet("sunucu");
      return "192.0.2.10";
    },
    sunucuAdresi: () => "192.0.2.10",
    gizliKopyayiKur: (_ip, ortam) => kaydet("gizli-kopya", ortam),
    veritabaniniKur: (_ip, ortam, kodlar) => kaydet("veritabani", `${ortam}:${kodlar.join(",")}`),
    // Gerçekteki yayın kilidi gibi: bitmemiş kilitli iş varken ikincisi başlarsa düşer (akış beklemezse).
    adresleriKur: () => kilitle("adresler"),
    hataIzlemeyiKur: () => kilitle("hata-izleme"),
    siteyiGeriYukle: (_ip, p) => kaydet("geri-yukle", p.kodAdi),
    cekirdegiYayinla: async (_ip, p) => kaydet("yayin", p.kodAdi),
    dogrula: () => kaydet("dogrula"),
    bagla: () => kaydet("bagla"),
  };
};

const yurut = async (
  g: {
    kip?: "prova" | "gercek";
    durum?: FelaketDurumu | null | undefined;
    onay?: string[];
    dusur?: { is: string; site?: string };
    sonAdim?: string;
  } = {},
) => {
  const gunluk: string[] = [];
  const yazilanlar: FelaketDurumu[] = [];
  let saat = Date.parse("2026-12-08T10:00:00Z");
  let hata: Error | undefined;
  let sonuc: Awaited<ReturnType<typeof felaketiYurut>> | undefined;
  try {
    sonuc = await felaketiYurut({
      kip: g.kip ?? "prova",
      planlar,
      isler: sahteIsler(gunluk, g.dusur),
      durum: g.durum ?? null,
      durumuYaz: (d) => yazilanlar.push(structuredClone(d)),
      onaylananAdimlar: g.onay ?? [],
      sonAdim: g.sonAdim,
      yaz: () => {},
      simdi: () => {
        saat += 1000;
        return saat;
      },
    });
  } catch (e) {
    hata = e as Error;
  }
  return { gunluk, son: yazilanlar.at(-1), sonuc, hata };
};

describe("felaket kurulumunun akışı", () => {
  it("provada adımlar tarifin sırasıyla, sahip paneli sitelerden önce, bağlama yok", async () => {
    const { gunluk, sonuc } = await yurut();
    expect(sonuc?.sonuc).toBe("bitti");
    expect(gunluk).toEqual([
      "sunucu",
      "gizli-kopya deneme",
      "veritabani deneme:altyapi--sahip,ornek-magaza,toprak-atolye,yayinsiz",
      "adresler",
      "hata-izleme",
      "geri-yukle altyapi--sahip",
      "yayin altyapi--sahip",
      "geri-yukle ornek-magaza",
      "geri-yukle toprak-atolye",
      "geri-yukle yayinsiz",
      "yayin ornek-magaza",
      "yayin toprak-atolye",
      "dogrula",
    ]);
    // Yedeksiz site hiçbir adımda yok, yayın kaydı olmayanın yayını yok.
    expect(gunluk.join(" ")).not.toContain("yedeksiz");
    expect(gunluk).not.toContain("yayin yayinsiz");
  });

  it("gerçek kipte onaylı adımda durur, onayla sürer ve bağlama adımına kadar gider", async () => {
    const ilk = await yurut({ kip: "gercek" });
    expect(ilk.sonuc).toMatchObject({ sonuc: "onay-bekliyor", adim: "adresler" });
    expect(ilk.gunluk).toEqual([
      "sunucu",
      "gizli-kopya deneme",
      "veritabani deneme:altyapi--sahip,ornek-magaza,toprak-atolye,yayinsiz",
    ]);
    const ikinci = await yurut({ kip: "gercek", durum: ilk.son, onay: ["adresler"] });
    expect(ikinci.sonuc).toMatchObject({ sonuc: "onay-bekliyor", adim: "baglama" });
    expect(ikinci.gunluk[0]).toBe("adresler");
    expect(ikinci.gunluk.at(-1)).toBe("dogrula");
    const son = await yurut({ kip: "gercek", durum: ikinci.son, onay: ["baglama"] });
    expect(son.gunluk).toEqual(["bagla"]);
    expect(son.sonuc?.sonuc).toBe("bitti");
  });

  it("yarıda kalan adımda bitmiş site atlanır, biten adım yeniden yapılmaz", async () => {
    const ilk = await yurut({ dusur: { is: "geri-yukle", site: "toprak-atolye" } });
    expect(ilk.hata?.message).toBe("geri-yukle düştü");
    expect(ilk.son?.adimlar["siteler"]).toBeUndefined();
    expect(Object.keys(ilk.son?.siteler["siteler"] ?? {})).toEqual(["deneme/ornek-magaza"]);
    const ikinci = await yurut({ durum: ilk.son });
    expect(ikinci.gunluk).toEqual([
      "geri-yukle toprak-atolye",
      "geri-yukle yayinsiz",
      "yayin ornek-magaza",
      "yayin toprak-atolye",
      "dogrula",
    ]);
  });

  it("son adımda durur, sonraki çalışma oradan sürer", async () => {
    const ilk = await yurut({ sonAdim: "sunucu" });
    expect(ilk.sonuc).toMatchObject({ sonuc: "durdu", adim: "sunucu" });
    expect(ilk.gunluk).toEqual(["sunucu"]);
    const ikinci = await yurut({ durum: ilk.son });
    expect(ikinci.gunluk[0]).toBe("gizli-kopya deneme");
  });

  it("süreler adım adım ve toplam yazılır", async () => {
    const { son } = await yurut();
    const satirlar = sureSatirlari(son as FelaketDurumu);
    expect(satirlar[0]).toMatch(/^ {2}sunucu +1 sn$/);
    expect(satirlar.at(-1)).toMatch(/^ {2}toplam +\d+ dk$/);
  });
});
