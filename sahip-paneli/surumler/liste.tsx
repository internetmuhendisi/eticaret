"use client";
// Sürümler listesi (kart 0402, karar 0243; taslak planlar/tasarim-yonu/sahip-paneli.html "Sürümler"). Ortak liste
// yapısıyla: tablette ve üstünde tablo, telefonda her sürüm bir kart. Güvenlik rozetle ve yazıyla söylenir.
import Link from "next/link";
import { Ikon } from "../../bilesenler/ikonlar/ikon";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { doldur } from "../../cekirdek/metinler/doldur";
import { usePanelMetni } from "../../cekirdek/metinler/panel-metni";
import { Liste } from "../../cekirdek/yonetim-paneli/liste/liste";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { siteAyrintisiAdresi, surumNotuAdresi } from "../adresler";
import { surumListesiTanimi } from "./liste-tanimi";
import type { SurumSatiri } from "./veri";

type Metin = ReturnType<typeof usePanelMetni>;

const soluk = (yazi: string) => <span className="text-soluk-yazi">{yazi}</span>;

function SurumAdi({ satir }: { satir: SurumSatiri }) {
  return (
    <Link href={surumNotuAdresi(satir.surum)} prefetch={false} className="font-kalin text-yazi">
      {satir.surum}
    </Link>
  );
}

function GuvenlikRozeti({ metin }: { metin: Metin }) {
  return (
    <Rozet tur="tehlike">
      <Ikon ad="guvenlik" />
      {metin("sahip.surumler.guvenlikRozeti")}
    </Rozet>
  );
}

function Siteler({ satir, metin }: { satir: SurumSatiri; metin: Metin }) {
  if (satir.siteler.length === 0) return soluk(metin("sahip.surumler.siteYok"));
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0">
      {satir.siteler.map((s) => (
        <li key={s.anahtar}>
          <Link
            href={siteAyrintisiAdresi(s.ortam, s.kodAdi)}
            prefetch={false}
            className="text-yazi"
          >
            {s.ad}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function TelefonKarti({ satir, metin }: { satir: SurumSatiri; metin: Metin }) {
  return (
    <span className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 flex-col gap-1">
        <SurumAdi satir={satir} />
        <span className="text-kucuk text-soluk-yazi wrap-anywhere">
          {doldur(metin("sahip.surumler.kartAlt"), {
            tarih: satir.tarih ?? "",
            baslica: satir.baslica ?? "",
          })}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {satir.guvenlik ? <GuvenlikRozeti metin={metin} /> : null}
        <span className="text-kucuk">
          {doldur(metin("sahip.surumler.siteSayisi"), { sayi: String(satir.siteler.length) })}
        </span>
      </span>
    </span>
  );
}

export function SurumlerListesi({
  durum,
  veri,
}: {
  durum: ListeDurumu;
  veri: ListeVerisi<SurumSatiri> | null;
}) {
  const metin = usePanelMetni();
  return (
    <Liste
      tanim={surumListesiTanimi}
      durum={durum}
      veri={veri}
      ad={metin("sahip.surumler.ad")}
      sutunlar={[
        {
          kod: "surum",
          baslik: metin("sahip.surumler.sutun.surum"),
          hucre: (s) => <SurumAdi satir={s} />,
        },
        {
          kod: "tarih",
          baslik: metin("sahip.surumler.sutun.tarih"),
          hucre: (s) => <span className="whitespace-nowrap">{s.tarih ?? ""}</span>,
        },
        {
          kod: "guvenlik",
          baslik: metin("sahip.surumler.sutun.guvenlik"),
          hucre: (s) =>
            s.guvenlik ? (
              <GuvenlikRozeti metin={metin} />
            ) : (
              soluk(metin("sahip.surumler.guvenlikYok"))
            ),
        },
        {
          kod: "baslica",
          baslik: metin("sahip.surumler.sutun.baslica"),
          hucre: (s) => <span className="wrap-anywhere">{s.baslica ?? ""}</span>,
        },
        {
          kod: "siteler",
          baslik: metin("sahip.surumler.sutun.siteler"),
          hucre: (s) => <Siteler satir={s} metin={metin} />,
        },
      ]}
      telefon={(s) => <TelefonKarti satir={s} metin={metin} />}
      anahtar={(s) => s.surum}
      satirAdi={(s) => s.surum}
      suzgecAdlari={{
        guvenlik: {
          ad: metin("sahip.surumler.suzgec.guvenlik.ad"),
          secenek: () => metin("sahip.surumler.suzgec.guvenlik.guvenlik"),
        },
      }}
      siralamaAdi={() => metin("sahip.surumler.siralama.yeni-once")}
      bos={{
        ikon: "paket",
        baslik: metin("sahip.surumler.bos.baslik"),
        aciklama: metin("sahip.surumler.bos.aciklama"),
      }}
      topluIslemler={[]}
    />
  );
}
