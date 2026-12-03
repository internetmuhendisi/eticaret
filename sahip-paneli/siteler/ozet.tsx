// Siteler ekranının üstü (kart 0401, karar 0236; taslak "Siteler"): sunucunun özeti (bekçilerin ölçtüğü disk, bellek,
// işlemci; bekçilerin ve yoklamanın son çalışması) ve sayı kutuları. Sunucuda çizilir. Sayılar bütün sitelerden,
// süzgeçten bağımsızdır; sorunlu kutusu sorunlu sitelere süzülmüş listeye gider.
import { Kart } from "../../bilesenler/parcalar/kart";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { dildeSayi } from "../../cekirdek/metinler/bicimleyici";
import { doldur } from "../../cekirdek/metinler/doldur";
import { listeAdresi, listeDurumunuOku } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { SayiKutusu } from "../../cekirdek/yonetim-paneli/sayi-kutusu";
import { metin, sahipDili } from "../metin";
import { siteListesiTanimi } from "./liste-tanimi";
import type { SitelerEkraniVerisi } from "./veri";

const suzgecAdresi = (kod: string, deger: string) =>
  listeAdresi(siteListesiTanimi, {
    ...listeDurumunuOku(siteListesiTanimi, {}),
    suzgecler: { [kod]: [deger] },
  });

function SunucuSeridi({ sunucu }: { sunucu: SitelerEkraniVerisi["sunucu"] }) {
  const yuzde = (anahtar: "disk" | "bellek" | "islemci", deger: number | null) =>
    deger === null ? null : (
      <span>{doldur(metin(`sahip.siteler.sunucu.${anahtar}`), { yuzde: String(deger) })}</span>
    );
  return (
    <Kart
      role="region"
      aria-labelledby="sunucu-ozeti"
      className="flex-row flex-wrap items-center gap-x-6 gap-y-2 p-4 text-kucuk"
    >
      <strong id="sunucu-ozeti">{metin("sahip.siteler.sunucu.baslik")}</strong>
      {yuzde("disk", sunucu.disk)}
      {yuzde("bellek", sunucu.bellek)}
      {yuzde("islemci", sunucu.islemci)}
      {sunucu.olcum === null ? (
        <Rozet tur="tehlike">{metin("sahip.siteler.sunucu.olcumYok")}</Rozet>
      ) : sunucu.olcum.eski ? (
        <Rozet tur="tehlike">
          {doldur(metin("sahip.siteler.sunucu.olcumEski"), { zaman: sunucu.olcum.yazi })}
        </Rozet>
      ) : (
        <span className="text-soluk-yazi">
          {doldur(metin("sahip.siteler.sunucu.olcum"), { zaman: sunucu.olcum.yazi })}
        </span>
      )}
      <span className="text-soluk-yazi">
        {sunucu.bekciler === null
          ? metin("sahip.siteler.sunucu.bekcilerYok")
          : doldur(metin("sahip.siteler.sunucu.bekciler"), { zaman: sunucu.bekciler })}
      </span>
      <span className="text-soluk-yazi">
        {sunucu.yoklama === null
          ? metin("sahip.siteler.sunucu.yoklamaYok")
          : doldur(metin("sahip.siteler.sunucu.yoklama"), { zaman: sunucu.yoklama })}
      </span>
    </Kart>
  );
}

export function SitelerOzeti({ veri }: { veri: SitelerEkraniVerisi }) {
  const { kutular } = veri;
  const kutu = (kod: string, deger: number, alt: string | null = null) => ({
    kod,
    ad: metin(`sahip.siteler.kutu.${kod as "site"}`),
    deger: dildeSayi(deger, sahipDili),
    fark: null,
    yon: null,
    iyi: null,
    alt,
  });
  return (
    <>
      <SunucuSeridi sunucu={veri.sunucu} />
      <div className="grid grid-cols-2 gap-3 masaustu:grid-cols-4">
        <SayiKutusu kutu={kutu("site", kutular.site)} />
        <SayiKutusu
          kutu={kutu("sorunlu", kutular.sorunlu)}
          adres={suzgecAdresi("durum", "sorunlu")}
        />
        <SayiKutusu
          kutu={kutu(
            "guncelleme",
            kutular.guncelleme,
            doldur(metin("sahip.siteler.kutu.guncellemeAlt"), { surum: veri.sonSurum }),
          )}
          adres={suzgecAdresi("surum", "guncelleme-bekliyor")}
        />
        <SayiKutusu kutu={kutu("satista", kutular.satista)} />
      </div>
    </>
  );
}
