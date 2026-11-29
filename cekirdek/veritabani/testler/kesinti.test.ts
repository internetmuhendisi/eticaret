// Veritabanı kesintisinde hata izleme (kart 0361, karar 0213). Gerçek veritabanıyla.
// Sunucuda ölçülen kayıp: durdurulan veritabanı kutusunun adını çözmek 5 saniye sürer, bağlanma
// denemeleri Node.js'in dört işçili ortak havuzunu doldurur ve araca giden istek sırada düşer.
import { pbkdf2 } from "node:crypto";
import { promises as dns } from "node:dns";
import { Socket } from "node:net";
import { sql } from "drizzle-orm";
import type { PoolClient } from "pg";
import { afterEach, describe, expect, it } from "vitest";
import { hataIzlemeAraciniBagla, type IzlenenHata } from "../../izleme/hata-katmani";
import { baglan, veritabaniAdresi } from "../baglanti";
import { adCozumuKur, VeritabaniSoketi } from "../soket";
import { yoneticiAdresi } from "./adresler";

const adres = new URL(veritabaniAdresi());
const port = Number(adres.port || 5432);

// Ortak havuzun bütün işçilerini birkaç saniye meşgul eder. Döner: biten iş sayısı.
const havuzuDoldur = (): (() => number) => {
  let biten = 0;
  const isci = Number(process.env["UV_THREADPOOL_SIZE"] ?? 4);
  for (let i = 0; i < isci; i += 1) {
    pbkdf2("parola", "tuz", 60_000_000, 32, "sha256", () => {
      biten += 1;
    });
  }
  return () => biten;
};

const baglanmaSuresi = (soket: Socket): Promise<number> =>
  new Promise((coz, reddet) => {
    const basla = performance.now();
    soket.once("connect", () => {
      soket.destroy();
      coz(performance.now() - basla);
    });
    soket.once("error", reddet);
    soket.connect(port, adres.hostname);
  });

describe("veritabanı soketi", () => {
  it("adres değil ad verilmiş: ölçüm ad çözümünü dener", () => {
    expect(adres.hostname).toMatch(/[a-z]/);
  });

  it("ortak işçi havuzu doluyken veritabanına beklemeden bağlanır", async () => {
    const bitenIs = havuzuDoldur();
    const sure = await baglanmaSuresi(new VeritabaniSoketi());
    expect(bitenIs()).toBe(0);
    expect(sure).toBeLessThan(1_000);
    // Karşılaştırma: Node.js'in kendi ad çözümü havuz boşalana kadar bekler. Bu adım ölçümün
    // gerçekten havuz doluyken yapıldığını gösterir.
    await baglanmaSuresi(new Socket());
    expect(bitenIs()).toBeGreaterThan(0);
  }, 120_000);

  it("localhost ad sunucusu olmadan da geri dönüş adresine çözülür", async () => {
    // Çözücü kapalı bir porta sorar: c-ares'in kendisi localhost'u üretmez, /etc/hosts'u okumaz.
    const kapali = new dns.Resolver({ timeout: 200, tries: 1 });
    kapali.setServers(["127.0.0.1:9"]);
    const coz = adCozumuKur(kapali);
    const sor = (ad: string, family: number) =>
      new Promise<unknown>((tamam, hata) =>
        coz(ad, { all: true, family }, (neden, adresler) =>
          neden ? hata(neden) : tamam(adresler),
        ),
      );
    await expect(sor("localhost", 0)).resolves.toEqual([{ address: "127.0.0.1", family: 4 }]);
    await expect(sor("LocalHost", 6)).resolves.toEqual([{ address: "::1", family: 6 }]);
    await expect(sor("veritabani-kutusu", 0)).rejects.toThrow();
  });

  it("uygulamanın bağlantısı bu soketi kullanır", async () => {
    const veritabani = baglan(veritabaniAdresi());
    try {
      const secenek = (veritabani.$client.options as { stream?: unknown }).stream;
      expect(typeof secenek === "function" ? secenek() : secenek).toBeInstanceOf(VeritabaniSoketi);
      const sonuc = await veritabani.execute(sql`select 1 as bir`);
      expect(sonuc.rows).toEqual([{ bir: 1 }]);
    } finally {
      await veritabani.$client.end();
    }
  });
});

describe("kesintide havuz hataları", () => {
  afterEach(() => hataIzlemeAraciniBagla(undefined));

  it("dolu havuz kesilince her bağlantı günlüğe, araca yalnız biri gider", async () => {
    const bagliSayisi = 6;
    const araca: IzlenenHata[] = [];
    hataIzlemeAraciniBagla((kayit) => araca.push(kayit));
    const veritabani = baglan(veritabaniAdresi());
    const yonetici = baglan(yoneticiAdresi(adres.pathname.slice(1)));
    try {
      let havuzHatasi = 0;
      veritabani.$client.on("error", () => {
        havuzHatasi += 1;
      });
      const istemciler: PoolClient[] = await Promise.all(
        Array.from({ length: bagliSayisi }, () => veritabani.$client.connect()),
      );
      const numaralar: number[] = [];
      for (const istemci of istemciler) {
        const { rows } = await istemci.query<{ pid: number }>("select pg_backend_pid() as pid");
        numaralar.push(rows[0]?.pid ?? 0);
        istemci.release();
      }
      expect(veritabani.$client.idleCount).toBe(bagliSayisi);

      await yonetici.execute(
        sql`select pg_terminate_backend(n)
            from unnest(string_to_array(${numaralar.join(",")}, ',')::int[]) as n`,
      );
      await expect.poll(() => havuzHatasi, { timeout: 10_000 }).toBe(bagliSayisi);

      const havuzdan = araca.filter(
        (kayit) => (kayit.baglam as { kaynak?: unknown }).kaynak === "veritabani-havuzu",
      );
      expect(havuzdan).toHaveLength(1);
    } finally {
      await veritabani.$client.end();
      await yonetici.$client.end();
    }
  }, 30_000);
});
