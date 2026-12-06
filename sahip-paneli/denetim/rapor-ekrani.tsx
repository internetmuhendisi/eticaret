// Bir denetim raporunun sayfası (kart 0425; taslak planlar/tasarim-yonu/denetim.html "Rapor"). Sunucuda çizilir:
// sonucun uyarısı (çalışamadı, yarıda kaldı, temiz), sayı kutuları, bulgular önem sırasıyla, geçen haftadan
// düzelenler. Panel yalnız gösterir; bulgu burada kapatılmaz (karar 0236'nın ilkesi). Güvenlik bulgusunun kartı depoya
// yazılmaz (karar 0249), ayrıntısı yalnız burada durur.
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { doldur } from "../../cekirdek/metinler/doldur";
import { SayiKutusu } from "../../cekirdek/yonetim-paneli/sayi-kutusu";
import { metin } from "../metin";
import { onemler, type RaporBulgusu } from "./rapor-bicimi";
import type { RaporEkraniVerisi } from "./veri";

const onemRozeti = {
  kritik: "tehlike",
  yuksek: "uyari",
  orta: "ikincil",
  dusuk: "cerceveli",
} as const;
// Önemin rengi solda çizgiyle de verilir (taslak); anlamı rozetin yazısındadır.
const onemCizgisi = {
  kritik: "border-l-2 border-l-tehlike",
  yuksek: "border-l-2 border-l-uyari",
  orta: "",
  dusuk: "",
} as const;
const durumRozeti = { yeni: "koyu", suren: "ikincil", duzelen: "basari" } as const;

const sirali = (liste: RaporBulgusu[]) =>
  [...liste].sort((a, b) => onemler.indexOf(a.onem) - onemler.indexOf(b.onem));

