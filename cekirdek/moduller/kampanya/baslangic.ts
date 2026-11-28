// Sitenin başlangıç kuponlarını (baslangic/kuponlar.json, kart 0312, karar 0187) bir kez yazar. Şema ve kurallar
// baslangic-semasi.ts'te.
//
// - Ne zaman: arka plan süreci açılırken, katalogdan sonra (arka-plan-isleri/baslangic.ts): kapsamdaki ürün ve
//   kategoriler adres adıyla bulunur. Sitede hiç kupon satırı (silinmiş bile olsa) yoksa yazılır; sonra dosya
//   kullanılmaz, mağaza sahibinin sildiği kupon geri gelmez.
// - Nasıl: servisle, tek işlemde; değişiklik kaydında yazan "baslangic-kupon" adlı sistem işlemidir. İşlem kendi
//   danışma kilidini alır: aynı anda açılan iki süreç kuponları iki kez yazmaz.
// - Kurulumdan önce silinen ürün ya da kategori kapsamdan düşer; kapsamında hiç kayıt kalmayan kupon yazılmaz ve
//   döner (çağıran hatayı bir kez kaydeder).
import { and, inArray, isNull, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { type DegisikligiYapan, sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import { yerelZamandan } from "../../metinler/bicimleyici.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kategoriler } from "../kategori/model.ts";
import { urunler } from "../urun/model.ts";
import type { KuponBaslangici } from "./baslangic-semasi.ts";
import { kuponlar } from "./model.ts";
import { kuponServisi } from "./servis.ts";

export const baslangicKuponYazari = sistemIslemi("baslangic-kupon");

// Kuponların başlangıç kilidi; demo içe aktarma da alır (kart 0347, kilit sırası karar 0208).
export const kuponBaslangicKilidiAl = (islem: VeritabaniIslemi) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext('kupon-baslangici'))`);

// Kapsamın çözücüsü: türe göre paketteki adres adından kimliğe.
export type KuponKapsamCozucu = (tur: "urun" | "kategori", adresAdi: string) => string | undefined;

// Kuponları çağıranın işleminde yazar; kilit ve "kurulu mu" sorusu çağıranındır. Kapsamında hiç kayıt kalmayan kupon
// yazılmaz, atlananlarda döner. kod: yazılan kuponun kodu (demo içe aktarmada kullanılmışsa sayılı).
export const kuponlariYaz = async (
  islem: VeritabaniIslemi,
  site: Site,
  kuponDosyasi: KuponBaslangici,
  kim: DegisikligiYapan,
  coz: KuponKapsamCozucu,
  kod: (kod: string) => Promise<string> = async (k) => k,
): Promise<string[]> => {
  const servis = kuponServisi(site);
  const atlananlar: string[] = [];
  for (const kupon of kuponDosyasi) {
    const tur = kupon.kapsam === "urunler" ? "urun" : "kategori";
    const kapsamKayitlari = kupon.kapsamAdresAdlari.flatMap((adresAdi) => {
      const kimlik = coz(tur, adresAdi);
      return kimlik === undefined ? [] : [kimlik];
    });
    if (kupon.kapsam !== "hepsi" && kapsamKayitlari.length === 0) {
      atlananlar.push(kupon.kod);
      continue;
    }
    const zaman = (yerel: string | undefined) =>
      yerel === undefined ? null : (yerelZamandan(yerel, site.ayarlar.saatDilimi) ?? null);
    await servis.ekle(islem, kim, {
      kod: await kod(kupon.kod),
      ad: kupon.ad ?? null,
      tur: kupon.tur,
      deger: kupon.deger,
      kapsam: kupon.kapsam,
      kapsamKayitlari,
      enAzTutar: kupon.enAzTutar ?? null,
      baslangic: zaman(kupon.baslangic),
      bitis: zaman(kupon.bitis),
      toplamSinir: kupon.toplamSinir ?? null,
      kisiBasiSinir: kupon.kisiBasiSinir ?? null,
      indirimdeGecmez: kupon.indirimdeGecmez,
      acik: kupon.acik,
    });
  }
  return atlananlar;
};

// Kuponlar yazıldıysa "yazildi" ve kapsamı boş kaldığı için yazılmayan kodlar; dosya boşsa ya da kuponlar kuruluysa
// "kurulu".
export const kuponBaslangiciniKur = async (
  vt: Veritabani,
  site: Site,
): Promise<{ sonuc: "kurulu" } | { sonuc: "yazildi"; atlananlar: string[] }> => {
  if (site.kuponBaslangici.length === 0) return { sonuc: "kurulu" };
  return vt.transaction(async (islem) => {
    await kuponBaslangicKilidiAl(islem);
    const [var_] = await islem.select({ kimlik: kuponlar.kimlik }).from(kuponlar).limit(1);
    if (var_ !== undefined) return { sonuc: "kurulu" as const };
    const adresler = site.kuponBaslangici.flatMap((kupon) => kupon.kapsamAdresAdlari);
    const [urunSatirlari, kategoriSatirlari] =
      adresler.length === 0
        ? [[], []]
        : await Promise.all([
            islem
              .select({ kimlik: urunler.kimlik, adresAdi: urunler.adres_adi })
              .from(urunler)
              .where(and(inArray(urunler.adres_adi, adresler), isNull(urunler.silinme_zamani))),
            islem
              .select({ kimlik: kategoriler.kimlik, adresAdi: kategoriler.adres_adi })
              .from(kategoriler)
              .where(
                and(inArray(kategoriler.adres_adi, adresler), isNull(kategoriler.silinme_zamani)),
              ),
          ]);
    const haritalar = {
      urun: new Map(urunSatirlari.map((satir) => [satir.adresAdi, satir.kimlik])),
      kategori: new Map(kategoriSatirlari.map((satir) => [satir.adresAdi, satir.kimlik])),
    };
    const atlananlar = await kuponlariYaz(
      islem,
      site,
      site.kuponBaslangici,
      baslangicKuponYazari,
      (tur, adresAdi) => haritalar[tur].get(adresAdi),
    );
    return { sonuc: "yazildi" as const, atlananlar };
  });
};
