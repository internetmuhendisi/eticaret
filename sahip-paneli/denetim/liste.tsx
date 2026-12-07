"use client";
// Denetim raporlarının listesi (kart 0425; taslak planlar/tasarim-yonu/denetim.html "Denetim (raporlar)"). Ortak liste
// yapısıyla: tablette ve üstünde tablo, telefonda her rapor bir kart. Sonuç ve önem rozetle ve yazıyla söylenir;
// gelmeyen hafta kendi satırıdır, vurguludur.
import Link from "next/link";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { doldur } from "../../cekirdek/metinler/doldur";
import { usePanelMetni } from "../../cekirdek/metinler/panel-metni";
import { Liste } from "../../cekirdek/yonetim-paneli/liste/liste";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { denetimRaporuAdresi } from "../adresler";
import { denetimListesiTanimi } from "./liste-tanimi";
import type { DenetimSatiri, RaporEpostasi } from "./veri";

type Metin = ReturnType<typeof usePanelMetni>;

// Özet e-postasının rozeti (kart 0430): durum yazıyla da söylenir.
const epostaRozeti: Record<RaporEpostasi, "basari" | "tehlike" | "uyari" | "ikincil"> = {
  bekliyor: "ikincil",
  gonderildi: "ikincil",
  gecikti: "uyari",
  "teslim-edildi": "basari",
  gidemedi: "tehlike",
  basarisiz: "tehlike",
  engellendi: "tehlike",
  "geri-dondu": "tehlike",
  sikayet: "tehlike",
};

function Ad({ satir, metin }: { satir: DenetimSatiri; metin: Metin }) {
  const ad = doldur(metin("sahip.denetim.liste.ad"), { hafta: satir.hafta, tarih: satir.tarih });
  if (satir.tur === "gelmedi") return <span className="font-kalin">{ad}</span>;
  return (
    <Link
      href={denetimRaporuAdresi(satir.kimlik)}
      prefetch={false}
      className="font-kalin text-yazi"
    >
      {ad}
    </Link>
  );
}

const ozetYazisi = (satir: DenetimSatiri, metin: Metin): string => {
  if (satir.tur === "gelmedi") return metin("sahip.denetim.liste.gelmedi");
  const s = satir.sayilar;
  if (satir.sonuc === "calisamadi") return metin("sahip.denetim.liste.calisamadi");
  const sure = String(Math.round(s.sureSn / 60));
  if (satir.sonuc === "yarida-kaldi")
    return doldur(metin("sahip.denetim.liste.yarida"), { sayi: String(s.yapilmayan), sure });
  return doldur(metin("sahip.denetim.liste.ozet"), {
    bozma: String(s.bozma),
    hat: String(s.hat),
    sure,
  });
};

function Rozetler({ satir, metin }: { satir: DenetimSatiri; metin: Metin }) {
  if (satir.tur === "gelmedi")
    return <Rozet tur="tehlike">{metin("sahip.denetim.sonuc.gelmedi")}</Rozet>;
  const s = satir.sayilar;
  const diger = s.orta + s.dusuk;
  const temiz = satir.sonuc === "tamam" && s.kritik + s.yuksek + diger === 0;
  return (
    <span className="flex flex-wrap gap-1 tablet:justify-end">
      {satir.sonuc === "calisamadi" ? (
        <Rozet tur="tehlike">{metin("sahip.denetim.sonuc.calisamadi")}</Rozet>
      ) : null}
      {satir.sonuc === "yarida-kaldi" ? (
        <Rozet tur="uyari">{metin("sahip.denetim.sonuc.yarida-kaldi")}</Rozet>
      ) : null}
      {temiz ? <Rozet tur="basari">{metin("sahip.denetim.sonuc.temiz")}</Rozet> : null}
      {s.kritik > 0 ? (
        <Rozet tur="tehlike">
          {doldur(metin("sahip.denetim.liste.kritik"), { sayi: String(s.kritik) })}
        </Rozet>
      ) : null}
      {s.yuksek > 0 ? (
        <Rozet tur="uyari">
          {doldur(metin("sahip.denetim.liste.yuksek"), { sayi: String(s.yuksek) })}
        </Rozet>
      ) : null}
      {diger > 0 ? (
        <Rozet tur="ikincil">
          {doldur(metin("sahip.denetim.liste.diger"), { sayi: String(diger) })}
        </Rozet>
      ) : null}
      <Rozet tur={epostaRozeti[satir.eposta]}>
        {metin(`sahip.denetim.liste.eposta.${satir.eposta}`)}
      </Rozet>
    </span>
  );
}

export function DenetimListesi({
  durum,
  veri,
}: {
  durum: ListeDurumu;
  veri: ListeVerisi<DenetimSatiri> | null;
}) {
  const metin = usePanelMetni();
  return (
    <Liste
      tanim={denetimListesiTanimi}
      durum={durum}
      veri={veri}
      ad={metin("sahip.denetim.liste.listeAdi")}
      sutunlar={[
        {
          kod: "rapor",
          baslik: metin("sahip.denetim.liste.sutun.rapor"),
          hucre: (s) => <Ad satir={s} metin={metin} />,
        },
        {
          kod: "ozet",
          baslik: metin("sahip.denetim.liste.sutun.ozet"),
          hucre: (s) => <span className="text-soluk-yazi">{ozetYazisi(s, metin)}</span>,
        },
        {
          kod: "bulgular",
          baslik: metin("sahip.denetim.liste.sutun.bulgular"),
          hucre: (s) => <Rozetler satir={s} metin={metin} />,
        },
      ]}
      telefon={(s) => (
        <span className="flex flex-col gap-1">
          <Ad satir={s} metin={metin} />
          <span className="text-kucuk text-soluk-yazi">{ozetYazisi(s, metin)}</span>
          <Rozetler satir={s} metin={metin} />
        </span>
      )}
      anahtar={(s) => s.kimlik}
      satirAdi={(s) => doldur(metin("sahip.denetim.liste.ad"), { hafta: s.hafta, tarih: s.tarih })}
      vurgulu={(s) => s.tur === "gelmedi" || s.sonuc === "calisamadi" || s.sayilar.kritik > 0}
      suzgecAdlari={{}}
      siralamaAdi={() => metin("sahip.denetim.liste.siralama")}
      bos={{
        ikon: "guvenlik",
        baslik: metin("sahip.denetim.liste.bos.baslik"),
        aciklama: metin("sahip.denetim.liste.bos.aciklama"),
      }}
      topluIslemler={[]}
    />
  );
}
