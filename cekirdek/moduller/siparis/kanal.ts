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
import { kanaldaIptalEt } from "./iade.ts";
import { siparisKalemleri, siparisler } from "./model.ts";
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

  // Kanalda iptal edilen siparişin iptali. İptal edilebilir durumda değilse (kargoya verildi) "iptal-edilemez": iade
  // kanalın iade akışıyla gelir (kart 0390).
  const iptalEt = async (
    vt: Veritabani,
    girdi: { kanal: SiparisKanali; kanalNumarasi: string },
  ): Promise<KanalIptalSonucu> =>
    vt.transaction(async (islem) => {
      await kanalKilidi(islem, girdi.kanal, girdi.kanalNumarasi);
      const [s] = await islem
        .select({ kimlik: siparisler.kimlik, durum: siparisler.durum })
        .from(siparisler)
        .where(
          and(
            eq(siparisler.kaynak, girdi.kanal),
            eq(siparisler.kanal_numarasi, girdi.kanalNumarasi),
          ),
        )
        .for("update");
      if (s === undefined) return "yok";
      if (s.durum === "iptal") return "zaten-iptal";
      if (!(iadeyeAcikDurumlar.iptal as readonly string[]).includes(s.durum)) {
        return "iptal-edilemez";
      }
      await kanaldaIptalEt(islem, s.kimlik, kanalYazani(girdi.kanal));
      return "iptal-edildi";
    });

  return { kur, iptalEt };
};
