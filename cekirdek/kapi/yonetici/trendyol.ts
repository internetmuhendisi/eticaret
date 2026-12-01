// Trendyol bağlantısı eklentisinin panel uçları (kart 0386, karar 0228, 0231; uç belgesi: cekirdek/kapi/uclar.md).
// Uçlar yalnız yönlendirir: kurallar eşleştirme servisindedir (cekirdek/eklentiler/trendyol-baglantisi/eslestirme.ts).
// Trendyol'a istek göndermezler (karar 0229): Trendyol'un verisi sitede saklıdır, yenileme ve özelliklerin alınması
// kuyruğa konur. Eklenti kapalıyken servis bulunamadı verir. Yalnız mağaza sahibi (kullanıcı kararı).
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { trendyolEslestirmeServisi } from "../../eklentiler/trendyol-baglantisi/eslestirme.ts";
import { ozellikAlmayiIste, tazelemeyiIste } from "../../eklentiler/trendyol-baglantisi/ilanlar.ts";
import { trendyolSiparisIslemleri } from "../../eklentiler/trendyol-baglantisi/siparis-islemleri.ts";
import { trendyolUrunServisi } from "../../eklentiler/trendyol-baglantisi/urunler.ts";
import { trendyolOzellikKaynaklari } from "../../kayitlar/eklentiler.ts";
import { siparisNumarasiSemasi } from "../../moduller/siparis/havale-bildirimi-semalari.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { ucTanimla } from "../uc.ts";
import { BilinenHata } from "../zarf.ts";

const trendyolKimligi = z.coerce.number().int().positive().max(2_147_483_647);
const aramaSemasi = z.string().max(100).default("");

export const trendyolKategoriAramaSemasi = z.strictObject({ ara: aramaSemasi });
export const trendyolKategoriEslestirmeSemasi = z.strictObject({
  kategori: kimlikSemasi,
  trendyolKategori: trendyolKimligi.nullable(),
});
export const trendyolOzellikVerisiSemasi = z.strictObject({ kategori: trendyolKimligi });
export const trendyolDegerAramaSemasi = z.strictObject({
  kategori: trendyolKimligi,
  ozellik: trendyolKimligi,
  ara: aramaSemasi,
});
export const trendyolOzellikEslestirmeSemasi = z.strictObject({
  kategori: trendyolKimligi,
  ozellikler: z
    .array(
      z.strictObject({
        ozellik: trendyolKimligi,
        kaynak: z.enum(trendyolOzellikKaynaklari),
        secenekAdi: z.string().max(100).optional(),
        ozellikKimligi: kimlikSemasi.optional(),
        sabitDeger: trendyolKimligi.optional(),
        sabitMetin: z.string().max(200).optional(),
      }),
    )
    .max(300),
  degerler: z
    .array(
      z.strictObject({
        ozellik: trendyolKimligi,
        magazaDegeri: z.string().trim().min(1).max(200),
        trendyolDeger: trendyolKimligi,
      }),
    )
    .max(2000),
});
export const trendyolMarkaAramaSemasi = z.strictObject({ ara: aramaSemasi });
export const trendyolMarkaEslestirmeSemasi = z.strictObject({
  marka: kimlikSemasi,
  trendyolMarka: trendyolKimligi.nullable(),
});
export const trendyolYenilemeSemasi = z.strictObject({ ne: z.enum(["kategoriler", "markalar"]) });
// Sayılar yazı olarak gelir (panelin alanı); servis okur ve alanın koduyla reddeder (kart 0387). Verilmeyen ayar
// değişmez.
export const trendyolAyarlariSemasi = z.strictObject({
  varsayilanMarka: trendyolKimligi.nullable(),
  gizliStok: z.string().max(20).optional(),
  fiyatFarki: z.string().max(20).optional(),
  yeniUrunler: z.boolean().optional(),
});

const servis = () => trendyolEslestirmeServisi(calisanSite());

// GET /kapi/yonetici/trendyol-kategorileri?ara=: en alt Trendyol kategorileri, yolunda arayarak.
export const trendyolKategoriAramaUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolKategoriAramaSemasi,
  izin: "trendyol.gor",
  sinir: "genel",
  isle: async ({ ara }) => ({ kategoriler: await servis().kategoriAra(siteninVeritabani(), ara) }),
});

