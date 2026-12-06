// Haftalık denetimin özet e-postası (kart 0425, karar 0249; taslak planlar/tasarim-yonu/denetim.html, "E-posta").
// Her rapor için bir kez, temiz haftada da ("temiz" yazarak): e-postanın gelmemesi denetimin çalışmadığını gösterir.
// İçeriği: sonuç, kritik ve yüksek bulgular (durumu ve kartıyla), öteki bulguların sayısı, panelin bağlantısı.
// Güvenlik bulgusunun başlığı yazılmaz, ayrıntısı panelde kalır. Rapor gizli bilgi ve kişisel veri taşımaz (şeması);
// e-posta yalnız raporun alanlarından yazılır.
import { doldur } from "../../cekirdek/metinler/doldur";
import { htmlKacir } from "../../cekirdek/metinler/html-kacir";
import { denetimRaporuAdresi } from "../adresler";
import { metin } from "../metin";
import type { Rapor, RaporBulgusu } from "./rapor-bicimi";
import type { EpostaIcerigi } from "./servis";

const haftaNo = (hafta: string): string => String(Number(hafta.split("-")[1]));

const onemliMi = (b: RaporBulgusu) =>
  b.durum !== "duzelen" && (b.onem === "kritik" || b.onem === "yuksek");

export const bulguSatiri = (b: RaporBulgusu): string => {
  const baslik = b.guvenlik ? metin("sahip.denetim.eposta.guvenlikBulgusu") : b.baslik;
  const kart =
    b.kart === undefined || b.guvenlik
      ? ""
      : doldur(metin("sahip.denetim.eposta.kart"), { no: b.kart.no });
  return doldur(metin("sahip.denetim.eposta.bulgu"), {
    onem: metin(`sahip.denetim.onem.${b.onem}`),
    baslik,
    kart,
    durum: metin(`sahip.denetim.durum.${b.durum}`),
  });
};

export const denetimEpostasi = (
  rapor: Rapor,
  kimlik: string,
  panelAdresi: string | null,
): EpostaIcerigi => {
  const hafta = haftaNo(rapor.hafta);
  const acik = rapor.bulgular.filter((b) => b.durum !== "duzelen");
  const onemli = acik.filter(onemliMi);
  const kritik = acik.filter((b) => b.onem === "kritik").length;
  const yuksek = acik.filter((b) => b.onem === "yuksek").length;
  const diger = acik.length - onemli.length;
  const duzelen = rapor.bulgular.length - acik.length;

  const konu =
    rapor.sonuc === "calisamadi"
      ? doldur(metin("sahip.denetim.eposta.konuCalisamadi"), { hafta })
      : acik.length === 0
        ? doldur(metin("sahip.denetim.eposta.konuTemiz"), { hafta })
        : kritik > 0
          ? doldur(metin("sahip.denetim.eposta.konuKritik"), { hafta, sayi: String(kritik) })
          : doldur(metin("sahip.denetim.eposta.konuBulgu"), { hafta, sayi: String(acik.length) });

  const giris: string[] = [];
  if (rapor.sonuc === "calisamadi")
    giris.push(
      doldur(metin("sahip.denetim.eposta.calisamadi"), {
        nedenler: rapor.calisamamaNedenleri.join(", "),
      }),
    );
  if (rapor.sonuc === "yarida-kaldi")
    giris.push(
      doldur(metin("sahip.denetim.eposta.yaridaKaldi"), {
        sayi: String(rapor.yapilmayanlar.length + rapor.olcumler.bozma.yapilmadi),
      }),
    );
  if (acik.length === 0 && rapor.sonuc !== "calisamadi")
    giris.push(
      doldur(metin("sahip.denetim.eposta.temiz"), { bozma: String(rapor.olcumler.bozma.toplam) }),
    );
  else if (acik.length > 0)
    giris.push(
      doldur(metin("sahip.denetim.eposta.ozet"), {
        hafta,
        kritik: String(kritik),
        yuksek: String(yuksek),
        diger: String(diger),
      }),
    );
  const sonra: string[] = [];
  if (diger > 0 || duzelen > 0)
    sonra.push(
      doldur(metin("sahip.denetim.eposta.digerleri"), {
        diger: String(diger),
        duzelen: String(duzelen),
      }),
    );
  const baglanti =
    panelAdresi === null
      ? null
      : doldur(metin("sahip.denetim.eposta.panel"), {
          adres: `${panelAdresi}${denetimRaporuAdresi(kimlik)}`,
        });
  const alt = metin("sahip.denetim.eposta.alt");
  const satirlar = onemli.map(bulguSatiri);

  return {
    konu,
    metin: [
      ...giris,
      ...satirlar.map((s) => `- ${s}`),
      ...sonra,
      ...(baglanti === null ? [] : [baglanti]),
      "",
      alt,
    ].join("\n\n"),
    html: [
      ...giris.map((s) => `<p>${htmlKacir(s)}</p>`),
      satirlar.length === 0
        ? ""
        : `<ul>${satirlar.map((s) => `<li>${htmlKacir(s)}</li>`).join("")}</ul>`,
      ...sonra.map((s) => `<p>${htmlKacir(s)}</p>`),
      baglanti === null ? "" : `<p>${htmlKacir(baglanti)}</p>`,
      `<p><small>${htmlKacir(alt)}</small></p>`,
    ].join(""),
  };
};
