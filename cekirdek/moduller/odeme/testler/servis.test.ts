// Ödeme adımı gerçek veritabanıyla (kart 0213, karar 0140):
// - Üye olmayan ve üye müşteri oturum açar; e-posta, teslimat, fatura, not, sunucunun hesapladığı toplam ve onaylar
//   metin sürümüyle yazılır. Tarayıcıdan gelen tutar (görülen fiyat) toplamı değiştirmez.
// - Üye olmadan alışveriş kapalıyken üye olmayan oturum-yok alır, üye geçer. Telefonun zorunluluğu ayardır. Teslimat
//   adresi sitenin teslimat ülkelerindedir.
// - Vergi teslimat ya da fatura adresinin bölgesiyle hesaplanır (vergiAdresi), bölge tabloda yoksa mağaza adresi.
// - Pazarlama izni yalnız işaretlenince verilir: üye müşteride hesabın onaylarına yeni satır, işaretsizde satır yok.
// - Ödemede hesap açma: hesap, onaylar ve oturum birlikte; kayıtlı e-posta çakışma, oturum ve ayırma yazılmaz.
// - Sepet ödemeye geçilemezse ya da müşterinin görmediği değişiklik varsa oturum açılmaz.
// - Stok ayırma: takibi açık birim ayrılır, kapalı ayrılmaz; son ürün iki kez ayrılmaz (sırayla, aynı anda ve açık
//   duran ayırmanın arkasında kilitte bekleyerek); süresi dolan ayırma sayılmaz; müşterinin bir önceki oturumu
//   serbest kalır, başkasınınki kalmaz; ayırma yazılamazsa oturum da yazılmaz.
// - Temizlik süresi dolup saklama süresini geçen oturumu ayırmasıyla siler, yeniyi silmez.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import {
  trendyolStokFiyatDegisiklikleri,
  trendyolUrunleri,
} from "../../../eklentiler/trendyol-baglantisi/model.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { odemeOturumuSaklamaSaat } from "../../../kayitlar/odeme.ts";
import { baglantiyiKapat } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { siteninFiyatServisi } from "../../fiyat/servis.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { musteriAdresleri, musteriler, musteriOnaylari } from "../../musteri/model.ts";
import { hesapAc } from "../../oturum/servis.ts";
import { siparisler } from "../../siparis/model.ts";
import { elleSiparisSemasi } from "../../siparis/semalar.ts";
import { birimStoklari, stokAyirmalari } from "../../stok/model.ts";
import { stokServisi } from "../../stok/servis.ts";
import { urunBirimleri } from "../../urun/model.ts";
import { urunServisi } from "../../urun/servis.ts";
import { siteninVergiServisi } from "../../vergi/servis.ts";
import { yasalMetniYayinla, yasalSurumGecmisi } from "../../yasal-metinler/panel.ts";
import {
  sablonYokSurumu,
  siparisinSozlesmeleri,
  yasalMetinOzeti,
  yasalMetniOku,
} from "../../yasal-metinler/servis.ts";
import { odemeOturumlari } from "../model.ts";
import { odemeBilgileriSemasi } from "../semalar.ts";
import { type OdemeGirdisi, odemeServisi } from "../servis.ts";
import { eskiOdemeOturumlariniSil } from "../temizlik.ts";

vi.setConfig({ testTimeout: 60_000 });

const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

// Vergi tablosu dolu deneme sitesi: Genel sınıfın Türkiye oranı, İstanbul'un 34000 posta kodunda ek oran. Mağaza
// Ankara'da.
const klasor = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/vergi-dolu"),
);
const site: Site = {
  ...klasor,
  baslangic: {
    ...klasor.baslangic,
    vergiAdi: "Deneme vergisi",
    // Ödeme yöntemi (kart 0214): havale bir banka hesabıyla açık.
    bankaHesaplari: [
      {
        kimlik: randomUUID(),
        banka: "Deneme Bankası",
        sahip: "Deneme",
        iban: "TR420001000000000000000001",
      },
    ],
    magazaAdresi: {
      ulke: "TR",
      il: "TR-06",
      ilce: "TR-06-007",
      adres: "Deneme Sokak No: 1",
      postaKodu: "06000",
    },
  },
};
const servis = odemeServisi(site);
const urunSrv = urunServisi(() => site.ayarlar.saatDilimi);
const fiyat = siteninFiyatServisi(site);
const stok = stokServisi();
const oturumSuresi = 3600;

