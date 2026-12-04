// Koşullu geri dönüş (kart 0415, karar 0245): "geri alınabilir" notlu ama yalnız bir koşulda eski kodla çalışan
// değişiklik. Karar kuralları, kaydın tutarlılığı, koşul sorgusunun gerçek veritabanında doğruluğu ve geri dönüş
// akışının sahte sunucuda koşul tutunca kutuya dokunmadan durması.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { calisanSite } from "../../cekirdek/ayar-semasi/calisan-site.ts";
import type { Site } from "../../cekirdek/ayar-semasi/site-klasoru.ts";
import { sistemIslemi } from "../../cekirdek/kayitlar/degisiklik-islemleri.ts";
import { kanalSiparisi } from "../../cekirdek/moduller/siparis/kanal.ts";
import { urunBirimleri } from "../../cekirdek/moduller/urun/model.ts";
import { siteninUrunServisi } from "../../cekirdek/moduller/urun/servis.ts";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import {
  degisiklikDosyalari,
  degisiklikKlasoru,
  geriDonusNotlari,
} from "../../cekirdek/veritabani/guncelle.ts";
import { denemeSitesiAc } from "../../cekirdek/veritabani/testler/deneme-sitesi.ts";
import {
  geriDonusKosullari,
  kosulluDegisiklikler,
  kosulOlcumBetigi,
  kosulSonucu,
} from "../geri-donus-kosullari.mts";
import type { YayinKaydi } from "../yayin.mts";

const { sahte } = vi.hoisted(() => ({
  sahte: {
    kayitlar: "",
    kosulCevabi: { status: 0 as number, stdout: "f", stderr: "" },
    durdurmaDurumu: 0,
    cagrilar: [] as string[],
  },
}));

// Sunucu sahte ssh ile canlandırılır: kilit, kayıt, yayındaki siteler, yayın klasörleri, koşul sorgusu ve kutu.
// Kutuyu açan betik hep düşer: koşul serbest bıraktığında akışın kutuya ulaştığı ölçülür, gerçek açılış ölçülmez.
vi.mock("../sunucu.mts", async (asil) => ({
  ...(await asil<typeof import("../sunucu.mts")>()),
  sshKomutu: (_ipv4: string, komut: string, secenek?: { girdi?: string }) => {
    const girdi = secenek?.girdi ?? "";
    const tamam = (stdout = "") => ({ status: 0, stdout, stderr: "" });
    if (girdi.includes("KOSUL_SONU")) {
      // Koşul ortamın veritabanı kutusunda, sitenin kullanıcısıyla sorulur.
      if (
        !girdi.includes(
          "docker exec -i veritabani-deneme psql -U site_ornek_magaza -d site_ornek_magaza",
        )
      ) {
        throw new Error(`Koşul yanlış yerde soruldu: ${girdi.slice(0, 160)}`);
      }
      sahte.cagrilar.push("kosul");
      return sahte.kosulCevabi;
    }
    if (girdi.includes("docker stop") && girdi.includes("ornek-magaza")) {
      sahte.cagrilar.push("arka-durdur");
      return {
        status: sahte.durdurmaDurumu,
        stdout: "",
        stderr: sahte.durdurmaDurumu ? "sahte: durmadı" : "",
      };
    }
    if (girdi.includes("docker start")) {
      sahte.cagrilar.push("arka-baslat");
      return tamam();
    }
    if (komut.includes("cat >> ")) {
      sahte.cagrilar.push("kayit-yaz");
      return tamam();
    }
    if (komut.includes("mkdir ")) return tamam();
    if (komut.includes("rm -rf ")) return tamam();
    if (komut.includes("kayit.jsonl")) return tamam(sahte.kayitlar);
    if (komut.includes('cat "$d/etkin"')) return tamam("ornek-magaza 2\n");
    if (komut.includes("basename")) return tamam("1\n2\n");
    if (komut === "bash -s") {
      sahte.cagrilar.push(girdi.includes("docker compose") ? "kutu" : "betik");
      return { status: 1, stdout: "", stderr: "sahte: kutu açılmadı" };
    }
    throw new Error(`Tanınmayan komut: ${komut.slice(0, 120)}`);
  },
}));

