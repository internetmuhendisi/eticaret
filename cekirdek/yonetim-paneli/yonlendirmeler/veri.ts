// Yönlendirmeler ekranının verisi (kart 0472, karar 0269), sunucuda: elle eklenen yönlendirmeler ve ad değişince oluşan
// eski adresler tek listede, en yeni önce. Elle yönlendirmeler en çok yonlendirmeSinirlari.enCok; eski adresler
// sitenin bugün yönlenen adresleridir. İkisi okunup birleştirilir, sayfa bellekte kesilir.
//
// Satırın uyarısı: hedef kayıt kaldırıldıysa yönlendirme çalışmaz; kaynağı bugün açılan bir kaydın adresiyse (kayıt
// sonradan o adı aldı) kayıt kazanır, yönlendirme etkisizdir. İkisi de yalnız sayfadaki satırlar için, tür başına tek
// sorguyla sorulur.
import { calisanSite } from "../../ayar-semasi/calisan-site";
import type { AdresliKayitTuru } from "../../kayitlar/adres";
import { kayitYolKokleri } from "../../kayitlar/yonlendirme";
import { aramaAnahtari } from "../../metinler/arama-anahtari";
import { doldur } from "../../metinler/doldur";
import { metin, siteninBicimleyicisi } from "../../metinler/site-metni";
import { acikKayitlarinAdlari, yonlenenEskiAdresler } from "../../moduller/gorunurluk/adres";
import {
  hedefKayitlarininAdresleri,
  yonlendirmeleriOku,
} from "../../moduller/gorunurluk/yonlendirme";
import { kayitYolu, yolAnahtari } from "../../moduller/gorunurluk/yonlendirme-yolu";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis";
import { siteninVeritabani } from "../../veritabani/baglanti";
import type { ListeDurumu, ListeVerisi } from "../liste/tanim";
import type { YonlendirmeNasil } from "./liste-tanimi";

// Formun başlangıcı için hedef: kayıt (türü, kimliği ve adı) ya da yol.
export type YonlendirmeHedefSatiri =
  | { tur: "kayit"; kayitTuru: AdresliKayitTuru; kimlik: string; ad: string | null }
  | { tur: "yol"; yol: string };

export type YonlendirmeSatiri = {
  // Elle yönlendirmede kendi kimliği; ad değişince oluşanda eski adresin satırı.
  kimlik: string;
  nasil: YonlendirmeNasil;
  kaynak: string;
  hedef: YonlendirmeHedefSatiri;
  // "Ürün: Çelik Termos" ya da yol; kaldırılmış kayıtta "Kaldırılmış ürün".
  hedefYazisi: string;
  // Hedefin bugünkü adresi (bağlantı); hedef kalkmışsa yok.
  hedefAdresi: string | null;
  eklendi: string;
  uyari: { kod: "hedef-yok" } | { kod: "etkisiz"; ad: string } | null;
};

type Ham = Omit<YonlendirmeSatiri, "eklendi" | "uyari"> & { zaman: Date; aranan: string };

const turAdi = (tur: AdresliKayitTuru) => metin(`yonetim.yonlendirme.tur.${tur}`);

