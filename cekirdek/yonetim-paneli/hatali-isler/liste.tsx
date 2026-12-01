"use client";
// Hatalı işler ekranı (kart 0059, karar 0228, 0230; taslak planlar/tasarim-yonu/trendyol.html). Satırda işin türünün
// adı, maskelenmiş son hata, deneme sayısı ve zamanlar; işin girdisi (kişisel bilgi taşıyabilir) gösterilmez. Yeniden
// dene ve sil liste motorunun toplu işlemidir: satırlar seçilir, onay penceresi kaç işin değişeceğini söyler, sonuçta
// işlenemeyenler nedeniyle yazar. Tarih ve sayı sunucuda biçimlenir.
import type { HataliIsTopluIslemi } from "../../kayitlar/arka-plan";
import { doldur } from "../../metinler/doldur";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import { Liste, type TopluIslemTanimi } from "../liste/liste";
import type { ListeDurumu, ListeVerisi } from "../liste/tanim";
import { hataliIsListesiTanimi } from "./liste-tanimi";

export type HataliIsSatiri = {
  kimlik: string;
  ad: string;
  hata: string | null;
  yenidenDenenebilir: boolean;
  deneme: string;
  son: string;
  ilk: string;
};

const nedenler: Record<string, MetinAnahtari> = {
  "is-yok": "yonetim.hataliIsler.neden.is-yok",
  "yeniden-denenemez": "yonetim.hataliIsler.neden.yeniden-denenemez",
};

export function HataliIsListesi({
  durum,
  veri,
  topluIslemler,
  sinirda,
  sinir,
  saklamaGun,
}: {
  durum: ListeDurumu;
  veri: ListeVerisi<HataliIsSatiri> | null;
  // Yöneticinin izni olan toplu işlemler (hatali-is.yonet).
  topluIslemler: readonly HataliIsTopluIslemi[];
  // Liste sınırına ulaştı mı ve sınır (biçimlenmiş): en yeni işler gösterilir.
  sinirda: boolean;
  sinir: string;
  saklamaGun: string;
}) {
  const metin = usePanelMetni();
  const hata = (satir: HataliIsSatiri) => (
    <span className="wrap-anywhere">{satir.hata ?? metin("yonetim.hataliIsler.hataYok")}</span>
  );
  const son = (satir: HataliIsSatiri) => (
    <span className="flex flex-col gap-1">
      <span>{satir.son}</span>
      <span className="text-kucuk text-soluk-yazi">
        {doldur(metin("yonetim.hataliIsler.ilk"), { tarih: satir.ilk })}
      </span>
    </span>
  );
  const islemler: TopluIslemTanimi<HataliIsSatiri>[] = topluIslemler.map((kod) => ({
    kod,
    ad: metin(`yonetim.hataliIsler.islem.${kod}.ad`),
    onay: (sayi) => ({
      baslik: doldur(metin(`yonetim.hataliIsler.islem.${kod}.baslik`), { sayi: String(sayi) }),
      aciklama: metin(`yonetim.hataliIsler.islem.${kod}.aciklama`),
      onayEtiketi: metin(`yonetim.hataliIsler.islem.${kod}.onay`),
    }),
    uc: "hatali-isler-toplu",
    govde: (satirlar) => ({ islem: kod, isler: satirlar.map((satir) => satir.kimlik) }),
    basari: (sayi) =>
      doldur(metin(`yonetim.hataliIsler.islem.${kod}.basari`), { sayi: String(sayi) }),
    neden: (neden) => metin(nedenler[neden] ?? "yonetim.hataliIsler.neden.beklenmeyen"),
  }));
  return (
    <div className="flex flex-col gap-3">
      <Liste
        tanim={hataliIsListesiTanimi}
        durum={durum}
        veri={veri}
        ad={metin("yonetim.hataliIsler.ad")}
        sutunlar={[
          {
            kod: "is",
            baslik: metin("yonetim.hataliIsler.sutun.is"),
            hucre: (satir) => <span className="font-kalin">{satir.ad}</span>,
          },
          { kod: "hata", baslik: metin("yonetim.hataliIsler.sutun.hata"), hucre: hata },
          {
            kod: "deneme",
            baslik: metin("yonetim.hataliIsler.sutun.deneme"),
            hucre: (satir) => (
              <span className="flex flex-col gap-1">
                <span>{satir.deneme}</span>
                {satir.yenidenDenenebilir ? null : (
                  <span className="text-kucuk text-soluk-yazi">
                    {metin("yonetim.hataliIsler.yenidenDenenemez")}
                  </span>
                )}
              </span>
            ),
          },
          { kod: "son", baslik: metin("yonetim.hataliIsler.sutun.son"), hucre: son },
        ]}
        telefon={(satir) => (
          <>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-kalin">{satir.ad}</span>
              <span className="text-kucuk text-soluk-yazi">{hata(satir)}</span>
            </span>
            <span className="flex flex-col gap-1 text-kucuk">
              <span>{satir.son}</span>
              <span className="text-soluk-yazi">{satir.deneme}</span>
              {satir.yenidenDenenebilir ? null : (
                <span className="text-soluk-yazi">
                  {metin("yonetim.hataliIsler.yenidenDenenemez")}
                </span>
              )}
            </span>
          </>
        )}
        anahtar={(satir) => satir.kimlik}
        satirAdi={(satir) => `${satir.ad}, ${satir.son}`}
        suzgecAdlari={{}}
        siralamaAdi={() => metin("yonetim.hataliIsler.siralama.en-yeni")}
        bos={{
          ikon: "onay",
          baslik: metin("yonetim.hataliIsler.bos"),
          aciklama: metin("yonetim.hataliIsler.bosAciklama"),
        }}
        topluIslemler={islemler}
      />
      <p className="text-kucuk text-soluk-yazi">
        {doldur(metin("yonetim.hataliIsler.saklama"), { gun: saklamaGun })}
      </p>
      {sinirda ? (
        <p className="text-kucuk text-soluk-yazi">
          {doldur(metin("yonetim.hataliIsler.sinir"), { sayi: sinir })}
        </p>
      ) : null}
    </div>
  );
}
