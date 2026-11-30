"use client";
// Çerezler ve ölçüm ekranı (kart 0370, karar 0219; taslak: planlar/tasarim-yonu/yasal.html, "Panel: çerezler ve
// ölçüm"). Solda ölçüm kodları formu (yalnız aracın kimliği; kalıbı sunucuda denetlenir, hata alanın altında), sağda
// çerez bandının site ayarı ve bugünkü durumu, çerez politikasına bağlantı. Değiştirme izni olmayan yönetici alanları
// okur, kaydet çubuğunu görmez.
import { Ikon } from "../../../bilesenler/ikonlar/ikon";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { GirisAlani } from "../../../bilesenler/parcalar/giris-alani";
import { Kart } from "../../../bilesenler/parcalar/kart";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import { KaydetCubugu, PanelAlani, PanelFormu, usePanelFormu } from "../form/panel-formu";
import { type KodMetinleri, kodluAlanHatalari } from "../kodlu-form";
import { usePanelIslemi } from "../panel-islemi";
import type { PanelHatasi } from "../panel-istegi";
import { useSunucuFormu } from "../sunucu-formu";
import type { CerezlerEkraniVerisi, CerezlerFormu } from "./veri";

type Alan = keyof CerezlerFormu;

// Kalıba uymayan kimliğin metni alanına göre.
const alanHatalari: Record<Alan, KodMetinleri> = {
  googleAnalytics: { "olcum-kimligi-bicimi": "yonetim.cerezler.hata.googleAnalytics" },
  metaPiksel: { "olcum-kimligi-bicimi": "yonetim.cerezler.hata.metaPiksel" },
};

const genelHataMetni = (hata: PanelHatasi): MetinAnahtari =>
  hata.kod === "yetki" ? "yonetim.cerezler.hata.yetki" : "yonetim.cerezler.hata.genel";

const bantDurumlari: Record<CerezlerEkraniVerisi["bantDurumu"], MetinAnahtari> = {
  yuklenmez: "yonetim.cerezler.bant.yuklenmez",
  kapali: "yonetim.cerezler.bant.kapali",
  hepAcik: "yonetim.cerezler.bant.hepAcik",
  gorunuyor: "yonetim.cerezler.bant.gorunuyor",
  gorunmuyor: "yonetim.cerezler.bant.gorunmuyor",
};

export function CerezlerEkrani({ veri, izinli }: { veri: CerezlerEkraniVerisi; izinli: boolean }) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(genelHataMetni);
  const { form, setForm, degisti, kaydedildi, vazgec } = useSunucuFormu<CerezlerFormu>(veri.form);
  const pf = usePanelFormu({ degisti: izinli && degisti, kaydet: () => kaydet() });

  const kaydet = async (): Promise<boolean> => {
    const gonderilen = form;
    const sonuc = await pf.isle(() =>
      islem("olcum-kodlari", gonderilen, "yonetim.cerezler.kaydedildi", { formda: true }),
    );
    if (sonuc === undefined) return false;
    if (sonuc.tamam) {
      kaydedildi(gonderilen);
      pf.temizle();
      return true;
    }
    const alanlar: Record<string, string> = {};
    for (const alan of Object.keys(alanHatalari) as Alan[]) {
      const anahtar = kodluAlanHatalari(alanHatalari[alan], sonuc, [alan])[alan];
      if (anahtar !== undefined) alanlar[alan] = metin(anahtar);
    }
    pf.hatalariGoster(
      alanlar,
      Object.keys(alanlar).length > 0 ? [] : [metin(genelHataMetni(sonuc))],
    );
    return false;
  };

  const alan = (ad: Alan, etiket: MetinAnahtari, aciklama: MetinAnahtari, ornek: MetinAnahtari) => (
    <PanelAlani ad={ad} etiket={metin(etiket)} aciklama={metin(aciklama)} zorunlu={false}>
      {(baglanti) => (
        <GirisAlani
          {...baglanti}
          name={ad}
          autoComplete="off"
          spellCheck={false}
          placeholder={metin(ornek)}
          value={form[ad]}
          disabled={!izinli}
          onChange={(olay) => setForm((onceki) => ({ ...onceki, [ad]: olay.target.value }))}
        />
      )}
    </PanelAlani>
  );

  return (
    <div className="grid items-start gap-6 masaustu:grid-cols-2">
      <PanelFormu
        durum={pf}
        gonder={async () => {
          await kaydet();
        }}
      >
        <Kart
          role="region"
          aria-labelledby="cerezler-olcum-kodlari"
          className="flex flex-col gap-5 p-4 tablet:p-6"
        >
          <h2
            id="cerezler-olcum-kodlari"
            className="font-baslik text-baslik-4 font-baslik-kalinligi"
          >
            {metin("yonetim.cerezler.olcumKodlari")}
          </h2>
          {veri.politikaGuncellenmeli === null ? null : (
            <Uyari tur="uyari">
              <p>{metin("yonetim.cerezler.politikaEski")}</p>
              <Baglanti href={veri.politikaGuncellenmeli} className="font-kalin">
                {metin("yonetim.cerezler.politikayaGit")}
              </Baglanti>
            </Uyari>
          )}
          {alan(
            "googleAnalytics",
            "yonetim.cerezler.googleAnalytics",
            "yonetim.cerezler.googleAnalyticsAciklamasi",
            "yonetim.cerezler.googleAnalyticsOrnegi",
          )}
          {alan(
            "metaPiksel",
            "yonetim.cerezler.metaPiksel",
            "yonetim.cerezler.metaPikselAciklamasi",
            "yonetim.cerezler.metaPikselOrnegi",
          )}
          {izinli ? (
            <KaydetCubugu
              sayfada
              durumYazisi
              degisiklikGerekli
              kaydetEtiketi={metin("yonetim.cerezler.kaydet")}
              vazgec={() => {
                vazgec();
                pf.temizle();
              }}
            />
          ) : null}
        </Kart>
      </PanelFormu>
      <Kart
        role="region"
        aria-labelledby="cerezler-bant"
        className="flex flex-col gap-3 p-4 tablet:p-6"
      >
        <h2 id="cerezler-bant" className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {metin("yonetim.cerezler.bant.baslik")}
        </h2>
        <p>{metin(`yonetim.cerezler.bant.ayar.${veri.bantAyari}`)}</p>
        <p className="text-kucuk text-soluk-yazi">{metin(bantDurumlari[veri.bantDurumu])}</p>
        <p className="text-kucuk text-soluk-yazi">{metin("yonetim.cerezler.bant.altyapi")}</p>
        <Baglanti href={veri.politikaAdresi} target="_blank" gorunum="cerceveli" className="w-fit">
          <Ikon ad="dis-baglanti" />
          {metin("yonetim.cerezler.politikaAc")}
        </Baglanti>
      </Kart>
    </div>
  );
}
