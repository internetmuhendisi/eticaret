// Sipariş ayrıntısı (kart 0234, karar 0145; kart 0233'ün taslağı): solda ürünler ve tutar, kargo, havale bildirimleri,
// geçmiş ve notlar; sağda müşteri, teslimat ve fatura, ödeme. Masaüstünde iki sütun, daha darda tek sütun. Tutarlar
// siparişin saklanan değerleridir, yeniden hesaplanmaz. Not ekleme yalnız yönetim izni olana görünür. Müşterinin
// bekleyen ya da onaylanıp iadesi yapılmamış iade talebi en üstte kutudur (kart 0239); kapanmış talepler (reddedilen
// açıklamasıyla, iadesi yapılan) ayrı bölümde.

import type { ReactNode } from "react";
import { Ikon } from "../../../bilesenler/ikonlar/ikon";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { Rozet } from "../../../bilesenler/parcalar/rozet";
import { sinif } from "../../../bilesenler/parcalar/sinif";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { YasalMetinPenceresi } from "../../vitrin/yasal/metin-penceresi";
import { Bilgi, Bolum, Satir } from "../ayrinti-parcalari";
import { AdresDuzeltme } from "./adres-duzeltme";
import { DurumRozeti } from "./durum-rozeti";
import { FaturaIslemleri } from "./fatura";
import { IadeyiYenidenDene } from "./iade-penceresi";
import { IadeTalebiKutusu } from "./iade-talebi-kutusu";
import {
  durumMetni,
  iadeNedenMetni,
  kaynakMetni,
  nedenMetni,
  odemeYazisi,
  talepDurumRozeti,
  yazanYazisi,
} from "./metinler";
import { NotFormu } from "./not-formu";
import type { SiparisAyrintisiVerisi } from "./veri";

