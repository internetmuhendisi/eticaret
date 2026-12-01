// Dış satış kanalının siparişi (kart 0389, karar 0234): bir eklentinin (Trendyol) kanalda verilmiş siparişi çekirdeğin
// siparişi olarak kurduğu ve kanalda iptal edilince iptal ettiği tek yol; eklenti bu dosyayı doğrudan çağırır. Çekirdek
// kanalın davranışını tanımaz: kanal yalnız kayıttaki kodu ve adıdır (siparisKanallari; panelin metni kaynakMetni,
// veritabanının denetimi siparisler_kaynak, ikisi de kayıtla aynı, testte).
//
// - Kanalın siparişi sitenin sırasından numara alır, kaynağı kanal, kanal numarası kanaldaki numarasıdır (kanal başına
//   tekil). Oturumu, müşteri hesabı, e-postası ve onayları yoktur; müşteriye sitenin e-postası gitmez (karar 0228).
// - Ödemesi kanaldadır: "kanal" yöntemiyle, kanalın sipariş anını ödeme anı alarak "hazırlanıyor" kurulur.
// - Tutarlar kanalın gönderdiği gibidir (vergi dahil, kalemin indirimi düşülmüş). Vergi sitenin vergi tablosuyla
//   teslimat bölgesinden ayrılır (hesapla, vergi dahil giriş); bölge bulunamazsa vergisiz yazılır ve kaydedilir.
// - Stok sitenin siparişiyle aynı yoldan düşer (stokDus): kilit, "yeterliyse düş" ve süresi dolmamış ödeme
//   ayırmalarının düşülmüş sayılması aynıdır. Yetmezse sipariş yine kurulur, stok düşmez, stok_yetmedi işaretlenir
//   ("Bakılması gereken"); yeni sipariş bildirimi bunu söyler. Karar mağaza sahibinindir (karar 0228).
// - Aynı kanal numarası bir kez kurulur: işlem kilidi (kanal ve numara) ve tekil indeks; ikinci çağrı var olanı döner.
// - Kanalda iptal: iptalin tek akışından (iade.ts, kanaldaIptalEt), yalnız siparişin düşürdüğü stok geri gelir.
import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { hatayiKaydet } from "../../izleme/hata-katmani.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { type DegisikligiYapan, sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import {
  iadeyeAcikDurumlar,
  type SiparisDurumu,
  type SiparisKanali,
} from "../../kayitlar/siparis.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { siteninMagazaAyarlari } from "../magaza-ayarlari/servis.ts";
import type { Fatura, Teslimat } from "../odeme/semalar.ts";
import { stokServisi } from "../stok/servis.ts";
import { urunBirimleri, urunler } from "../urun/model.ts";
import { magazaninVergiBolgesi } from "../vergi/bolge.ts";
import { hesapla, type VergiSonucu } from "../vergi/hesap.ts";
import { siteninVergiServisi } from "../vergi/servis.ts";
import { gecmiseYaz } from "./gecmis.ts";
import { kanaldaIptalEt, kanalIadesiYaz } from "./iade.ts";
import { siparisGecmisi, siparisKalemleri, siparisler } from "./model.ts";
import { erisimOzeti, siparisServisi } from "./servis.ts";

const stok = stokServisi();

export type KanalKalemi = {
  birim: string;
  adet: number;
  // Birimin kanaldaki fiyatı ve kalemin tutarı (kuruş, vergi dahil); tutar birim × adetten küçükse fark indirimdir.
  birimTutari: number;
  tutar: number;
};
export type KanalSiparisiGirdisi = {
  kanal: SiparisKanali;
  kanalNumarasi: string;
  siparisAni: Date;
  teslimat: Teslimat;
  fatura: Fatura;
  kalemler: readonly KanalKalemi[];
};
export type KanaldanKurulan = {
  kimlik: string;
  numara: string;
  yeni: boolean;
  stokYetmedi: boolean;
};
export type KanalIptalSonucu = "iptal-edildi" | "zaten-iptal" | "iptal-edilemez" | "yok";

