// Yasal metin sayfası (kart 0063, karar 0216; taslak: planlar/tasarim-yonu/yasal.html, "Vitrin: yasal sayfa").
// /yasal/<adres adı>: başlık, son güncelleme tarihi ve metin; uzun metinde (dört ve daha çok bölüm) masaüstünde solda
// içindekiler, telefonda ve tablette yalnız metin. Sunucuda çizilir, tarayıcıya kod eklemez. Metin
// cekirdek/moduller/yasal-metinler/servis.ts'ten dolu ve temizlenmiş gelir, blog yazısıyla aynı stille çizilir.
// Hukukçu onayından geçmemiş şablon olduğu uyarısı vitrinde görünmez (karar 0215), yalnız panelde (kart 0368).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { SayfaBasligi } from "../../../bilesenler/parcalar/sayfa-basligi";
import { SayfaYolu } from "../../../bilesenler/parcalar/sayfa-yolu";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { takvimGunuYazisi } from "../../metinler/bicimleyici";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { bulunamadiSayfaBilgisi, sayfaBasligi } from "../../moduller/gorunurluk/sayfa-bilgisi";
import { adresAdindanYasalMetin, yasalMetniOku } from "../../moduller/yasal-metinler/servis";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { vitrinAdresleri, yasalAdresi } from "../adresler";
import type { AdresParametreleri } from "../kayit-sayfasi";

// İçindekilerin gösterildiği en az bölüm sayısı (taslak: kısa metinde içindekiler yok).
const icindekilerEnAzBolum = 4;

// Metin istek başına bir kez (sayfa bilgisi ve sayfa aynı veriyi kullanır); bilinmeyen adres ya da şablonu olmayan
// ülkede null.
const sayfaninMetni = cache(async (adresAdi: string) => {
  const kod = adresAdindanYasalMetin(adresAdi);
  return kod === undefined ? null : yasalMetniOku(siteninVeritabani(), calisanSite(), kod);
});

export const yasalSayfaBilgisi = async (parametreler: AdresParametreleri): Promise<Metadata> => {
  const yasal = await sayfaninMetni((await parametreler).adresAdi);
  return yasal === null ? bulunamadiSayfaBilgisi() : { title: await sayfaBasligi(yasal.baslik) };
};

export async function YasalSayfa({ parametreler }: { parametreler: AdresParametreleri }) {
  const yasal = await sayfaninMetni((await parametreler).adresAdi);
  if (yasal === null) notFound();
  const icindekiler = yasal.basliklar.length >= icindekilerEnAzBolum;
  return (
    <main className="mx-auto flex w-full max-w-icerik flex-col gap-8 px-4 pt-5 pb-12 tablet:px-6 masaustu:flex-row">
      {icindekiler ? (
        <nav
          aria-label={metin("vitrin.yasal.icindekiler")}
          className="sticky top-4 mt-12 hidden w-panel shrink-0 flex-col gap-1 self-start rounded-orta border border-kenar p-3 text-kucuk masaustu:flex"
        >
          {yasal.basliklar.map((b) => (
            <Baglanti
              key={b.kimlik}
              href={`#${b.kimlik}`}
              className="min-h-11 items-center px-2 text-yazi no-underline hover:underline"
            >
              {b.baslik}
            </Baglanti>
          ))}
        </nav>
      ) : null}
      <article
        className={`flex w-full min-w-0 flex-col gap-4 ${icindekiler ? "max-w-metin" : "mx-auto max-w-metin"}`}
      >
        <SayfaYolu
          tekSatir
          etiket={metin("ortak.parca.sayfaYolu")}
          ayrac={metin("ortak.parca.sayfaYoluAyraci")}
          adimlar={[
            { ad: metin("vitrin.sayfa.anasayfa"), adres: vitrinAdresleri.anasayfa },
            { ad: yasal.baslik, adres: yasalAdresi(yasal.kod) },
          ]}
        />
        <SayfaBasligi baslik={yasal.baslik} />
        <p className="text-kucuk text-soluk-yazi">
          {doldur(metin("vitrin.yasal.sonGuncelleme"), {
            tarih: takvimGunuYazisi(calisanSite().ayarlar.dil, yasal.tarih, "uzun"),
          })}
        </p>
        <div
          data-slot="bicimli-metin"
          className="bicimli-metin text-govde wrap-anywhere"
          // biome-ignore lint/security/noDangerouslySetInnerHtml: metin aciklamayiTemizle'den geçmiştir (karar 0108).
          dangerouslySetInnerHTML={{ __html: yasal.html }}
        />
      </article>
    </main>
  );
}
