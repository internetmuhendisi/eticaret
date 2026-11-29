// Kuyruk denemesi gerçek veritabanı ve gerçek döngüyle (kart 0328). Denemenin önünde sırası gelmiş işler
// varken (hatta tarayıcı testlerinin ortak sitesinde bıraktığı işler) süreç önce onları işler: beklemeden
// başlayan pencere hatalı işin ikinci denemesine yetmez. Deneme önce onların bitmesini bekler. Öndeki işlerin
// çalışırken koyduğu işler de (bildirimin e-postası) denemenin işlerinden önce alınır, onlar da beklenir
// (kart 0360).
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { hataIzlemeAraciniBagla } from "../../izleme/hata-katmani.ts";
import { denemeOlcumuAyari, kuyrukAyari } from "../../kayitlar/arka-plan.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { calistiriciKur } from "../calistirici.ts";
import { kuyrukDenemesi } from "../deneme-olcumu.ts";
import { basariliDenemeIsi, hataliDenemeIsi } from "../isler.ts";
import { isEkle, isTanimla } from "../kuyruk.ts";
import { arkaPlanIsleri } from "../model.ts";

type Site = Awaited<ReturnType<typeof denemeSitesiAc>>;
let site: Site;
let vt: Veritabani;
let durdur: AbortController;
let dongu: Promise<void>;

// Önde bekleyen iş: her biri bir süre sürer. Altısı, aşağıdaki pencereden uzundur.
const yavasMs = 700;
const ondekiSayi = 6;
const pencereMs = 3_000;
const yavasIs = isTanimla({
  tur: "deneme-yavas",
  sema: z.object({}),
  calistir: () => new Promise<void>((coz) => setTimeout(coz, yavasMs)),
});

// Önde bekleyen ve çalışırken kısa işler koyan iş (hatta bildirimin e-postaları). Koyulan işler denemenin
// işlerinden önce kuyruğa girer; aralarındaki boşlukta "çalışan iş" de yoktur, yalnız ilk sayımın sınırıyla
// bakan yoklama önde iş görmez. Koydukları toplam, pencereden uzundur.
const kisaMs = 5;
const doganSayi = 100;
const kisaIs = isTanimla({
  tur: "deneme-kisa",
  sema: z.object({}),
  calistir: () => new Promise<void>((coz) => setTimeout(coz, kisaMs)),
});
// Döngü testin başından beri çalışır: doğuran işler ölçüm başlamadan alınıp işlerini koyarsa doğanlar
// ilk sayıma girer (yavaş makinede satır "onde=511" olur, kart 0362). Doğuran iş kapı açılana kadar
// bekler; kapı ölçüm ikinci sayımı başlatınca, yani ilk sayım bittikten sonra açılır.
let kapiyiAc = () => {};
let kapi = Promise.resolve();
const doguranIs = isTanimla({
  tur: "deneme-doguran",
  sema: z.object({}),
  calistir: async (_girdi, { vt }) => {
    await kapi;
    for (let i = 0; i < doganSayi; i++) await isEkle(vt, kisaIs, {});
  },
});
const ilkSayimdanSonraAc = (vt: Veritabani): Veritabani => {
  let sayim = 0;
  return new Proxy(vt, {
    get: (hedef, ad, alici) => {
      if (ad !== "select") return Reflect.get(hedef, ad, alici);
      return (...girdi: Parameters<Veritabani["select"]>) => {
        sayim += 1;
        if (sayim === 2) kapiyiAc();
        return hedef.select(...girdi);
      };
    },
  });
};

beforeAll(async () => {
  site = await denemeSitesiAc("kuyrukdenemesi");
  vt = site.vt;
}, 60_000);
afterAll(async () => {
  await site?.sil();
}, 60_000);
beforeEach(async () => {
  hataIzlemeAraciniBagla(() => {});
  await vt.delete(arkaPlanIsleri);
  // Süreç kapalıyken birikmiş işler: sırası gelmiş, denemenin işlerinden önce alınır.
  for (let i = 0; i < ondekiSayi; i++) {
    await isEkle(vt, yavasIs, {}, { gecikmeSaniye: -60 });
  }
  durdur = new AbortController();
  dongu = calistiriciKur({
    vt,
    isler: [yavasIs, kisaIs, doguranIs, basariliDenemeIsi, hataliDenemeIsi],
    ayar: { ...kuyrukAyari, bosBeklemeMs: 10 },
  }).dongu(durdur.signal);
});
afterEach(async () => {
  // Düşen testte kapı açılmadıysa döngü bekleyen doğuran işte takılmasın.
  kapiyiAc();
  durdur.abort();
  await dongu;
  hataIzlemeAraciniBagla(undefined);
});

describe("kuyruk denemesi", () => {
  it("önündeki işler beklenmezse hatalı işin ikinci denemesi pencereye sığmaz, kuyruğun hâli yazılır", async () => {
    const satirlar = await kuyrukDenemesi(
      vt,
      { isaret: "denemeolcumuonde" },
      { ...denemeOlcumuAyari, ondekiSinirMs: 0, pencereMs, aralikMs: 100 },
    );
    expect(satirlar[0]).toMatch(
      new RegExp(`^onde=${ondekiSayi} 0 sn( dogan \\d+)? kalan ${ondekiSayi}$`),
    );
    expect(satirlar).not.toContain("hatali=hata 2");
    expect(satirlar.find((satir) => satir.startsWith("kuyruk="))).toMatch(/deneme-/);
  }, 30_000);

  it("önündeki işlerin bitmesi beklenince pencere yeter; sonunda yalnız kendi satırlarını siler", async () => {
    const satirlar = await kuyrukDenemesi(
      vt,
      { isaret: "denemeolcumubekler" },
      { ...denemeOlcumuAyari, ondekiSinirMs: 30_000, pencereMs, aralikMs: 100 },
    );
    expect(satirlar[0]).toMatch(new RegExp(`^onde=${ondekiSayi} \\d+ sn( dogan \\d+)?$`));
    expect(satirlar.slice(1)).toEqual(["basarili=bitti 1", "hatali=hata 2"]);
    const kalanlar = await vt.select({ tur: arkaPlanIsleri.tur }).from(arkaPlanIsleri);
    expect(kalanlar.map(({ tur }) => tur)).toEqual(Array(ondekiSayi).fill(yavasIs.tur));
  }, 60_000);

  it("önündeki işlerin çalışırken koyduğu işler de beklenir, pencere yeter", async () => {
    kapi = new Promise<void>((coz) => {
      kapiyiAc = coz;
    });
    await vt.delete(arkaPlanIsleri);
    for (let i = 0; i < ondekiSayi; i++) {
      await isEkle(vt, doguranIs, {}, { gecikmeSaniye: -60 });
    }
    const satirlar = await kuyrukDenemesi(
      ilkSayimdanSonraAc(vt),
      { isaret: "denemeolcumudogan" },
      { ...denemeOlcumuAyari, ondekiSinirMs: 30_000, pencereMs, aralikMs: 100 },
    );
    // Doğanlar arasında sürecin kendi zamanlı işleri de olabilir.
    const dogan = satirlar[0]?.match(new RegExp(`^onde=${ondekiSayi} \\d+ sn dogan (\\d+)$`))?.[1];
    expect(Number(dogan)).toBeGreaterThanOrEqual(ondekiSayi);
    expect(satirlar.slice(1)).toEqual(["basarili=bitti 1", "hatali=hata 2"]);
  }, 60_000);
});