const temizlenecekler: (() => Promise<void>)[] = [];
afterEach(async () => {
  await baglantiyiKapat();
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const hazirla = async () => {
  const deneme = await denemeSitesiAc("odeme");
  temizlenecekler.push(deneme.sil);
  const vt = deneme.vt;
  const tablo = await siteninVergiServisi(site).tabloyuOku(vt);
  const genel = tablo.find((sinif) => sinif.ad === "Genel")?.kimlik;
  if (genel === undefined) throw new Error("Genel sınıf yok.");
  const urunAc = async ({ miktar = 50, takip = true, satis = 11_800 } = {}) => {
    const urun = await urunSrv.urunEkle(vt, yonetici(), {
      ad: `Ürün ${randomUUID().slice(0, 8)}`,
      vergiSinifi: genel,
      durum: "yayinda",
      stokTakibi: takip,
    });
    const birim = (await urunSrv.urunuOku(vt, urun))?.birimler[0]?.kimlik ?? "";
    await fiyat.fiyatYaz(vt, yonetici(), birim, { satisFiyati: satis });
    if (miktar > 0 && takip) {
      await stok.stokDuzelt(vt, yonetici(), birim, {
        yeniMiktar: miktar,
        gorulenMiktar: 0,
        sebep: "sayim",
      });
    }
    return birim;
  };
  const ayarla = (ayarlar: Parameters<ReturnType<typeof siteninServisi>["degistir"]>[2]) =>
    siteninServisi(site).degistir(vt, yonetici(), ayarlar, {
      kendiIslevi: "fiyatGirisi" in ayarlar,
    });
  const musteriAc = async () =>
    (
      await hesapAc(vt, "musteri", {
        eposta: `uye-${randomUUID().slice(0, 8)}@ornek.test`,
        sifre: "uzun-bir-sifre-123",
      })
    ).hesapKimligi;
  const oturumlar = () => vt.select().from(odemeOturumlari);
  const ayirmalar = () => vt.select().from(stokAyirmalari);
  return { vt, urunAc, ayarla, musteriAc, oturumlar, ayirmalar };
};

const teslimat = {
  ad: "Deniz",
  soyad: "Yılmaz",
  telefon: "0555 000 00 00",
  adres: {
    ulke: "TR",
    il: "TR-06",
    ilce: "TR-06-007",
    adres: "Atatürk Bulvarı No: 10",
    postaKodu: "06420",
  },
};

const bilgiler = (ek: Record<string, unknown> = {}) =>
  odemeBilgileriSemasi.parse({
    odemeYontemi: { yontem: "havale" },
    teslimat,
    fatura: { tur: "bireysel", adresAyni: true },
    onBilgilendirmeOnayi: true,
    mesafeliSatisOnayi: true,
    pazarlamaIzni: false,
    ...ek,
  });

const misafir = (eposta = "misafir@ornek.test"): OdemeGirdisi["kim"] => ({
  tur: "misafir",
  eposta,
  hesap: { ac: false },
});

const hatasi = async (is: Promise<unknown>) => {
  try {
    await is;
  } catch (hata) {
    if (hata instanceof BilinenHata) return { kod: hata.kod, ayrinti: hata.ayrinti };
    throw hata;
  }
  throw new Error("Hata bekleniyordu.");
};

describe("ödeme oturumu", () => {
  it("üye olmayan müşterinin oturumu bilgileri, sunucunun toplamını ve onayları sürümüyle yazar", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const b = await h.urunAc({ satis: 5_900 });
    const sonuc = await servis.odemeOturumuAc(
      h.vt,
      {
        kim: misafir(),
        bilgiler: bilgiler({ not: "  Akşam teslim edin.  " }),
        // Görülen fiyat bugünkü fiyatla aynı; tutar tarayıcıdan gelmez.
        kalemler: [
          { birim: a, adet: 2, gorulenTutar: 11_800 },
          { birim: b, adet: 1 },
        ],
      },
      oturumSuresi,
    );
    const [oturum] = await h.oturumlar();
    expect(oturum).toMatchObject({
      kimlik: sonuc.oturum,
      musteri_kimligi: null,
      eposta: "misafir@ornek.test",
      not: "Akşam teslim edin.",
      kalemler: [
        { birim: a, adet: 2 },
        { birim: b, adet: 1 },
      ],
      toplam: 29_500,
      para_birimi: "XTS",
      teslimat: { ...teslimat, telefon: "+90 555 000 00 00" },
      fatura: { tur: "bireysel", adresAyni: true },
    });
    const on = await yasalMetniOku(h.vt, site, "on-bilgilendirme");
    const mesafeli = await yasalMetniOku(h.vt, site, "mesafeli-satis");
    expect(oturum?.onaylar).toEqual([
      {
        tur: "on-bilgilendirme",
        verildi: true,
        metinSurumu: on?.surum.kimlik,
        metinKopyasi: expect.any(String),
      },
      {
        tur: "mesafeli-satis",
        verildi: true,
        metinSurumu: mesafeli?.surum.kimlik,
        metinKopyasi: expect.any(String),
      },
      // Ticari ileti izni hesapsız alışverişte sorulmaz, siparişin onaylarına da yazılmaz (kart 0371, karar 0220).
    ]);
    expect(sonuc.anahtarlar).toBeUndefined();
    // Ayırma oturumun bitişine kadar, varsayılan 15 dakika (veritabanının saatiyle).
    const ayirmalar = await h.ayirmalar();
    expect(ayirmalar.map((s) => [s.birim_kimligi, s.adet]).toSorted()).toEqual(
      [
        [a, 2],
        [b, 1],
      ].toSorted(),
    );
    const fark = await h.vt.execute<{ dakika: number }>(
      sql`select round(extract(epoch from (bitis_zamani - olusturma_zamani)) / 60)::int as dakika from odeme_oturumlari`,
    );
    expect(fark.rows[0]?.dakika).toBe(15);
    expect(ayirmalar.every((s) => s.bitis_zamani.getTime() === sonuc.bitis.getTime())).toBe(true);
  });

  it("ayırma süresi ayardır", async () => {
    const h = await hazirla();
    await h.ayarla({ stokAyirmaSuresi: 7 });
    const a = await h.urunAc();
    await servis.odemeOturumuAc(
      h.vt,
      { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim: a, adet: 1 }] },
      oturumSuresi,
    );
    const fark = await h.vt.execute<{ dakika: number }>(
      sql`select round(extract(epoch from (bitis_zamani - olusturma_zamani)) / 60)::int as dakika from odeme_oturumlari`,
    );
    expect(fark.rows[0]?.dakika).toBe(7);
  });

  it("görülen fiyat değiştiyse ya da adet stoğa indiyse oturum açılmaz", async () => {
    const h = await hazirla();
    const a = await h.urunAc({ miktar: 2 });
    for (const kalem of [
      { birim: a, adet: 1, gorulenTutar: 1 },
      { birim: a, adet: 3 },
    ]) {
      expect(
        await hatasi(
          servis.odemeOturumuAc(
            h.vt,
            { kim: misafir(), bilgiler: bilgiler(), kalemler: [kalem] },
            oturumSuresi,
          ),
        ),
      ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "kalemler", kod: "sepet-degisti" }] });
    }
    expect(await h.oturumlar()).toEqual([]);
    expect(await h.ayirmalar()).toEqual([]);
  });

  it("özette görülen toplam bugünkü toplamdan farklıysa oturum açılmaz; aynıysa açılır", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const ac = (gorulenToplam: number) =>
      servis.odemeOturumuAc(
        h.vt,
        { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim: a, adet: 1 }], gorulenToplam },
        oturumSuresi,
      );
    expect(await hatasi(ac(11_799))).toEqual({
      kod: "is-kurali",
      ayrinti: [{ alan: "kalemler", kod: "sepet-degisti" }],
    });
    expect(await h.oturumlar()).toEqual([]);
    await ac(11_800);
    expect(await h.oturumlar()).toHaveLength(1);
  });

  it("satılamayan ürün ve boş sepet oturum açmaz", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const tukenmis = await h.urunAc({ miktar: 0 });
    expect(
      await hatasi(
        servis.odemeOturumuAc(
          h.vt,
          {
            kim: misafir(),
            bilgiler: bilgiler(),
            kalemler: [
              { birim: a, adet: 1 },
              { birim: tukenmis, adet: 1 },
            ],
          },
          oturumSuresi,
        ),
      ),
    ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "kalemler", kod: "sepet-degisti" }] });
    expect(
      await hatasi(
        servis.odemeOturumuAc(
          h.vt,
          { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim: tukenmis, adet: 1 }] },
          oturumSuresi,
        ),
      ),
    ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "kalemler", kod: "sepet-bos" }] });
    expect(await h.oturumlar()).toEqual([]);
  });

  it("üye olmadan alışveriş kapalıyken üye olmayan reddedilir, üye geçer", async () => {
    const h = await hazirla();
    await h.ayarla({ uyeOlmadanAlisveris: false });
    const a = await h.urunAc();
    expect(
      await hatasi(
        servis.odemeOturumuAc(
          h.vt,
          { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim: a, adet: 1 }] },
          oturumSuresi,
        ),
      ),
    ).toEqual({ kod: "oturum-yok", ayrinti: undefined });
    const musteri = await h.musteriAc();
    await servis.odemeOturumuAc(
      h.vt,
      { kim: { tur: "uye", musteri }, bilgiler: bilgiler(), kalemler: [{ birim: a, adet: 1 }] },
      oturumSuresi,
    );
    const [oturum] = await h.oturumlar();
    expect(oturum?.musteri_kimligi).toBe(musteri);
    const [hesap] = await h.vt
      .select({ eposta: musteriler.eposta })
      .from(musteriler)
      .where(eq(musteriler.kimlik, musteri));
    expect(oturum?.eposta).toBe(hesap?.eposta);
  });

  it("telefon ayar açıkken zorunlu, kapalıyken değil; teslimat ülkesi sitenin teslimat ülkelerinde", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const telefonsuz = bilgiler({ teslimat: { ...teslimat, telefon: "" } });
    const ac = (b: ReturnType<typeof bilgiler>) =>
      servis.odemeOturumuAc(
        h.vt,
        { kim: misafir(), bilgiler: b, kalemler: [{ birim: a, adet: 1 }] },
        oturumSuresi,
      );
    expect(await hatasi(ac(telefonsuz))).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "bilgiler.teslimat.telefon", kod: "telefon-gerekli" }],
    });
    const yabanci = bilgiler({
      teslimat: {
        ...teslimat,
        telefon: "+49 30 1234567",
        adres: { ulke: "DE", adres: "Musterstraße 1", postaKodu: "10115" },
      },
    });
    expect(await hatasi(ac(yabanci))).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "bilgiler.teslimat.adres.ulke", kod: "ulke-teslimat-disi" }],
    });
    await h.ayarla({ telefonZorunlu: false });
    await ac(telefonsuz);
    const [oturum] = await h.oturumlar();
    expect(oturum?.teslimat.telefon).toBeUndefined();
  });

  it("kurumsal fatura ayrı adresiyle yazılır; vergi vergiAdresi ayarındaki adresin bölgesiyle hesaplanır", async () => {
    const h = await hazirla();
    // Vergi hariç giriş: 10.000'lik ürünün vergisi bölgeye göre değişir, toplam da değişir (Ankara 11.800, İstanbul
    // 34000 10.050).
    await h.ayarla({ fiyatGirisi: "vergi-haric" });
    const a = await h.urunAc({ satis: 10_000 });
    const istanbul = {
      ulke: "TR",
      il: "TR-34",
      ilce: "TR-34-001",
      adres: "Deneme Caddesi No: 5",
      postaKodu: "34000",
    };
    const kurumsal = {
      tur: "kurumsal",
      firma: "Deneme Tasarım Ltd. Şti.",
      vergiDairesi: "Kavaklıdere",
      vergiNumarasi: "4540536920",
      adresAyni: false,
      adres: istanbul,
    };
    const toplam = async (ek: Record<string, unknown>) => {
      const { oturum } = await servis.odemeOturumuAc(
        h.vt,
        { kim: misafir(), bilgiler: bilgiler(ek), kalemler: [{ birim: a, adet: 1 }] },
        oturumSuresi,
      );
      const [satir] = await h.vt
        .select()
        .from(odemeOturumlari)
        .where(eq(odemeOturumlari.kimlik, oturum));
      return satir;
    };
    // Teslimat Ankara (Türkiye oranı), fatura İstanbul 34000: orada en özel oran, ek oran geçerlidir (karar 0061).
    const teslimataGore = await toplam({ fatura: kurumsal });
    expect(teslimataGore?.fatura).toEqual(kurumsal);
    expect(teslimataGore?.toplam).toBe(11_800);
    expect((await toplam({ teslimat: { ...teslimat, adres: istanbul } }))?.toplam).toBe(10_050);
    await h.ayarla({ vergiAdresi: "fatura" });
    expect((await toplam({ fatura: kurumsal }))?.toplam).toBe(10_050);
    expect((await toplam({}))?.toplam).toBe(11_800);
    await h.ayarla({ vergiAdresi: "magaza" });
    expect((await toplam({ fatura: kurumsal }))?.toplam).toBe(11_800);
  });

  it("pazarlama izni işaretlenince üye müşterinin onaylarına yazılır, işaretsizde yazılmaz", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const musteri = await h.musteriAc();
    const ac = (pazarlamaIzni: boolean) =>
      servis.odemeOturumuAc(
        h.vt,
        {
          kim: { tur: "uye", musteri },
          bilgiler: bilgiler({ pazarlamaIzni }),
          kalemler: [{ birim: a, adet: 1 }],
        },
        oturumSuresi,
      );
    const onaylar = () =>
      h.vt
        .select({
          tur: musteriOnaylari.tur,
          verildi: musteriOnaylari.verildi,
          surum: musteriOnaylari.metin_surumu,
          kopya: musteriOnaylari.metin_kopyasi,
          kaynak: musteriOnaylari.kaynak,
          oturum: musteriOnaylari.odeme_oturumu,
        })
        .from(musteriOnaylari)
        .where(eq(musteriOnaylari.musteri_kimligi, musteri));
    await ac(false);
    expect(await onaylar()).toEqual([]);
    const ikinci = await ac(true);
    // Ticari ileti metninin sürümüyle ve kopyasıyla, yeri ödeme ve ödeme oturumu (kart 0371, karar 0220).
    const ticari = await yasalMetniOku(h.vt, site, "ticari-ileti");
    expect(await onaylar()).toEqual([
      {
        tur: "pazarlama",
        verildi: true,
        surum: ticari?.surum.kimlik,
        kopya: expect.any(String),
        kaynak: "odeme",
        oturum: ikinci.oturum,
      },
    ]);
    // İzni zaten verilmiş üyenin sonraki ödemesi yeni satır yazmaz (Hesabım'la aynı kural); siparişin onayında durur.
    const ucuncu = await ac(true);
    expect(await onaylar()).toHaveLength(1);
    const [ucuncuOturum] = (await h.oturumlar()).filter((o) => o.kimlik === ucuncu.oturum);
    expect(ucuncuOturum?.onaylar.find((onay) => onay.tur === "pazarlama")).toMatchObject({
      verildi: true,
      metinSurumu: ticari?.surum.kimlik,
    });
  });

  it("hesapsız alışverişte ticari ileti izni yok sayılır: kutu görünmez, izin hiçbir yere yazılmaz (karar 0220)", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const eposta = `misafir-${randomUUID().slice(0, 8)}@ornek.test`;
    const sonuc = await servis.odemeOturumuAc(
      h.vt,
      {
        kim: { tur: "misafir", eposta, hesap: { ac: false } },
        bilgiler: bilgiler({ pazarlamaIzni: true }),
        kalemler: [{ birim: a, adet: 1 }],
      },
      oturumSuresi,
    );
    const [oturum] = (await h.oturumlar()).filter((o) => o.kimlik === sonuc.oturum);
    expect(oturum?.onaylar.find((onay) => onay.tur === "pazarlama")).toBeUndefined();
  });

  it("ödemede hesap açılır: onaylar, oturum ve ödeme oturumu birlikte; kayıtlı e-posta hiçbir şey yazmaz", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const eposta = `yeni-${randomUUID().slice(0, 8)}@ornek.test`;
    const ac = () =>
      servis.odemeOturumuAc(
        h.vt,
        {
          kim: {
            tur: "misafir",
            eposta,
            hesap: { ac: true, sifre: "uzun-bir-sifre-123", uyelikOnayi: true },
          },
          bilgiler: bilgiler({ pazarlamaIzni: true }),
          kalemler: [{ birim: a, adet: 1 }],
        },
        oturumSuresi,
      );
    const sonuc = await ac();
    expect(sonuc.anahtarlar).toBeDefined();
    const [hesap] = await h.vt
      .select({ kimlik: musteriler.kimlik })
      .from(musteriler)
      .where(eq(musteriler.eposta, eposta));
    const [oturum] = await h.oturumlar();
    expect(oturum?.musteri_kimligi).toBe(hesap?.kimlik);
    const onaylar = await h.vt
      .select({
        tur: musteriOnaylari.tur,
        verildi: musteriOnaylari.verildi,
        kaynak: musteriOnaylari.kaynak,
        oturum: musteriOnaylari.odeme_oturumu,
      })
      .from(musteriOnaylari)
      .where(eq(musteriOnaylari.musteri_kimligi, hesap?.kimlik ?? ""));
    // Ödemede açılan hesabın onaylarının yeri ödeme, ödeme oturumuna bağlı (kart 0371).
    const yer = { kaynak: "odeme", oturum: sonuc.oturum };
    expect(onaylar.toSorted((x, y) => x.tur.localeCompare(y.tur))).toEqual([
      { tur: "kvkk-aydinlatma", verildi: true, ...yer },
      { tur: "pazarlama", verildi: true, ...yer },
      { tur: "uyelik-sozlesmesi", verildi: true, ...yer },
    ]);
    // Aynı e-postayla ikinci kez hesap açılmaz; ne oturum ne ayırma kalır.
    expect((await hatasi(ac())).kod).toBe("cakisma");
    expect(await h.oturumlar()).toHaveLength(1);
    expect(await h.ayirmalar()).toHaveLength(1);
  });
});