// ekBolumler: eklentilerin bölümleri (cekirdek/eklentiler/siparis-ayrintisi-bolumleri.tsx), sağ sütunun başında.
export function SiparisAyrintisi({
  veri,
  ekBolumler = [],
  stokYetmediEylemleri = [],
}: {
  veri: SiparisAyrintisiVerisi;
  ekBolumler?: ReactNode[];
  // Eklentinin "Stok yetmedi" uyarısındaki düğmeleri (kart 0390: tedarik edilemedi, stoğu düzeltip hazırla).
  stokYetmediEylemleri?: ReactNode[];
}) {
  const { tutarlar } = veri;
  const vergiSatiri = (vergi: SiparisAyrintisiVerisi["tutarlar"]["vergiler"][number]) =>
    doldur(
      metin(tutarlar.vergiDahil ? "yonetim.siparis.vergiDahil" : "yonetim.siparis.vergiHaric"),
      {
        ad: vergi.ad ?? metin("yonetim.siparis.vergi"),
        oran: vergi.oran,
      },
    );
  // Açık talepler: bekleyen ve onaylanıp iadesi yapılmamış (ikisi birlikte olabilir: onaylı talep dururken müşteri
  // kalan ürün için yeni talep açar; bağımsız kontrolün bulgusu).
  const acikTalepler = veri.talepler.filter(
    (talep) => talep.durum === "bekliyor" || (talep.durum === "onaylandi" && !talep.iadeYapildi),
  );
  const kapaliTalepler = veri.talepler.filter((talep) => !acikTalepler.includes(talep));
  return (
    <div className="flex flex-col gap-4 masaustu:flex-row masaustu:items-start">
      <div className="flex min-w-0 flex-col gap-4 masaustu:w-2/3">
        {/* Dış satış kanalından gelen siparişe sitenin stoğu yetmedi (kart 0389): stok düşmedi, karar mağazanın. */}
        {veri.stokYetmedi ? (
          <Uyari tur="tehlike" baslik={metin("yonetim.siparis.stokYetmedi.baslik")}>
            <span className="flex flex-col gap-2">
              <span>{metin("yonetim.siparis.stokYetmedi.metin")}</span>
              {veri.stokUrunleri.length === 0 ? null : (
                <ul className="flex flex-col gap-1">
                  {veri.stokUrunleri.map((urun) => (
                    <li key={`${urun.adres}-${urun.ad}`} className="flex flex-wrap gap-x-2">
                      <span>
                        {doldur(
                          metin(
                            urun.stok === null
                              ? "yonetim.siparis.stokYetmedi.satirStokSatirsiz"
                              : "yonetim.siparis.stokYetmedi.satir",
                          ),
                          { ad: urun.ad, adet: urun.adet, stok: urun.stok ?? "" },
                        )}
                      </span>
                      <Baglanti href={urun.adres}>
                        {doldur(metin("yonetim.siparis.stokYetmedi.urun"), { ad: urun.ad })}
                      </Baglanti>
                    </li>
                  ))}
                </ul>
              )}
              {stokYetmediEylemleri.length === 0 ? null : (
                <span className="flex flex-col gap-2">{stokYetmediEylemleri}</span>
              )}
            </span>
          </Uyari>
        ) : null}
        {veri.kanal === null ? null : (
          <Uyari tur="bilgi">{metin("yonetim.siparis.kanal.islemler")}</Uyari>
        )}
        {acikTalepler.map((talep) => (
          <IadeTalebiKutusu
            key={talep.kimlik}
            numara={veri.numara}
            talep={talep}
            kararVerilebilir={veri.talepKarariVerilebilir}
            iadeKargosu={veri.iadeKargosu}
          />
        ))}
        {veri.iadeler.some((iade) => iade.durum === "bekliyor") ? (
          <Uyari tur="uyari">
            <span className="flex flex-col gap-2">
              <span>{metin("yonetim.iade.bekleyenUyarisi")}</span>
              {veri.iadeYenidenDenenebilir ? <IadeyiYenidenDene numara={veri.numara} /> : null}
            </span>
          </Uyari>
        ) : null}
        {veri.kisiselSilindi ? (
          <Uyari tur="bilgi">{metin("yonetim.siparis.kisiselSilindi")}</Uyari>
        ) : null}
        {veri.bildirimler.length === 0 ? null : (
          <Bolum baslik={metin("yonetim.siparis.bildirimler.baslik")} kimlik="siparis-bildirimleri">
            <ul className="flex flex-col gap-2">
              {veri.bildirimler.map((bildirim) => (
                <li
                  key={`${bildirim.zaman}-${bildirim.tutar}`}
                  className="flex flex-col rounded-orta bg-uyari-zemin px-3 py-2 text-kucuk"
                >
                  <span className="font-kalin">
                    {doldur(metin("yonetim.siparis.bildirimler.satir"), {
                      gonderen:
                        bildirim.gonderen === ""
                          ? metin("yonetim.siparisler.kisiselSilindi")
                          : bildirim.gonderen,
                      banka: bildirim.banka,
                      tutar: bildirim.tutar,
                    })}
                  </span>
                  <span>
                    {doldur(metin("yonetim.siparis.bildirimler.ayrinti"), {
                      gun: bildirim.gun,
                      zaman: bildirim.zaman,
                    })}
                  </span>
                  {bildirim.not === null ? null : (
                    <span className="wrap-anywhere">{bildirim.not}</span>
                  )}
                </li>
              ))}
            </ul>
            {veri.durum === "odeme-bekleniyor" ? (
              <p className="text-kucuk text-soluk-yazi">
                {metin("yonetim.siparis.bildirimler.aciklama")}
              </p>
            ) : null}
          </Bolum>
        )}
        {kapaliTalepler.length === 0 ? null : (
          <Bolum baslik={metin("yonetim.iadeTalebi.oncekiler")} kimlik="siparis-iade-talepleri">
            <ul className="flex flex-col gap-3">
              {kapaliTalepler.map((talep) => (
                <li key={talep.kimlik} className="flex flex-col gap-1 text-kucuk">
                  <span className="flex flex-wrap items-center gap-2">
                    <Rozet tur={talepDurumRozeti[talep.durum].tur}>
                      {metin(talepDurumRozeti[talep.durum].metin)}
                    </Rozet>
                    <span className="font-kalin">
                      {talep.kalemler
                        .map((kalem) =>
                          doldur(metin("yonetim.iade.liste.kalem"), {
                            adet: String(kalem.adet),
                            ad: kalem.ad,
                          }),
                        )
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="text-soluk-yazi">
                    {[talep.zaman, metin(`yonetim.iade.neden.${talep.neden}`)].join(" · ")}
                  </span>
                  {talep.retAciklamasi === null ? null : (
                    <span className="whitespace-pre-line wrap-anywhere">
                      {doldur(metin("yonetim.iadeTalebi.retAciklamasi"), {
                        aciklama: talep.retAciklamasi,
                      })}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Bolum>
        )}
        <Bolum baslik={metin("yonetim.siparis.urunler")} kimlik="siparis-urunleri">
          <ul className="flex flex-col">
            {veri.kalemler.map((kalem, sira) => (
              <li
                // Aynı ürün iki kalemde olabilir (farklı birleşim): sıra anahtardır.
                // biome-ignore lint/suspicious/noArrayIndexKey: kalemler siparişin sırasıyla sabittir
                key={sira}
                className="flex justify-between gap-3 border-b border-kenar py-3 first:pt-0 last:border-b-0 last:pb-0"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-kalin wrap-anywhere">{kalem.ad}</span>
                  {kalem.secim === "" ? null : (
                    <span className="text-kucuk text-soluk-yazi">{kalem.secim}</span>
                  )}
                  <span className="text-kucuk text-soluk-yazi">
                    {[
                      doldur(metin("yonetim.siparis.adet"), {
                        adet: String(kalem.adet),
                        fiyat: kalem.birim,
                      }),
                      kalem.stokKodu,
                      kalem.kuponPayi === undefined
                        ? null
                        : doldur(metin("yonetim.siparis.kuponPayi"), { tutar: kalem.kuponPayi }),
                    ]
                      .filter((parca) => parca !== null && parca !== "")
                      .join(" · ")}
                  </span>
                </span>
                <span className="font-kalin whitespace-nowrap">{kalem.tutar}</span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1 text-kucuk">
            <Satir ad={metin("yonetim.siparis.araToplam")}>{tutarlar.araToplam}</Satir>
            {tutarlar.kupon === null ? null : (
              <Satir
                basari
                ad={doldur(metin("yonetim.siparis.kupon"), { kod: tutarlar.kupon.kod })}
              >
                {doldur(
                  metin(
                    tutarlar.kupon.ucretsizKargo
                      ? "yonetim.siparis.kuponKargo"
                      : "yonetim.siparis.kuponIndirimi",
                  ),
                  { tutar: tutarlar.kupon.indirim },
                )}
              </Satir>
            )}
            <Satir ad={metin("yonetim.siparis.kargo")}>
              {tutarlar.kargo.tur === "ucretli"
                ? tutarlar.kargo.tutar
                : // Dış satış kanalının siparişinde kargo kanalındır (kart 0389).
                  veri.kanal !== null
                  ? metin(kaynakMetni(veri.kanal.kaynak))
                  : metin(
                      tutarlar.kargo.tur === "ucretsiz"
                        ? "yonetim.siparis.kargoUcretsiz"
                        : "yonetim.siparis.kargoYok",
                    )}
            </Satir>
            {tutarlar.vergiDahil
              ? null
              : tutarlar.vergiler.map((vergi) => (
                  <Satir key={`${vergi.ad}-${vergi.oran}`} ad={vergiSatiri(vergi)}>
                    {vergi.tutar}
                  </Satir>
                ))}
            <Satir ad={metin("yonetim.siparis.toplam")} vurgu>
              {tutarlar.toplam}
            </Satir>
            {tutarlar.vergiDahil
              ? tutarlar.vergiler.map((vergi) => (
                  <Satir key={`${vergi.ad}-${vergi.oran}`} ad={vergiSatiri(vergi)}>
                    {vergi.tutar}
                  </Satir>
                ))
              : null}
          </dl>
          {veri.kanal === null ? null : (
            <p className="text-kucuk text-soluk-yazi">{metin("yonetim.siparis.kanal.tutarlar")}</p>
          )}
        </Bolum>
        {veri.iadeler.length === 0 ? null : (
          <Bolum baslik={metin("yonetim.iade.liste.baslik")} kimlik="siparis-iadeleri">
            <ul className="flex flex-col gap-3">
              {veri.iadeler.map((iade) => (
                <li
                  key={iade.kimlik}
                  className="flex flex-col gap-1 border-b border-kenar pb-3 last:border-b-0 last:pb-0"
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-kalin">
                      {metin(
                        iade.tur === "iptal"
                          ? "yonetim.iade.liste.iptal"
                          : "yonetim.iade.liste.iade",
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      <Rozet
                        tur={
                          iade.durum === "tamamlandi"
                            ? "basari"
                            : iade.durum === "bekliyor"
                              ? "uyari"
                              : "tehlike"
                        }
                      >
                        {metin(`yonetim.iade.durum.${iade.durum}`)}
                      </Rozet>
                      <span className="font-kalin whitespace-nowrap">{iade.tutar}</span>
                    </span>
                  </span>
                  {iade.kalemler.length === 0 && iade.kargo === null ? null : (
                    <span className="text-kucuk">
                      {[
                        ...iade.kalemler.map((kalem) =>
                          doldur(metin("yonetim.iade.liste.kalem"), {
                            adet: String(kalem.adet),
                            ad: kalem.ad,
                          }),
                        ),
                        ...(iade.kargo === null
                          ? []
                          : [doldur(metin("yonetim.iade.liste.kargo"), { tutar: iade.kargo })]),
                      ].join(" · ")}
                    </span>
                  )}
                  {iade.vergiler.map((vergi) => (
                    <span key={`${vergi.ad}-${vergi.oran}`} className="text-kucuk text-soluk-yazi">
                      {doldur(metin("yonetim.iade.liste.vergi"), {
                        ad: vergi.ad ?? metin("yonetim.siparis.vergi"),
                        oran: vergi.oran,
                        tutar: vergi.tutar,
                      })}
                    </span>
                  ))}
                  <span className="text-kucuk text-soluk-yazi">
                    {[
                      metin(iadeNedenMetni(iade.neden)),
                      metin(`yonetim.iade.yontem.${iade.yontem}`),
                      ...(iade.stogaKondu && iade.durum === "tamamlandi"
                        ? [metin("yonetim.iade.liste.stogaKondu")]
                        : iade.stogaKondu && iade.durum === "bekliyor"
                          ? [metin("yonetim.iade.liste.stogaKonacak")]
                          : []),
                      yazanYazisi(metin, iade.yazan),
                      iade.zaman,
                    ].join(" · ")}
                  </span>
                  {iade.aciklama === null ? null : (
                    <span className="text-kucuk wrap-anywhere">{iade.aciklama}</span>
                  )}
                </li>
              ))}
            </ul>
          </Bolum>
        )}
        <Bolum
          baslik={metin("yonetim.siparis.fatura.baslik")}
          kimlik="siparis-faturasi"
          ek={
            veri.faturaBelgesi === null ? null : (
              <Rozet tur="basari">{metin("yonetim.siparis.fatura.eklendi")}</Rozet>
            )
          }
        >
          {veri.faturaBelgesi === null ? (
            <p className="text-kucuk text-soluk-yazi">{metin("yonetim.siparis.fatura.yok")}</p>
          ) : (
            <dl className="flex flex-col gap-3">
              <Bilgi ad={metin("yonetim.siparis.fatura.numara")}>{veri.faturaBelgesi.numara}</Bilgi>
              <Bilgi ad={metin("yonetim.siparis.fatura.tarih")}>
                {veri.faturaBelgesi.tarihYazisi}
              </Bilgi>
              <Bilgi ad={metin("yonetim.siparis.fatura.dosya")}>
                {veri.faturaBelgesi.dosya === null ? (
                  <span className="font-normal">{metin("yonetim.siparis.fatura.dosyaYok")}</span>
                ) : (
                  <Baglanti
                    href={`/kapi/yonetici/siparis-faturasi?numara=${encodeURIComponent(veri.numara)}`}
                    download
                    prefetch={false}
                    className="font-normal"
                  >
                    {doldur(metin("yonetim.siparis.fatura.pencere.dosyaAdi"), {
                      ad: doldur(metin("yonetim.siparis.fatura.indir"), { numara: veri.numara }),
                      boyut: veri.faturaBelgesi.dosya.boyut,
                    })}
                  </Baglanti>
                )}
              </Bilgi>
              {/* Dış satış kanalının müşterisi faturayı kanaldan alır (kart 0390): bağlantı kanala gider. */}
              {veri.kisiselSilindi ? null : veri.kanal !== null ? (
                <Bilgi ad={metin("yonetim.siparis.fatura.musteri")}>
                  <span className="font-normal">
                    {metin("yonetim.siparis.fatura.musteriKanaldan")}
                  </span>
                </Bilgi>
              ) : (
                <Bilgi ad={metin("yonetim.siparis.fatura.musteri")}>
                  <span className="font-normal">
                    {metin(
                      veri.musteri.uye
                        ? "yonetim.siparis.fatura.musteriGorur"
                        : "yonetim.siparis.fatura.musteriTakipteGorur",
                    )}
                  </span>
                </Bilgi>
              )}
            </dl>
          )}
          {veri.faturaKanalaGitti ? (
            <p className="text-kucuk text-soluk-yazi">
              {metin("yonetim.siparis.fatura.kanalaGitti")}
            </p>
          ) : null}
          {veri.faturaDuzenlenebilir ? (
            <FaturaIslemleri
              numara={veri.numara}
              fatura={veri.faturaBelgesi}
              dosyaEklenebilir={veri.faturaDosyasiEklenebilir}
              epostaGidebilir={veri.faturaEpostasiGidebilir}
              belge={veri.belge}
              bugun={veri.bugun}
            />
          ) : null}
        </Bolum>
        {veri.sozlesmeler.length === 0 ? null : (
          <Bolum baslik={metin("yonetim.siparis.sozlesmeler.baslik")} kimlik="siparis-sozlesmeleri">
            <p className="text-kucuk text-soluk-yazi">
              {metin(
                veri.sozlesmeler.some((sozlesme) => sozlesme.beyan)
                  ? "yonetim.siparis.sozlesmeler.beyan"
                  : "yonetim.siparis.sozlesmeler.musteri",
              )}
            </p>
            <ul className="flex flex-col gap-1">
              {veri.sozlesmeler.map((sozlesme) => {
                const baslik = metin(`vitrin.yasal.metin.${sozlesme.metin}`);
                const surum = doldur(metin("vitrin.yasal.surumKisa"), {
                  sira: sozlesme.siraYazisi,
                });
                return (
                  <li key={sozlesme.metin}>
                    <YasalMetinPenceresi
                      tetikleyici={doldur(metin("vitrin.siparis.sozlesmeAc"), {
                        baslik,
                        sira: sozlesme.siraYazisi,
                      })}
                      baslik={baslik}
                      surum={surum}
                      html={sozlesme.html}
                      yoksa=""
                      kapat={metin("ortak.parca.kapat")}
                      kapatEtiketi={metin("ortak.parca.kapat")}
                      metinEtiketi={metin("vitrin.yasal.metinBolgesi")}
                    />
                  </li>
                );
              })}
            </ul>
          </Bolum>
        )}
        {veri.kargo === null ? null : (
          <Bolum baslik={metin("yonetim.siparis.kargoBilgisi.baslik")} kimlik="siparis-kargosu">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-orta bg-yuzey px-4 py-3">
              <span className="flex flex-col">
                <span className="font-kalin">{veri.kargo.firma}</span>
                <span className="text-kucuk">
                  {veri.kargo.takipNumarasi === null
                    ? metin("yonetim.siparis.kargoBilgisi.takipYok")
                    : doldur(metin("yonetim.siparis.kargoBilgisi.takipNo"), {
                        no: veri.kargo.takipNumarasi,
                      })}
                </span>
                <span className="text-kucuk text-soluk-yazi">
                  {doldur(metin("yonetim.siparis.kargoBilgisi.verildi"), {
                    zaman: veri.kargo.zaman,
                  })}
                </span>
              </span>
              {veri.kargo.takipAdresi === null ? null : (
                <Baglanti
                  href={veri.kargo.takipAdresi}
                  target="_blank"
                  rel="noopener noreferrer"
                  gorunum="sade"
                >
                  {metin("yonetim.siparis.kargoBilgisi.takipEt")}
                  <Ikon ad="yeni-sekme" />
                </Baglanti>
              )}
            </div>
          </Bolum>
        )}
        <Bolum baslik={metin("yonetim.siparis.gecmis.baslik")} kimlik="siparis-gecmisi">
          {veri.notEkleyebilir ? (
            <NotFormu numara={veri.numara} musteriyeNot={veri.musteriyeNotVerilebilir} />
          ) : null}
          <ol className="flex flex-col gap-4">
            {veri.gecmis.map((satir, sira) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: geçmiş değiştirilemez, sırası sabittir
                key={sira}
                className="flex flex-col gap-1 border-l-2 border-kenar pl-3 text-kucuk"
              >
                {satir.tur === "gecis" ? (
                  <>
                    <span className="font-kalin">{metin(nedenMetni(satir.neden))}</span>
                    {satir.onceki === null || satir.onceki === satir.sonraki ? null : (
                      <span>
                        {doldur(metin("yonetim.siparis.gecmis.gecis"), {
                          onceki: metin(durumMetni(satir.onceki)),
                          sonraki: metin(durumMetni(satir.sonraki)),
                        })}
                      </span>
                    )}
                    {/* Adres düzeltmesinin (kart 0269) değişen önceki bilgileri. */}
                    {satir.oncekiBilgiler?.teslimat ? (
                      <span className="text-soluk-yazi">
                        {doldur(metin("yonetim.siparis.adres.oncekiTeslimat"), {
                          bilgi: satir.oncekiBilgiler.teslimat.join(" · "),
                        })}
                      </span>
                    ) : null}
                    {satir.oncekiBilgiler?.fatura ? (
                      <span className="text-soluk-yazi">
                        {doldur(metin("yonetim.siparis.adres.oncekiFatura"), {
                          bilgi: [
                            ...(satir.oncekiBilgiler.fatura.tur === "kurumsal"
                              ? [
                                  satir.oncekiBilgiler.fatura.firma,
                                  `${satir.oncekiBilgiler.fatura.vergiDairesi} ${satir.oncekiBilgiler.fatura.vergiNumarasi}`,
                                ]
                              : [metin("yonetim.siparis.teslimat.bireysel")]),
                            ...(satir.oncekiBilgiler.fatura.adresAyni
                              ? [metin("yonetim.siparis.teslimat.adresAyni")]
                              : satir.oncekiBilgiler.fatura.adres),
                          ].join(" · "),
                        })}
                      </span>
                    ) : null}
                  </>
                ) : (
                  <>
                    <span className="font-kalin">
                      {metin(
                        satir.notTuru === "musteri"
                          ? "yonetim.siparis.notlar.musteriBaslik"
                          : "yonetim.siparis.notlar.icBaslik",
                      )}
                    </span>
                    <span
                      className={sinif(
                        "rounded-orta px-3 py-2 wrap-anywhere whitespace-pre-line",
                        satir.notTuru === "musteri" ? "bg-yuzey" : "bg-uyari-zemin",
                      )}
                    >
                      {satir.metin}
                    </span>
                  </>
                )}
                <span className="text-soluk-yazi">
                  {doldur(metin("yonetim.siparis.gecmis.yazanZaman"), {
                    yazan: yazanYazisi(metin, satir.yazan),
                    zaman: satir.zaman,
                  })}
                </span>
              </li>
            ))}
          </ol>
        </Bolum>
      </div>
      <div className="flex min-w-0 flex-col gap-4 masaustu:w-1/3">
        {ekBolumler}
        <Bolum baslik={metin("yonetim.siparis.musteri.baslik")} kimlik="siparis-musterisi">
          <dl className="flex flex-col gap-2">
            <Bilgi ad={metin("yonetim.siparis.musteri.ad")}>
              {veri.musteri.ad === "" ? (
                metin("yonetim.siparisler.kisiselSilindi")
              ) : veri.musteri.ayrintiAdresi === null ? (
                veri.musteri.ad
              ) : (
                // Üye müşterinin panel ayrıntısı (kart 0271), yalnız musteri.gor izni olana.
                <Baglanti href={veri.musteri.ayrintiAdresi}>{veri.musteri.ad}</Baglanti>
              )}
            </Bilgi>
            <Bilgi ad={metin("yonetim.siparis.musteri.eposta")}>
              {veri.musteri.eposta === null
                ? metin("yonetim.siparis.musteri.epostaKanal")
                : veri.musteri.eposta === ""
                  ? metin("yonetim.siparisler.kisiselSilindi")
                  : veri.musteri.eposta}
            </Bilgi>
            {veri.musteri.telefon === null ? null : (
              <Bilgi ad={metin("yonetim.siparis.musteri.telefon")}>{veri.musteri.telefon}</Bilgi>
            )}
            <Bilgi ad={metin("yonetim.siparis.musteri.hesap")}>
              {metin(
                veri.musteri.uye
                  ? "yonetim.siparis.musteri.uye"
                  : "yonetim.siparis.musteri.uyeDegil",
              )}
            </Bilgi>
          </dl>
        </Bolum>
        <Bolum baslik={metin("yonetim.siparis.teslimat.baslik")} kimlik="siparis-teslimati">
          <dl className="flex flex-col gap-2">
            <Bilgi ad={metin("yonetim.siparis.teslimat.teslimat")}>
              {veri.teslimat.satirlar.map((satir) => (
                <span key={satir} className="block">
                  {satir}
                </span>
              ))}
            </Bilgi>
            <Bilgi ad={metin("yonetim.siparis.teslimat.fatura")}>
              <span className="block">
                {veri.fatura.tur === "kurumsal" && veri.kisiselSilindi
                  ? metin("yonetim.siparisler.kisiselSilindi")
                  : veri.fatura.tur === "kurumsal"
                    ? doldur(metin("yonetim.siparis.teslimat.kurumsal"), {
                        firma: veri.fatura.firma,
                        vergiDairesi: veri.fatura.vergiDairesi,
                        vergiNumarasi: veri.fatura.vergiNumarasi,
                      })
                    : metin("yonetim.siparis.teslimat.bireysel")}
              </span>
              {veri.fatura.adresAyni ? (
                <span className="block font-normal text-soluk-yazi">
                  {metin("yonetim.siparis.teslimat.adresAyni")}
                </span>
              ) : (
                veri.fatura.adres.map((satir) => (
                  <span key={satir} className="block">
                    {satir}
                  </span>
                ))
              )}
            </Bilgi>
            {veri.not === null ? null : (
              <Bilgi ad={metin("yonetim.siparis.teslimat.siparisNotu")}>
                <span className="font-normal whitespace-pre-line">{veri.not}</span>
              </Bilgi>
            )}
          </dl>
          {veri.adresDuzeltme === null ? null : (
            <AdresDuzeltme numara={veri.numara} veri={veri.adresDuzeltme} />
          )}
        </Bolum>
        <Bolum baslik={metin("yonetim.siparis.odeme.baslik")} kimlik="siparis-odemesi">
          <dl className="flex flex-col gap-2">
            <Bilgi ad={metin("yonetim.siparis.odeme.yontem")}>
              {odemeYazisi(metin, veri.ust.yontem, veri.ust.secenek)}
            </Bilgi>
            <Bilgi ad={metin("yonetim.siparis.odeme.durum")}>
              {veri.odeme.tur === "alindi"
                ? doldur(metin("yonetim.siparis.odeme.alindi"), { zaman: veri.odeme.zaman ?? "" })
                : veri.odeme.tur === "bekleniyor"
                  ? doldur(metin("yonetim.siparis.odeme.bekleniyor"), {
                      zaman: veri.odeme.zaman ?? "",
                    })
                  : metin(
                      veri.odeme.tur === "teslimde"
                        ? "yonetim.siparis.odeme.teslimde"
                        : "yonetim.siparis.odeme.iptal",
                    )}
            </Bilgi>
          </dl>
        </Bolum>
      </div>
    </div>
  );
}

export function AyrintiBasligi({ veri }: { veri: SiparisAyrintisiVerisi }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <DurumRozeti durum={veri.durum} />
      <span className="text-kucuk text-soluk-yazi">
        {doldur(metin("yonetim.siparis.ust"), {
          zaman: veri.ust.zaman,
          // Dış satış kanalının siparişinde ödemenin yerine kanalın adı (kart 0389).
          yontem:
            veri.kanal === null
              ? odemeYazisi(metin, veri.ust.yontem, veri.ust.secenek)
              : metin(kaynakMetni(veri.kanal.kaynak)),
        })}
      </span>
    </span>
  );
}
