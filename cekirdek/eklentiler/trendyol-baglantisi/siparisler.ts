// Trendyol siparişlerinin çekilmesi (kart 0389, karar 0234). Yalnız arka plan işi çağırır (isler.ts): Trendyol'a istek
// gönderir, panel ve uçlar içe aktarmaz (karar 0229).
//
// - Pencere: son başarılı çekmenin sonundan siparisOrtusmeDakika önce (kurulamayan paket varsa onun anından) başlar,
//   şimdiye kadar sürer; ilk çekme siparisIlkCekmeSaat geriye, hiçbir çekme siparisGeriGun'den geriye bakmaz. Paketler
//   paketin son değişme anına göre sıralı istenir (trendyol.ts): iptal edilen eski paket de pencereye girer (gerçek
//   hesapla ölçülecek, karar 0234). Günlük geniş tarama bütün geri pencereyi okur: varsayım yanlışsa da iptal kaçmaz.
// - Her paket kendi işleminde işlenir: kurulmamışsa çekirdeğin kanal siparişi olarak kurulur (kanal.ts: stok, vergi,
//   tek kez), iptal durumundaysa çekirdeğe iptal sorulur, Awaiting işlenmez. Kurulmuş olup olmadığı çekirdeğin
//   siparişinden okunur. Paketin satırı Trendyol'un numaralarını ve son durumunu tutar. Çevrilemeyen paket (eşleşmeyen
//   barkod, başka para birimi, beklenmeyen hata) hatasıyla yazılır, her çekmede yeniden denenir; Durum sekmesi sayar.
// - Kişisel veri: teslimatın adı, soyadı ve adresi siparişe yazılır; telefon, e-posta ve kimlik numarası okunmaz.
// - Kalemin tutarı: Trendyol'un satırındaki fiyat (price) birimin indirimli satış fiyatı sayılır, kalemin tutarı
//   fiyat × adettir (gerçek hesapla ölçülecek, karar 0234).
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { ilinIlceleri, ulkeninIlleri } from "../../bolgeler/bolgeler.ts";
import { hatayiKaydet } from "../../izleme/hata-katmani.ts";
import { type TrendyolSiparisHatasi, trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { aramaAnahtari } from "../../metinler/arama-anahtari.ts";
import type { Teslimat } from "../../moduller/odeme/semalar.ts";
import { type KanalKalemi, kanalSiparisi } from "../../moduller/siparis/kanal.ts";
import { siparisler } from "../../moduller/siparis/model.ts";
import { urunBirimleri, urunler } from "../../moduller/urun/model.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import {
  trendyolBaglantiDurumu,
  trendyolIadeleri,
  trendyolSiparisleri,
  trendyolSiparisSatirlari,
  trendyolStokFiyatlari,
  trendyolUrunleri,
} from "./model.ts";
import type { TrendyolIstemcisi, TrendyolSiparisPaketleri } from "./trendyol.ts";

type Paket = TrendyolSiparisPaketleri["content"][number];

const kurus = (tutar: number): number => Math.round(tutar * 100);

// Ad ya da ilçe adının listede karşılığı (harf büyüklüğü ve Türkçe harf farkı gözetilmez).
const adlaBul = <T extends { ad: string }>(liste: readonly T[], ad: string | null | undefined) => {
  if (ad === null || ad === undefined) return undefined;
  const aranan = aramaAnahtari(ad.trim());
  return liste.find((oge) => aramaAnahtari(oge.ad) === aranan);
};

