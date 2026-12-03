// Sahip panelinin yoklaması gerçek veritabanı ve sahte sitelerle (kart 0399, karar 0239). Sahte siteler gerçek HTTP
// sunucularıdır: doğru cevap, eski çekirdek (404), anahtarı kabul etmeyen, bakımda (503), yavaş, kapalı, bozuk ve
// yeni biçimli cevap. Sunucunun kayıtları geçici klasördedir (yayın kaydı, kimlik, yedek kaydının kopyası, açılış
// sonucu). Yerel veritabanı kutusu açık olmalı (pnpm veritabani-baslat).
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { oturumCerezleri } from "../../../cekirdek/kapi/oturum-cerezi";
import { siteninSahipAnahtari } from "../../../cekirdek/kapi/sahip-anahtari";
import { sahipOturumu } from "../../../cekirdek/kayitlar/oturum";
import { oturumAc } from "../../../cekirdek/moduller/oturum/servis";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { sahipHesabiAc } from "../../hesap";
import { sitelerUcu, yoklamaUcu } from "../../kapi/siteler";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { yoneticiler } from "../../veritabani/tablolar";
import { sunucudakiSiteler } from "../kaynaklar";
import { siteDurumlari } from "../model";
import { cevabiSiniflandir, siteyeSor } from "../sor";
import { sitelerinVerisi } from "../veri";
import { yoklamaYap } from "../yoklama";

