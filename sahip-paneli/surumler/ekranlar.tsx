// Sürümler ekranının sunucuda çizilen parçaları (kart 0402, karar 0243; taslak planlar/tasarim-yonu/sahip-paneli.html
// "Sürümler"): listenin üstündeki güvenlik uyarısı, bir sürümün notu ve iki sürüm arasındaki notların özeti.
import Link from "next/link";
import { Ikon } from "../../bilesenler/ikonlar/ikon";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { doldur } from "../../cekirdek/metinler/doldur";
import { Bilgi, Bolum } from "../../cekirdek/yonetim-paneli/ayrinti-parcalari";
import { aradakiSurumlerAdresi, siteAyrintisiAdresi, surumNotuAdresi } from "../adresler";
import { metin } from "../metin";
import { NotMetni, satirIci } from "./not-metni";
import type { AralikVerisi, GuvenlikBekleyen, SurumNotuVerisi, SurumSitesi } from "./veri";

export function GuvenlikBekleyenler({
  siteler,
  sonSurum,
}: {
  siteler: GuvenlikBekleyen[];
  sonSurum: string;
}) {
  if (siteler.length === 0) return null;
  return (
    <Uyari
      tur="tehlike"
      baslik={doldur(metin("sahip.surumler.bekleyenBaslik"), { sayi: String(siteler.length) })}
    >
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {siteler.map((s) => (
          <li key={s.anahtar}>
            <Link href={aradakiSurumlerAdresi(s.surum, sonSurum)} prefetch={false}>
              {doldur(metin("sahip.surumler.bekleyenSatir"), {
                ad: s.ad,
                surum: s.surum,
                surumler: s.guvenlik.join(", "),
              })}
            </Link>
          </li>
        ))}
      </ul>
    </Uyari>
  );
}

