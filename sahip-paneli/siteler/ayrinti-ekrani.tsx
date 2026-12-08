// Site ayrıntısı (kart 0401, karar 0236; taslak planlar/tasarim-yonu/sahip-paneli.html "Site ayrıntısı"). Sunucuda
// çizilir. Solda bekçilerin son raporu, uyarı geçmişi, yayınlar ve yedekler; sağda site bilgisi, satış özeti, arka
// plan işleri, açılış kontrolü ve hata izleme. Her bilginin anı yanında yazar; cevap vermeyen sitenin satış ve iş
// bilgileri "son bilinen" diye işaretlidir. Durumlar rozetle ve yazıyla söylenir.
import Link from "next/link";
import type { ReactNode } from "react";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import {
  Tablo,
  TabloBasHucresi,
  TabloBasligi,
  TabloGovdesi,
  TabloHucresi,
  TabloSatiri,
  TabloUstu,
} from "../../bilesenler/parcalar/tablo";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { doldur } from "../../cekirdek/metinler/doldur";
import type { MetinAnahtari } from "../../cekirdek/metinler/metin";
import { Bilgi, Bolum, Satir } from "../../cekirdek/yonetim-paneli/ayrinti-parcalari";
import { isTuruAdi } from "../../cekirdek/yonetim-paneli/hatali-isler/is-turu";
import { aradakiSurumlerAdresi } from "../adresler";
import type { KontrolSonucu } from "../bekci/kurallar";
import { DestekGirisi } from "../destek/istemci";
import { metin } from "../metin";
import type { SiteAyrintisi } from "./ayrinti-verisi";

const sonucRozeti: Record<KontrolSonucu, "basari" | "tehlike" | "ikincil"> = {
  tamam: "basari",
  sorun: "tehlike",
  olculemedi: "ikincil",
};

const kontrolAdi = (kod: string) => metin(`sahip.bekci.kontrol.${kod}` as MetinAnahtari);
const yedekTuru = (tur: string) => {
  try {
    return metin(`sahip.site.yedek.tur.${tur}` as MetinAnahtari);
  } catch {
    return tur;
  }
};

// Telefonda kendi kabında kayan tablo; kap klavyeyle kaydırılır (WCAG 2.1.1).
function KayanTablo({
  ad,
  sutunlar,
  children,
}: {
  ad: string;
  sutunlar: string[];
  children: ReactNode;
}) {
  return (
    <section
      aria-label={ad}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: kayan tablonun kabı klavyeyle kaydırılır (WCAG 2.1.1).
      tabIndex={0}
      className="relative min-w-0 overflow-x-auto rounded-orta border border-kenar bg-zemin"
    >
      <Tablo className="min-w-full">
        <TabloBasligi className="sr-only">{ad}</TabloBasligi>
        <TabloUstu>
          <TabloSatiri>
            {sutunlar.map((sutun) => (
              <TabloBasHucresi
                key={sutun}
                scope="col"
                className="px-3 py-2 text-left text-kucuk text-soluk-yazi"
              >
                {sutun}
              </TabloBasHucresi>
            ))}
          </TabloSatiri>
        </TabloUstu>
        <TabloGovdesi>{children}</TabloGovdesi>
      </Tablo>
    </section>
  );
}

const hucre = "px-3 py-2";

const Soluk = ({ children }: { children: string }) => (
  <p className="text-kucuk text-soluk-yazi">{children}</p>
);