const { geriDon, geriDonusHedefi } = await import("../yayin.mts");

// Yerel veritabanı kutusu (compose'un adı ortama göre değişir: COMPOSE_PROJECT_NAME).
const kok = join(import.meta.dirname, "..", "..");
const yerelKutu = (): string => {
  const sonuc = spawnSync(
    "docker",
    [
      "compose",
      "-f",
      join(kok, "sunucu", "compose.yaml"),
      "--env-file",
      join(kok, ".env"),
      "ps",
      "-q",
      "veritabani",
    ],
    { encoding: "utf8" },
  );
  const kutu = sonuc.stdout.trim();
  if (sonuc.status !== 0 || !kutu)
    throw new Error(`Yerel veritabanı kutusu bulunamadı: ${sonuc.stderr}`);
  return kutu;
};

const adlar = degisiklikDosyalari(degisiklikKlasoru).map(({ ad }) => ad);
const notlar = geriDonusNotlari(degisiklikKlasoru);
const sira0084 = adlar.indexOf("0084_dis-kanal-siparisi");

const kayit = (ek: Partial<YayinKaydi>): YayinKaydi => ({
  no: 1,
  tur: "yayin",
  etkin: 1,
  kayit: "a".repeat(40),
  surum: "0.1.0",
  goruntu: "sha256:1",
  zaman: "2026-12-04T10:00:00.000Z",
  sonuc: "basarili",
  degisiklikToplami: 1,
  degisiklikNotlari: ["geri alınabilir"],
  ...ek,
});

// 0084'ten önceki yayın (0.85.0) ve bugünkü yayın.
const ikiYayin = (onceki: number) => [
  kayit({
    no: 1,
    etkin: 1,
    surum: "0.85.0",
    degisiklikToplami: onceki,
    degisiklikNotlari: notlar.slice(0, onceki),
  }),
  kayit({
    no: 2,
    etkin: 2,
    surum: "0.92.0",
    degisiklikToplami: notlar.length,
    degisiklikNotlari: notlar,
  }),
];

describe("koşulun kaydı", () => {
  it("her koşul uygulanmış bir değişikliğin adıdır ve notu geri alınabilirdir", () => {
    const kosullu = Object.keys(geriDonusKosullari);
    expect(kosullu.length).toBeGreaterThan(0);
    for (const ad of kosullu) {
      const sira = adlar.indexOf(ad);
      expect(sira, ad).toBeGreaterThanOrEqual(0);
      // "yedekten" notlu değişiklikte zaten dönülmez; koşul yalnız geri alınabilir olanda anlamlıdır.
      expect(notlar[sira], ad).toBe("geri alınabilir");
    }
  });

  it("0084 koşulludur", () => {
    expect(sira0084).toBeGreaterThanOrEqual(0);
    expect(Object.hasOwn(geriDonusKosullari, "0084_dis-kanal-siparisi")).toBe(true);
  });
});

describe("koşullu değişiklikler", () => {
  it("dönülecek yayından sonra uygulanmış 0084 bulunur", () => {
    expect(kosulluDegisiklikler([sira0084, adlar.length], adlar)).toEqual([
      "0084_dis-kanal-siparisi",
    ]);
    expect(kosulluDegisiklikler([0, sira0084 + 1], adlar)).toEqual(["0084_dis-kanal-siparisi"]);
  });

  it("dönülecek yayın 0084'ü içeriyorsa sorulmaz", () => {
    expect(kosulluDegisiklikler([sira0084 + 1, adlar.length], adlar)).toEqual([]);
  });

  it("üst uç kullanılmaz: kayda düşmemiş yayının uyguladığı 0084 de sorulur", () => {
    expect(kosulluDegisiklikler([0, sira0084], adlar)).toEqual(["0084_dis-kanal-siparisi"]);
  });

  it("çalışma kopyası kayıttan kısaysa durur", () => {
    expect(() => kosulluDegisiklikler([0, adlar.length + 1], adlar)).toThrow("bilinemez");
  });

  it("başarısız bir yayının uyguladığı 0084 sorulur, dönülecek ve etkin yayın 0084'ten önce olsa da", () => {
    const kayitlar = [
      kayit({
        no: 1,
        etkin: 1,
        degisiklikToplami: sira0084,
        degisiklikNotlari: notlar.slice(0, sira0084),
      }),
      kayit({
        no: 2,
        etkin: 2,
        degisiklikToplami: sira0084,
        degisiklikNotlari: notlar.slice(0, sira0084),
      }),
      kayit({
        no: 3,
        etkin: 3,
        sonuc: "basarisiz",
        degisiklikToplami: notlar.length,
        degisiklikNotlari: notlar,
      }),
    ];
    const sonuc = geriDonusHedefi(kayitlar);
    expect("aralik" in sonuc && kosulluDegisiklikler(sonuc.aralik, adlar)).toEqual([
      "0084_dis-kanal-siparisi",
    ]);
  });

  it("geri dönüşün hedefi aralığı kayıttan verir", () => {
    const sonuc = geriDonusHedefi(ikiYayin(sira0084));
    expect("aralik" in sonuc && sonuc.aralik).toEqual([sira0084, notlar.length]);
  });
});

