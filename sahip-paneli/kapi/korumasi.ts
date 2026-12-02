// Sahip panelinin kapısı (kart 0398): girişsiz istek giriş sayfasına, ara adımı olan kod ya da kuruluma, girişli kişi
// giriş sayfasından panele yönlenir. Mağaza panelinin kuralıyla aynıdır (cekirdek/kapi/panel-korumasi.ts); farkı
// veritabanı, çerez adları ve adreslerdir. Oturum anahtarı burada yenilenir: çerez yalnız burada yazılabilir.
import {
  cerezOku,
  girisAdimiCereziniSil,
  istektenOturumAl,
} from "../../cekirdek/kapi/oturum-cerezi";
import { sahipOturumu } from "../../cekirdek/kayitlar/oturum";
import { girisAdiminiOku } from "../../cekirdek/moduller/oturum/iki-asamali-giris";
import { guvenliDonus } from "../../cekirdek/yonetim-paneli/adresler";
import {
  donusParametresi,
  girisAdresi,
  kodAdresi,
  kurulumAdresi,
  panelAdresi,
  sahipAdresleri,
} from "../adresler";
import { sahipVeritabani } from "../oturum";

const donuslu = (adres: string, donus: string): string =>
  donus === panelAdresi ? adres : `${adres}?${donusParametresi}=${encodeURIComponent(donus)}`;

export const sahipYoklamasi = async (
  istek: Request,
): Promise<{ yonlendir: string | null; cerezler: string[] }> => {
  const { pathname, search, searchParams } = new URL(istek.url);
  const vt = sahipVeritabani();
  const { hesapKimligi, cerezler } = await istektenOturumAl(
    vt,
    "yonetici",
    istek,
    sahipOturumu.sureSaniye,
    sahipOturumu.cerezAdlari,
  );
  const girisSayfasi = pathname === girisAdresi;
  const adimSayfasi = pathname === kodAdresi || pathname === kurulumAdresi;
  const istenenDonus = guvenliDonus(searchParams.get(donusParametresi), sahipAdresleri);

  if (hesapKimligi !== null) {
    if (girisSayfasi || adimSayfasi) return { yonlendir: istenenDonus, cerezler };
    return { yonlendir: null, cerezler };
  }

  const adimAnahtari = cerezOku(istek, sahipOturumu.girisAdimiCerezi);
  const adim = await girisAdiminiOku(vt, adimAnahtari);
  const bayatAdim = adim === null && adimAnahtari !== undefined;
  const tumCerezler = bayatAdim
    ? [...cerezler, girisAdimiCereziniSil(sahipOturumu.girisAdimiCerezi)]
    : cerezler;
  if (girisSayfasi) return { yonlendir: null, cerezler: tumCerezler };

  const donus = adimSayfasi ? istenenDonus : guvenliDonus(`${pathname}${search}`, sahipAdresleri);
  if (adim === null) return { yonlendir: donuslu(girisAdresi, donus), cerezler: tumCerezler };
  const hedef = adim.durum === "kod" ? kodAdresi : kurulumAdresi;
  if (pathname === hedef) return { yonlendir: null, cerezler: tumCerezler };
  return { yonlendir: donuslu(hedef, donus), cerezler: tumCerezler };
};