// Trendyol'un teslimat adresi siparişin teslimatına: il ve ilçe adları sitenin bölge listesinden koduna çevrilir;
// bulunamayan il ya da ilçe adresin yazısına eklenir (bilgi kaybolmaz). Telefon okunmaz.
export const teslimatiCevir = (site: Site, adres: Paket["shipmentAddress"]): Teslimat => {
  const ulke =
    typeof adres?.countryCode === "string" && adres.countryCode.length === 2
      ? adres.countryCode.toUpperCase()
      : (site.ayarlar.satisUlkeleri[0] ?? "");
  const il = adlaBul(ulkeninIlleri(ulke), adres?.city);
  const ilce = il === undefined ? undefined : adlaBul(ilinIlceleri(il.kod), adres?.district);
  const yazi = (adres?.fullAddress ?? adres?.address1 ?? "").trim();
  const ekler = [
    il === undefined ? adres?.city : undefined,
    ilce === undefined ? adres?.district : undefined,
  ].filter((parca): parca is string => typeof parca === "string" && parca.trim() !== "");
  const postaKodu = adres?.postalCode?.trim();
  return {
    ad: (adres?.firstName ?? "").trim(),
    soyad: (adres?.lastName ?? "").trim(),
    telefon: undefined,
    adres: {
      ulke,
      ...(il === undefined ? {} : { il: il.kod }),
      ...(ilce === undefined ? {} : { ilce: ilce.kod }),
      adres: [yazi, ...ekler]
        .filter((parca) => parca !== "")
        .join(", ")
        .slice(0, 250),
      ...(postaKodu === undefined || postaKodu === "" ? {} : { postaKodu }),
    },
  };
};

// Barkodların birimleri: adaylar önce Trendyol'a gönderilen stok ve fiyat satırından, sonra gönderilen ürünün
// kalemlerinden, sonra birimin bugünkü barkodundan gelir. Silinmemiş birim (ve ürünü) önce seçilir: silinip aynı
// barkodla yeniden açılan birleşimde eski birim seçilmez (bağımsız kontrolün bulgusu). Hiç adayı olmayan barkod
// sonuçta yoktur.
const barkodlarinBirimleri = async (
  vt: Veritabani,
  barkodlar: readonly string[],
): Promise<Map<string, string>> => {
  const adaylar = new Map<string, string[]>();
  const ekle = (barkod: string, birim: string) => {
    const liste = adaylar.get(barkod) ?? [];
    if (!liste.includes(birim)) liste.push(birim);
    adaylar.set(barkod, liste);
  };
  if (barkodlar.length === 0) return new Map();
  for (const satir of await vt
    .select({ barkod: trendyolStokFiyatlari.barkod, birim: trendyolStokFiyatlari.birim_kimligi })
    .from(trendyolStokFiyatlari)
    .where(inArray(trendyolStokFiyatlari.barkod, [...barkodlar]))) {
    ekle(satir.barkod, satir.birim);
  }
  for (const satir of await vt
    .select({ kalemler: trendyolUrunleri.kalemler })
    .from(trendyolUrunleri)
    .where(
      sql.join(
        barkodlar.map(
          (barkod) =>
            sql`${trendyolUrunleri.kalemler}::jsonb @> ${JSON.stringify([{ barkod }])}::jsonb`,
        ),
        sql` or `,
      ),
    )) {
    for (const kalem of JSON.parse(satir.kalemler) as { birim: string; barkod: string }[]) {
      if (barkodlar.includes(kalem.barkod)) ekle(kalem.barkod, kalem.birim);
    }
  }
  for (const satir of await vt
    .select({ barkod: urunBirimleri.barkod, birim: urunBirimleri.kimlik })
    .from(urunBirimleri)
    .where(inArray(urunBirimleri.barkod, [...barkodlar]))
    .orderBy(urunBirimleri.kimlik)) {
    if (satir.barkod !== null) ekle(satir.barkod, satir.birim);
  }
  const hepsi = [...new Set([...adaylar.values()].flat())];
  const canli = new Set(
    hepsi.length === 0
      ? []
      : (
          await vt
            .select({ birim: urunBirimleri.kimlik })
            .from(urunBirimleri)
            .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
            .where(
              and(
                inArray(urunBirimleri.kimlik, hepsi),
                isNull(urunBirimleri.silinme_zamani),
                isNull(urunler.silinme_zamani),
              ),
            )
        ).map((satir) => satir.birim),
  );
  const bulunan = new Map<string, string>();
  for (const [barkod, liste] of adaylar) {
    const secilen = liste.find((birim) => canli.has(birim)) ?? liste[0];
    if (secilen !== undefined) bulunan.set(barkod, secilen);
  }
  return bulunan;
};