// POST /kapi/yonetici/trendyol-kategori-eslestir: mağaza kategorisini bağlar ya da bağı kaldırır; özellikleri henüz
// alınmamış kategori için almayı kuyruğa koyar.
export const trendyolKategoriEslestirUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolKategoriEslestirmeSemasi,
  izin: "trendyol.eslestir",
  sinir: "genel",
  isle: async (girdi, _istek, _yanit, { hesapKimligi }) => {
    const vt = siteninVeritabani();
    const { ozellikAlinacak } = await servis().kategoriEslestir(
      vt,
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
    );
    if (ozellikAlinacak !== null) await ozellikAlmayiIste(vt, ozellikAlinacak);
    return { ozellikAlinacak: ozellikAlinacak !== null };
  },
});

// GET /kapi/yonetici/trendyol-ozellikleri?kategori=: Trendyol kategorisinin özellik eşleştirmesinin verisi.
export const trendyolOzellikVerisiUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolOzellikVerisiSemasi,
  izin: "trendyol.gor",
  sinir: "genel",
  isle: async ({ kategori }) => servis().ozellikVerisi(siteninVeritabani(), kategori),
});

// GET /kapi/yonetici/trendyol-ozellik-degerleri?kategori=&ozellik=&ara=: özelliğin Trendyol değerleri.
export const trendyolDegerAramaUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolDegerAramaSemasi,
  izin: "trendyol.gor",
  sinir: "genel",
  isle: async ({ kategori, ozellik, ara }) => ({
    degerler: await servis().degerAra(siteninVeritabani(), kategori, ozellik, ara),
  }),
});

// POST /kapi/yonetici/trendyol-ozellik-eslestir: kategorinin özellik ve değer eşleştirmesini baştan yazar.
export const trendyolOzellikEslestirUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolOzellikEslestirmeSemasi,
  izin: "trendyol.eslestir",
  sinir: "genel",
  isle: async (girdi, _istek, _yanit, { hesapKimligi }) => {
    await servis().ozellikleriEslestir(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
    );
    return {};
  },
});

// GET /kapi/yonetici/trendyol-markalari?ara=: Trendyol markaları, adında arayarak (tam eşleşen önce).
export const trendyolMarkaAramaUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolMarkaAramaSemasi,
  izin: "trendyol.gor",
  sinir: "genel",
  isle: async ({ ara }) => ({ markalar: await servis().markaAra(siteninVeritabani(), ara) }),
});

// POST /kapi/yonetici/trendyol-marka-eslestir: mağazanın markasını bağlar ya da bağı kaldırır.
export const trendyolMarkaEslestirUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolMarkaEslestirmeSemasi,
  izin: "trendyol.eslestir",
  sinir: "genel",
  isle: async (girdi, _istek, _yanit, { hesapKimligi }) => {
    await servis().markaEslestir(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
    );
    return {};
  },
});

// POST /kapi/yonetici/trendyol-yenile: Trendyol'un kategorilerinin ya da markalarının yenilenmesini kuyruğa koyar.
export const trendyolYenilemeUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolYenilemeSemasi,
  izin: "trendyol.eslestir",
  sinir: "genel",
  isle: async ({ ne }) => {
    if (!servis().acikMi()) throw new BilinenHata("bulunamadi");
    await tazelemeyiIste(siteninVeritabani(), ne);
    return {};
  },
});

// POST /kapi/yonetici/trendyol-ayarlari: Trendyol ayarları (kart 0386, 0387): markası olmayan ürünlerin Trendyol
// markası (null boşaltır), gösterilmeyecek son ürün sayısı, fiyat farkı, yeni ürünlerin kendiliğinden gönderilmesi.
export const trendyolAyarlariUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolAyarlariSemasi,
  izin: "trendyol.eslestir",
  sinir: "genel",
  isle: async (girdi, _istek, _yanit, { hesapKimligi }) => {
    await servis().ayarlariKaydet(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
    );
    return {};
  },
});

// --- Ürünler (kart 0387, karar 0232) ---
// Gönderim ve satıştan kaldırma Trendyol'a istek göndermez: satıra bekleyen işlem yazılır, eşitleme işi kuyruğa girer
// (urunler.ts). Toplu işlem kuralı: en çok bir sayfa, her ürün kendi işleminde, sonuç TopluSonuc.
const urunListesi = z.array(kimlikSemasi).min(1).max(100);
export const trendyolUrunleriSemasi = z.strictObject({ urunler: urunListesi });
export const trendyolUrunKategorisiSemasi = z.strictObject({
  urun: kimlikSemasi,
  trendyolKategori: trendyolKimligi.nullable(),
});

const urunServisi = () => {
  const s = trendyolUrunServisi(calisanSite());
  if (!s.acikMi()) throw new BilinenHata("bulunamadi");
  return s;
};

