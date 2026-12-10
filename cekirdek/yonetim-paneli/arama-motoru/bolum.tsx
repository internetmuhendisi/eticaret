"use client";
// Panelin "Arama motoru" bölümü (kart 0470, karar 0266; taslak: planlar/tasarim-yonu/gorunurluk.html, urunSeo): kaydın
// arama başlığı ve açıklaması, harf sayısı, arama sonucunun önizlemesi. Ürün, kategori, marka, etiket, blog yazısı,
// sabit sayfa ve ana sayfa (Mağaza bilgileri) aynı bölümü kullanır; değer formun alanıdır, kaydı ekranın formu yapar.
//
// - Önizleme vitrinin kuralıyla kurulur (kaydinAramaMetni, anaSayfaAramaMetni): boş alan kalıptan dolar.
// - Sayaç harf sayar. 60 ve 160 harften sonra uyarı yazar (arama motoru uzun yazıyı kendisi kısaltır), kayıt durmaz;
//   120 ve 320 harfi aşan değer sunucudan alanın hatasıyla döner.
// - Site arama motorlarına kapalıysa bölüm söyler.
import { GirisAlani } from "../../../bilesenler/parcalar/giris-alani";
import { Kart } from "../../../bilesenler/parcalar/kart";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import { UzunMetinAlani } from "../../../bilesenler/parcalar/uzun-metin-alani";
import { aramaMotoruSinirlari } from "../../kayitlar/arama-motoru";
import { doldur } from "../../metinler/doldur";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import { anaSayfaAramaMetni, kaydinAramaMetni } from "../../moduller/gorunurluk/arama-metni";
import { PanelAlani } from "../form/panel-formu";
import type { AramaOnizlemesi } from "./veri";

export type AramaMotoruFormu = { aramaBasligi: string; aramaAciklamasi: string };

export const aramaMotoruAlanAdlari = ["aramaBasligi", "aramaAciklamasi"] as const;

// Formun değerinden girdi: boş yazı yeni kayıtta gönderilmez, değişiklikte alanı boşaltır (null).
export const aramaMotoruGirdisi = (
  form: AramaMotoruFormu,
  yeni: boolean,
): Partial<Record<(typeof aramaMotoruAlanAdlari)[number], string | null>> => {
  const girdi: Partial<Record<(typeof aramaMotoruAlanAdlari)[number], string | null>> = {};
  for (const alan of aramaMotoruAlanAdlari) {
    if (form[alan].trim() !== "") girdi[alan] = form[alan];
    else if (!yeni) girdi[alan] = null;
  }
  return girdi;
};

const harfSayisi = (yazi: string) => Array.from(yazi.replace(/\s+/g, " ").trim()).length;