function BekciRaporu({ veri }: { veri: SiteAyrintisi }) {
  const { gecen, toplam } = veri.satir.bekci;
  return (
    <Bolum
      baslik={metin("sahip.site.bolum.bekci")}
      kimlik="site-bekci"
      ek={
        toplam === 0 ? null : (
          <Rozet tur={veri.satir.bekci.sorun === null ? "basari" : "tehlike"}>
            {doldur(metin("sahip.site.bekci.ozet"), {
              gecen: String(gecen),
              toplam: String(toplam),
            })}
          </Rozet>
        )
      }
    >
      <KayanTablo
        ad={metin("sahip.site.bolum.bekci")}
        sutunlar={[
          metin("sahip.site.sutun.kontrol"),
          metin("sahip.site.sutun.sonuc"),
          metin("sahip.site.sutun.aralik"),
          metin("sahip.site.sutun.son"),
        ]}
      >
        {veri.kontroller.map((k) => (
          <TabloSatiri key={k.kod}>
            <TabloBasHucresi scope="row" className={`${hucre} text-left`}>
              {kontrolAdi(k.kod)}
            </TabloBasHucresi>
            <TabloHucresi className={hucre}>
              <span className="flex flex-col items-start gap-1">
                {k.sonuc === null ? (
                  <span className="text-soluk-yazi">{metin("sahip.site.bekci.raporYok")}</span>
                ) : (
                  <Rozet tur={sonucRozeti[k.sonuc]}>
                    {metin(`sahip.bekci.ekran.sonuc.${k.sonuc}`)}
                  </Rozet>
                )}
                {k.neden === null ? null : (
                  <span className="text-kucuk text-soluk-yazi wrap-anywhere">{k.neden}</span>
                )}
              </span>
            </TabloHucresi>
            <TabloHucresi className={hucre}>
              {doldur(metin("sahip.site.bekci.aralik"), { dakika: String(k.aralikDakika) })}
            </TabloHucresi>
            <TabloHucresi className={`${hucre} text-kucuk whitespace-nowrap`}>
              {k.an ?? "–"}
            </TabloHucresi>
          </TabloSatiri>
        ))}
      </KayanTablo>
    </Bolum>
  );
}

