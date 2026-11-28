// Değişiklik kaydının tek yazma yolu (kart 0029, karar 0045, .claude/rules/yetki.md). Yalnız bir veritabanı
// işlemi içinde çağrılır: değişiklik geri alınırsa kaydı da geri alınır, biri olup öteki olmaz.
//
// Değerler maskelenmez: günlüğün maskesi "kararsızsa gizle" der, kimlikleri ve sayıları bozar, kayıt da
// sonradan düzeltilemez. Bunun yerine yasak alan ya da değer işi durdurur: yanlış yazılan kod testte
// kırmızı olur, kayda hiçbir şey girmez.

import { type SQL, sql } from "drizzle-orm";
import type {
  DegisikligiYapan,
  DegisiklikIslemi,
  DegisiklikKayitTuru,
} from "../../kayitlar/degisiklik-islemleri.ts";
import { demoIceAktarmaYazariAdi } from "../../kayitlar/demo.ts";
import type { VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kayitAlaniYasakMi, kayitDegeriYasakMi } from "./deger.ts";
import { degisiklikKayitlari } from "./model.ts";

const degeriDenetle = (deger: unknown, yol: string): void => {
  if (typeof deger === "string") {
    if (kayitDegeriYasakMi(deger)) {
      throw new Error(`Değişiklik kaydına gizli ya da kişisel değer yazılamaz: ${yol}`);
    }
    return;
  }
  if (deger === null || typeof deger === "number" || typeof deger === "boolean") return;
  if (Array.isArray(deger)) {
    deger.forEach((oge, sira) => {
      degeriDenetle(oge, `${yol}[${sira}]`);
    });
    return;
  }
  if (typeof deger !== "object" || Object.getPrototypeOf(deger) !== Object.prototype) {
    throw new Error(`Değişiklik kaydına yalnız düz değer yazılır: ${yol}`);
  }
  for (const [alan, alt] of Object.entries(deger)) {
    if (kayitAlaniYasakMi(alan)) {
      throw new Error(`Değişiklik kaydına gizli ya da kişisel alan yazılamaz: ${yol}.${alan}`);
    }
    degeriDenetle(alt, `${yol}.${alan}`);
  }
};

// Örnek işaretinin kalkması (kart 0347, karar 0204): bir yönetici demodan aktarılmış bir kaydı değiştirince kayıt mağazanın
// olur, geçişte ve geri dönüşte kaldırılmaz. Bütün değişiklikler buradan geçtiği için yeni bir düzenleme yolu da
// kendiliğinden kapsanır. Kayıt türünden işaretin durduğu satıra: ürünün parçaları ürünü, menünün öğesi menüyü,
// özelliğin seçeneği özelliği sahiplenir. Sistem işlemleri (içe aktarmanın kendisi, başlangıç kurulumu) işareti bırakır.
const sahiplenilen: Partial<Record<DegisiklikKayitTuru, (k: string) => SQL>> = {
  urun: (k) => sql`update urunler set ice_aktarma_kimligi = null where kimlik = ${k}`,
  "urun-birimi": (k) =>
    urunuSahiplen(sql`select urun_kimligi from urun_birimleri where kimlik = ${k}`),
  fiyat: (k) => urunuSahiplen(sql`select urun_kimligi from urun_birimleri where kimlik = ${k}`),
  stok: (k) => urunuSahiplen(sql`select urun_kimligi from urun_birimleri where kimlik = ${k}`),
  "urun-secenegi": (k) =>
    urunuSahiplen(sql`select urun_kimligi from urun_secenekleri where kimlik = ${k}`),
  "urun-secenek-degeri": (k) =>
    urunuSahiplen(
      sql`select s.urun_kimligi from urun_secenek_degerleri d join urun_secenekleri s on s.kimlik = d.secenek_kimligi where d.kimlik = ${k}`,
    ),
  "urun-galeri-ogesi": (k) =>
    urunuSahiplen(sql`select urun_kimligi from urun_galerisi where kimlik = ${k}`),
  kategori: (k) => sql`update kategoriler set ice_aktarma_kimligi = null where kimlik = ${k}`,
  marka: (k) => sql`update markalar set ice_aktarma_kimligi = null where kimlik = ${k}`,
  etiket: (k) => sql`update etiketler set ice_aktarma_kimligi = null where kimlik = ${k}`,
  ozellik: (k) => sql`update ozellikler set ice_aktarma_kimligi = null where kimlik = ${k}`,
  "ozellik-secenegi": (k) =>
    sql`update ozellikler set ice_aktarma_kimligi = null where kimlik = (select ozellik_kimligi from ozellik_secenekleri where kimlik = ${k})`,
  "blog-yazisi": (k) =>
    sql`update blog_yazilari set ice_aktarma_kimligi = null where kimlik = ${k}`,
  "blog-kategorisi": (k) =>
    sql`update blog_kategorileri set ice_aktarma_kimligi = null where kimlik = ${k}`,
  "sabit-sayfa": (k) =>
    sql`update sabit_sayfalar set ice_aktarma_kimligi = null where kimlik = ${k}`,
  kupon: (k) => sql`update kuponlar set ice_aktarma_kimligi = null where kimlik = ${k}`,
  menu: (k) => sql`update menuler set ice_aktarma_kimligi = null where kimlik = ${k}`,
  "menu-ogesi": (k) =>
    sql`update menuler set ice_aktarma_kimligi = null where kimlik = (select menu_kimligi from menu_ogeleri where kimlik = ${k})`,
};
const urunuSahiplen = (urun: SQL) =>
  sql`update urunler set ice_aktarma_kimligi = null where kimlik = (${urun})`;