describe("koşulun kararı", () => {
  it.each([
    ["t", 0, "engel"],
    ["t\n", 0, "engel"],
    ["f", 0, "serbest"],
    ["", 0, "olculemedi"],
    ["evet", 0, "olculemedi"],
    ["f", 1, "olculemedi"],
    ["t", null, "olculemedi"],
  ] as const)("%j (çıkış %s): %s", (stdout, status, beklenen) => {
    expect(kosulSonucu(status, stdout)).toBe(beklenen);
  });

  it("sorgu sitenin kullanıcısıyla çalışır, yöneticiyle değil (karar 0206)", () => {
    const betik = kosulOlcumBetigi("veritabani-deneme", "ornek-magaza", "select true;");
    expect(betik).toContain("psql -U site_ornek_magaza -d site_ornek_magaza");
    expect(betik).not.toContain("-U postgres");
    expect(betik).toContain("ON_ERROR_STOP=1");
  });
});

describe("0084'ün sorgusu gerçek veritabanında", () => {
  let vt: Veritabani;
  let sil: () => Promise<void>;
  let kodAdi: string;
  // Sorgu sunucudaki betiğin kendisiyle, yerel veritabanı kutusunda sitenin kullanıcısıyla çalışır.
  const sor = (): string => {
    const sorgu = geriDonusKosullari["0084_dis-kanal-siparisi"]?.sorgu ?? "";
    const sonuc = spawnSync("bash", ["-s"], {
      input: kosulOlcumBetigi(yerelKutu(), kodAdi, sorgu),
      encoding: "utf8",
    });
    return kosulSonucu(sonuc.status, sonuc.stdout);
  };

  // Çalışan site testin örnek sitesidir (Trendyol sipariş testiyle aynı kalıp); önceki site sonunda geri konur.
  const anahtar = Symbol.for("cekirdek.calisanSite");
  const ortak = globalThis as { [anahtar]?: Site };
  let onceki: Site | undefined;

  beforeAll(async () => {
    const site = await denemeSitesiAc("geri-donus-kosulu");
    ({ vt, sil } = site);
    // Veritabanının adı site_<kod adı>dır (siteVeritabaniAdi); betik kod adından aynı adı kurar.
    kodAdi = new URL(site.baglantiAdresi).pathname
      .slice(1)
      .replace(/^site_/, "")
      .replaceAll("_", "-");
    onceki = ortak[anahtar];
    vi.stubEnv("SITE_KLASORU", "cekirdek/ayar-semasi/testler/ornek-siteler/gecerli");
    delete ortak[anahtar];
  });
  afterAll(async () => {
    if (onceki === undefined) delete ortak[anahtar];
    else ortak[anahtar] = onceki;
    vi.unstubAllEnvs();
    await sil();
  });

  it("kanalın siparişi yokken dönülebilir, kurulunca dönülmez", async () => {
    expect(sor()).toBe("serbest");
    const urun = await siteninUrunServisi(calisanSite()).urunEkle(vt, sistemIslemi("test"), {
      ad: "Deneme Atkı",
      durum: "yayinda",
      vergiSinifi: null,
    });
    const [birim] = await vt
      .select({ kimlik: urunBirimleri.kimlik })
      .from(urunBirimleri)
      .where(eq(urunBirimleri.urun_kimligi, urun));
    await kanalSiparisi(calisanSite()).kur(vt, {
      kanal: "trendyol",
      kanalNumarasi: "TY-KOSUL-1",
      siparisAni: new Date(),
      teslimat: {
        ad: "Deniz",
        soyad: "Yılmaz",
        telefon: "",
        adres: {
          ulke: "TR",
          il: "TR-06",
          ilce: "TR-06-007",
          adres: "Bulvar No: 10",
          postaKodu: "06420",
        },
      },
      fatura: { tur: "bireysel", adresAyni: true },
      kalemler: [{ birim: birim?.kimlik ?? "", adet: 1, birimTutari: 10000, tutar: 10000 }],
    });
    expect(sor()).toBe("engel");
  });
});