describe("satışa açılış (kart 0373, karar 0223)", () => {
  const acilisli = (satisaAcilis: Site["ayarlar"]["satisaAcilis"]): Site => ({
    ...site,
    ayarlar: { ...site.ayarlar, satisaAcilis },
  });
  const girdi = (birim: string, eposta: string) => ({
    kim: misafir(eposta),
    bilgiler: bilgiler(),
    kalemler: [{ birim, adet: 1 }],
  });

  it("satışa açılmamış gerçek mağaza vitrinden oturum açmaz, hiçbir şey yazılmaz; açıkken ve zamanı gelince açar", async () => {
    const h = await hazirla();
    const birim = await h.urunAc();
    for (const satisaAcilis of [
      { durum: "kapali" },
      { durum: "zamanli", an: "2099-01-01T00:00:00+03:00" },
    ] as const) {
      expect(
        await hatasi(
          odemeServisi(acilisli(satisaAcilis)).odemeOturumuAc(
            h.vt,
            girdi(birim, "kapali@ornek.test"),
            oturumSuresi,
          ),
        ),
      ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "", kod: "satista-degil" }] });
    }
    expect(await h.oturumlar()).toEqual([]);
    expect(await h.ayirmalar()).toEqual([]);
    await odemeServisi(acilisli({ durum: "acik" })).odemeOturumuAc(
      h.vt,
      girdi(birim, "acik@ornek.test"),
      oturumSuresi,
    );
    await odemeServisi(acilisli({ durum: "zamanli", an: "2000-01-01T00:00:00Z" })).odemeOturumuAc(
      h.vt,
      girdi(birim, "zamanli@ornek.test"),
      oturumSuresi,
    );
    expect(await h.oturumlar()).toHaveLength(2);
  });

  it("satışa açılmamış mağazada panelden elle sipariş girilir", async () => {
    const h = await hazirla();
    const birim = await h.urunAc();
    const { numara } = await odemeServisi(acilisli({ durum: "kapali" })).elleSiparisVer(
      h.vt,
      randomUUID(),
      elleSiparisSemasi.parse({
        musteri: { tur: "misafir", eposta: "elle-kapali@ornek.test" },
        kalemler: [{ birim, adet: 1 }],
        bilgiler: {
          odemeYontemi: { yontem: "havale" },
          teslimat,
          fatura: { tur: "bireysel", adresAyni: true },
          metinlerIletildi: true,
        },
        musteriyeEposta: false,
      }),
    );
    const [satir] = await h.vt.select().from(siparisler).where(eq(siparisler.numara, numara));
    expect(satir?.numara).toBe(numara);
  });
});

