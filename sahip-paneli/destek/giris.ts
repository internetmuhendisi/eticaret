// Destek girişinin sahip paneli tarafı (kart 0461, karar 0261). Altyapı sahibi kendi hesabıyla (iki aşamalı girişten
// geçmiş oturum) site ayrıntısında nedeni yazar; istek sitenin `POST /kapi/sahip/destek-girisi` ucuna bu siteye özel
// anahtarla gider. Site erişim açıksa tek kullanımlık giriş adresini verir (anahtar # sonrasında, iki dakika); panel
// adresi saklamaz, yalnız ekrana döner. Destek hesabının e-postası altyapı sahibinin hesabınınkidir.
import { BilinenHata } from "../../cekirdek/kapi/zarf.ts";
import type { HaberBaglami } from "../olaylar/haber.ts";

export const destekGirisiYolu = "/kapi/sahip/destek-girisi";

export type DestekGirisiSonucu = { adres: string; bitis: string };

const zarf = (govde: string): { basarili?: unknown; veri?: unknown; hata?: unknown } | null => {
  try {
    return JSON.parse(govde) as { basarili?: unknown; veri?: unknown; hata?: unknown };
  } catch {
    return null;
  }
};

// Sitenin bilinen redleri: erişim kapalı, adres yok, e-posta sitede olağan bir hesabın.
const bilinenRedler = new Set(["destek-kapali", "adres-yok", "eposta-kullanimda"]);

export const destekGirisiIste = async (
  baglam: Pick<HaberBaglami, "siteler" | "iste">,
  girdi: { yer: string; neden: string; eposta: string },
): Promise<DestekGirisiSonucu> => {
  const site = (await baglam.siteler()).find((s) => s.yer === girdi.yer);
  if (site === undefined) throw new BilinenHata("bulunamadi");
  if (site.adres === null) {
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "site-kapali" }]);
  }
  const cevap = await baglam.iste(site, destekGirisiYolu, {
    neden: girdi.neden,
    eposta: girdi.eposta,
  });
  if ("hata" in cevap) throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "site-kapali" }]);
  const okunan = zarf(cevap.govde);
  if (cevap.durum === 200 && okunan?.basarili === true) {
    const veri = okunan.veri as { adres?: unknown; bitis?: unknown };
    // Adres yalnız sitenin kendi giriş sayfasıysa ekrana döner.
    if (
      typeof veri.adres === "string" &&
      typeof veri.bitis === "string" &&
      site.adres !== null &&
      veri.adres.startsWith(`${new URL(site.adres).origin}/yonetim/giris/destek#`)
    ) {
      return { adres: veri.adres, bitis: veri.bitis };
    }
  }
  const ayrinti = (okunan?.hata as { ayrinti?: { kod?: unknown }[] } | undefined)?.ayrinti;
  const kod = Array.isArray(ayrinti) ? ayrinti[0]?.kod : undefined;
  if (typeof kod === "string" && bilinenRedler.has(kod)) {
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod }]);
  }
  // Eski çekirdekteki site bu ucu bilmez (404).
  if (cevap.durum === 404) {
    throw new BilinenHata("is-kurali", [{ alan: "yer", kod: "destek-ucu-yok" }]);
  }
  throw new BilinenHata("hizmet-kullanilamiyor");
};