function Bulgu({ bulgu }: { bulgu: RaporBulgusu }) {
  return (
    <li
      className={`flex flex-col gap-2 rounded-orta border border-kenar bg-zemin p-4 ${onemCizgisi[bulgu.onem]}`}
    >
      <span className="flex flex-wrap items-center gap-2">
        <Rozet tur={onemRozeti[bulgu.onem]}>{metin(`sahip.denetim.onem.${bulgu.onem}`)}</Rozet>
        <span className="text-kucuk text-soluk-yazi">
          {metin(`sahip.denetim.bakis.${bulgu.bakis}`)}
        </span>
        {bulgu.guvenlik ? (
          <span className="text-kucuk text-soluk-yazi">
            {metin("sahip.denetim.rapor.guvenlik")}
          </span>
        ) : null}
      </span>
      <h3 className="m-0 font-kalin text-govde break-words">{bulgu.baslik}</h3>
      {bulgu.kanit.length > 0 ? (
        <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-kucuk break-words">
          {bulgu.kanit.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
      ) : null}
      <span className="flex flex-wrap items-center gap-2 text-kucuk">
        <Rozet tur={durumRozeti[bulgu.durum]}>{metin(`sahip.denetim.durum.${bulgu.durum}`)}</Rozet>
        <span className="text-soluk-yazi">
          {bulgu.kart === undefined
            ? bulgu.guvenlik
              ? metin("sahip.denetim.rapor.kartDuzeltmeyle")
              : metin("sahip.denetim.rapor.kartYok")
            : doldur(
                metin(
                  bulgu.kart.tur === "yeni"
                    ? "sahip.denetim.rapor.yeniKart"
                    : "sahip.denetim.rapor.kart",
                ),
                { no: bulgu.kart.no },
              )}
        </span>
        {bulgu.okuyarakBulundu ? (
          <span className="text-soluk-yazi">{metin("sahip.denetim.rapor.okuyarak")}</span>
        ) : null}
      </span>
    </li>
  );
}

export function RaporEkrani({ veri }: { veri: RaporEkraniVerisi }) {
  const r = veri.rapor;
  const acik = sirali(r.bulgular.filter((b) => b.durum !== "duzelen"));
  const duzelen = sirali(r.bulgular.filter((b) => b.durum === "duzelen"));
  const b = r.olcumler.bozma;
  const kutu = (kod: string, deger: number | string, alt: string | null = null) => ({
    kod,
    ad: metin(`sahip.denetim.rapor.kutu.${kod as "bozma"}`),
    deger: String(deger),
    fark: null,
    yon: null,
    iyi: null,
    alt,
  });
  return (
    <div className="flex flex-col gap-6">
      {r.sonuc === "calisamadi" ? (
        <Uyari tur="tehlike" baslik={metin("sahip.denetim.rapor.calisamadiBaslik")}>
          {doldur(metin("sahip.denetim.rapor.calisamadi"), {
            nedenler: r.calisamamaNedenleri.join(", "),
          })}
        </Uyari>
      ) : null}
      {r.sonuc === "yarida-kaldi" ? (
        <Uyari tur="uyari" baslik={metin("sahip.denetim.rapor.yaridaBaslik")}>
          {doldur(metin("sahip.denetim.rapor.yarida"), {
            yapilan: String(b.toplam - b.yapilmadi),
            yapilmayan: String(b.yapilmadi),
          })}
        </Uyari>
      ) : null}
      {r.sonuc !== "calisamadi" && acik.length === 0 ? (
        <Uyari tur="basari" baslik={metin("sahip.denetim.rapor.temizBaslik")}>
          {doldur(metin("sahip.denetim.rapor.temiz"), { bozma: String(b.toplam) })}
        </Uyari>
      ) : null}
      {!r.gunlukTemiz ? (
        <Uyari tur="tehlike" baslik={metin("sahip.denetim.rapor.gunlukBaslik")}>
          {metin("sahip.denetim.rapor.gunluk")}
        </Uyari>
      ) : null}

      {r.yapilmayanlar.length > 0 ? (
        <section aria-labelledby="denetim-yapilmayan" className="flex flex-col gap-2">
          <h2 id="denetim-yapilmayan" className="text-buyuk font-kalin">
            {metin("sahip.denetim.rapor.yapilmayanlar")}
          </h2>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
            {r.yapilmayanlar.map((p) => (
              <li key={p}>{metin(`sahip.denetim.parca.${p}`)}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 masaustu:grid-cols-4">
        <SayiKutusu
          kutu={kutu("bozma", b.yapilmadi > 0 ? `${b.toplam - b.yapilmadi}/${b.toplam}` : b.toplam)}
        />
        <SayiKutusu kutu={kutu("kayip", b.kayip)} />
        <SayiKutusu
          kutu={kutu(
            "hat",
            r.olcumler.hat.okunan,
            r.olcumler.hat.okunamayan > 0
              ? doldur(metin("sahip.denetim.rapor.okunamayan"), {
                  sayi: String(r.olcumler.hat.okunamayan),
                })
              : null,
          )}
        />
        <SayiKutusu kutu={kutu("mekanik", r.olcumler.mekanikDenetim)} />
      </div>

      {acik.length > 0 ? (
        <section aria-labelledby="denetim-bulgular" className="flex flex-col gap-3">
          <h2 id="denetim-bulgular" className="text-buyuk font-kalin">
            {doldur(metin("sahip.denetim.rapor.bulgular"), { sayi: String(acik.length) })}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {acik.map((bulgu) => (
              <Bulgu key={bulgu.anahtar} bulgu={bulgu} />
            ))}
          </ul>
        </section>
      ) : null}
      {duzelen.length > 0 ? (
        <section aria-labelledby="denetim-duzelen" className="flex flex-col gap-3">
          <h2 id="denetim-duzelen" className="text-buyuk font-kalin">
            {doldur(metin("sahip.denetim.rapor.duzelenler"), { sayi: String(duzelen.length) })}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {duzelen.map((bulgu) => (
              <Bulgu key={bulgu.anahtar} bulgu={bulgu} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