export type CekmeSonucu = {
  kurulan: number;
  iptal: number;
  hatali: number;
  stokYetmedi: number;
  // Kart 0390: kargoya ya da teslime ilerleyen sipariş ve yapılan iade.
  ilerleyen: number;
  iade: number;
};

// Paketin anı: son değişme anı, yoksa sipariş anı.
const paketinAni = (paket: Paket): Date =>
  new Date(paket.lastModifiedDate ?? paket.orderDate ?? Date.now());

export const trendyolSiparisCekmesi = (site: Site) => {
  const kanal = kanalSiparisi(site);

  const satiriYaz = async (
    vt: Veritabani,
    paket: Paket,
    alanlar: {
      siparis?: string | null;
      hata?: TrendyolSiparisHatasi | null;
      ayrinti?: string | null;
    },
  ) => {
    const ortak = {
      trendyol_numarasi: paket.orderNumber,
      durum: paket.status,
      paket_zamani: paketinAni(paket),
      guncellenme_zamani: sql`now()`,
      ...(alanlar.siparis === undefined ? {} : { siparis_kimligi: alanlar.siparis }),
      ...(alanlar.hata === undefined
        ? {}
        : { hata: alanlar.hata, hata_ayrintisi: alanlar.ayrinti?.slice(0, 500) ?? null }),
    };
    await vt
      .insert(trendyolSiparisleri)
      .values({ paket_kimligi: String(paket.id), ...ortak })
      .onConflictDoUpdate({ target: trendyolSiparisleri.paket_kimligi, set: ortak });
  };

  // Paketin çekirdekteki siparişi (eklentinin satırına bakılmaz: satır siparişten sonra ayrı yazılır, yazılamamış
  // olabilir; bağımsız kontrolün bulgusu).
  const kurulmusSiparis = async (vt: Veritabani, numara: string) =>
    (
      await vt
        .select({ kimlik: siparisler.kimlik })
        .from(siparisler)
        .where(and(eq(siparisler.kaynak, "trendyol"), eq(siparisler.kanal_numarasi, numara)))
    )[0]?.kimlik;

  // Paketin Trendyol satırları (kart 0390): satırın kimliği, siparişin kaleminin sırası (kurulumda paketin satır
  // sırası) ve adedi. Tedarik edilemedi bildirimi ve iadenin kaleme bağlanması bunu kullanır. Bir kez yazılır.
  const satirlariYaz = async (vt: Veritabani, paket: Paket) => {
    if (paket.lines.length === 0) return;
    await vt
      .insert(trendyolSiparisSatirlari)
      .values(
        paket.lines.map((satir, sira) => ({
          paket_kimligi: String(paket.id),
          satir_kimligi: String(satir.id),
          sira,
          adet: satir.quantity,
        })),
      )
      .onConflictDoNothing();
  };

  // Trendyol'daki kargo ve teslim siparişe yansır (kart 0390): kargo durumunda "kargoda" (firma, takip numarası ve
  // takip adresi Trendyol'dan; adres yalnız https), teslimde "teslim edildi".
  const durumuYansit = async (vt: Veritabani, paket: Paket, sonuc: CekmeSonucu) => {
    const kargoda = (trendyolAyari.siparisKargoDurumlari as readonly string[]).includes(
      paket.status,
    );
    const teslim = (trendyolAyari.siparisTeslimDurumlari as readonly string[]).includes(
      paket.status,
    );
    if (!kargoda && !teslim) return;
    // Kargodaki siparişin firması zorunludur (veritabanı denetimi): Trendyol firma adını vermediyse sipariş bekler,
    // sonraki çekmede yeniden denenir (varsayım: kargodaki pakette firma hep vardır, karar 0235).
    if (typeof paket.cargoProviderName !== "string" || paket.cargoProviderName === "") return;
    const takipAdresi =
      typeof paket.cargoTrackingLink === "string" && paket.cargoTrackingLink.startsWith("https://")
        ? paket.cargoTrackingLink
        : null;
    const takip =
      paket.cargoTrackingNumber === null || paket.cargoTrackingNumber === undefined
        ? null
        : String(paket.cargoTrackingNumber);
    const ilerleme = await kanal.durumIlerlet(vt, {
      kanal: "trendyol",
      kanalNumarasi: String(paket.id),
      hedef: teslim ? "teslim-edildi" : "kargoda",
      kargo: { firma: paket.cargoProviderName, takipNumarasi: takip, takipAdresi },
    });
    if (ilerleme === "ilerledi") sonuc.ilerleyen += 1;
  };

  // Tek paket: kurulur, iptal edilir ya da yalnız durumu yazılır.
  const paketiIsle = async (vt: Veritabani, paket: Paket, sonuc: CekmeSonucu) => {
    const numara = String(paket.id);
    if ((trendyolAyari.siparisIptalDurumlari as readonly string[]).includes(paket.status)) {
      // İptal her zaman çekirdeğe sorulur: sipariş yoksa "yok" döner. Aynı anda kuran işin kilidini bekler.
      const iptal = await kanal.iptalEt(vt, { kanal: "trendyol", kanalNumarasi: numara });
      if (iptal === "iptal-edildi") sonuc.iptal += 1;
      // Hiç kurulmamış iptal paketi kurulmaz; satırın hatası kalkar.
      await satiriYaz(vt, paket, {
        siparis: (await kurulmusSiparis(vt, numara)) ?? null,
        hata: null,
      });
      return;
    }
    const var_ = await kurulmusSiparis(vt, numara);
    if (var_ !== undefined) {
      await satiriYaz(vt, paket, { siparis: var_, hata: null });
      await satirlariYaz(vt, paket);
      await durumuYansit(vt, paket, sonuc);
      return;
    }
    if ((trendyolAyari.siparisKurulmayanDurumlar as readonly string[]).includes(paket.status)) {
      await satiriYaz(vt, paket, { hata: null });
      return;
    }
    const paraBirimi = paket.currencyCode;
    if (typeof paraBirimi === "string" && paraBirimi !== site.ayarlar.paraBirimi) {
      await satiriYaz(vt, paket, { hata: "para-birimi", ayrinti: paraBirimi });
      sonuc.hatali += 1;
      return;
    }
    if (paket.lines.length === 0) {
      await satiriYaz(vt, paket, { hata: "kalem-yok" });
      sonuc.hatali += 1;
      return;
    }
    const birimler = await barkodlarinBirimleri(
      vt,
      paket.lines.map((satir) => satir.barcode),
    );
    const eksik = paket.lines.filter((satir) => !birimler.has(satir.barcode));
    if (eksik.length > 0) {
      await satiriYaz(vt, paket, {
        hata: "barkod-yok",
        ayrinti: eksik.map((satir) => satir.barcode).join(", "),
      });
      sonuc.hatali += 1;
      return;
    }
    const kalemler: KanalKalemi[] = paket.lines.map((satir) => {
      const birimTutari = kurus(satir.price ?? (satir.amount ?? 0) / Math.max(satir.quantity, 1));
      return {
        birim: birimler.get(satir.barcode) as string,
        adet: satir.quantity,
        birimTutari,
        tutar: birimTutari * satir.quantity,
      };
    });
    const kurulan = await kanal.kur(vt, {
      kanal: "trendyol",
      kanalNumarasi: numara,
      siparisAni: new Date(paket.orderDate ?? Date.now()),
      teslimat: teslimatiCevir(site, paket.shipmentAddress),
      fatura: { tur: "bireysel", adresAyni: true },
      kalemler,
    });
    await satiriYaz(vt, paket, { siparis: kurulan.kimlik, hata: null });
    await satirlariYaz(vt, paket);
    await durumuYansit(vt, paket, sonuc);
    if (kurulan.yeni) {
      sonuc.kurulan += 1;
      if (kurulan.stokYetmedi) sonuc.stokYetmedi += 1;
    }
  };

  // Çekme: pencerenin paketleri sayfa sayfa. Trendyol'a ulaşılamazsa hata atar (iş yeniden dener).
  // - Pencere son başarılı çekmenin sonundan örtüşme kadar önce, kurulamayan paket varsa onun anından başlar: barkodu
  //   sonradan düzeltilen paket bir sonraki çekmede kurulur (bağımsız kontrolün bulgusu). En çok siparisGeriGun geriye.
  // - genis: günlük tarama bütün geri pencereyi (siparisGeriGun) okur: Trendyol aralığı sipariş anına göre süzüyorsa da
  //   eski siparişin iptali kaçmaz (karar 0234).
  // - Bir paketin beklenmeyen hatası paketin satırına "kurulamadi" yazılır, hata kaydedilir, öteki paketler sürer;
  //   pencere ilerler, paket kurulamayan olarak yeniden denenir. Satır da yazılamazsa pencere ilerlemez.
  const cek = async (
    vt: Veritabani,
    istemci: TrendyolIstemcisi,
    secenek: { genis?: boolean } = {},
  ): Promise<CekmeSonucu> => {
    const simdi = new Date();
    const [durum] = await vt
      .select({ son: trendyolBaglantiDurumu.son_siparis_cekme_zamani })
      .from(trendyolBaglantiDurumu);
    const [kurulamayan] = await vt
      .select({ an: sql<Date | null>`min(${trendyolSiparisleri.paket_zamani})` })
      .from(trendyolSiparisleri)
      .where(and(isNull(trendyolSiparisleri.siparis_kimligi), isNotNull(trendyolSiparisleri.hata)));
    const enEski = simdi.getTime() - trendyolAyari.siparisGeriGun * 24 * 60 * 60_000;
    const olagan =
      durum?.son === null || durum?.son === undefined
        ? simdi.getTime() - trendyolAyari.siparisIlkCekmeSaat * 60 * 60_000
        : durum.son.getTime() - trendyolAyari.siparisOrtusmeDakika * 60_000;
    const kurulamayanAni =
      kurulamayan?.an === null || kurulamayan?.an === undefined
        ? Number.POSITIVE_INFINITY
        : new Date(kurulamayan.an).getTime() - 60_000;
    const baslangic = new Date(
      secenek.genis === true ? enEski : Math.max(enEski, Math.min(olagan, kurulamayanAni)),
    );
    const sonuc: CekmeSonucu = {
      kurulan: 0,
      iptal: 0,
      hatali: 0,
      stokYetmedi: 0,
      ilerleyen: 0,
      iade: 0,
    };
    let hepsiYazildi = true;
    for (let sayfa = 0; ; sayfa += 1) {
      const yanit = await istemci.siparisPaketleri({ baslangic, bitis: simdi, sayfa });
      for (const paket of yanit.content) {
        try {
          await paketiIsle(vt, paket, sonuc);
        } catch (hata) {
          hatayiKaydet(hata, { kaynak: "trendyol-siparis", paket: String(paket.id) });
          sonuc.hatali += 1;
          try {
            if ((await kurulmusSiparis(vt, String(paket.id))) === undefined) {
              await satiriYaz(vt, paket, {
                hata: "kurulamadi",
                ayrinti: hata instanceof Error ? hata.message : null,
              });
            }
          } catch (ikinci) {
            hepsiYazildi = false;
            hatayiKaydet(ikinci, { kaynak: "trendyol-siparis", paket: String(paket.id) });
          }
        }
      }
      if (sayfa + 1 >= yanit.totalPages) break;
    }
    // İadeler aynı pencereyle (kart 0390).
    sonuc.iade += await iadeleriCek(vt, istemci, baslangic, simdi);
    if (hepsiYazildi && secenek.genis !== true) {
      await vt
        .insert(trendyolBaglantiDurumu)
        .values({ tek: true, son_siparis_cekme_zamani: simdi })
        .onConflictDoUpdate({
          target: trendyolBaglantiDurumu.tek,
          set: { son_siparis_cekme_zamani: simdi },
        });
    }
    return sonuc;
  };

  // Trendyol'un iadeleri (kart 0390): her iade kalemi panelde görünür (durumuyla). Kabul edilen (Accepted) kalemler
  // paket başına tek işlemde çekirdekte siparişin iadesi olur, işaretleri aynı işlemde yazılır: iade bir kez yapılır.
  // Sipariş henüz teslim edilmemişse kalem bekler, sonraki çekmede yeniden denenir. Kalem bir adettir (varsayım,
  // karar 0235).
  const iadeleriCek = async (
    vt: Veritabani,
    istemci: TrendyolIstemcisi,
    baslangic: Date,
    bitis: Date,
  ): Promise<number> => {
    for (let sayfa = 0; ; sayfa += 1) {
      const yanit = await istemci.iadeler({ baslangic, bitis, sayfa });
      for (const iade of yanit.content) {
        const paket = iade.orderShipmentPackageId;
        if (paket === null || paket === undefined) continue;
        for (const oge of iade.items) {
          for (const kalem of oge.claimItems) {
            const alanlar = {
              iade_kimligi: iade.id,
              paket_kimligi: paket,
              satir_kimligi: oge.orderLine.id,
              durum: kalem.claimItemStatus.name,
              guncellenme_zamani: sql`now()`,
            };
            await vt
              .insert(trendyolIadeleri)
              .values({ kalem_kimligi: kalem.id, ...alanlar })
              .onConflictDoUpdate({ target: trendyolIadeleri.kalem_kimligi, set: alanlar });
          }
        }
      }
      if (sayfa + 1 >= yanit.totalPages) break;
    }
    // Yapılmamış kabul edilen iadeler, paket paket.
    const paketler = await vt
      .selectDistinct({ paket: trendyolIadeleri.paket_kimligi })
      .from(trendyolIadeleri)
      .where(
        and(
          eq(trendyolIadeleri.durum, trendyolAyari.iadeKabulDurumu),
          isNull(trendyolIadeleri.iade_zamani),
        ),
      );
    let yapilan = 0;
    for (const { paket } of paketler) {
      try {
        const sonuc = await vt.transaction(async (islem) => {
          const kalemler = await islem
            .select({ kalem: trendyolIadeleri.kalem_kimligi, sira: trendyolSiparisSatirlari.sira })
            .from(trendyolIadeleri)
            .innerJoin(
              trendyolSiparisSatirlari,
              and(
                eq(trendyolSiparisSatirlari.paket_kimligi, trendyolIadeleri.paket_kimligi),
                eq(trendyolSiparisSatirlari.satir_kimligi, trendyolIadeleri.satir_kimligi),
              ),
            )
            .where(
              and(
                eq(trendyolIadeleri.paket_kimligi, paket),
                eq(trendyolIadeleri.durum, trendyolAyari.iadeKabulDurumu),
                isNull(trendyolIadeleri.iade_zamani),
              ),
            )
            .for("update", { of: trendyolIadeleri });
          if (kalemler.length === 0) return "yok" as const;
          const adetler = new Map<number, number>();
          for (const k of kalemler) adetler.set(k.sira, (adetler.get(k.sira) ?? 0) + 1);
          const iade = await kanal.iadeEt(islem, {
            kanal: "trendyol",
            kanalNumarasi: paket,
            kalemler: [...adetler].map(([sira, adet]) => ({ sira, adet })),
          });
          if (iade !== "iade-edildi") return iade;
          await islem
            .update(trendyolIadeleri)
            .set({ iade_zamani: sql`now()` })
            .where(
              inArray(
                trendyolIadeleri.kalem_kimligi,
                kalemler.map((k) => k.kalem),
              ),
            );
          return iade;
        });
        if (sonuc === "iade-edildi") yapilan += 1;
      } catch (hata) {
        hatayiKaydet(hata, { kaynak: "trendyol-iade", paket });
      }
    }
    return yapilan;
  };

  return { cek };
};
