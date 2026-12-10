// Vitrin sayfalarının çerçevesi (kart 0108, karar 0083): üst kısım ve alt kısım düzenden çizilir. Çerez bandı ve alt
// kısımdaki "Çerez tercihleri" çerçevededir (kart 0370). Adresler
// değişmez, (vitrin) yalnız klasör grubudur; panel (yonetim/) ve geliştirme sayfaları bu çerçevenin dışındadır.
//
// Düzen ve bağlam istek başına bir kez okunur. Okunamazsa (veritabanı kapalı) sayfa üst ve alt kısım olmadan
// açılır, hata kaydedilir: sayfanın kendisi çerçeve yüzünden düşmez.

import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { calisanSite } from "../../../ayar-semasi/calisan-site";
import { ornekMagazaSeridiGorunurMu } from "../../../ayar-semasi/ornek-serit";
import { siparisAlinirMi } from "../../../ayar-semasi/satis";
import { hatayiKaydet } from "../../../izleme/hata-katmani";
import { cerezTercihi } from "../../../kayitlar/cerezler";
import { metin } from "../../../metinler/site-metni";
import { duzenServisi } from "../../../moduller/duzen/servis";
import { type OlcumKodlari, olcumDurumu } from "../../../moduller/gorunurluk/olcum";
import { vitrinSayfaKalibi } from "../../../moduller/gorunurluk/sayfa-bilgisi";
import { siteninMagazaAyarlari } from "../../../moduller/magaza-ayarlari/servis";
import { gecerliYasalSurum } from "../../../moduller/yasal-metinler/servis";
import { siteninVeritabani } from "../../../veritabani/baglanti";
import { yasalAdresi } from "../../../vitrin/adresler";
import { vitrinBaglaminiOku } from "../../../vitrin/baglam-oku";
import { cerceveGorunumleri } from "../../../vitrin/bolum-kutuphanesi/cerceve-gorunumleri";
import { bolumKutuphanesi } from "../../../vitrin/bolum-kutuphanesi/kutuphane";
import {
  CerezBandi,
  type CerezBandiVerisi,
  CerezTercihleriDugmesi,
} from "../../../vitrin/cerez-bandi";
import { cerezBandiMetinleri } from "../../../vitrin/cerez-metinleri";
import { cerezSeciminiOku } from "../../../vitrin/cerez-tercihi";
import { VitrinBildirimleri } from "../../../vitrin/favori-dugmesi";
import { FavoriSaglayici } from "../../../vitrin/favori-durumu";
import { OrnekMagazaSeridi } from "../../../vitrin/ornek-seridi";
import { SepetSaglayici } from "../../../vitrin/sepet/durum";
import { SepetPenceresi } from "../../../vitrin/sepet/sepet-penceresi";
import { TemaDemosuSeridi } from "../../../vitrin/tema-demosu-seridi";
import { vitrinTemasi } from "../../../vitrin/tema-secimi";
import { AltKisim, UstKisim } from "../../../vitrin/ust-alt-kisim";
import { VitrinBilgisiSaglayici } from "../../../vitrin/vitrin-bilgisi";

// Varsayılan sekme başlığı (mağaza adı) ve açıklama (kart 0135, karar 0103). Sayfa kendi başlığını
// sayfaBasligi ile "<sayfa> | <mağaza adı>" kalıbında verir; vermeyen sayfa (ana sayfa) mağaza adını alır.
export const generateMetadata = (): Promise<Metadata> => vitrinSayfaKalibi();

const cerceveyiOku = async () => {
  try {
    const vt = siteninVeritabani();
    const servis = duzenServisi(calisanSite);
    const [ust, alt] = await Promise.all([
      servis.cizilecekBolumler(vt, "ust-kisim"),
      servis.cizilecekBolumler(vt, "alt-kisim"),
    ]);
    const [baglam, ayarlar] = await Promise.all([
      vitrinBaglaminiOku(vt, calisanSite(), [...ust, ...alt], bolumKutuphanesi),
      siteninMagazaAyarlari(vt, calisanSite()),
    ]);
    return {
      ust,
      alt,
      baglam,
      sepeteEkleyince: ayarlar.sepeteEkleyince,
      cerez: await cerezBandiVerisi(vt, ayarlar.olcumKodlari),
    };
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "vitrin-cercevesi" });
    return undefined;
  }
};