export const degisikligiKaydet = async (
  islem: VeritabaniIslemi,
  girdi: {
    kim: DegisikligiYapan;
    islem: DegisiklikIslemi;
    kayit: { tur: DegisiklikKayitTuru; kimlik: string };
    eski: Record<string, unknown> | null;
    yeni: Record<string, unknown> | null;
    // Mağaza sahibinin başka bir işinin yan etkisi (fiyat girişinin çevirmesi, silinen kategorinin altlarının üste
    // çıkması, bütün listenin sıralanması): kaydı yine yazılır, demo örneğinin işaretine dokunmaz (kart 0347, karar
    // 0208). Yalnız kaydın kendisini düzenleyen işlem örneği sahiplenir.
    yanEtki?: true;
  },
): Promise<{ kimlik: string | null }> => {
  const { kim, kayit, eski, yeni } = girdi;
  degeriDenetle(eski, "eski");
  degeriDenetle(yeni, "yeni");
  // Demo içe aktarmanın tek tek yazımları kayda girmez; özet satırı içe aktarmanın kendisi yazar (karar 0208).
  if (kim.tur === "sistem" && kim.ad === demoIceAktarmaYazariAdi) return { kimlik: null };
  // Kaydın kimliği olayın kalıcı kaydıdır (kart 0268): e-posta onu olay anahtarı yapar.
  const [satir] = await islem
    .insert(degisiklikKayitlari)
    .values({
      kim_turu: kim.tur,
      kim_kimligi: kim.tur === "sistem" ? null : kim.kimlik,
      kim_adi: kim.tur === "sistem" ? kim.ad : null,
      islem: girdi.islem,
      kayit_turu: kayit.tur,
      kayit_kimligi: kayit.kimlik,
      eski_deger: eski,
      yeni_deger: yeni,
    })
    .returning({ kimlik: degisiklikKayitlari.kimlik });
  if (satir === undefined) throw new Error("Değişiklik kaydı yazılamadı.");
  const sahiplen =
    kim.tur === "yonetici" && girdi.yanEtki !== true ? sahiplenilen[kayit.tur] : undefined;
  if (sahiplen !== undefined) await islem.execute(sql`${sahiplen(kayit.kimlik)}`);
  return satir;
};
