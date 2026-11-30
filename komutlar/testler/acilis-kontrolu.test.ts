// Açılış kontrolünün yedek sorunlarını siteye göre süzmesi (kart 0374). Kurallar acilis-kurallari.test.ts'te.
import { describe, expect, it } from "vitest";
import {
  dkimGecerli,
  dmarcGecerli,
  kutuHatasi,
  siteninYedekSorunlari,
  spfGecerli,
  sunucuKonumu,
} from "../acilis-kontrolu.mts";
import { yayinOrtami } from "../on-kapi.mts";

describe("açılış kontrolü", () => {
  it("genel yedek sorunları ve yalnız bu sitenin sorunları kalır, başka sitenin sorunu düşer", () => {
    expect(
      siteninYedekSorunlari(
        [
          "deponun yeri ölçülemedi",
          `${yayinOrtami}/toprak-atolye: son gece yedeği 26 saatten eski (x)`,
          `${yayinOrtami}/ornek-magaza: son gece yedeği 26 saatten eski (x)`,
          `canli/toprak-atolye: son gece yedeği 26 saatten eski (x)`,
        ],
        "toprak-atolye",
      ),
    ).toEqual([
      "deponun yeri ölçülemedi",
      `${yayinOrtami}/toprak-atolye: son gece yedeği 26 saatten eski (x)`,
    ]);
    // Veritabanı listesinin biçimi: "<ortam> site_<kod>: …" (kod adının tireleri alt çizgi).
    expect(
      siteninYedekSorunlari(
        [
          `${yayinOrtami} site_toprak_atolye: anahtar yok`,
          `${yayinOrtami} site_ornek_magaza: yarım geri yükleme artığı var`,
          `canli site_toprak_atolye: anahtar yok`,
        ],
        "toprak-atolye",
      ),
    ).toEqual([`${yayinOrtami} site_toprak_atolye: anahtar yok`]);
  });

  it("sunucunun veri merkezi kayıttaki yazılıştan", () => {
    expect(sunucuKonumu("fsn1 (Falkenstein DC Park 1)")).toBe("fsn1");
  });

  it("SPF, DMARC ve DKIM kayıtlarının yorumu", () => {
    expect(spfGecerli(["v=spf1 include:_spf.ornek.test ~all"])).toBe(true);
    expect(spfGecerli(["V=SPF1 -all", "google-site-verification=x"])).toBe(true);
    expect(spfGecerli(["v=spf1 -all", "v=spf1 ~all"])).toBe(false);
    expect(spfGecerli(["v=spf10 -all"])).toBe(false);
    expect(spfGecerli([])).toBe(false);
    expect(dmarcGecerli(["v=DMARC1; p=none"])).toBe(true);
    expect(dmarcGecerli(["v=dmarc1;p=reject"])).toBe(true);
    expect(dmarcGecerli(["p=none"])).toBe(false);
    expect(dkimGecerli(["v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQ"])).toBe(true);
    expect(dkimGecerli(["v=DKIM1; k=rsa; p="])).toBe(false);
    expect(dkimGecerli([])).toBe(false);
  });

  it("eski çekirdekte kutunun kullanım satırı açık nedene çevrilir, öteki hata aynen kalır", () => {
    expect(kutuHatasi("Kullanım: yonetici.mjs <kod adı> ac|kapat")).toMatch(
      /yayındaki çekirdek bu ölçümü bilmiyor/,
    );
    expect(kutuHatasi("Ölçüm yazılmamış bir başlangıç kaydına rastladı")).toBe(
      "Ölçüm yazılmamış bir başlangıç kaydına rastladı",
    );
  });
});