const ad = `sahip_yoklama_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const ana = randomBytes(32).toString("hex");
const kok = mkdtempSync(join(tmpdir(), "sahip-kayitlari-"));
const eskiAdres = process.env["VERITABANI_ADRESI"];
let vt: Veritabani;

// Geçerli bir durum cevabı (sitenin servisinin biçimi).
const durum = (ek: Record<string, unknown> = {}) => ({
  bicim: 1,
  an: "2026-12-03T10:00:00.000Z",
  cekirdek: { surum: "0.89.0", iz: "v1:deneme" },
  eklentiler: [],
  satis: { satista: false, siparisAliyor: true },
  isler: {
    hatali: { toplam: 1, turler: { "eposta-gonder": 1 } },
    bekleyen: { toplam: 0, enEskiSaniye: null },
  },
  siparisler: {
    paraBirimi: "TRY",
    bugun: { ciro: 2500, siparis: 1 },
    yediGun: { ciro: 9000, siparis: 3 },
    odemeBekleyen: 0,
    bakilacak: 0,
    iade: 0,
  },
  acilis: null,
  ...ek,
});

type Davranis = "tamam" | "eski" | "bakim" | "yavas" | "damla" | "bozuk" | "yeni-bicim" | "html";
const sunucular: Server[] = [];
// Sahte site: doğru anahtarla gelirse davranışını uygular, yanlış anahtarla 401.
const sahteSite = async (kodAdi: string, davranis: Davranis): Promise<string> => {
  const beklenen = siteninSahipAnahtari(ana, "deneme", kodAdi);
  const sunucu = createServer((istek, yanit) => {
    const zarf = (kod: number, govde: unknown) => {
      yanit.writeHead(kod, { "content-type": "application/json" });
      yanit.end(JSON.stringify(govde));
    };
    if (davranis === "eski") return zarf(404, { basarili: false, hata: { kod: "bulunamadi" } });
    if (istek.url !== "/kapi/sahip/durum") return zarf(404, {});
    if (istek.headers.authorization !== `Bearer ${beklenen}`) {
      return zarf(401, { basarili: false, hata: { kod: "oturum-yok" } });
    }
    if (davranis === "bakim")
      return zarf(503, { basarili: false, hata: { kod: "hizmet-kullanilamiyor" } });
    if (davranis === "yavas") {
      setTimeout(() => zarf(200, { basarili: true, veri: durum() }), 5000);
      return;
    }
    // Gövdeyi damla damla verir: bağlantı hiç boşta kalmaz, yalnız bütün cevabın süresi onu keser.
    if (davranis === "damla") {
      yanit.writeHead(200, { "content-type": "application/json" });
      const damla = setInterval(() => yanit.write(" "), 200);
      setTimeout(() => {
        clearInterval(damla);
        yanit.end(JSON.stringify({ basarili: true, veri: durum() }));
      }, 6000);
      return;
    }
    if (davranis === "bozuk") return zarf(200, { basarili: true, veri: { bicim: 1 } });
    if (davranis === "html") {
      yanit.writeHead(200, { "content-type": "text/html" });
      return yanit.end("<html></html>");
    }
    if (davranis === "yeni-bicim") {
      return zarf(200, {
        basarili: true,
        veri: durum({ bicim: 2, gelecektekiAlan: { sayi: 3 } }),
      });
    }
    return zarf(200, { basarili: true, veri: durum() });
  });
  await new Promise<void>((coz) => sunucu.listen(0, "127.0.0.1", coz));
  sunucular.push(sunucu);
  return `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}`;
};

// Sunucudaki yayın kaydı ve kimlik (yayın klasörünün düzeni).
const siteKur = (kodAdi: string, adresi: string, { surum = "0.89.0" } = {}) => {
  const klasor = join(kok, "yayin", "deneme", kodAdi);
  mkdirSync(join(klasor, "3", "site"), { recursive: true });
  writeFileSync(join(klasor, "etkin"), "3\n");
  const kayit = (no: number, sonuc: string) =>
    JSON.stringify({
      no,
      tur: "yayin",
      etkin: no,
      kayit: "abc",
      surum,
      goruntu: "g",
      zaman: `2026-12-0${no}T10:00:00Z`,
      sonuc,
      degisiklikToplami: 1,
      degisiklikNotlari: [],
    });
  writeFileSync(join(klasor, "kayit.jsonl"), `${kayit(3, "basarili")}\n${kayit(4, "basarisiz")}\n`);
  writeFileSync(
    join(klasor, "3", "site", "kimlik.json"),
    JSON.stringify({
      kodAdi,
      gorunenAd: `Ad ${kodAdi}`,
      tur: "demo",
      adresler: { deneme: adresi },
      cekirdekSurumu: surum,
      teslimDurumu: { magazaSahibiHesabi: "gerekmez" },
    }),
  );
};

const kayitlar = () => vt.select().from(siteDurumlari);

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  const sahipAdresi = adres(ad, vtSifresi, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = sahipAdresi;
});
beforeEach(async () => {
  await vt.delete(siteDurumlari);
  rmSync(join(kok, "yayin"), { recursive: true, force: true });
  rmSync(join(kok, "okuma"), { recursive: true, force: true });
});
afterAll(async () => {
  for (const sunucu of sunucular) sunucu.close();
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
  rmSync(kok, { recursive: true, force: true });
});

const sor = (adresi: string, anahtar: string) => siteyeSor(adresi, anahtar, { zamanAsimiMs: 1500 });

describe("siteye soru", () => {
  it("her cevap kendi sonucunu alır; yeni biçimin bilinmeyen alanı okumayı düşürmez", async () => {
    const anahtari = (kod: string) => siteninSahipAnahtari(ana, "deneme", kod);
    expect((await sor(await sahteSite("a", "tamam"), anahtari("a"))).sonuc).toBe("tamam");
    expect((await sor(await sahteSite("b", "eski"), anahtari("b"))).sonuc).toBe("durum-ucu-yok");
    // Başka sitenin anahtarı reddedilir.
    expect((await sor(await sahteSite("c", "tamam"), anahtari("d"))).sonuc).toBe("reddedildi");
    expect((await sor(await sahteSite("e", "bakim"), anahtari("e"))).sonuc).toBe("bakimda");
    const yavas = await sor(await sahteSite("f", "yavas"), anahtari("f"));
    expect(yavas).toMatchObject({ sonuc: "ulasilamadi", ayrinti: "zaman aşımı" });
    expect(yavas.sureMs).toBeLessThan(3000);
    const damla = await sor(await sahteSite("f2", "damla"), anahtari("f2"));
    expect(damla).toMatchObject({ sonuc: "ulasilamadi", ayrinti: "zaman aşımı" });
    expect(damla.sureMs).toBeLessThan(3000);
    expect((await sor(await sahteSite("g", "bozuk"), anahtari("g"))).sonuc).toBe("gecersiz-cevap");
    expect((await sor(await sahteSite("h", "html"), anahtari("h"))).sonuc).toBe("gecersiz-cevap");
    const yeni = await sor(await sahteSite("i", "yeni-bicim"), anahtari("i"));
    expect(yeni.sonuc).toBe("tamam");
    expect(yeni.cevap).toMatchObject({ bicim: 2, gelecektekiAlan: { sayi: 3 } });
    // Kapalı site (kimsenin dinlemediği port).
    const kapali = await sahteSite("j", "tamam");
    await new Promise((coz) => sunucular.at(-1)?.close(coz));
    expect((await sor(kapali, anahtari("j"))).sonuc).toBe("ulasilamadi");
  });

  it("eski biçimdeki cevap okunur: sonradan eklenen isteğe bağlı alan yoksa da geçerlidir", () => {
    // Biçim 1'in alanları; gelecekte eklenen alan isteğe bağlıdır (sema.ts), bugün yoktur.
    const eski = cevabiSiniflandir({
      durum: 200,
      govde: JSON.stringify({ basarili: true, veri: durum() }),
    });
    expect(eski.sonuc).toBe("tamam");
    // Zorunlu bir alanı eksik cevap biçime uymaz, alanın adı söylenir.
    const { cekirdek: _c, ...eksik } = durum();
    const bozuk = cevabiSiniflandir({
      durum: 200,
      govde: JSON.stringify({ basarili: true, veri: eksik }),
    });
    expect(bozuk).toMatchObject({ sonuc: "gecersiz-cevap" });
    expect(bozuk.ayrinti).toContain("cekirdek");
  });
});

describe("yoklama", () => {
  it("yavaş ve kapalı site ötekileri bekletmez; son cevap saklanır, kapanan sitenin son bilinen durumu kalır", async () => {
    siteKur("hizli", await sahteSite("hizli", "tamam"));
    siteKur("yavas", await sahteSite("yavas", "yavas"));
    siteKur("yavas-b", await sahteSite("yavas-b", "yavas"));
    siteKur("yavas-c", await sahteSite("yavas-c", "damla"));
    siteKur("eski", await sahteSite("eski", "eski"), { surum: "0.86.0" });
    siteKur("bakimda", await sahteSite("bakimda", "bakim"));
    const kapanacak = await sahteSite("kapanacak", "tamam");
    const kapanacakSunucu = sunucular.at(-1);
    siteKur("kapanacak", kapanacak);
    const siteler = sunucudakiSiteler(kok);
    expect(siteler.map((s) => s.kodAdi)).toEqual([
      "bakimda",
      "eski",
      "hizli",
      "kapanacak",
      "yavas",
      "yavas-b",
      "yavas-c",
    ]);

    const bas = performance.now();
    const ozet = await yoklamaYap(vt, { siteler, ana, sor });
    // Bütün yoklama en yavaş sitenin zaman aşımı kadar sürer (1,5 sn), üç yavaş site sırayla beklenmez (4,5 sn olurdu).
    expect(performance.now() - bas).toBeLessThan(3000);
    expect(ozet).toMatchObject({
      durum: "bitti",
      siteler: 7,
      sonuclar: { tamam: 2, ulasilamadi: 3, "durum-ucu-yok": 1, bakimda: 1 },
    });
    const ilk = new Map((await kayitlar()).map((s) => [s.site, s]));
    expect(ilk.get("deneme/hizli")).toMatchObject({ sonuc: "tamam", cevap: durum() });
    expect(ilk.get("deneme/yavas")).toMatchObject({ sonuc: "ulasilamadi", cevap: null });
    expect(ilk.get("deneme/eski")).toMatchObject({ sonuc: "durum-ucu-yok", cevap: null });
    const cevapAni = ilk.get("deneme/kapanacak")?.cevap_zamani;
    expect(cevapAni).toBeInstanceOf(Date);

    // Site kapanır: sonuç ve deneme anı değişir, son geçerli cevap ve anı kalır.
    await new Promise((coz) => kapanacakSunucu?.close(coz));
    await yoklamaYap(vt, { siteler, ana, sor });
    const kapali = (await kayitlar()).find((s) => s.site === "deneme/kapanacak");
    expect(kapali).toMatchObject({ sonuc: "ulasilamadi", cevap: durum(), cevap_zamani: cevapAni });
    expect(kapali?.deneme_zamani.getTime()).toBeGreaterThan(cevapAni?.getTime() ?? 0);
  });

  it("aynı anda iki yoklamadan biri çalışır, öteki beklemeden döner", async () => {
    siteKur("yavas2", await sahteSite("yavas2", "yavas"));
    const siteler = sunucudakiSiteler(kok);
    const [bir, iki] = await Promise.all([
      yoklamaYap(vt, { siteler, ana, sor }),
      new Promise((coz) => setTimeout(coz, 200)).then(() => yoklamaYap(vt, { siteler, ana, sor })),
    ]);
    expect([bir.durum, iki.durum].sort()).toEqual(["bitti", "suruyor"]);
  });

  it("ana anahtar yoksa siteye istek gitmez", async () => {
    siteKur("hizli2", await sahteSite("hizli2", "tamam"));
    let istek = 0;
    await yoklamaYap(vt, {
      siteler: sunucudakiSiteler(kok),
      ana: null,
      sor: async (...g) => {
        istek += 1;
        return sor(...g);
      },
    });
    expect(istek).toBe(0);
    expect((await kayitlar())[0]).toMatchObject({ sonuc: "reddedildi" });
  });
});

describe("sitelerin verisi", () => {
  it("kimlik, yayın, yedek, açılış ve yoklama bir arada; okunamayan kaynak yalnız kendi bilgisini boşaltır", async () => {
    siteKur("bir", await sahteSite("bir", "tamam"));
    siteKur("iki", await sahteSite("iki", "eski"));
    // İkinci sitenin kimliği bozuk.
    writeFileSync(join(kok, "yayin", "deneme", "iki", "3", "site", "kimlik.json"), "{");
    const simdi = new Date("2026-12-03T12:00:00Z");
    mkdirSync(join(kok, "okuma", "acilis", "deneme"), { recursive: true });
    const yedek = (site: string, tur: string, zaman: string, sonuc = "basarili") =>
      JSON.stringify({ zaman, ortam: "deneme", site, tur, sonuc, sebep: "", dosya: "", boyut: 1 });
    writeFileSync(
      join(kok, "okuma", "yedek-kaydi.jsonl"),
      [
        yedek("bir", "gece", "2026-12-03T01:00:00Z"),
        yedek("bir", "dosya", "2026-12-03T01:00:00Z"),
        yedek("bir", "ikinci", "2026-12-03T01:10:00Z"),
        yedek("bir", "prova", "2026-11-30T01:00:00Z"),
        yedek("iki", "gece", "2026-12-01T01:00:00Z"),
        "{yarım",
      ].join("\n"),
    );
    const acilis = { zaman: "2026-12-02T10:00:00Z", maddeler: [] };
    writeFileSync(join(kok, "okuma", "acilis", "deneme", "bir.json"), JSON.stringify(acilis));
    await yoklamaYap(vt, { siteler: sunucudakiSiteler(kok), ana, sor });

    const [bir, iki] = await sitelerinVerisi(vt, { kok, simdi });
    expect(bir).toMatchObject({
      anahtar: "deneme/bir",
      kimlik: { gorunenAd: "Ad bir", tur: "demo", cekirdekSurumu: "0.89.0" },
      yayin: { etkin: 3, etkinSurum: "0.89.0", son: { no: 4, sonuc: "basarisiz" } },
      yedek: {
        sonGece: { zaman: "2026-12-03T01:00:00Z" },
        sonIkinci: { zaman: "2026-12-03T01:10:00Z" },
        sonProva: { zaman: "2026-11-30T01:00:00Z" },
        sorunlar: [],
      },
      acilis,
      yoklama: { sonuc: "tamam", cevap: durum() },
      okunamayan: [],
    });
    expect(iki).toMatchObject({
      kimlik: null,
      okunamayan: ["kimlik.json"],
      // Kimliği okunamayan sitenin adresi bilinmez: sorulmaz.
      yoklama: { sonuc: "ulasilamadi", ayrinti: "adres yok" },
      acilis: null,
    });
    expect(iki?.yedek?.sorunlar).toEqual(
      expect.arrayContaining([
        expect.stringContaining("gece yedeği 26 saatten eski"),
        "dosya yedeği kaydı yok",
        "ikinci kopya kaydı yok",
      ]),
    );
    // Yedek kaydının kopyası yoksa yedek bilinmez, okunamayan olarak söylenir.
    rmSync(join(kok, "okuma", "yedek-kaydi.jsonl"));
    const [kopyasiz] = await sitelerinVerisi(vt, { kok, simdi });
    expect(kopyasiz).toMatchObject({ yedek: null, okunamayan: ["yedek-kaydi.jsonl"] });
  });
});

describe("uçlar", () => {
  it("oturumsuz istek reddedilir; oturumla veri ve yoklama gelir", async () => {
    process.env["SUNUCU_KAYITLARI"] = kok;
    process.env["SAHIP_ANA_ANAHTARI"] = ana;
    try {
      siteKur("bir2", await sahteSite("bir2", "tamam"));
      const eposta = `uc-${randomBytes(3).toString("hex")}@sahip.test`;
      await sahipHesabiAc(vt, { eposta, sifre: "uzun-bir-deneme-sifresi" });
      const [hesap] = await vt.select({ kimlik: yoneticiler.kimlik }).from(yoneticiler);
      const anahtarlar = await oturumAc(vt, "yonetici", hesap?.kimlik ?? "", 3600);
      const cerez = oturumCerezleri("yonetici", anahtarlar, 3600, sahipOturumu.cerezAdlari)
        .map((satir) => satir.split(";")[0])
        .join("; ");
      const iste = (uc: typeof sitelerUcu, yontem: string, oturum?: string) =>
        uc(
          new Request("https://sahip.test/kapi/herkese-acik/x", {
            method: yontem,
            headers: {
              "x-forwarded-for": `10.98.${Math.floor(Math.random() * 250)}.1`,
              "content-type": "application/json",
              ...(oturum === undefined ? {} : { cookie: oturum }),
            },
            ...(yontem === "POST" ? { body: "{}" } : {}),
          }),
        );
      for (const [uc, yontem] of [
        [sitelerUcu, "GET"],
        [yoklamaUcu, "POST"],
      ] as const) {
        const yanit = await iste(uc, yontem);
        expect(yanit.status).toBe(401);
      }
      expect(await kayitlar()).toEqual([]);
      const yoklama = await iste(yoklamaUcu, "POST", cerez);
      expect(yoklama.status).toBe(200);
      const veri = await iste(sitelerUcu, "GET", cerez);
      expect(veri.status).toBe(200);
      const { siteler } = (await veri.json()).veri;
      expect(siteler).toHaveLength(1);
      expect(siteler[0]).toMatchObject({ anahtar: "deneme/bir2", yoklama: { sonuc: "tamam" } });
    } finally {
      delete process.env["SUNUCU_KAYITLARI"];
      delete process.env["SAHIP_ANA_ANAHTARI"];
    }
  });
});
