"use client";
// Siteler listesi (kart 0401, karar 0236; taslak planlar/tasarim-yonu/sahip-paneli.html "Siteler"). Ortak liste
// yapısıyla: tablette ve üstünde tablo, telefonda her site bir kart. Durumlar rozetle ve yazıyla söylenir, yalnız
// renkle değil. Tarihler sunucuda biçimlenir; satırın kuralları satir.ts'tedir.
import Link from "next/link";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { doldur } from "../../cekirdek/metinler/doldur";
import { usePanelMetni } from "../../cekirdek/metinler/panel-metni";
import { Liste } from "../../cekirdek/yonetim-paneli/liste/liste";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { siteAyrintisiAdresi } from "../adresler";
import type { KontrolKodu } from "../bekci/kontroller";
import { siteListesiTanimi, type siteSuzgecleri } from "./liste-tanimi";
import type { SiteSatiri } from "./satir";

type Metin = ReturnType<typeof usePanelMetni>;

const altYazi = (yazi: string | null) =>
  yazi === null ? null : <span className="text-kucuk text-soluk-yazi">{yazi}</span>;

function Canli({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { durum, cevapVeriyor, sonCevap, deneme } = satir.canli;
  return (
    <span className="flex flex-col items-start gap-1">
      <Rozet tur={durum === "sorulmadi" ? "ikincil" : cevapVeriyor ? "basari" : "tehlike"}>
        {metin(`sahip.siteler.canli.${durum}`)}
      </Rozet>
      {altYazi(
        cevapVeriyor
          ? deneme === null
            ? null
            : doldur(metin("sahip.siteler.canli.deneme"), { an: deneme })
          : sonCevap === null
            ? null
            : doldur(metin("sahip.siteler.canli.sonCevap"), { an: sonCevap }),
      )}
    </span>
  );
}

function Yedek({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { durum, son } = satir.yedek;
  const gece =
    son === null
      ? metin("sahip.siteler.yedek.yok")
      : doldur(metin("sahip.siteler.yedek.gece"), { an: son });
  // Sorunun ayrıntısı (sunucu denetiminin metni) site ayrıntısındadır; listede kısa yazılır.
  if (durum === "bilinmiyor")
    return <Rozet tur="ikincil">{metin("sahip.siteler.yedek.bilinmiyor")}</Rozet>;
  return durum === "sorun" ? (
    <span className="flex flex-col items-start gap-1">
      <Rozet tur="tehlike">{metin("sahip.siteler.yedek.sorun")}</Rozet>
      {altYazi(gece)}
    </span>
  ) : (
    <Rozet tur="basari">{gece}</Rozet>
  );
}

function Surum({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { kimlikte, calisan, kaynak, farkli, guncellemeBekliyor, guvenlik } = satir.surum;
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="font-kalin">{kimlikte ?? metin("sahip.siteler.surum.bilinmiyor")}</span>
      {farkli ? (
        <Rozet tur="tehlike">
          {doldur(metin("sahip.siteler.surum.farkli"), { surum: calisan ?? "" })}
        </Rozet>
      ) : (
        altYazi(
          kaynak === "cevap"
            ? metin("sahip.siteler.surum.ayni")
            : metin("sahip.siteler.surum.durumUcuYok"),
        )
      )}
      {guvenlik.length > 0 ? (
        <Rozet tur="tehlike">
          {doldur(metin("sahip.siteler.surum.guvenlik"), { surumler: guvenlik.join(", ") })}
        </Rozet>
      ) : null}
      {guncellemeBekliyor ? (
        <Rozet tur="uyari">{metin("sahip.siteler.surum.guncelleme")}</Rozet>
      ) : (
        altYazi(metin("sahip.siteler.surum.guncel"))
      )}
    </span>
  );
}

function Acilis({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { durum, kirmizi, an } = satir.acilis;
  return (
    <span className="flex flex-col items-start gap-1">
      <Rozet
        tur={
          durum === "gecti"
            ? "basari"
            : durum === "kirmizi"
              ? "tehlike"
              : durum === "calistirilmadi"
                ? "uyari"
                : "ikincil"
        }
      >
        {doldur(metin(`sahip.siteler.acilis.${durum}`), { sayi: String(kirmizi) })}
      </Rozet>
      {altYazi(an === null ? null : doldur(metin("sahip.siteler.acilis.an"), { an }))}
    </span>
  );
}

function Hatali({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { hataliIs } = satir;
  if (hataliIs === null)
    return <span className="text-soluk-yazi">{metin("sahip.siteler.hatali.bilinmiyor")}</span>;
  if (hataliIs === 0) return <span>{metin("sahip.siteler.hatali.yok")}</span>;
  return (
    <Rozet tur="tehlike">
      {doldur(metin("sahip.siteler.hatali.var"), { sayi: String(hataliIs) })}
    </Rozet>
  );
}

function Bekci({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { gecen, toplam, sorun } = satir.bekci;
  if (toplam === 0)
    return <span className="text-soluk-yazi">{metin("sahip.siteler.bekci.raporYok")}</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      <Rozet tur={sorun === null ? "basari" : "tehlike"}>
        {doldur(metin("sahip.siteler.bekci.gecen"), {
          gecen: String(gecen),
          toplam: String(toplam),
        })}
      </Rozet>
      {sorun === null
        ? null
        : altYazi(
            doldur(metin("sahip.siteler.bekci.sorun"), {
              kontrol: metin(`sahip.bekci.kontrol.${sorun.kontrol as KontrolKodu}`),
              neden: sorun.neden ?? "",
            }),
          )}
    </span>
  );
}

function SiteAdi({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  return (
    <span className="flex flex-col gap-1">
      <Link
        href={siteAyrintisiAdresi(satir.ortam, satir.kodAdi)}
        prefetch={false}
        className="font-kalin whitespace-nowrap text-yazi"
      >
        {satir.ad}
      </Link>
      {altYazi(metin(`sahip.siteler.teslim.${satir.teslim ?? "bilinmiyor"}`))}
    </span>
  );
}

// Satırın sorunu tek cümleyle (telefonun kartı): bekçinin kırmızısı, yedek, hatalı iş. Cevap vermemek canlı
// satırındadır.
const sorunYazisi = (satir: SiteSatiri, metin: Metin): string | null => {
  const { sorun } = satir.bekci;
  if (sorun !== null)
    return doldur(metin("sahip.siteler.bekci.sorun"), {
      kontrol: metin(`sahip.bekci.kontrol.${sorun.kontrol as KontrolKodu}`),
      neden: sorun.neden ?? "",
    });
  if (satir.yedek.durum === "sorun") return metin("sahip.siteler.yedek.sorun");
  if ((satir.hataliIs ?? 0) > 0)
    return doldur(metin("sahip.siteler.hatali.var"), { sayi: String(satir.hataliIs) });
  return null;
};

function TelefonKarti({ satir, metin }: { satir: SiteSatiri; metin: Metin }) {
  const { durum, cevapVeriyor, sonCevap, deneme } = satir.canli;
  const zaman = cevapVeriyor ? deneme : sonCevap;
  const sorun = sorunYazisi(satir, metin);
  return (
    <span className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-1">
        <Link
          href={siteAyrintisiAdresi(satir.ortam, satir.kodAdi)}
          prefetch={false}
          className="font-kalin text-yazi"
        >
          {satir.ad}
        </Link>
        <span className={cevapVeriyor ? "text-kucuk" : "text-kucuk font-kalin text-tehlike-yazi"}>
          {zaman === null
            ? metin(`sahip.siteler.canli.${durum}`)
            : doldur(metin("sahip.siteler.kart.canli"), {
                durum: metin(`sahip.siteler.canli.${durum}`),
                zaman,
              })}
        </span>
        {sorun === null ? null : (
          <span className="text-kucuk font-kalin text-tehlike-yazi wrap-anywhere">{sorun}</span>
        )}
        <span className="text-kucuk text-soluk-yazi">
          {doldur(
            metin(
              satir.surum.kaynak === "yayin" ? "sahip.siteler.kart.eski" : "sahip.siteler.kart.alt",
            ),
            {
              teslim: metin(`sahip.siteler.teslim.${satir.teslim ?? "bilinmiyor"}`),
              surum: satir.surum.kimlikte ?? metin("sahip.siteler.surum.bilinmiyor"),
            },
          )}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {satir.surum.farkli ? (
          <Rozet tur="tehlike">
            {doldur(metin("sahip.siteler.surum.farkli"), { surum: satir.surum.calisan ?? "" })}
          </Rozet>
        ) : null}
        {satir.surum.guvenlik.length > 0 ? (
          <Rozet tur="tehlike">
            {doldur(metin("sahip.siteler.surum.guvenlik"), {
              surumler: satir.surum.guvenlik.join(", "),
            })}
          </Rozet>
        ) : null}
        {satir.surum.guncellemeBekliyor ? (
          <Rozet tur="uyari">{metin("sahip.siteler.surum.guncelleme")}</Rozet>
        ) : (
          <span className="text-kucuk text-soluk-yazi">{metin("sahip.siteler.surum.guncel")}</span>
        )}
      </span>
    </span>
  );
}

export function SitelerListesi({
  durum,
  veri,
}: {
  durum: ListeDurumu;
  veri: ListeVerisi<SiteSatiri> | null;
}) {
  const metin = usePanelMetni();
  const suzgecAdi = (kod: keyof typeof siteSuzgecleri) => ({
    ad: metin(`sahip.siteler.suzgec.${kod}.ad`),
    secenek: (deger: string) =>
      metin(
        `sahip.siteler.suzgec.${kod}.${deger as (typeof siteSuzgecleri)[typeof kod][number]}` as Parameters<Metin>[0],
      ),
  });
  return (
    <Liste
      tanim={siteListesiTanimi}
      durum={durum}
      veri={veri}
      ad={metin("sahip.siteler.ad")}
      sutunlar={[
        {
          kod: "site",
          baslik: metin("sahip.siteler.sutun.site"),
          hucre: (s) => <SiteAdi satir={s} metin={metin} />,
        },
        {
          kod: "canli",
          baslik: metin("sahip.siteler.sutun.canli"),
          hucre: (s) => <Canli satir={s} metin={metin} />,
        },
        {
          kod: "yedek",
          baslik: metin("sahip.siteler.sutun.yedek"),
          hucre: (s) => <Yedek satir={s} metin={metin} />,
        },
        {
          kod: "surum",
          baslik: metin("sahip.siteler.sutun.surum"),
          hucre: (s) => <Surum satir={s} metin={metin} />,
        },
        {
          kod: "acilis",
          baslik: metin("sahip.siteler.sutun.acilis"),
          hucre: (s) => <Acilis satir={s} metin={metin} />,
        },
        {
          kod: "hatali",
          baslik: metin("sahip.siteler.sutun.hatali"),
          hucre: (s) => <Hatali satir={s} metin={metin} />,
        },
        {
          kod: "bekci",
          baslik: metin("sahip.siteler.sutun.bekci"),
          hucre: (s) => <Bekci satir={s} metin={metin} />,
        },
      ]}
      telefon={(s) => <TelefonKarti satir={s} metin={metin} />}
      vurgulu={(s) => s.sorunlu}
      anahtar={(s) => s.anahtar}
      satirAdi={(s) => s.ad}
      suzgecAdlari={{
        durum: suzgecAdi("durum"),
        tur: suzgecAdi("tur"),
        surum: suzgecAdi("surum"),
      }}
      siralamaAdi={(kod) =>
        metin(`sahip.siteler.siralama.${kod as (typeof siteListesiTanimi.siralamalar)[number]}`)
      }
      arama={{
        etiket: metin("sahip.siteler.arama.etiket"),
        yerTutucu: metin("sahip.siteler.arama.yerTutucu"),
      }}
      bos={{
        ikon: "magaza",
        baslik: metin("sahip.siteler.bos.baslik"),
        aciklama: metin("sahip.siteler.bos.aciklama"),
      }}
      topluIslemler={[]}
    />
  );
}