export const yonlendirmeListesiVerisi = async (
  durum: ListeDurumu,
): Promise<ListeVerisi<YonlendirmeSatiri>> => {
  const site = calisanSite();
  const vt = siteninVeritabani();
  const b = siteninBicimleyicisi(site.ayarlar);
  const [{ panelSayfaBoyu }, elle, otomatik] = await Promise.all([
    siteninMagazaAyarlari(vt, site),
    yonlendirmeleriOku(vt),
    yonlenenEskiAdresler(vt),
  ]);
  const hedefler = await hedefKayitlarininAdresleri(vt, elle);
  const satirlar: Ham[] = [
    ...elle.map((y): Ham => {
      const hedef =
        y.hedef.tur === "kayit" ? hedefler.get(y.hedef.kimlik) : { ad: null, yol: y.hedef.yol };
      const hedefYazisi =
        y.hedef.tur === "yol"
          ? y.hedef.yol
          : hedef === undefined
            ? metin(`yonetim.yonlendirme.kaldirilmis.${y.hedef.kayitTuru}`)
            : doldur(metin("yonetim.yonlendirme.hedefYazisi"), {
                tur: turAdi(y.hedef.kayitTuru),
                ad: hedef.ad ?? "",
              });
      return {
        kimlik: y.kimlik,
        nasil: "elle",
        kaynak: y.kaynak,
        hedef:
          y.hedef.tur === "kayit"
            ? { ...y.hedef, ad: hedef?.ad ?? null }
            : { tur: "yol", yol: y.hedef.yol },
        hedefYazisi,
        hedefAdresi: hedef?.yol ?? null,
        zaman: y.olusturmaZamani,
        aranan: `${y.kaynak} ${hedefYazisi}`,
      };
    }),
    ...otomatik.map((e): Ham => {
      const hedefYazisi = doldur(metin("yonetim.yonlendirme.hedefYazisi"), {
        tur: turAdi(e.tur),
        ad: e.ad,
      });
      const kok = kayitYolKokleri[e.tur];
      return {
        kimlik: e.kimlik,
        nasil: "ad-degisince",
        kaynak: `/${kok}/${e.eskiAdresAdi}`,
        hedef: { tur: "kayit", kayitTuru: e.tur, kimlik: e.kayitKimligi, ad: e.ad },
        hedefYazisi,
        hedefAdresi: `/${kok}/${e.adresAdi}`,
        zaman: e.zaman,
        aranan: `/${kok}/${e.eskiAdresAdi} ${hedefYazisi}`,
      };
    }),
  ];
  const aranan = aramaAnahtari(durum.ara.trim());
  const arananlar =
    aranan === "" ? satirlar : satirlar.filter((s) => aramaAnahtari(s.aranan).includes(aranan));
  const sekme = durum.suzgecler["nasil"]?.[0] as YonlendirmeNasil | undefined;
  const sekmeSayilari: Record<string, number> = {
    "": arananlar.length,
    elle: arananlar.filter((s) => s.nasil === "elle").length,
    "ad-degisince": arananlar.filter((s) => s.nasil === "ad-degisince").length,
  };
  const suzulmus = (
    sekme === undefined ? arananlar : arananlar.filter((s) => s.nasil === sekme)
  ).sort((a, b) => b.zaman.getTime() - a.zaman.getTime() || a.kaynak.localeCompare(b.kaynak));
  const toplam = suzulmus.length;
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / panelSayfaBoyu));
  const sayfa = Math.min(Math.max(1, Math.trunc(durum.sayfa) || 1), sayfaSayisi);
  const sayfadakiler = suzulmus.slice((sayfa - 1) * panelSayfaBoyu, sayfa * panelSayfaBoyu);
  // Ad değişince oluşan eski adres elle yönlendirmeden önce gelir: kaynağı aynı olan elle yönlendirme de etkisizdir.
  const golgeleyenler = new Map<string, string>(
    otomatik.map((e) => [`/${kayitYolKokleri[e.tur]}/${e.eskiAdresAdi}`, e.ad] as const),
  );
  // Kaynağı bugün açılan bir kaydın adresi olan satırlar: tür başına tek sorgu.
  const kayitKaynaklari = new Map<AdresliKayitTuru, string[]>();
  for (const satir of sayfadakiler) {
    if (satir.nasil !== "elle") continue;
    const anahtar = yolAnahtari(satir.kaynak);
    const kayit = anahtar === null ? undefined : kayitYolu(anahtar);
    if (kayit !== undefined) {
      kayitKaynaklari.set(kayit.tur, [...(kayitKaynaklari.get(kayit.tur) ?? []), kayit.adresAdi]);
    }
  }
  const acilanlar = new Map(
    await Promise.all(
      [...kayitKaynaklari].map(
        async ([tur, adlar]) => [tur, await acikKayitlarinAdlari(vt, tur, adlar)] as const,
      ),
    ),
  );
  const bicimli = sayfadakiler.map(({ zaman, aranan: _aranan, ...satir }): YonlendirmeSatiri => {
    let uyari: YonlendirmeSatiri["uyari"] = null;
    if (satir.nasil === "elle") {
      if (satir.hedef.tur === "kayit" && satir.hedefAdresi === null) uyari = { kod: "hedef-yok" };
      const anahtar = yolAnahtari(satir.kaynak);
      const kayit = anahtar === null ? undefined : kayitYolu(anahtar);
      const acilan =
        (kayit === undefined ? undefined : acilanlar.get(kayit.tur)?.get(kayit.adresAdi)) ??
        (anahtar === null ? undefined : golgeleyenler.get(anahtar));
      if (acilan !== undefined) uyari = { kod: "etkisiz", ad: acilan };
    }
    return { ...satir, eklendi: b.uzunTarih(zaman), uyari };
  });
  return {
    satirlar: bicimli,
    toplam,
    sayfa,
    sayfaSayisi,
    sayfaBoyu: panelSayfaBoyu,
    sekmeSayilari,
  };
};