function UyariGecmisi({ veri }: { veri: SiteAyrintisi }) {
  return (
    <Bolum baslik={metin("sahip.site.bolum.uyarilar")} kimlik="site-uyarilar">
      {veri.uyarilar.length === 0 ? (
        <Soluk>{metin("sahip.site.uyarilar.bos")}</Soluk>
      ) : (
        <ul className="flex flex-col gap-3" aria-labelledby="site-uyarilar">
          {veri.uyarilar.map((u) => (
            <li key={`${u.kontrol}-${u.acilma}`} className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2 font-kalin">
                {kontrolAdi(u.kontrol)}
                {u.acik ? <Rozet tur="tehlike">{metin("sahip.site.uyarilar.acik")}</Rozet> : null}
              </span>
              <span className="text-kucuk wrap-anywhere">{u.neden}</span>
              <span className="text-kucuk text-soluk-yazi">
                {u.kapanma === null
                  ? doldur(metin("sahip.site.uyarilar.acildi"), { an: u.acilma })
                  : doldur(metin("sahip.site.uyarilar.kapandi"), {
                      acilma: u.acilma,
                      kapanma: u.kapanma,
                    })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Bolum>
  );
}

function Yayinlar({ veri }: { veri: SiteAyrintisi }) {
  return (
    <Bolum baslik={metin("sahip.site.bolum.yayinlar")} kimlik="site-yayinlar">
      {veri.yayinlar.length === 0 ? (
        <Soluk>{metin("sahip.site.yayin.bos")}</Soluk>
      ) : (
        <ol className="flex flex-col gap-3" aria-labelledby="site-yayinlar">
          {veri.yayinlar.map((y) => (
            <li key={y.no} className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2 font-kalin">
                {doldur(metin(`sahip.site.yayin.${y.tur}`), { no: String(y.no), surum: y.surum })}
                <Rozet tur={y.sonuc === "basarili" ? "basari" : "tehlike"}>
                  {metin(`sahip.site.yayin.${y.sonuc}`)}
                </Rozet>
                {y.etkin ? <Rozet tur="ikincil">{metin("sahip.site.yayin.etkin")}</Rozet> : null}
              </span>
              {y.neden === null ? null : (
                <span className="text-kucuk wrap-anywhere">{y.neden}</span>
              )}
              <span className="text-kucuk text-soluk-yazi">{y.an}</span>
            </li>
          ))}
        </ol>
      )}
    </Bolum>
  );
}

function Yedekler({ veri }: { veri: SiteAyrintisi }) {
  return (
    <Bolum baslik={metin("sahip.site.bolum.yedekler")} kimlik="site-yedekler">
      {veri.satir.yedek.sorun === null ? null : (
        <Uyari tur="tehlike">{veri.satir.yedek.sorun}</Uyari>
      )}
      {veri.yedekler === null ? (
        <Soluk>{metin("sahip.site.yedek.okunamadi")}</Soluk>
      ) : veri.yedekler.length === 0 ? (
        <Soluk>{metin("sahip.site.yedek.bos")}</Soluk>
      ) : (
        <KayanTablo
          ad={metin("sahip.site.bolum.yedekler")}
          sutunlar={[
            metin("sahip.site.sutun.tur"),
            metin("sahip.site.sutun.sonuc"),
            metin("sahip.site.sutun.an"),
          ]}
        >
          {veri.yedekler.map((y) => (
            <TabloSatiri key={y.anahtar}>
              <TabloHucresi className={hucre}>{yedekTuru(y.tur)}</TabloHucresi>
              <TabloHucresi className={hucre}>
                <span className="flex flex-col items-start gap-1">
                  <Rozet tur={y.sonuc === "basarili" ? "basari" : "tehlike"}>
                    {y.sonuc === "basarili"
                      ? metin("sahip.site.yedek.basarili")
                      : metin("sahip.site.yedek.basarisiz")}
                  </Rozet>
                  {y.sonuc === "basarili" || y.sebep === "" ? null : (
                    <span className="text-kucuk text-soluk-yazi wrap-anywhere">{y.sebep}</span>
                  )}
                </span>
              </TabloHucresi>
              <TabloHucresi className={`${hucre} text-kucuk whitespace-nowrap`}>
                {y.an}
              </TabloHucresi>
            </TabloSatiri>
          ))}
        </KayanTablo>
      )}
    </Bolum>
  );
}

function SiteBilgisi({ veri }: { veri: SiteAyrintisi }) {
  const { satir, cevap } = veri;
  const evetHayir = (deger: boolean | undefined) =>
    deger === undefined
      ? metin("sahip.site.bilgi.bilinmiyor")
      : deger
        ? metin("sahip.site.bilgi.evet")
        : metin("sahip.site.bilgi.hayir");
  return (
    <Bolum baslik={metin("sahip.site.bolum.site")} kimlik="site-bilgi">
      <dl className="flex flex-col gap-3">
        <Bilgi ad={metin("sahip.site.bilgi.kodAdi")}>{satir.kodAdi}</Bilgi>
        <Bilgi ad={metin("sahip.site.bilgi.ortam")}>{satir.ortam}</Bilgi>
        <Bilgi ad={metin("sahip.site.bilgi.teslim")}>
          {metin(`sahip.siteler.teslim.${satir.teslim ?? "bilinmiyor"}`)}
        </Bilgi>
        {veri.teslimTarihi === null ? null : (
          <Bilgi ad={metin("sahip.site.bilgi.teslimTarihi")}>{veri.teslimTarihi}</Bilgi>
        )}
        {veri.adresler.canli === null ? null : (
          <Bilgi ad={metin("sahip.site.bilgi.adres")}>{veri.adresler.canli}</Bilgi>
        )}
        {veri.adresler.deneme === null ? null : (
          <Bilgi ad={metin("sahip.site.bilgi.denemeAdresi")}>{veri.adresler.deneme}</Bilgi>
        )}
        <Bilgi ad={metin("sahip.site.bilgi.surum")}>
          {doldur(metin("sahip.site.bilgi.surumYazisi"), {
            kimlikte: satir.surum.kimlikte ?? metin("sahip.site.bilgi.bilinmiyor"),
            calisan: satir.surum.calisan ?? metin("sahip.site.bilgi.bilinmiyor"),
          })}
          {satir.surum.guncellemeBekliyor && satir.surum.kimlikte !== null ? (
            <span className="flex flex-wrap items-center gap-2 font-normal">
              {satir.surum.guvenlik.length > 0 ? (
                <Rozet tur="tehlike">
                  {doldur(metin("sahip.siteler.surum.guvenlik"), {
                    surumler: satir.surum.guvenlik.join(", "),
                  })}
                </Rozet>
              ) : null}
              <Link
                href={aradakiSurumlerAdresi(satir.surum.kimlikte, veri.sonSurum)}
                prefetch={false}
              >
                {metin("sahip.surumler.siteBaglantisi")}
              </Link>
            </span>
          ) : null}
        </Bilgi>
        <Bilgi ad={metin("sahip.site.bilgi.satista")}>{evetHayir(cevap?.satista)}</Bilgi>
        <Bilgi ad={metin("sahip.site.bilgi.siparisAliyor")}>
          {evetHayir(cevap?.siparisAliyor)}
        </Bilgi>
        <Bilgi ad={metin("sahip.site.bilgi.eklentiler")}>
          {cevap === null
            ? metin("sahip.site.bilgi.bilinmiyor")
            : cevap.eklentiler.length === 0
              ? metin("sahip.site.bilgi.yok")
              : cevap.eklentiler.join(", ")}
        </Bilgi>
      </dl>
    </Bolum>
  );
}

// Destek erişimi (kart 0461): durum yoklamanın son cevabından; giriş isteği siteye ayrıca sorar.
function DestekErisimi({ veri }: { veri: SiteAyrintisi }) {
  const destek = veri.cevap?.destek ?? null;
  return (
    <Bolum
      baslik={metin("sahip.destek.bolum")}
      kimlik="site-destek"
      ek={<SonBilinen veri={veri} />}
    >
      <dl className="flex flex-col gap-2">
        <Satir ad={metin("sahip.destek.durum")}>
          {destek === null
            ? metin("sahip.destek.bilinmiyor")
            : metin(destek.acik ? "sahip.destek.acik" : "sahip.destek.kapali")}
        </Satir>
      </dl>
      {destek?.oturumAcik === true ? (
        <Rozet tur="uyari">{metin("sahip.destek.panelde")}</Rozet>
      ) : null}
      <div>
        <DestekGirisi yer={`${veri.satir.ortam}/${veri.satir.kodAdi}`} />
      </div>
    </Bolum>
  );
}

function SonBilinen({ veri }: { veri: SiteAyrintisi }) {
  return veri.sonBilinen ? (
    <Rozet tur="uyari">{metin("sahip.siteler.canli.sonBilinen")}</Rozet>
  ) : null;
}

function SatisOzeti({ veri }: { veri: SiteAyrintisi }) {
  const { cevap } = veri;
  return (
    <Bolum
      baslik={metin("sahip.site.bolum.satis")}
      kimlik="site-satis"
      ek={<SonBilinen veri={veri} />}
    >
      {cevap === null ? (
        <Soluk>{metin("sahip.site.satis.yok")}</Soluk>
      ) : (
        <>
          <dl className="flex flex-col gap-2">
            <Satir ad={metin("sahip.site.satis.bugun")}>
              {doldur(metin("sahip.site.satis.tutar"), cevap.satis.bugun)}
            </Satir>
            <Satir ad={metin("sahip.site.satis.yediGun")}>
              {doldur(metin("sahip.site.satis.tutar"), cevap.satis.yediGun)}
            </Satir>
            <Satir ad={metin("sahip.site.satis.odemeBekleyen")}>{cevap.satis.odemeBekleyen}</Satir>
            <Satir ad={metin("sahip.site.satis.bakilacak")}>{cevap.satis.bakilacak}</Satir>
            <Satir ad={metin("sahip.site.satis.iade")}>{cevap.satis.iade}</Satir>
          </dl>
          <Soluk>{doldur(metin("sahip.site.satis.an"), { an: cevap.an })}</Soluk>
        </>
      )}
    </Bolum>
  );
}

function Isler({ veri }: { veri: SiteAyrintisi }) {
  const { cevap } = veri;
  return (
    <Bolum
      baslik={metin("sahip.site.bolum.isler")}
      kimlik="site-isler"
      ek={<SonBilinen veri={veri} />}
    >
      {cevap === null ? (
        <Soluk>{metin("sahip.site.satis.yok")}</Soluk>
      ) : (
        <>
          <dl className="flex flex-col gap-2">
            {cevap.hataliTurler.length === 0 ? (
              <Satir ad={metin("sahip.site.isler.hatali")}>
                {metin("sahip.site.isler.hataliYok")}
              </Satir>
            ) : (
              cevap.hataliTurler.map((t) => (
                <Satir key={t.tur} ad={isTuruAdi(metin, t.tur)}>
                  {t.sayi}
                </Satir>
              ))
            )}
            <Satir ad={metin("sahip.site.isler.bekleyen")}>{cevap.bekleyen.toplam}</Satir>
          </dl>
          {cevap.bekleyen.enEskiSaniye === null ? null : (
            <Soluk>
              {doldur(metin("sahip.site.isler.enEski"), {
                dakika: String(Math.floor(cevap.bekleyen.enEskiSaniye / 60)),
              })}
            </Soluk>
          )}
          <Soluk>{doldur(metin("sahip.site.satis.an"), { an: cevap.an })}</Soluk>
        </>
      )}
    </Bolum>
  );
}

function AcilisKontrolu({ veri }: { veri: SiteAyrintisi }) {
  const { durum } = veri.satir.acilis;
  return (
    <Bolum baslik={metin("sahip.site.bolum.acilis")} kimlik="site-acilis">
      {durum === "uygulanmaz" ? (
        <Soluk>{metin("sahip.site.acilis.uygulanmaz")}</Soluk>
      ) : veri.acilis === null ? (
        <Soluk>{metin("sahip.site.acilis.calistirilmadi")}</Soluk>
      ) : (
        <>
          <ul className="flex flex-col gap-2" aria-labelledby="site-acilis">
            {veri.acilis.maddeler.map((m) => (
              <li key={m.ad} className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Rozet tur={m.uygulanmaz ? "ikincil" : m.gecti ? "basari" : "tehlike"}>
                    {m.uygulanmaz
                      ? metin("sahip.site.acilis.uygulanmazMadde")
                      : m.gecti
                        ? metin("sahip.site.acilis.gecti")
                        : metin("sahip.site.acilis.kirmizi")}
                  </Rozet>
                  <span>{m.ad}</span>
                </span>
                {m.gecti || m.neden === "" ? null : (
                  <span className="text-kucuk text-soluk-yazi wrap-anywhere">{m.neden}</span>
                )}
              </li>
            ))}
          </ul>
          <Soluk>{doldur(metin("sahip.site.acilis.an"), { an: veri.acilis.an })}</Soluk>
        </>
      )}
    </Bolum>
  );
}

export function SiteAyrintisiEkrani({ veri }: { veri: SiteAyrintisi }) {
  const { satir } = veri;
  const durumUcuYok = satir.canli.durum === "durum-ucu-yok";
  return (
    <>
      {veri.sonBilinen || (!satir.canli.cevapVeriyor && veri.cevap === null) ? (
        <Uyari tur="tehlike" baslik={metin("sahip.site.uyari.sonBilinenBaslik")}>
          {doldur(metin("sahip.site.uyari.sonBilinen"), {
            durum: metin(`sahip.siteler.canli.${satir.canli.durum}`),
            an: veri.cevap?.an ?? "–",
          })}
        </Uyari>
      ) : null}
      {satir.surum.farkli ? (
        <Uyari tur="tehlike" baslik={metin("sahip.site.uyari.farkliBaslik")}>
          {doldur(metin("sahip.site.uyari.farkli"), {
            kimlikte: satir.surum.kimlikte ?? "",
            calisan: satir.surum.calisan ?? "",
          })}
        </Uyari>
      ) : null}
      {durumUcuYok ? (
        <Uyari tur="uyari" baslik={metin("sahip.site.uyari.eskiBaslik")}>
          {metin("sahip.site.uyari.eski")}
        </Uyari>
      ) : null}
      <div className="grid gap-4 masaustu:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 masaustu:col-span-2">
          <BekciRaporu veri={veri} />
          <UyariGecmisi veri={veri} />
          <Yayinlar veri={veri} />
          <Yedekler veri={veri} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <SiteBilgisi veri={veri} />
          <DestekErisimi veri={veri} />
          <SatisOzeti veri={veri} />
          <Isler veri={veri} />
          <AcilisKontrolu veri={veri} />
          <Bolum baslik={metin("sahip.site.bolum.hataIzleme")} kimlik="site-hata-izleme">
            <Soluk>{doldur(metin("sahip.site.hataIzleme"), { proje: satir.kodAdi })}</Soluk>
          </Bolum>
        </div>
      </div>
    </>
  );
}