// Çerez bandının verisi (kart 0370, karar 0219): ölçüm araçları ve bandın görünüp görünmeyeceği ölçüm servisinden,
// ziyaretçinin seçimi zorunlu çerezden; seçim çerez politikasının bugünkü sürümü için geçerli değilse bant yeniden
// sorar. Bant ve araç yoksa (deneme adresi, tema demosu, ayar kapalı) bant çizilmez.
const cerezBandiVerisi = async (
  vt: ReturnType<typeof siteninVeritabani>,
  kodlar: OlcumKodlari,
): Promise<CerezBandiVerisi | undefined> => {
  const site = calisanSite();
  const durum = olcumDurumu(site, kodlar);
  if (!durum.bantGorunur) return undefined;
  const politikaSurumu = (await gecerliYasalSurum(vt, site, "cerez-politikasi"))?.sira ?? 0;
  return {
    bantGorunur: durum.bantGorunur,
    araclar: durum.araclar,
    gruplar: durum.gruplar,
    politikaSurumu,
    politikaAdresi: yasalAdresi("cerez-politikasi"),
    secim: cerezSeciminiOku((await cookies()).get(cerezTercihi.ad)?.value, politikaSurumu),
    metinler: cerezBandiMetinleri(metin),
  };
};

// Tema demosunun şeridi (kart 0116): yalnız tema demosu ayarı açık sitede, seçili temayla. Okunamazsa şerit çizilmez,
// hata kaydedilir.
const demoSeridi = async () => {
  const site = calisanSite();
  if (!site.ayarlar.temaDemosu) return null;
  try {
    const { tema } = await vitrinTemasi(siteninVeritabani(), site);
    return <TemaDemosuSeridi temalar={site.temalar} secili={tema.kod} />;
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "tema-demosu" });
    return null;
  }
};

export default async function VitrinCercevesi({ children }: { children: ReactNode }) {
  const [cerceve, serit] = await Promise.all([cerceveyiOku(), demoSeridi()]);
  // Favori düğmeleri, sayısı ve favoriler sayfası durumu tarayıcıda paylaşır (kart 0140, karar 0110). Sepet de öyle
  // (kart 0212, karar 0135): sepete ekle düğmeleri, sayı, sepet penceresi ve sepet sayfası; çerçeve okunamazsa ürün
  // eklenince sepet penceresi açılır (ayarın varsayılanı).
  return (
    <FavoriSaglayici ayarlar={{ kip: "sorulur", sinir: calisanSite().ayarlar.favoriSiniri }}>
      <SepetSaglayici
        ayarlar={{
          kip: "sorulur",
          sepeteEkleyince: cerceve?.sepeteEkleyince ?? "yan-pencere",
          // Satışa açılış (kart 0373): istek anında okunur, belirli bir anda açılan mağaza kendiliğinden açılır.
          siparisAlinir: siparisAlinirMi(calisanSite()),
        }}
      >
        <div className="flex min-h-dvh flex-col">
          {/* "Bu mağaza bir örnektir" şeridi (kart 0477) en üsttedir; tema demosunda kendiliğinden yoktur. */}
          {ornekMagazaSeridiGorunurMu(calisanSite()) ? <OrnekMagazaSeridi /> : null}
          {serit}
          {cerceve === undefined ? null : (
            <UstKisim
              bolumler={cerceve.ust}
              gorunumler={cerceveGorunumleri}
              baglam={cerceve.baglam}
            />
          )}
          {/* Hata sayfası (error.tsx, kart 0120) mağaza adını ve telefonu buradan alır. */}
          <VitrinBilgisiSaglayici
            bilgi={
              cerceve === undefined
                ? {}
                : {
                    magazaAdi: cerceve.baglam.magazaAdi,
                    ...(cerceve.baglam.iletisim.telefon === undefined
                      ? {}
                      : { telefon: cerceve.baglam.iletisim.telefon.metin }),
                  }
            }
          >
            <div className="flex-1">{children}</div>
          </VitrinBilgisiSaglayici>
          {cerceve === undefined ? null : (
            <AltKisim
              bolumler={cerceve.alt}
              gorunumler={cerceveGorunumleri}
              baglam={cerceve.baglam}
              {...(cerceve.cerez === undefined
                ? {}
                : { ek: <CerezTercihleriDugmesi yazi={metin("cerez.tercihler")} /> })}
            />
          )}
        </div>
        {cerceve?.cerez === undefined ? null : <CerezBandi veri={cerceve.cerez} />}
        <SepetPenceresi />
        <VitrinBildirimleri />
      </SepetSaglayici>
    </FavoriSaglayici>
  );
}