describe("geri dönüş akışı (sahte sunucu)", () => {
  beforeEach(() => {
    sahte.cagrilar = [];
    sahte.kosulCevabi = { status: 0, stdout: "f", stderr: "" };
    sahte.durdurmaDurumu = 0;
  });
  const don = () => geriDon({ ipv4: "192.0.2.1", ortam: "deneme", kodAdi: "ornek-magaza" });

  it("kanalın siparişi varsa 0084'ün öncesine dönülmez, kutuya dokunulmaz, nedeni kayda yazılır", async () => {
    sahte.kayitlar = ikiYayin(sira0084)
      .map((k) => JSON.stringify(k))
      .join("\n");
    sahte.kosulCevabi = { status: 0, stdout: "t\n", stderr: "" };
    const sonuc = await don();
    expect(sonuc.sonuc).toBe("basarisiz");
    expect(sonuc.neden).toContain("0084_dis-kanal-siparisi");
    expect(sonuc.neden).toContain("Trendyol");
    // Arka plan süreci koşuldan önce durur (sipariş çekmesin), geri dönüş olmayınca yeniden başlar.
    expect(sahte.cagrilar).toEqual(["arka-durdur", "kosul", "arka-baslat", "kayit-yaz"]);
  });

  it("koşul ölçülemezse de durur", async () => {
    sahte.kayitlar = ikiYayin(sira0084)
      .map((k) => JSON.stringify(k))
      .join("\n");
    sahte.kosulCevabi = { status: 2, stdout: "", stderr: 'relation "siparisler" does not exist' };
    const sonuc = await don();
    expect(sonuc.neden).toContain("ölçülemedi");
    expect(sonuc.neden).toContain("does not exist");
    expect(sahte.cagrilar).toEqual(["arka-durdur", "kosul", "arka-baslat", "kayit-yaz"]);
  });

  it("kanalın siparişi yoksa koşul sorulur ve geri dönüş kutuya geçer", async () => {
    sahte.kayitlar = ikiYayin(sira0084)
      .map((k) => JSON.stringify(k))
      .join("\n");
    const sonuc = await don();
    expect(sahte.cagrilar.slice(0, 3)).toEqual(["arka-durdur", "kosul", "kutu"]);
    expect(sonuc.neden).toContain("sahte: kutu açılmadı");
    // Geri dönüş olmadı: etkin yayının arka plan süreci yeniden başlar.
    expect(sahte.cagrilar.at(-2)).toBe("arka-baslat");
  });

  it("dönülecek yayın 0084'ten sonraysa koşul hiç sorulmaz", async () => {
    sahte.kayitlar = ikiYayin(sira0084 + 1)
      .map((k) => JSON.stringify(k))
      .join("\n");
    await don();
    expect(sahte.cagrilar).not.toContain("kosul");
    expect(sahte.cagrilar).not.toContain("arka-durdur");
    expect(sahte.cagrilar[0]).toBe("kutu");
  });

  it("arka plan süreci durdurulamazsa koşul sorulmaz, hiçbir şeye dokunulmaz", async () => {
    sahte.kayitlar = ikiYayin(sira0084)
      .map((k) => JSON.stringify(k))
      .join("\n");
    sahte.durdurmaDurumu = 1;
    const sonuc = await don();
    expect(sonuc.neden).toContain("arka plan süreci durdurulamadı");
    expect(sahte.cagrilar).toEqual(["arka-durdur", "kayit-yaz"]);
  });
});
