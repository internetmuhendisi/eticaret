// Trendyol bağlantısı eklentisinin panel uçları (kart 0386, karar 0228, 0231; uç belgesi: cekirdek/kapi/uclar.md).
// Uçlar yalnız yönlendirir: kurallar eşleştirme servisindedir (cekirdek/eklentiler/trendyol-baglantisi/eslestirme.ts).
// Trendyol'a istek göndermezler (karar 0229): Trendyol'un verisi sitede saklıdır, yenileme ve özelliklerin alınması
// kuyruğa konur. Eklenti kapalıyken servis bulunamadı verir. Yalnız mağaza sahibi (kullanıcı kararı).
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { trendyolEslestirmeServisi } from "../../eklentiler/trendyol-baglantisi/eslestirme.ts";
import { ozellikAlmayiIste, tazelemeyiIste } from "../../eklentiler/trendyol-baglantisi/ilanlar.ts";
import { trendyolOzellikKaynaklari } from "../../kayitlar/eklentiler.ts";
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
export const trendyolAyarlariSemasi = z.strictObject({
  varsayilanMarka: trendyolKimligi.nullable(),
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

// POST /kapi/yonetici/trendyol-ayarlari: markası olmayan ürünlerin Trendyol markası (null boşaltır).
export const trendyolAyarlariUcu = ucTanimla({
  giris: "yonetici",
  sema: trendyolAyarlariSemasi,
  izin: "trendyol.eslestir",
  sinir: "genel",
  isle: async ({ varsayilanMarka }, _istek, _yanit, { hesapKimligi }) => {
    await servis().varsayilanMarkaKaydet(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      varsayilanMarka,
    );
    return {};
  },
});