function SiteCipleri({
  siteler,
  adres,
}: {
  siteler: SurumSitesi[];
  adres: (s: SurumSitesi) => string;
}) {
  if (siteler.length === 0)
    return <p className="text-soluk-yazi">{metin("sahip.surumler.not.siteYok")}</p>;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {siteler.map((s) => (
        <li key={s.anahtar}>
          <Link href={adres(s)} prefetch={false} className="text-yazi">
            {doldur(metin("sahip.surumler.not.siteCipi"), { ad: s.ad, surum: s.surum })}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const guvenlikRozeti = (var_: boolean) =>
  var_ ? (
    <Rozet tur="tehlike">
      <Ikon ad="guvenlik" />
      {metin("sahip.surumler.not.guvenlikVar")}
    </Rozet>
  ) : (
    <Rozet tur="ikincil">{metin("sahip.surumler.not.guvenlikYok")}</Rozet>
  );

const istekListesi = (istekler: { tur: string; aciklama: string; surum?: string }[]) => (
  <ul className="flex list-disc flex-col gap-1 ps-5">
    {istekler.map((i) => (
      <li key={`${i.surum ?? ""}:${i.aciklama}`}>
        <span className="font-kalin">
          {i.surum === undefined
            ? doldur(metin("sahip.surumler.istek"), {
                tur: metin(`sahip.surumler.istekTuru.${i.tur as "ayar"}`),
              })
            : doldur(metin("sahip.surumler.istekSurumlu"), {
                surum: i.surum,
                tur: metin(`sahip.surumler.istekTuru.${i.tur as "ayar"}`),
              })}
        </span>{" "}
        {satirIci(i.aciklama)}
      </li>
    ))}
  </ul>
);

export function SurumNotuEkrani({ veri, sonSurum }: { veri: SurumNotuVerisi; sonSurum: string }) {
  const { not, bilgi } = veri;
  const bolum = (baslik: string) => not.bolumler.find((b) => b.baslik === baslik)?.metin ?? "";
  return (
    <div className="grid gap-4 masaustu:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-4 masaustu:col-span-2">
        <Bolum
          baslik={metin("sahip.surumler.not.bolum.guvenlik")}
          kimlik="n-guvenlik"
          ek={guvenlikRozeti(bilgi.guvenlik)}
        >
          <NotMetni metin={bolum("Güvenlik")} />
        </Bolum>
        <Bolum baslik={metin("sahip.surumler.not.bolum.degisenler")} kimlik="n-degisenler">
          <NotMetni metin={bolum("Değişenler")} />
        </Bolum>
        <Bolum baslik={metin("sahip.surumler.not.bolum.etki")} kimlik="n-etki">
          <NotMetni metin={bolum("Sitelere etkisi")} />
        </Bolum>
        <Bolum baslik={metin("sahip.surumler.not.bolum.veritabani")} kimlik="n-veritabani">
          <NotMetni metin={bolum("Veritabanı değişiklikleri")} />
        </Bolum>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <Bolum baslik={metin("sahip.surumler.not.okunur")} kimlik="n-okunur">
          <dl className="m-0 flex flex-col gap-3">
            <Bilgi ad={metin("sahip.surumler.not.gorunur")}>
              {metin(
                bilgi.magazaSahibineGorunur
                  ? "sahip.surumler.not.evet"
                  : "sahip.surumler.not.hayir",
              )}
            </Bilgi>
            <Bilgi ad={metin("sahip.surumler.not.istekler")}>
              {bilgi.istekler.length === 0
                ? metin("sahip.surumler.not.istekYok")
                : istekListesi(bilgi.istekler)}
            </Bilgi>
            <Bilgi ad={metin("sahip.surumler.not.degisiklikler")}>
              {veri.degisiklikler.length === 0 ? (
                metin("sahip.surumler.not.degisiklikYok")
              ) : (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {veri.degisiklikler.map((d) => (
                    <li key={d.ad} className="flex flex-wrap items-center gap-2">
                      <span className="font-kod wrap-anywhere">{d.ad}</span>
                      <Rozet tur={d.geriDonus === "geri alınabilir" ? "ikincil" : "tehlike"}>
                        {metin(`sahip.surumler.geriDonus.${d.geriDonus}`)}
                      </Rozet>
                    </li>
                  ))}
                </ul>
              )}
            </Bilgi>
          </dl>
        </Bolum>
        <Bolum baslik={metin("sahip.surumler.not.siteler")} kimlik="n-siteler">
          <SiteCipleri
            siteler={veri.siteler}
            adres={(s) => siteAyrintisiAdresi(s.ortam, s.kodAdi)}
          />
        </Bolum>
        <Bolum baslik={metin("sahip.surumler.not.bekleyenler")} kimlik="n-bekleyenler">
          <SiteCipleri
            siteler={veri.bekleyenler}
            adres={(s) => aradakiSurumlerAdresi(s.surum, sonSurum)}
          />
          <p className="text-kucuk text-soluk-yazi">
            {metin("sahip.surumler.not.bekleyenlerIpucu")}
          </p>
        </Bolum>
      </div>
    </div>
  );
}

export function AralikEkrani({ veri }: { veri: AralikVerisi }) {
  const { ozet } = veri;
  const adlar = (tur: "yedekten" | "notsuz") =>
    ozet.degisiklikler.filter((d) => d.geriDonus === tur).map((d) => d.ad);
  const yedekten = adlar("yedekten");
  const notsuz = adlar("notsuz");
  return (
    <div className="flex flex-col gap-4">
      {ozet.guvenlik.length > 0 ? (
        <Uyari tur="tehlike">
          {doldur(metin("sahip.surumler.aralik.guvenlik"), { surumler: ozet.guvenlik.join(", ") })}
        </Uyari>
      ) : (
        <Uyari tur="bilgi">{metin("sahip.surumler.aralik.guvenlikYok")}</Uyari>
      )}
      <Bolum baslik={metin("sahip.surumler.aralik.yapilacaklar")} kimlik="r-yapilacaklar">
        {ozet.istekler.length === 0 ? (
          <p>{metin("sahip.surumler.not.istekYok")}</p>
        ) : (
          istekListesi(ozet.istekler)
        )}
      </Bolum>
      <Bolum baslik={metin("sahip.surumler.aralik.veritabani")} kimlik="r-veritabani">
        {ozet.degisiklikler.length === 0 ? (
          <p>{metin("sahip.surumler.aralik.veritabaniYok")}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p>
              {doldur(metin("sahip.surumler.aralik.veritabaniSayi"), {
                sayi: String(ozet.degisiklikler.length),
              })}{" "}
              {yedekten.length === 0 && notsuz.length === 0
                ? metin("sahip.surumler.aralik.geriAlinabilir")
                : null}
            </p>
            {yedekten.length > 0 ? (
              <Uyari tur="tehlike">
                {doldur(metin("sahip.surumler.aralik.yedekten"), { adlar: yedekten.join(", ") })}
              </Uyari>
            ) : null}
            {notsuz.length > 0 ? (
              <Uyari tur="uyari">
                {doldur(metin("sahip.surumler.aralik.notsuz"), { adlar: notsuz.join(", ") })}
              </Uyari>
            ) : null}
          </div>
        )}
      </Bolum>
      <Bolum baslik={metin("sahip.surumler.aralik.gorunur")} kimlik="r-gorunur">
        {ozet.magazaSahibineGorunur.length === 0 ? (
          <p>{metin("sahip.surumler.aralik.gorunurYok")}</p>
        ) : (
          <ul className="flex list-disc flex-col gap-1 ps-5">
            {veri.surumler
              .filter((s) => ozet.magazaSahibineGorunur.includes(s.surum))
              .map((s) => (
                <li key={s.surum}>
                  <Link href={surumNotuAdresi(s.surum)} prefetch={false} className="font-kalin">
                    {s.surum}
                  </Link>
                  {s.baslica === null ? null : `: ${s.baslica}`}
                </li>
              ))}
          </ul>
        )}
        {veri.siteler.length > 0 && veri.siteler.every((s) => s.demo) ? (
          <p className="text-kucuk text-soluk-yazi">{metin("sahip.surumler.aralik.demo")}</p>
        ) : null}
      </Bolum>
      <Bolum baslik={metin("sahip.surumler.aralik.surumler")} kimlik="r-surumler">
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {veri.surumler.map((s) => (
            <li key={s.surum} className="flex flex-wrap items-center gap-2">
              <Link href={surumNotuAdresi(s.surum)} prefetch={false} className="font-kalin">
                {s.surum}
              </Link>
              {ozet.guvenlik.includes(s.surum) ? guvenlikRozeti(true) : null}
              <span className="text-soluk-yazi wrap-anywhere">
                {[s.tarih, s.baslica].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      </Bolum>
    </div>
  );
}
