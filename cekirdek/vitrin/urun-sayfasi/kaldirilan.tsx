// Kaldırılan ürünün sayfası (kart 0472, karar 0269). Ara katman silinen ya da arşive alınan, bir kez yayınlanmış ürünün
// adresini 410 ile bu sayfaya geçirir (kaldirilanUrun): müşteri ürünün artık satılmadığını, kategorisine bağlantıyı ve
// dört ürün görür (kategorisinden, yoksa en yeniler). Arama motoru adresi 410 ile dizinden çıkarır (noindex).
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { cache } from "react";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { SayfaBasligi } from "../../../bilesenler/parcalar/sayfa-basligi";
import { SayfaYolu } from "../../../bilesenler/parcalar/sayfa-yolu";
import { sinif } from "../../../bilesenler/parcalar/sinif";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { yazilanIslevler } from "../../kayitlar/islevler";
import { kaldirilanUrunBasligi } from "../../kayitlar/yonlendirme";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { kaldirilanUrun } from "../../moduller/gorunurluk/kaldirilan-urun";
import { sayfaBasligi } from "../../moduller/gorunurluk/sayfa-bilgisi";
import { kategoriler, urunKategorileri } from "../../moduller/kategori/model";
import { urunler } from "../../moduller/urun/model";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { kayitAdresleri, vitrinAdresleri } from "../adresler";
import { izgaraSiniflari } from "../bolumler/ortak/urun-izgarasi";
import { vitrinTemasi } from "../tema-secimi";
import { urunKartiGorunumu } from "../urun-karti/gorunum";
import { UrunKarti } from "../urun-karti/urun-karti";
import { kaynaklarinUrunleri } from "../urun-kaynagi";
import { bolumBasligiSiniflari } from "./basliklar";

export const kaldirilanOneriSayisi = 4;

// Ara katmanın başlığı yalnız ürünün kimliğidir; sayfa adresi yeniden çözer (başlık dışarıdan gelemez, ara katman
// siler; yine de kimlik adresle aynı ürün değilse sayfa kaldırılan ürün değildir).
// Ara katman adresi küçük harfle eşleştirir, sayfa da öyle. Sayfa bilgisi ve sayfa istek başına bir kez okur.
export const kaldirilanUrunuOku = cache(async (adresAdi: string) => {
  const baslik = (await headers()).get(kaldirilanUrunBasligi);
  if (baslik === null) return null;
  const vt = siteninVeritabani();
  const urun = await kaldirilanUrun(vt, adresAdi.normalize("NFC").toLowerCase().normalize("NFC"));
  if (urun === null || urun.kimlik !== baslik) return null;
  const [satir] = await vt
    .select({ ad: urunler.ad })
    .from(urunler)
    .where(eq(urunler.kimlik, urun.kimlik))
    .limit(1);
  const [kategori] = await vt
    .select({ kimlik: kategoriler.kimlik, ad: kategoriler.ad, adresAdi: kategoriler.adres_adi })
    .from(urunKategorileri)
    .innerJoin(kategoriler, eq(kategoriler.kimlik, urunKategorileri.kategori_kimligi))
    .where(and(eq(urunKategorileri.urun_kimligi, urun.kimlik), isNull(kategoriler.silinme_zamani)))
    .orderBy(asc(urunKategorileri.olusturma_zamani))
    .limit(1);
  return { kimlik: urun.kimlik, ad: satir?.ad ?? "", kategori };
});

// Arama motoruna kapalılığı Next.js yazar: yanıt kodu 400'ün üstünde olan sayfaya kendisi "noindex" koyar (ikinci bir
// etiket yazılmaz).
export const kaldirilanUrunSayfaBilgisi = async (ad: string): Promise<Metadata> => ({
  title: await sayfaBasligi(doldur(metin("vitrin.kaldirilanUrun.baslik"), { ad })),
});

export async function KaldirilanUrunSayfasi({
  urun,
}: {
  urun: NonNullable<Awaited<ReturnType<typeof kaldirilanUrunuOku>>>;
}) {
  const vt = siteninVeritabani();
  const site = calisanSite();
  const an = new Date();
  const kaynak =
    urun.kategori === undefined
      ? ({ tur: "yeni", adet: kaldirilanOneriSayisi } as const)
      : ({ tur: "kategori", kategori: urun.kategori.kimlik, adet: kaldirilanOneriSayisi } as const);
  const [kartlar, tema] = await Promise.all([
    kaynaklarinUrunleri(vt, site, [kaynak], an),
    vitrinTemasi(vt, site),
  ]);
  let oneriler = Object.values(kartlar)[0] ?? [];
  // Kategorinin görünen ürünü yoksa en yeniler.
  if (oneriler.length === 0 && urun.kategori !== undefined) {
    oneriler =
      Object.values(
        await kaynaklarinUrunleri(vt, site, [{ tur: "yeni", adet: kaldirilanOneriSayisi }], an),
      )[0] ?? [];
  }
  const kart = urunKartiGorunumu(tema.tema.tanim.gorunumler);
  return (
    <main className="mx-auto flex w-full max-w-icerik flex-col gap-5 px-4 pt-5 pb-12 tablet:px-6">
      <SayfaYolu
        etiket={metin("ortak.parca.sayfaYolu")}
        ayrac={metin("ortak.parca.sayfaYoluAyraci")}
        adimlar={[
          { ad: metin("vitrin.sayfa.anasayfa"), adres: vitrinAdresleri.anasayfa },
          ...(urun.kategori === undefined
            ? []
            : [{ ad: urun.kategori.ad, adres: kayitAdresleri.kategori(urun.kategori.adresAdi) }]),
          { ad: urun.ad },
        ]}
      />
      <div className="flex flex-col gap-2">
        <SayfaBasligi baslik={metin("vitrin.kaldirilanUrun.ust")} />
        <p>{doldur(metin("vitrin.kaldirilanUrun.aciklama"), { ad: urun.ad })}</p>
        {urun.kategori === undefined ? null : (
          <Baglanti href={kayitAdresleri.kategori(urun.kategori.adresAdi)} className="w-fit">
            {doldur(metin("vitrin.kaldirilanUrun.kategori"), { kategori: urun.kategori.ad })}
          </Baglanti>
        )}
      </div>
      {oneriler.length === 0 ? null : (
        <section aria-labelledby="kaldirilan-oneriler" className="flex flex-col gap-3">
          <h2 id="kaldirilan-oneriler" className={bolumBasligiSiniflari}>
            {metin(
              urun.kategori === undefined || Object.values(kartlar)[0]?.length === 0
                ? "vitrin.kaldirilanUrun.yeniler"
                : "vitrin.kaldirilanUrun.benzerler",
            )}
          </h2>
          <ul className={sinif("grid min-w-0", izgaraSiniflari(kart, "tam"))}>
            {oneriler.map((oneri) => (
              <li key={oneri.kimlik} className="min-w-0">
                <UrunKarti
                  urun={oneri}
                  gorunum={kart}
                  islevler={yazilanIslevler}
                  className="h-full"
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