// POST /kapi/yonetici/trendyol-gonderim-onizlemesi: seçilen ürünlerden hangilerinin gönderileceği, hangilerinin
// neden gönderilemeyeceği (eksiklerin yazısıyla), hangilerinin sonucunun beklendiği. Hiçbir şey yazmaz.
export const trendyolGonderimOnizlemesiUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolUrunleriSemasi,
  izin: "trendyol.gonder",
  sinir: "genel",
  isle: async ({ urunler }) => {
    const onizleme = await urunServisi().onizle(siteninVeritabani(), urunler);
    const eksikYazisi = trendyolEslestirmeServisi(calisanSite()).eksikYazisi;
    return {
      ...onizleme,
      gonderilemez: onizleme.gonderilemez.map((u) => ({
        kimlik: u.kimlik,
        ad: u.ad,
        nedenler: u.eksikler.map(eksikYazisi),
      })),
    };
  },
});

// POST /kapi/yonetici/trendyol-urun-gonder: ürünleri gönderir (eksiği olan "gonderilemez", sonucu beklenen
// "bekliyor" ile işlenmez).
export const trendyolUrunGonderUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolUrunleriSemasi,
  izin: "trendyol.gonder",
  sinir: "genel",
  isle: async ({ urunler }, _istek, _yanit, { hesapKimligi }) =>
    urunServisi().gonder(siteninVeritabani(), { tur: "yonetici", kimlik: hesapKimligi }, urunler),
});

// POST /kapi/yonetici/trendyol-satistan-kaldir: Trendyol'un aldığı ürünleri satıştan kaldırır.
export const trendyolSatistanKaldirUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolUrunleriSemasi,
  izin: "trendyol.gonder",
  sinir: "genel",
  isle: async ({ urunler }, _istek, _yanit, { hesapKimligi }) =>
    urunServisi().kaldir(siteninVeritabani(), { tur: "yonetici", kimlik: hesapKimligi }, urunler),
});

// POST /kapi/yonetici/trendyol-urun-kategorisi: ürüne özel Trendyol kategorisi (null kaldırır, kategorisinin
// eşleştirmesine döner); özellikleri alınmamış kategori için almayı kuyruğa koyar.
export const trendyolUrunKategorisiUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolUrunKategorisiSemasi,
  izin: "trendyol.gonder",
  sinir: "genel",
  isle: async (girdi, _istek, _yanit, { hesapKimligi }) => {
    const vt = siteninVeritabani();
    const { ozellikAlinacak } = await servis().urunKategorisiSec(
      vt,
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
    );
    if (ozellikAlinacak !== null) await ozellikAlmayiIste(vt, ozellikAlinacak);
    return { ozellikAlinacak: ozellikAlinacak !== null };
  },
});

// --- Trendyol siparişinin işleri (kart 0390, karar 0235) ---
// Sipariş ayrıntısının Trendyol kartındaki düğmeler. Sipariş çekirdekte hemen değişir, Trendyol'a bildirim kuyruğa
// girer (Trendyol'a istek gitmez). Trendyol siparişi değilse ya da eklenti kapalıysa bulunamadı. İzinler siparişin
// panel işlemlerininkidir: hazırlama ve stok siparis.yonet, iptal siparis.iade (görevli de hazırlar).
export const trendyolSiparisSemasi = z.strictObject({ numara: siparisNumarasiSemasi });
const siparisIslemleri = () => trendyolSiparisIslemleri(calisanSite());

// POST /kapi/yonetici/trendyol-siparis-hazirla: hazırlamaya alır, Trendyol'a Picking bildirilir.
export const trendyolSiparisHazirlaUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolSiparisSemasi,
  izin: "siparis.yonet",
  sinir: "genel",
  isle: async ({ numara }, _istek, _yanit, { hesapKimligi }) => {
    await siparisIslemleri().hazirla(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      numara,
    );
    return { numara };
  },
});

// POST /kapi/yonetici/trendyol-tedarik-edilemedi: siparişi iptal eder, Trendyol'a tedarik edilemedi bildirilir.
export const trendyolTedarikEdilemediUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolSiparisSemasi,
  izin: "siparis.iade",
  sinir: "genel",
  isle: async ({ numara }, _istek, _yanit, { hesapKimligi }) => {
    await siparisIslemleri().tedarikEdilemedi(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      numara,
    );
    return { numara };
  },
});

// POST /kapi/yonetici/trendyol-stok-tamamla: stoğu yetmemiş siparişin kalemleri stoktan düşer, hazırlamaya alınır.
export const trendyolStokTamamlaUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolSiparisSemasi,
  izin: "siparis.yonet",
  sinir: "genel",
  isle: async ({ numara }, _istek, _yanit, { hesapKimligi }) => {
    await siparisIslemleri().stokuTamamla(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      numara,
    );
    return { numara };
  },
});