describe("ön bilgilendirme ve mesafeli satış (kart 0369)", () => {
  const gorulenler = async (vt: Parameters<typeof yasalMetniOku>[0]) => ({
    "on-bilgilendirme": yasalMetinOzeti(
      (await yasalMetniOku(vt, site, "on-bilgilendirme"))?.html ?? "",
    ),
    "mesafeli-satis": yasalMetinOzeti(
      (await yasalMetniOku(vt, site, "mesafeli-satis"))?.html ?? "",
    ),
  });

  it("görülen metin kaydedilen kopyayla aynıdır; metin değişince yeni sipariş yeni sürümle, eski sipariş eski metinle", async () => {
    const h = await hazirla();
    const birim = await h.urunAc();
    const ilk = await servis.siparisVer(
      h.vt,
      {
        kim: misafir("ilk@ornek.test"),
        bilgiler: bilgiler(),
        kalemler: [{ birim, adet: 1 }],
        gorulenMetinler: await gorulenler(h.vt),
      },
      oturumSuresi,
    );
    const siparisi = async (numara: string) => {
      const [satir] = await h.vt.select().from(siparisler).where(eq(siparisler.numara, numara));
      if (satir === undefined) throw new Error("Sipariş yok.");
      return satir;
    };
    const eski = await yasalMetniOku(h.vt, site, "mesafeli-satis");
    const ilkSozlesmeler = await siparisinSozlesmeleri(
      h.vt,
      (await siparisi(ilk.siparis.numara)).onaylar,
    );
    expect(ilkSozlesmeler.map(({ metin, sira, beyan }) => ({ metin, sira, beyan }))).toEqual([
      { metin: "on-bilgilendirme", sira: 1, beyan: false },
      { metin: "mesafeli-satis", sira: 1, beyan: false },
    ]);
    expect(ilkSozlesmeler[1]?.html).toBe(eski?.html);

    // Mağaza sahibi mesafeli satış sözleşmesini değiştirir.
    await yasalMetniYayinla(h.vt, site, yonetici(), {
      kod: "mesafeli-satis",
      gorulen: eski?.surum.kimlik ?? "",
      sablon: "<h3>Yeni sözleşme</h3><p>Satıcı {saticiUnvani}.</p>",
    });
    const yeni = await yasalMetniOku(h.vt, site, "mesafeli-satis");
    expect(yeni?.surum.sira).toBe(2);
    const ikinci = await servis.siparisVer(
      h.vt,
      {
        kim: misafir("ikinci@ornek.test"),
        bilgiler: bilgiler(),
        kalemler: [{ birim, adet: 1 }],
        gorulenMetinler: await gorulenler(h.vt),
      },
      oturumSuresi,
    );
    const ikinciSozlesmeler = await siparisinSozlesmeleri(
      h.vt,
      (await siparisi(ikinci.siparis.numara)).onaylar,
    );
    expect(ikinciSozlesmeler[1]).toMatchObject({
      metin: "mesafeli-satis",
      sira: 2,
      html: yeni?.html,
    });
    expect(ikinciSozlesmeler[1]?.html).toContain("Yeni sözleşme");
    // Eski sipariş eski metni gösterir; mağaza bilgisi sonradan değişse de onay anındaki hâliyle.
    await h.ayarla({ iletisimEpostasi: "yeni-adres@ornek.test" });
    const yeniden = await siparisinSozlesmeleri(h.vt, (await siparisi(ilk.siparis.numara)).onaylar);
    expect(yeniden).toEqual(ilkSozlesmeler);
    expect(yeniden[1]?.html).not.toContain("Yeni sözleşme");
    // Panelin sürüm geçmişi her sürümle verilmiş siparişi sayar.
    const gecmis = await yasalSurumGecmisi(h.vt, site, "mesafeli-satis");
    expect(gecmis.map((s) => [s.sira, s.onaySayisi])).toEqual([
      [2, 1],
      [1, 1],
    ]);
  });

  it("görülen metin geçerli kopyadan farklıysa ya da eksikse onay durur, hiçbir şey yazılmaz", async () => {
    const h = await hazirla();
    const birim = await h.urunAc();
    const gorulen = await gorulenler(h.vt);
    const girdi = (gorulenMetinler: OdemeGirdisi["gorulenMetinler"]) => ({
      kim: misafir(),
      bilgiler: bilgiler(),
      kalemler: [{ birim, adet: 1 }],
      gorulenMetinler,
    });
    // Pencere açıldıktan sonra mağaza bilgisi değişti: metnin sürümü aynı, dolu hâli farklı.
    await h.ayarla({ iletisimTelefonu: "+90 312 000 00 01" });
    expect(await hatasi(servis.siparisVer(h.vt, girdi(gorulen), oturumSuresi))).toEqual({
      kod: "is-kurali",
      ayrinti: [
        { alan: "bilgiler.onBilgilendirmeOnayi", kod: "metin-degisti" },
        { alan: "bilgiler.mesafeliSatisOnayi", kod: "metin-degisti" },
      ],
    });
    // Yalnız biri gönderildi: öteki metin görülmedi sayılır.
    const guncel = await gorulenler(h.vt);
    expect(
      await hatasi(
        servis.siparisVer(
          h.vt,
          girdi({ "on-bilgilendirme": guncel["on-bilgilendirme"] }),
          oturumSuresi,
        ),
      ),
    ).toEqual({
      kod: "is-kurali",
      ayrinti: [{ alan: "bilgiler.mesafeliSatisOnayi", kod: "metin-degisti" }],
    });
    expect(await h.oturumlar()).toEqual([]);
    expect(await h.ayirmalar()).toEqual([]);
    expect(await h.vt.select().from(siparisler)).toEqual([]);
    // Güncel metinlerle geçer.
    await servis.siparisVer(h.vt, girdi(guncel), oturumSuresi);
    expect(await h.vt.select().from(siparisler)).toHaveLength(1);
  });

  it("elle siparişte yöneticinin beyanı geçerli sürümle ve kopyayla yazılır", async () => {
    const h = await hazirla();
    const birim = await h.urunAc();
    const yonetim = randomUUID();
    const { numara } = await servis.elleSiparisVer(
      h.vt,
      yonetim,
      elleSiparisSemasi.parse({
        musteri: { tur: "misafir", eposta: "elle@ornek.test" },
        kalemler: [{ birim, adet: 1 }],
        bilgiler: {
          odemeYontemi: { yontem: "havale" },
          teslimat,
          fatura: { tur: "bireysel", adresAyni: true },
          metinlerIletildi: true,
        },
        musteriyeEposta: false,
      }),
    );
    const [satir] = await h.vt.select().from(siparisler).where(eq(siparisler.numara, numara));
    const on = await yasalMetniOku(h.vt, site, "on-bilgilendirme");
    expect(satir?.onaylar[0]).toMatchObject({
      tur: "on-bilgilendirme",
      metinSurumu: on?.surum.kimlik,
      beyan: yonetim,
    });
    const sozlesmeler = await siparisinSozlesmeleri(h.vt, satir?.onaylar ?? []);
    expect(sozlesmeler.map((s) => [s.metin, s.beyan])).toEqual([
      ["on-bilgilendirme", true],
      ["mesafeli-satis", true],
    ]);
    expect(sozlesmeler[0]?.html).toBe(on?.html);
    // Yöneticinin beyanı müşterinin onayı sayılmaz: sürüm geçmişinin onay sayısına girmez.
    expect((await yasalSurumGecmisi(h.vt, site, "on-bilgilendirme"))[0]?.onaySayisi).toBe(0);
  });

  it("şablonu olmayan ülkede onay sablon-yok sürümüyle, kopyasız yazılır", async () => {
    const h = await hazirla();
    const birim = await h.urunAc();
    const sablonsuz: Site = {
      ...site,
      ayarlar: { ...site.ayarlar, satisUlkeleri: ["XX", ...site.ayarlar.satisUlkeleri] },
    };
    expect(await yasalMetniOku(h.vt, sablonsuz, "mesafeli-satis")).toBeNull();
    const sonuc = await odemeServisi(sablonsuz).odemeOturumuAc(
      h.vt,
      { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim, adet: 1 }], gorulenMetinler: {} },
      oturumSuresi,
    );
    const [oturum] = await h.oturumlar();
    expect(oturum?.kimlik).toBe(sonuc.oturum);
    expect(oturum?.onaylar.slice(0, 2)).toEqual([
      { tur: "on-bilgilendirme", verildi: true, metinSurumu: sablonYokSurumu },
      { tur: "mesafeli-satis", verildi: true, metinSurumu: sablonYokSurumu },
    ]);
  });
});

