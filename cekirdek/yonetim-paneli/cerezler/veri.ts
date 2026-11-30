// Çerezler ve ölçüm ekranının verisi (kart 0370, karar 0219): ölçüm kodları, çerez bandının site ayarı ve bugünkü
// durumu ölçüm servisinden (olcumDurumu); ekran kuralı yeniden yazmaz. Çerez politikasının sitedeki geçerli metni ölçüm
// bölümünü taşımıyorsa (çekirdeğin yeni şablonu siteye kendiliğinden geçmez) ve kimlik girilmişse ekran söyler.
import { calisanSite } from "../../ayar-semasi/calisan-site";
import type { CerezBandiSecenegi } from "../../kayitlar/cerezler";
import { olcumDurumu, olcumYuklenebilirMi } from "../../moduller/gorunurluk/olcum";
import { magazaAyarlariniOku } from "../../moduller/magaza-ayarlari/servis";
import { gecerliYasalSurum } from "../../moduller/yasal-metinler/servis";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { yasalAdresi } from "../../vitrin/adresler";
import { yasalMetinAdresi } from "../adresler";

export type CerezlerFormu = { googleAnalytics: string; metaPiksel: string };

export type CerezlerEkraniVerisi = {
  form: CerezlerFormu;
  bantAyari: CerezBandiSecenegi;
  // Bandın bugünkü durumu: ekranda tek cümleyle söylenir.
  bantDurumu: "yuklenmez" | "kapali" | "hepAcik" | "gorunuyor" | "gorunmuyor";
  politikaAdresi: string;
  // Çerez politikası ölçüm araçlarını anmıyorsa yasal metnin panel ekranı; değilse null.
  politikaGuncellenmeli: string | null;
};

export const cerezlerEkraniVerisi = async (): Promise<CerezlerEkraniVerisi> => {
  const site = calisanSite();
  const vt = siteninVeritabani();
  const [ayarlar, politika] = await Promise.all([
    magazaAyarlariniOku(vt),
    gecerliYasalSurum(vt, site, "cerez-politikasi"),
  ]);
  const durum = olcumDurumu(site, ayarlar.olcumKodlari);
  const bantAyari = site.ayarlar.cerezBandi;
  return {
    form: {
      googleAnalytics: ayarlar.olcumKodlari.googleAnalytics ?? "",
      metaPiksel: ayarlar.olcumKodlari.metaPiksel ?? "",
    },
    bantAyari,
    bantDurumu: !olcumYuklenebilirMi(site)
      ? "yuklenmez"
      : bantAyari === "kapali"
        ? "kapali"
        : bantAyari === "acik"
          ? "hepAcik"
          : durum.bantGorunur
            ? "gorunuyor"
            : "gorunmuyor",
    politikaAdresi: yasalAdresi("cerez-politikasi"),
    politikaGuncellenmeli:
      durum.araclar.length > 0 &&
      politika !== undefined &&
      !politika.sablon.includes("{olcumAraclari}")
        ? yasalMetinAdresi("cerez-politikasi")
        : null,
  };
};