export function AramaMotoruBolumu({
  kimlik,
  onizleme,
  kayit,
  form,
  degistir,
  izinli,
  cerceve = "kart",
}: {
  // Bölümün kimliği (sayfa içi bağlantı ve başlık).
  kimlik: string;
  onizleme: AramaOnizlemesi;
  // Kaydın adı ve kendi açıklaması (önizleme boş alanı bunlardan kurar); ana sayfada null.
  kayit: { ad: string; aciklama: string } | null;
  form: AramaMotoruFormu;
  degistir: (alan: keyof AramaMotoruFormu, deger: string) => void;
  izinli: boolean;
  // "kart": sayfadaki bölüm; "yok": pencerenin içinde, çerçevesiz.
  cerceve?: "kart" | "yok";
}) {
  const metin = usePanelMetni();
  const anaSayfa = kayit === null;
  const sonuc = anaSayfa
    ? anaSayfaAramaMetni(form, onizleme.magaza, onizleme.kaliplar.aciklama)
    : kaydinAramaMetni(
        { ...kayit, aramaBasligi: form.aramaBasligi, aramaAciklamasi: form.aramaAciklamasi },
        onizleme.magaza,
        onizleme.kaliplar,
      );
  const adres = `${onizleme.kok === "" ? onizleme.magaza : onizleme.kok}${
    onizleme.yol === undefined ? "" : ` › ${onizleme.yol.split("/").filter(Boolean).join(" › ")}`
  }`;

  // Sayaç arama sonucunda görüneni sayar (başlıkta mağaza adı da, karar 0266); kaydı durduran sınır alana
  // yazılanındır.
  const ipucu = (
    alan: keyof AramaMotoruFormu,
    gorunen: string,
    uyari: number,
    sinir: number,
    sayacAnahtari: MetinAnahtari,
    bos: MetinAnahtari,
  ): string => {
    const sayi = harfSayisi(gorunen);
    const sayac = doldur(metin(sayacAnahtari), { sayi: String(sayi), uyari: String(uyari) });
    if (harfSayisi(form[alan]) > sinir) {
      return `${sayac} ${doldur(metin("yonetim.aramaMotoru.sinirAsildi"), { sinir: String(sinir) })}`;
    }
    if (sayi > uyari) {
      return `${sayac} ${doldur(metin("yonetim.aramaMotoru.uzun"), {
        uyari: String(uyari),
        sinir: String(sinir),
      })}`;
    }
    return `${sayac} ${metin(bos)}`;
  };

  const baslikKimligi = `${kimlik}-baslik`;
  const ic = (
    <>
      {cerceve === "kart" ? (
        <h2 id={baslikKimligi} className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {metin("yonetim.aramaMotoru.baslik")}
        </h2>
      ) : (
        <h3 id={baslikKimligi} className="font-kalin">
          {metin("yonetim.aramaMotoru.baslik")}
        </h3>
      )}
      <p className="text-kucuk text-soluk-yazi">{metin("yonetim.aramaMotoru.aciklama")}</p>
      {onizleme.kapali ? (
        <Uyari tur="bilgi" baslik={metin("yonetim.aramaMotoru.kapaliBaslik")}>
          {metin("yonetim.aramaMotoru.kapali")}
        </Uyari>
      ) : null}
      <PanelAlani
        ad="aramaBasligi"
        etiket={metin("yonetim.aramaMotoru.aramaBasligi")}
        aciklama={ipucu(
          "aramaBasligi",
          sonuc.baslik,
          aramaMotoruSinirlari.baslikUyari,
          aramaMotoruSinirlari.baslik,
          "yonetim.aramaMotoru.sayacBaslik",
          anaSayfa ? "yonetim.aramaMotoru.baslikBosAnaSayfa" : "yonetim.aramaMotoru.baslikBos",
        )}
        zorunlu={false}
      >
        {(baglanti) => (
          <GirisAlani
            {...baglanti}
            name="aramaBasligi"
            value={form.aramaBasligi}
            placeholder={anaSayfa ? onizleme.magaza : kayit.ad}
            disabled={!izinli}
            onChange={(olay) => degistir("aramaBasligi", olay.target.value)}
          />
        )}
      </PanelAlani>
      <PanelAlani
        ad="aramaAciklamasi"
        etiket={metin("yonetim.aramaMotoru.aramaAciklamasi")}
        aciklama={ipucu(
          "aramaAciklamasi",
          sonuc.aciklama,
          aramaMotoruSinirlari.aciklamaUyari,
          aramaMotoruSinirlari.aciklama,
          "yonetim.aramaMotoru.sayac",
          anaSayfa ? "yonetim.aramaMotoru.aciklamaBosAnaSayfa" : "yonetim.aramaMotoru.aciklamaBos",
        )}
        zorunlu={false}
      >
        {(baglanti) => (
          <UzunMetinAlani
            {...baglanti}
            name="aramaAciklamasi"
            rows={3}
            value={form.aramaAciklamasi}
            disabled={!izinli}
            onChange={(olay) => degistir("aramaAciklamasi", olay.target.value)}
          />
        )}
      </PanelAlani>
      <figure className="flex min-w-0 flex-col gap-2">
        <figcaption className="font-kalin">{metin("yonetim.aramaMotoru.onizleme")}</figcaption>
        <div className="flex min-w-0 max-w-form flex-col gap-1 rounded-orta border border-kenar bg-zemin p-4">
          <span className="flex min-w-0 flex-col text-kucuk">
            <span className="font-kalin">{onizleme.magaza}</span>
            <span className="break-words text-soluk-yazi">{adres}</span>
          </span>
          <span className="break-words text-baslik-4 text-vurgu-yazi">{sonuc.baslik}</span>
          <span className="break-words text-kucuk text-soluk-yazi">{sonuc.aciklama}</span>
        </div>
      </figure>
    </>
  );
  if (cerceve === "yok") {
    return (
      <section aria-labelledby={baslikKimligi} className="flex min-w-0 flex-col gap-4">
        {ic}
      </section>
    );
  }
  return (
    <Kart
      role="region"
      id={kimlik}
      aria-labelledby={baslikKimligi}
      className="flex min-w-0 scroll-mt-4 flex-col gap-5 p-4 tablet:p-6"
    >
      {ic}
    </Kart>
  );
}