// Kanalın geçmişe yazan adı (yonetim.siparis.yazan.sistem.<kanal>).
export const kanalYazani = (kanal: SiparisKanali): DegisikligiYapan => sistemIslemi(kanal);

const kanalKilidi = (islem: VeritabaniIslemi, kanal: SiparisKanali, numara: string) =>
  islem.execute(
    sql`select pg_advisory_xact_lock(hashtext(${`kanal-siparisi:${kanal}:${numara}`}))`,
  );

export const kanalSiparisi = (site: Site) => {
  const siparis = siparisServisi(site);

  // Kalemlerin vergisi (vergi dahil tutardan, teslimat bölgesiyle). Bölge bulunamazsa undefined.
  const vergiyiAyir = async (
    vt: Veritabani,
    kalemler: readonly KanalKalemi[],
    teslimat: Teslimat,
  ): Promise<VergiSonucu | undefined> => {
    const ayarlar = await siteninMagazaAyarlari(vt, site);
    const tablo = await siteninVergiServisi(site).tabloyuOku(vt, { silinmisSiniflar: true });
    const siniflar = new Map(
      (
        await vt
          .select({ birim: urunBirimleri.kimlik, sinif: urunler.vergi_sinifi_kimligi })
          .from(urunBirimleri)
          .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
          .where(
            inArray(
              urunBirimleri.kimlik,
              kalemler.map((k) => k.birim),
            ),
          )
      ).map((s) => [s.birim, s.sinif]),
    );
    const magaza = magazaninVergiBolgesi(site, ayarlar.magazaAdresi);
    const { ulke, il, postaKodu } = teslimat.adres;
    try {
      return hesapla({
        ayarlar: { ...ayarlar, fiyatGirisi: "vergi-dahil", vergiAdresi: "teslimat" },
        tablo,
        adresler: {
          teslimat: { ulke, il, postaKodu },
          ...(magaza === undefined ? {} : { magaza }),
        },
        satirlar: kalemler.map((k) => ({
          birimFiyat: k.birimTutari,
          adet: k.adet,
          sinif: siniflar.get(k.birim) ?? null,
          ...(k.birimTutari * k.adet > k.tutar
            ? { indirim: k.birimTutari * k.adet - k.tutar }
            : {}),
        })),
      });
    } catch (hata) {
      if (hata instanceof BilinenHata && hata.kod === "is-kurali") return undefined;
      throw hata;
    }
  };

  const kur = async (vt: Veritabani, girdi: KanalSiparisiGirdisi): Promise<KanaldanKurulan> => {
    if (girdi.kalemler.length === 0) throw new Error("Kanalın siparişinde kalem yok.");
    for (const k of girdi.kalemler) {
      if (
        !Number.isSafeInteger(k.adet) ||
        k.adet < 1 ||
        !Number.isSafeInteger(k.birimTutari) ||
        !Number.isSafeInteger(k.tutar) ||
        k.birimTutari < 0 ||
        k.tutar < 0 ||
        k.tutar > k.birimTutari * k.adet
      ) {
        throw new Error("Kanalın siparişinin kaleminde geçersiz adet ya da tutar.");
      }
    }
    // Vergi hesabı yalnız okur: işlemin dışında, kilitten önce.
    const vergi = await vergiyiAyir(vt, girdi.kalemler, girdi.teslimat);
    if (vergi === undefined) {
      hatayiKaydet(new Error("Kanalın siparişinin vergi bölgesi bulunamadı; vergisiz yazıldı."), {
        kaynak: "kanal-siparisi",
        kanal: girdi.kanal,
      });
    }
    const ayarlar = await siteninMagazaAyarlari(vt, site);
    const kim = kanalYazani(girdi.kanal);
    return vt.transaction(async (islem) => {
      await kanalKilidi(islem, girdi.kanal, girdi.kanalNumarasi);
      const [onceki] = await islem
        .select({
          kimlik: siparisler.kimlik,
          numara: siparisler.numara,
          stokYetmedi: siparisler.stok_yetmedi,
        })
        .from(siparisler)
        .where(
          and(
            eq(siparisler.kaynak, girdi.kanal),
            eq(siparisler.kanal_numarasi, girdi.kanalNumarasi),
          ),
        );
      if (onceki !== undefined) return { ...onceki, yeni: false };

      const numara = await siparis.numaraAl(islem);
      const araToplam = girdi.kalemler.reduce((t, k) => t + k.tutar, 0);
      const durum: SiparisDurumu = "hazirlaniyor";
      const [yazilan] = await islem
        .insert(siparisler)
        .values({
          numara,
          oturum_kimligi: null,
          musteri_kimligi: null,
          eposta: null,
          teslimat: girdi.teslimat,
          fatura: girdi.fatura,
          not: null,
          onaylar: [],
          odeme_yontemi: "kanal",
          kapida_secenegi: null,
          durum,
          para_birimi: site.ayarlar.paraBirimi,
          gosterim: ayarlar.vergiAcik ? "vergi-dahil" : "yok",
          ara_toplam: araToplam,
          kargo_turu: "ucretsiz",
          kargo_tutari: 0,
          vergi_toplami: vergi?.toplam.vergi ?? 0,
          toplam: araToplam,
          vergi_dokumu: (vergi?.dokum ?? []).map((satir) => ({
            ...(satir.ad === undefined ? {} : { ad: satir.ad }),
            oran: satir.oran,
            matrah: satir.matrah,
            vergi: satir.vergi,
          })),
          odeme_son_zamani: null,
          tahsilat: null,
          odeme_zamani: girdi.siparisAni,
          // Erişim anahtarı verilmez (sipariş alındı sayfası yalnız vitrinin siparişidir): özeti rastgeledir.
          erisim_ozeti: erisimOzeti(randomBytes(32).toString("base64url")),
          kaynak: girdi.kanal,
          kanal_numarasi: girdi.kanalNumarasi,
        })
        .returning({ kimlik: siparisler.kimlik });
      if (yazilan === undefined) throw new Error("Kanalın siparişi yazılamadı.");

      const { bilgiler, degerler } = await siparis.kalemBilgileri(
        islem,
        girdi.kalemler.map((k) => k.birim),
      );
      await islem.insert(siparisKalemleri).values(
        girdi.kalemler.map((k, sira) => {
          const bilgi = bilgiler.get(k.birim);
          if (bilgi === undefined) throw new Error("Kanalın siparişinin birimi sitede yok.");
          const kalemVergisi = vergi?.satirlar[sira];
          return {
            siparis_kimligi: yazilan.kimlik,
            sira,
            birim_kimligi: k.birim,
            urun_kimligi: bilgi.urun,
            urun_adi: bilgi.ad,
            secim: degerler
              .filter((d) => d.birim === k.birim)
              .map(({ secenek, deger }) => ({ secenek, deger })),
            stok_kodu: bilgi.stokKodu,
            adet: k.adet,
            birim_tutari: k.birimTutari,
            tutar: k.tutar,
            indirim: 0,
            vergisiz: kalemVergisi?.vergisiz ?? k.tutar,
            vergi: kalemVergisi?.vergi ?? 0,
            vergi_oranlari: kalemVergisi?.oranlar ?? [],
          };
        }),
      );

      // Stok: sitenin siparişiyle aynı kural (ödeme oturumu yok: bütün süresi dolmamış ayırmalar düşülmüş sayılır).
      // Yetmezse hiçbir kalem düşmez, sipariş yine kurulur.
      let stokYetmedi = false;
      try {
        await stok.stokDus(
          islem,
          kim,
          girdi.kalemler.map(({ birim, adet }) => ({ birim, adet })),
          {
            sebep: "siparis",
            kaynak: yazilan.kimlik,
            uyari: { dusukStokEsigi: ayarlar.dusukStokEsigi },
          },
        );
      } catch (hata) {
        if (!(hata instanceof BilinenHata) || hata.kod !== "cakisma") throw hata;
        stokYetmedi = true;
        await islem
          .update(siparisler)
          .set({ stok_yetmedi: true })
          .where(eq(siparisler.kimlik, yazilan.kimlik));
      }
      // Geçmiş (yeni sipariş bildirimi stok yetmedi bilgisini siparişin satırından okur: işaretten sonra).
      await gecmiseYaz(islem, {
        siparis: yazilan.kimlik,
        onceki: null,
        sonraki: durum,
        neden: "kanaldan-geldi",
        kim,
      });
      if (stokYetmedi) {
        await gecmiseYaz(islem, {
          siparis: yazilan.kimlik,
          onceki: durum,
          sonraki: durum,
          neden: "stok-yetmedi",
          kim,
        });
      }
      return { kimlik: yazilan.kimlik, numara, yeni: true, stokYetmedi };
    });
  };

  // Siparişi kanal ve numarayla kilitler (önce kanal kilidi, sonra satır): kurma, iptal, durum ve iade aynı sırayla.
  const kilitle = async (islem: VeritabaniIslemi, kanal: SiparisKanali, numara: string) => {
    await kanalKilidi(islem, kanal, numara);
    const [s] = await islem
      .select()
      .from(siparisler)
      .where(and(eq(siparisler.kaynak, kanal), eq(siparisler.kanal_numarasi, numara)))
      .for("update");
    return s;
  };

  // İptal. Kanalda iptal edilen sipariş (kim verilmez: kanal yazar) ya da mağazanın kanala "tedarik edilemedi"
  // bildirdiği iptal (kim yöneticidir, kart 0390). İptal edilebilir durumda değilse (kargoya verildi)
  // "iptal-edilemez": iade kanalın iade akışıyla gelir.
  // İşlemin içinde (eklenti kanala bildirimini aynı işlemde yazar).
  const iptalIslemde = async (
    islem: VeritabaniIslemi,
    girdi: { kanal: SiparisKanali; kanalNumarasi: string; kim?: DegisikligiYapan },
  ): Promise<KanalIptalSonucu> => {
    const s = await kilitle(islem, girdi.kanal, girdi.kanalNumarasi);
    if (s === undefined) return "yok";
    if (s.durum === "iptal") return "zaten-iptal";
    if (!(iadeyeAcikDurumlar.iptal as readonly string[]).includes(s.durum)) {
      return "iptal-edilemez";
    }
    if (girdi.kim === undefined) {
      await kanaldaIptalEt(islem, s.kimlik, kanalYazani(girdi.kanal));
    } else {
      await kanalIadesiYaz(islem, s.kimlik, girdi.kim, { tur: "iptal", kaynak: "yonetici" });
    }
    return "iptal-edildi";
  };
  const iptalEt = (
    vt: Veritabani,
    girdi: { kanal: SiparisKanali; kanalNumarasi: string; kim?: DegisikligiYapan },
  ): Promise<KanalIptalSonucu> => vt.transaction((islem) => iptalIslemde(islem, girdi));

  // Hazırlamaya alma (kart 0390): kanalın siparişi "hazırlanıyor" kurulur; mağaza sahibinin hazırlamaya başladığı
  // geçmişe yazılır (durum değişmez), eklenti kanala bildirir. Stoğu yetmemiş sipariş önce stoğu tamamlanmalıdır.
  // Bir kez: ikinci çağrı "zaten".
  const hazirlamayaAlIslemde = async (
    islem: VeritabaniIslemi,
    kim: DegisikligiYapan,
    girdi: { kanal: SiparisKanali; kanalNumarasi: string },
  ): Promise<"alindi" | "zaten"> => {
    const s = await kilitle(islem, girdi.kanal, girdi.kanalNumarasi);
    if (s === undefined) throw new BilinenHata("bulunamadi");
    if (s.durum !== "hazirlaniyor") {
      throw new BilinenHata("is-kurali", [{ alan: "islem", kod: "gecis-yok" }]);
    }
    if (s.stok_yetmedi) {
      throw new BilinenHata("is-kurali", [{ alan: "siparis", kod: "stok-yetmedi" }]);
    }
    const [onceki] = await islem
      .select({ kimlik: siparisGecmisi.kimlik })
      .from(siparisGecmisi)
      .where(
        and(
          eq(siparisGecmisi.siparis_kimligi, s.kimlik),
          eq(siparisGecmisi.neden, "hazirlamaya-alindi"),
        ),
      )
      .limit(1);
    if (onceki !== undefined) return "zaten";
    await gecmiseYaz(islem, {
      siparis: s.kimlik,
      onceki: "hazirlaniyor",
      sonraki: "hazirlaniyor",
      neden: "hazirlamaya-alindi",
      kim,
    });
    return "alindi";
  };

  // Kanaldaki kargo ve teslim (kart 0390, karar 0235): kanal yazar. Takip numarası, firma ve takip adresi kanaldan
  // gelir; panelin kargo formu bu siparişte yoktur. Teslim edilen sipariş henüz kargoda değilse önce kargoya geçer
  // (durum geçişi tetikleyicisi atlamaya izin vermez). Kargodaki siparişin takip bilgisi değişirse yeniden yazılır.
  const durumIlerlet = async (
    vt: Veritabani,
    girdi: {
      kanal: SiparisKanali;
      kanalNumarasi: string;
      hedef: "kargoda" | "teslim-edildi";
      kargo: { firma: string; takipNumarasi: string | null; takipAdresi: string | null } | null;
    },
  ): Promise<"ilerledi" | "ayni" | "yok" | "ilerleyemez"> =>
    vt.transaction(async (islem) => {
      const s = await kilitle(islem, girdi.kanal, girdi.kanalNumarasi);
      if (s === undefined) return "yok";
      const kim = kanalYazani(girdi.kanal);
      const kargoAlanlari =
        girdi.kargo === null
          ? {}
          : {
              kargo_firmasi: girdi.kargo.firma,
              takip_numarasi: girdi.kargo.takipNumarasi,
              takip_adresi: girdi.kargo.takipAdresi,
            };
      let durum = s.durum as SiparisDurumu;
      let ilerledi = false;
      if (durum === "hazirlaniyor") {
        await islem
          .update(siparisler)
          .set({ durum: "kargoda", kargo_zamani: sql`now()`, ...kargoAlanlari })
          .where(eq(siparisler.kimlik, s.kimlik));
        await gecmiseYaz(islem, {
          siparis: s.kimlik,
          onceki: durum,
          sonraki: "kargoda",
          neden: "kanalda-kargoya-verildi",
          kim,
        });
        durum = "kargoda";
        ilerledi = true;
      } else if (durum === "kargoda" && girdi.kargo !== null) {
        // Firma ya da takip numarası değişince geçmişe yazılır; yalnız takip adresi değişince sessizce düzelir.
        const numaraDegisti =
          s.kargo_firmasi !== girdi.kargo.firma || s.takip_numarasi !== girdi.kargo.takipNumarasi;
        if (numaraDegisti || s.takip_adresi !== girdi.kargo.takipAdresi) {
          await islem.update(siparisler).set(kargoAlanlari).where(eq(siparisler.kimlik, s.kimlik));
        }
        if (numaraDegisti) {
          await gecmiseYaz(islem, {
            siparis: s.kimlik,
            onceki: durum,
            sonraki: durum,
            neden: "kanalda-kargoya-verildi",
            kim,
          });
          ilerledi = true;
        }
      }
      if (girdi.hedef === "teslim-edildi" && durum === "kargoda") {
        await islem
          .update(siparisler)
          .set({ durum: "teslim-edildi", teslim_zamani: sql`now()` })
          .where(eq(siparisler.kimlik, s.kimlik));
        await gecmiseYaz(islem, {
          siparis: s.kimlik,
          onceki: durum,
          sonraki: "teslim-edildi",
          neden: "kanalda-teslim-edildi",
          kim,
        });
        return "ilerledi";
      }
      if (ilerledi) return "ilerledi";
      return durum === girdi.hedef || (girdi.hedef === "kargoda" && durum === "teslim-edildi")
        ? "ayni"
        : "ilerleyemez";
    });

  // Stoğu yetmemiş siparişin stoğu (kart 0390, "Stoğu düzeltip hazırla"): mağaza sahibi stoğu düzeltince siparişin
  // kalemleri stoktan sitenin siparişiyle aynı kuralla düşer, işaret kalkar. Stok hâlâ yetmezse hiçbir şey değişmez.
  const stokuTamamlaIslemde = async (
    islem: VeritabaniIslemi,
    kim: DegisikligiYapan,
    girdi: { kanal: SiparisKanali; kanalNumarasi: string; dusukStokEsigi: number },
  ): Promise<void> => {
    {
      const s = await kilitle(islem, girdi.kanal, girdi.kanalNumarasi);
      if (s === undefined) throw new BilinenHata("bulunamadi");
      // Kanalda kargoya verilmiş ya da teslim edilmiş siparişin de stoğu düşer (ürün elden gönderilmiştir).
      if (!s.stok_yetmedi || !["hazirlaniyor", "kargoda", "teslim-edildi"].includes(s.durum)) {
        throw new BilinenHata("is-kurali", [{ alan: "siparis", kod: "stok-yetmedi-degil" }]);
      }
      const kalemler = await islem
        .select({ birim: siparisKalemleri.birim_kimligi, adet: siparisKalemleri.adet })
        .from(siparisKalemleri)
        .where(eq(siparisKalemleri.siparis_kimligi, s.kimlik));
      try {
        await stok.stokDus(islem, kim, kalemler, {
          sebep: "siparis",
          kaynak: s.kimlik,
          uyari: { dusukStokEsigi: girdi.dusukStokEsigi },
        });
      } catch (hata) {
        if (hata instanceof BilinenHata && hata.kod === "cakisma") {
          throw new BilinenHata("is-kurali", [{ alan: "siparis", kod: "stok-yetmiyor" }]);
        }
        throw hata;
      }
      await islem
        .update(siparisler)
        .set({ stok_yetmedi: false })
        .where(eq(siparisler.kimlik, s.kimlik));
      await gecmiseYaz(islem, {
        siparis: s.kimlik,
        onceki: "hazirlaniyor",
        sonraki: "hazirlaniyor",
        neden: "stok-tamamlandi",
        kim,
      });
    }
  };

  // Kanalda kabul edilen iade (kart 0390): çağıranın işleminde (eklenti iadenin işaretini aynı işlemde yazar, iade
  // bir kez yapılır). Sipariş iadeye açık durumda değilse (henüz teslim edilmedi) "iade-edilemez": eklenti sonra
  // yeniden dener.
  const iadeEt = async (
    islem: VeritabaniIslemi,
    girdi: {
      kanal: SiparisKanali;
      kanalNumarasi: string;
      kalemler: { sira: number; adet: number }[];
    },
  ): Promise<"iade-edildi" | "yok" | "iade-edilemez"> => {
    const s = await kilitle(islem, girdi.kanal, girdi.kanalNumarasi);
    if (s === undefined) return "yok";
    if (!(iadeyeAcikDurumlar.iade as readonly string[]).includes(s.durum)) return "iade-edilemez";
    await kanalIadesiYaz(islem, s.kimlik, kanalYazani(girdi.kanal), {
      tur: "iade",
      kalemler: girdi.kalemler,
    });
    return "iade-edildi";
  };

  return {
    kur,
    iptalEt,
    durumIlerlet,
    iadeEt,
    // İşlemin içinde çalışanlar: eklenti kanala bildirimini aynı işlemde yazar (kart 0390).
    iptalIslemde,
    hazirlamayaAlIslemde,
    stokuTamamlaIslemde,
  };
};
