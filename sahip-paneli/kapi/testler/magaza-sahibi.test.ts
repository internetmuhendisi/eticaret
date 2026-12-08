// Mağaza sahibinin sınırları: sahip paneli (kart 0460, planlar/teslim-sonrasi.md "Mağaza sahibinin sınırları").
// Bir sitenin mağaza sahibi (tam yetkili rol) geçerli oturumuyla, sitenin ve sahip panelinin çerez adlarıyla, sahip
// panelinin hiçbir sayfasını ve hiçbir ucunu açamaz; uçlar hiçbir şey yazmaz. Uç ve sayfa listesi uygulamanın dosyalarından
// okunur: yeni uç ve sayfa kendiliğinden denenir.

import { randomBytes } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { uclariOku } from "../../../cekirdek/kapi/testler/erisim-denemesi";
import { oturumCerezAdlari, sahipOturumu } from "../../../cekirdek/kayitlar/oturum";
import { roller, yoneticiRolleri } from "../../../cekirdek/moduller/ekip/model";
import { hesapAc, oturumAc } from "../../../cekirdek/moduller/oturum/servis";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeSitesiAc,
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { sahipHesabiAc } from "../../hesap";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { sahipYoklamasi } from "../korumasi";

const kok = "https://sahip.test";
const ad = `sahip_sinir_${randomBytes(4).toString("hex")}`;
const sifre = randomBytes(24).toString("base64url");
const eskiAdres = process.env["VERITABANI_ADRESI"];
const appKlasoru = join(import.meta.dirname, "..", "..", "app");
let vt: Veritabani;
let site: Awaited<ReturnType<typeof denemeSitesiAc>>;
let cerezDizileri: Record<string, string>[] = [];

// Oturumsuz istekte de başarı dönen uçlar: sağlık yalnız okur, çıkış yalnız çerezleri siler (satır sayıları yine
// ölçülür). Başka uç buraya gerekçesiyle eklenir.
const oturumsuzBasarili = new Set([
  "GET /kapi/herkese-acik/saglik",
  "POST /kapi/herkese-acik/cikis",
]);

const cerezBasligi = (degerler: Record<string, string>): string =>
  Object.entries(degerler)
    .map(([ad, deger]) => `${ad}=${deger}`)
    .join("; ");

let istemci = 0;
const yeniIstemci = (): string => `10.97.${Math.floor(++istemci / 250)}.${istemci % 250}`;

// Sahip panelinin veritabanındaki bütün satırların sayısı: hiçbir uç yazmamalı.
const satirSayilari = async (): Promise<Record<string, number>> => {
  const tablolar = await vt.execute<{ ad: string }>(
    sql`select table_name as ad from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'`,
  );
  const sayilar: Record<string, number> = {};
  for (const { ad: tablo } of tablolar.rows) {
    const [satir] = (
      await vt.execute<{ n: number }>(sql`select count(*)::int as n from ${sql.identifier(tablo)}`)
    ).rows;
    sayilar[tablo] = satir?.n ?? 0;
  }
  return sayilar;
};

// (panel) altındaki sayfaların adresleri; değişken parçaya uydurma değer konur.
const panelSayfalari = (): string[] =>
  readdirSync(join(appKlasoru, "(panel)"), { recursive: true, encoding: "utf8" })
    .filter((dosya) => /(^|\/)page\.tsx$/.test(dosya))
    .map((dosya) =>
      `/${dosya.replace(/(^|\/)page\.tsx$/, "")}`
        .replace(/\[ortam\]/, "canli")
        .replace(/\[[^\]]+\]/g, "deneme"),
    )
    .toSorted();

beforeAll(async () => {
  await denemeVeritabaniAc(ad, sifre);
  const sahipAdresi = adres(ad, sifre, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await sahipHesabiAc(vt, {
    eposta: `altyapi-${randomBytes(3).toString("hex")}@sahip.test`,
    sifre: "uzun-bir-deneme-sifresi",
  });
  await baglantiyiKapat();
  vi.stubEnv("VERITABANI_ADRESI", sahipAdresi);
  site = await denemeSitesiAc("sahip-sinir");
  // Sitenin mağaza sahibi: tam yetkili rol.
  const { hesapKimligi } = await hesapAc(site.vt, "yonetici", {
    eposta: `magaza-${randomBytes(3).toString("hex")}@sahip.test`,
    sifre: "uzun-bir-deneme-sifresi",
  });
  const [rol] = await site.vt
    .select({ kimlik: roller.kimlik })
    .from(roller)
    .where(eq(roller.kod, "magaza-sahibi"));
  if (rol === undefined) throw new Error("mağaza sahibi rolü yok");
  await site.vt
    .insert(yoneticiRolleri)
    .values({ yonetici_kimligi: hesapKimligi, rol_kimligi: rol.kimlik });
  const anahtarlar = await oturumAc(site.vt, "yonetici", hesapKimligi, 3600);
  cerezDizileri = [
    {
      [oturumCerezAdlari.yonetici.kisa]: anahtarlar.kisaAnahtar,
      [oturumCerezAdlari.yonetici.yenileme]: anahtarlar.yenilemeAnahtari,
    },
    {
      [sahipOturumu.cerezAdlari.kisa]: anahtarlar.kisaAnahtar,
      [sahipOturumu.cerezAdlari.yenileme]: anahtarlar.yenilemeAnahtari,
    },
  ];
});

afterAll(async () => {
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  await site?.sil();
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

describe("mağaza sahibinin oturumu sahip panelini açmaz", () => {
  it("panelin her sayfası girişe yönlenir", async () => {
    const sayfalar = panelSayfalari();
    expect(sayfalar).toContain("/");
    expect(sayfalar.length).toBeGreaterThan(8);
    const acilanlar: string[] = [];
    for (const yol of sayfalar) {
      for (const cerez of cerezDizileri) {
        const { yonlendir } = await sahipYoklamasi(
          new Request(`${kok}${yol}`, { headers: { cookie: cerezBasligi(cerez) } }),
        );
        if (yonlendir === null || !yonlendir.startsWith("/giris"))
          acilanlar.push(`${yol}: ${String(yonlendir)}`);
      }
    }
    expect(acilanlar).toEqual([]);
  });

  it("hiçbir uç açılmaz, hiçbir şey yazılmaz", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const uclar = await uclariOku(join(appKlasoru, "kapi"));
    expect(uclar.length).toBeGreaterThan(10);
    const once = await satirSayilari();
    const acilanlar: string[] = [];
    for (const { baslik, yontem, yol, uc } of uclar) {
      for (const cerez of cerezDizileri) {
        const yanit = await uc(
          new Request(`${kok}${yol}`, {
            method: yontem,
            headers: {
              "content-type": "application/json",
              cookie: cerezBasligi(cerez),
              "x-forwarded-for": yeniIstemci(),
            },
            ...(yontem === "GET" ? {} : { body: "{}" }),
          }),
        );
        await yanit.text();
        if (oturumsuzBasarili.has(baslik)) continue;
        if (yanit.status < 400 || yanit.status >= 500) acilanlar.push(`${baslik}: ${yanit.status}`);
      }
    }
    vi.restoreAllMocks();
    expect(acilanlar).toEqual([]);
    expect(await satirSayilari()).toEqual(once);
  }, 60_000);
});
