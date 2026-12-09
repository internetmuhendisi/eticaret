// Sitenin başlangıç sayfalarını (baslangic/sayfalar.json, kart 0273) bir kez yazar. Kurallar sayfa-baslangici.ts'te.
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { type DegisikligiYapan, sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import { magazaAdiniYerlestir } from "../../kayitlar/demo-paketi.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { magazaninAdi } from "../magaza-ayarlari/servis.ts";
import { sabitSayfalar } from "./model.ts";
import { sabitSayfaServisi } from "./sayfa.ts";
import type { SayfaBaslangici } from "./sayfa-baslangici.ts";
import { icerikKilidiAl } from "./servis.ts";

export const baslangicSayfaYazari = sistemIslemi("baslangic-sayfa");

const kuruluMu = async (vt: Veritabani | VeritabaniIslemi) =>
  (await vt.select({ kimlik: sabitSayfalar.kimlik }).from(sabitSayfalar).limit(1)).length > 0;

// Sayfaları çağıranın işleminde yazar; kilit ve "kurulu mu" sorusu çağıranındır. ad: metinlerdeki yer tutucuya konacak
// mağaza adı (karar 0203). adresAdi: yazılan sayfanın adres adı (demo içe aktarmada kullanılmışsa sayılı). Paketteki
// adres adından yazılan sayfanın kimliğine döner (menünün sayfa hedefi için).
export const sayfalariYaz = async (
  islem: VeritabaniIslemi,
  sayfalar: SayfaBaslangici,
  kim: DegisikligiYapan,
  ad: string,
  adresAdi: (adresAdi: string) => Promise<string> = async (a) => a,
): Promise<Map<string, string>> => {
  const kimlikler = new Map<string, string>();
  for (const sayfa of sayfalar) {
    const { kimlik } = await sabitSayfaServisi.sayfaEkle(islem, kim, {
      ...sayfa,
      adresAdi: await adresAdi(sayfa.adresAdi),
      baslik: magazaAdiniYerlestir(sayfa.baslik, ad),
      icerik: magazaAdiniYerlestir(sayfa.icerik, ad, { html: true }),
      ...(sayfa.aciklama === undefined || sayfa.aciklama === null
        ? {}
        : { aciklama: magazaAdiniYerlestir(sayfa.aciklama, ad) }),
    });
    kimlikler.set(sayfa.adresAdi, kimlik);
  }
  return kimlikler;
};

// Sayfalar yazıldıysa true; dosya boşsa ya da sayfalar kuruluysa false.
export const sayfaBaslangiciniKur = async (vt: Veritabani, site: Site): Promise<boolean> => {
  if (site.sayfaBaslangici.length === 0) return false;
  // Demo paketinin metinlerindeki yer tutucuya mağazanın adı konur (karar 0203). Ayar ilk okunurken kendi işlemiyle
  // yazılabildiği için işlemden önce okunur.
  if (await kuruluMu(vt)) return false;
  const ad = await magazaninAdi(vt, site);
  return vt.transaction(async (islem) => {
    await icerikKilidiAl(islem);
    if (await kuruluMu(islem)) return false;
    await sayfalariYaz(islem, site.sayfaBaslangici, baslangicSayfaYazari, ad);
    return true;
  });
};