describe("adreslerime kaydet (kart 0237)", () => {
  const defter = (h: Awaited<ReturnType<typeof hazirla>>, musteri: string) =>
    h.vt
      .select({ baslik: musteriAdresleri.baslik, adres: musteriAdresleri.adres })
      .from(musteriAdresleri)
      .where(eq(musteriAdresleri.musteri_kimligi, musteri));

  it("işaretliyse teslimat adresi oturumla aynı işlemde deftere yazılır; işaretsizse yazılmaz", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const musteri = await h.musteriAc();
    await servis.odemeOturumuAc(
      h.vt,
      { kim: { tur: "uye", musteri }, bilgiler: bilgiler(), kalemler: [{ birim: a, adet: 1 }] },
      oturumSuresi,
    );
    expect(await defter(h, musteri)).toEqual([]);
    await servis.odemeOturumuAc(
      h.vt,
      {
        kim: { tur: "uye", musteri, adresiKaydet: { baslik: "Ev" } },
        bilgiler: bilgiler(),
        kalemler: [{ birim: a, adet: 1 }],
      },
      oturumSuresi,
    );
    expect(await defter(h, musteri)).toEqual([{ baslik: "Ev", adres: teslimat.adres.adres }]);
  });

  it("oturum açılamazsa (stok ayrılmış) adres de yazılmaz", async () => {
    const h = await hazirla();
    const son = await h.urunAc({ miktar: 1 });
    await servis.odemeOturumuAc(
      h.vt,
      { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim: son, adet: 1 }] },
      oturumSuresi,
    );
    const musteri = await h.musteriAc();
    expect(
      (
        await hatasi(
          servis.odemeOturumuAc(
            h.vt,
            {
              kim: { tur: "uye", musteri, adresiKaydet: { baslik: "Ev" } },
              bilgiler: bilgiler(),
              kalemler: [{ birim: son, adet: 1 }],
            },
            oturumSuresi,
          ),
        )
      ).kod,
    ).toBe("cakisma");
    expect(await defter(h, musteri)).toEqual([]);
  });
});

