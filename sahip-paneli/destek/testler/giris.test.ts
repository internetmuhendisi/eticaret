// Destek girişinin sahip paneli tarafı (kart 0461, karar 0261), sahte site cevaplarıyla: istek sitenin sahip ucuna
// nedenle ve hesabın e-postasıyla gider; yalnız sitenin kendi giriş sayfasının adresi döner (başka adres yönlendirme
// olamaz); sitenin bilinen redleri kodlarıyla, eski çekirdeğin 404'ü `destek-ucu-yok`, ulaşılamayan site
// `site-kapali`, sunucuda olmayan site `bulunamadi`.
import { describe, expect, it } from "vitest";
import { BilinenHata } from "../../../cekirdek/kapi/zarf.ts";
import type { HaberSitesi } from "../../olaylar/haber.ts";
import type { SiteCevabi } from "../../yoklama/sor.ts";
import { destekGirisiIste, destekGirisiYolu } from "../giris.ts";

const site: HaberSitesi = {
  yer: "deneme/ornek",
  ad: "Örnek",
  tur: "gercek",
  adres: "https://ornek.deneme.test",
  satista: true,
};

const baglam = (cevap: SiteCevabi, istekler: unknown[] = []) => ({
  siteler: async () => [site, { ...site, yer: "deneme/kapali", adres: null }],
  iste: async (_s: HaberSitesi, yol: string, govde?: unknown) => {
    istekler.push({ yol, govde });
    return cevap;
  },
});
const zarf = (veri: unknown) => JSON.stringify({ basarili: true, veri });
const hata = (kod: string, ayrinti?: unknown) =>
  JSON.stringify({ basarili: false, hata: { kod, ayrinti } });

const hatasi = async (is: Promise<unknown>) => {
  const yakalanan = await is.then(
    () => undefined,
    (h: unknown) => h,
  );
  if (!(yakalanan instanceof BilinenHata))
    throw new Error(`Bilinen hata beklenirdi: ${String(yakalanan)}`);
  return { kod: yakalanan.kod, ayrinti: yakalanan.ayrinti };
};

const girdi = { yer: "deneme/ornek", neden: "Kargo ücreti", eposta: "altyapi@ornek.test" };

describe("destek girişi isteği", () => {
  it("sitenin giriş adresini döner; istek neden ve e-postayla sitenin sahip ucuna gider", async () => {
    const istekler: unknown[] = [];
    const adres = "https://ornek.deneme.test/yonetim/giris/destek#anahtar=abc";
    const sonuc = await destekGirisiIste(
      baglam({ durum: 200, govde: zarf({ adres, bitis: "2026-12-08T20:00:00Z" }) }, istekler),
      girdi,
    );
    expect(sonuc).toEqual({ adres, bitis: "2026-12-08T20:00:00Z" });
    expect(istekler).toEqual([
      { yol: destekGirisiYolu, govde: { neden: "Kargo ücreti", eposta: "altyapi@ornek.test" } },
    ]);
  });

  it("başka adrese ya da başka sayfaya giden adres dönmez", async () => {
    for (const adres of [
      "https://kotu.test/yonetim/giris/destek#anahtar=abc",
      "https://ornek.deneme.test.kotu.test/yonetim/giris/destek#anahtar=abc",
      "https://ornek.deneme.test/yonetim#anahtar=abc",
    ]) {
      expect(
        await hatasi(
          destekGirisiIste(baglam({ durum: 200, govde: zarf({ adres, bitis: "x" }) }), girdi),
        ),
      ).toEqual({ kod: "hizmet-kullanilamiyor", ayrinti: undefined });
    }
  });

  it("sitenin redleri, eski çekirdek, ulaşılamayan ve olmayan site", async () => {
    for (const kod of ["destek-kapali", "adres-yok", "eposta-kullanimda"]) {
      expect(
        await hatasi(
          destekGirisiIste(
            baglam({ durum: 422, govde: hata("is-kurali", [{ alan: "destek", kod }]) }),
            girdi,
          ),
        ),
      ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "yer", kod }] });
    }
    expect(
      await hatasi(destekGirisiIste(baglam({ durum: 404, govde: hata("bulunamadi") }), girdi)),
    ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "yer", kod: "destek-ucu-yok" }] });
    expect(await hatasi(destekGirisiIste(baglam({ hata: "zaman aşımı" }), girdi))).toEqual({
      kod: "is-kurali",
      ayrinti: [{ alan: "yer", kod: "site-kapali" }],
    });
    expect(
      await hatasi(
        destekGirisiIste(baglam({ durum: 200, govde: "{}" }), { ...girdi, yer: "deneme/kapali" }),
      ),
    ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "yer", kod: "site-kapali" }] });
    expect(
      await hatasi(
        destekGirisiIste(baglam({ durum: 200, govde: "{}" }), { ...girdi, yer: "deneme/yok" }),
      ),
    ).toEqual({ kod: "bulunamadi", ayrinti: undefined });
  });
});