describe("stok ayırma", () => {
  const ac = (h: Awaited<ReturnType<typeof hazirla>>, birim: string, onceki?: string) =>
    servis.odemeOturumuAc(
      h.vt,
      { kim: misafir(), bilgiler: bilgiler(), kalemler: [{ birim, adet: 1 }], onceki },
      oturumSuresi,
    );

  it("son ürün ikinci ödemede ayrılmış olarak reddedilir; stok değişmez; takibi kapalı ürün ayrılmaz", async () => {
    const h = await hazirla();
    const son = await h.urunAc({ miktar: 1 });
    const takipsiz = await h.urunAc({ takip: false });
    await ac(h, son);
    expect(await hatasi(ac(h, son))).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "kalemler", kod: "stok-ayrildi", birim: son }],
    });
    expect(await h.oturumlar()).toHaveLength(1);
    const [stokSatiri] = await h.vt
      .select({ miktar: birimStoklari.miktar })
      .from(birimStoklari)
      .where(eq(birimStoklari.birim_kimligi, son));
    expect(stokSatiri?.miktar).toBe(1);
    await ac(h, takipsiz);
    await ac(h, takipsiz);
    expect((await h.ayirmalar()).filter((s) => s.birim_kimligi === takipsiz)).toEqual([]);
  });

  it("aynı anda altı ödemede son ürün bir kez ayrılır", async () => {
    const h = await hazirla();
    const son = await h.urunAc({ miktar: 1 });
    const sonuclar = await Promise.allSettled(Array.from({ length: 6 }, () => ac(h, son)));
    expect(sonuclar.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    expect(await h.ayirmalar()).toHaveLength(1);
  });

  it("açık duran ayırmanın arkasındaki ödeme stok satırının kilidinde bekler ve onun ayırmasını görür", async () => {
    const h = await hazirla();
    const son = await h.urunAc({ miktar: 1 });
    let ikinci: Promise<unknown> | undefined;
    await h.vt.transaction(async (islem) => {
      // Birinci ayırma kaydedilmeden durur: ikincinin sayımı onu kilitten sonra görmelidir.
      const [oturum] = await islem
        .insert(odemeOturumlari)
        .values({
          eposta: "bir@ornek.test",
          teslimat: bilgiler().teslimat,
          fatura: bilgiler().fatura,
          kalemler: [{ birim: son, adet: 1 }],
          toplam: 11_800,
          para_birimi: "XTS",
          onaylar: [],
          bitis_zamani: new Date(Date.now() + 15 * 60_000),
        })
        .returning({ kimlik: odemeOturumlari.kimlik });
      await stok.stokAyir(
        islem,
        oturum?.kimlik ?? "",
        [{ birim: son, adet: 1 }],
        new Date(Date.now() + 15 * 60_000),
      );
      ikinci = hatasi(ac(h, son));
      await kilitBekleyeniGor(h.vt);
    });
    expect(await ikinci).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "kalemler", kod: "stok-ayrildi", birim: son }],
    });
  });

  it("süresi dolan ayırma sayılmaz", async () => {
    const h = await hazirla();
    const son = await h.urunAc({ miktar: 1 });
    await ac(h, son);
    await h.vt.execute(
      sql`update stok_ayirmalari set bitis_zamani = now() - interval '1 millisecond'`,
    );
    await ac(h, son);
    expect(await h.oturumlar()).toHaveLength(2);
  });

  it("müşterinin bir önceki oturumu serbest kalır; başka üyenin oturumu kalmaz", async () => {
    const h = await hazirla();
    const son = await h.urunAc({ miktar: 1 });
    // Ürün Trendyol'a gönderilmiş: stok kancası her ayırma ve bırakmada iz bırakır (kart 0388).
    const [birim] = await h.vt.select().from(urunBirimleri).where(eq(urunBirimleri.kimlik, son));
    await h.vt.insert(trendyolUrunleri).values({
      urun_kimligi: birim?.urun_kimligi as string,
      durum: "satista",
      olusturuldu: true,
      kalemler: JSON.stringify([{ birim: son, barkod: "8690000000017", alindi: true }]),
    });
    const ilk = await ac(h, son);
    const izSayisi = async () => (await h.vt.select().from(trendyolStokFiyatDegisiklikleri)).length;
    const ilkIzler = await izSayisi();
    const ikinci = await ac(h, son, ilk.oturum);
    expect((await h.oturumlar()).map((o) => o.kimlik)).toEqual([ikinci.oturum]);
    // Önceki oturumun ayırması kancadan bırakıldı (bırakma ve yeni ayırma: iki iz; bağımsız kontrolün bulgusu).
    expect((await izSayisi()) - ilkIzler).toBe(2);
    // Üye olmadan onaylayıp sonra giriş yapan müşteri aynı sekmedeki oturumunu serbest bırakır (bağımsız kontrolün
    // bulgusu: kendi ayırması kendisine engel oluyordu). Başka üye üyenin oturumunu, üye olmayan üyeninkini silemez.
    const musteri = await h.musteriAc();
    const baska = await h.musteriAc();
    const uyeAc = (kim: string, onceki: string) =>
      servis.odemeOturumuAc(
        h.vt,
        {
          kim: { tur: "uye", musteri: kim },
          bilgiler: bilgiler(),
          kalemler: [{ birim: son, adet: 1 }],
          onceki,
        },
        oturumSuresi,
      );
    const uyeninki = await uyeAc(musteri, ikinci.oturum);
    expect((await h.oturumlar()).map((o) => o.kimlik)).toEqual([uyeninki.oturum]);
    expect((await hatasi(uyeAc(baska, uyeninki.oturum))).kod).toBe("cakisma");
    expect((await hatasi(ac(h, son, uyeninki.oturum))).kod).toBe("cakisma");
    await uyeAc(musteri, uyeninki.oturum);
    expect(await h.oturumlar()).toHaveLength(1);
  });

  it("temizlik süresi dolup saklama süresini geçen oturumu ayırmasıyla siler; süresi yeni dolanı silmez", async () => {
    const h = await hazirla();
    const a = await h.urunAc();
    const eski = await ac(h, a);
    const yeniDolan = await ac(h, a);
    const suren = await ac(h, a);
    await h.vt.execute(
      sql`update odeme_oturumlari set olusturma_zamani = now() - make_interval(hours => ${odemeOturumuSaklamaSaat + 2}), bitis_zamani = now() - make_interval(hours => ${odemeOturumuSaklamaSaat}, secs => 1) where kimlik = ${eski.oturum}`,
    );
    // Süresi bir saat önce doldu: saklama süresi içindedir, silinmez.
    await h.vt.execute(
      sql`update odeme_oturumlari set olusturma_zamani = now() - interval '2 hours', bitis_zamani = now() - interval '1 hour' where kimlik = ${yeniDolan.oturum}`,
    );
    expect(await eskiOdemeOturumlariniSil(h.vt)).toBe(1);
    expect((await h.oturumlar()).map((o) => o.kimlik).toSorted()).toEqual(
      [yeniDolan.oturum, suren.oturum].toSorted(),
    );
    expect((await h.ayirmalar()).map((s) => s.oturum_kimligi).toSorted()).toEqual(
      [yeniDolan.oturum, suren.oturum].toSorted(),
    );
  });
});
