// Sunucudaki sitenin yöneticisini açan ve kapatan geçici kutu (kart 0048, karar 0054). Yayındaki görüntünün
// parçasını sitenin kutu kullanıcısıyla, sitenin ağında, salt okunur ve yetkisiz çalıştırır. Günlük kapalıdır:
// şifre Docker'ın kutu günlüğüne de yazılmaz, yalnız çağıranın ekranına gelir.
import { kutudakiDemoKlasoru } from "../cekirdek/kayitlar/demo-paketi.ts";
import { gizliBilgiler } from "../cekirdek/kayitlar/gizli-bilgiler.ts";
import { epostaSemasi } from "../cekirdek/moduller/oturum/semalar.ts";
import { gizliKlasor, kutuKullanicisi, type Ortam } from "./gizli-bilgi.mts";
import { kodAdiGecerli } from "./on-kapi.mts";
import { siteAgi } from "./sunucu-veritabani.mts";

// E-posta kabuğa gider: bu karakterler dışındaki adres reddedilir, tırnak ve komut karakteri geçemez.
const kabukEpostasi = (eposta: string): string => {
  const temiz = epostaSemasi.parse(eposta);
  if (!/^[a-z0-9._+@-]+$/.test(temiz)) throw new Error("E-postada desteklenmeyen karakter var.");
  return temiz;
};

// Girdi kabuğa gitmeden denetlenir. eposta verilmezse işlem e-posta istemez (sahip-sayisi).
export const yoneticiBetigi = (
  islem: "ac" | "kapat" | "sahip-sayisi" | "iki-asama-sifirla",
  ortam: Ortam,
  kodAdi: string,
  siteNumarasi: number,
  etiket: string,
  eposta?: string,
): string => {
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  const adres = eposta === undefined ? "" : ` ${kabukEpostasi(eposta)}`;
  const kullanici = kutuKullanicisi(ortam, siteNumarasi);
  const dosya = `${gizliKlasor(ortam, kodAdi)}/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  const ic = `/run/secrets/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  return `set -eu
docker run --rm --log-driver none --network ${siteAgi(ortam, kodAdi)} --user ${kullanici}:${kullanici} --read-only --cap-drop ALL --security-opt no-new-privileges:true -v ${dosya}:${ic}:ro -e VERITABANI_ADRESI_DOSYASI=${ic} ${etiket} node yonetici/yonetici.mjs ${kodAdi} ${islem}${adres}
`;
};

// Kutunun çıktısından şifreyi alır. Başka bir şey bulunursa çıktı kimseye gösterilmez.
export const sifreyiOku = (cikti: string): string | null =>
  /^sifre (\S+)$/m.exec(cikti)?.[1] ?? null;

export const sahipSayisiniOku = (cikti: string): number | null => {
  const sayi = /^sahip (\d+)$/m.exec(cikti)?.[1];
  return sayi === undefined ? null : Number(sayi);
};

// Sitenin klasörünü isteyen işlemler (kart 0350, karar 0212): mağaza sahibinin daveti ve demo içe aktarma. Yayının
// site klasörü ve demo paketleri salt okunur, site kutusundaki yerlerine bağlanır (yayin.mts, yayinKutusuTanimi).
export type SiteliIslem =
  | { islem: "sahip-davet"; gonderen: string; eposta: string; ad: string }
  | { islem: "demo-iste"; isteyen: string; demo: string; ornekVeri: boolean; temaDegissin: boolean }
  | { islem: "demo-durum"; kimlik: string }
  | { islem: "acilis-durumu" }
  // Kart 0403: güncellemeden sonra mağaza sahibine sürüm bildirimi; eski sürüm biçimle denetlenir.
  | { islem: "surum-bildirimi"; eski: string };

const kimlikKalibi = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// İşlemin kabuğa giden argümanları; her biri kabuğa gitmeden denetlenir. Ad base64url gider (boşluk, tırnak taşır).
export const siteliIslemArgumanlari = (girdi: SiteliIslem): string => {
  if (girdi.islem === "sahip-davet") {
    const ad = Buffer.from(girdi.ad, "utf8").toString("base64url");
    return `sahip-davet ${kabukEpostasi(girdi.gonderen)} ${kabukEpostasi(girdi.eposta)} ${ad}`;
  }
  if (girdi.islem === "demo-iste") {
    if (!kodAdiGecerli(girdi.demo)) throw new Error(`Geçersiz demo kodu: ${girdi.demo}`);
    return `demo-iste ${kabukEpostasi(girdi.isteyen)} ${girdi.demo} ${girdi.ornekVeri ? "ornekli" : "orneksiz"}${girdi.temaDegissin ? " tema" : ""}`;
  }
  if (girdi.islem === "acilis-durumu") return "acilis-durumu";
  if (girdi.islem === "surum-bildirimi") {
    if (!/^\d+\.\d+\.\d+$/.test(girdi.eski)) throw new Error(`Geçersiz sürüm: ${girdi.eski}`);
    return `surum-bildirimi ${girdi.eski}`;
  }
  if (!kimlikKalibi.test(girdi.kimlik)) throw new Error("Geçersiz içe aktarma kimliği.");
  return `demo-durum ${girdi.kimlik}`;
};

export const siteliYoneticiBetigi = (
  girdi: SiteliIslem,
  ortam: Ortam,
  kodAdi: string,
  siteNumarasi: number,
  etiket: string,
  // Yayının klasörü (yayin.mts yayinKlasoru/<no>): site/ ve demolar/ onun altındadır.
  yayinKlasoru: string,
): string => {
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  if (!/^\/[A-Za-z0-9/_.-]+$/.test(yayinKlasoru)) throw new Error("Geçersiz yayın klasörü.");
  const argumanlar = siteliIslemArgumanlari(girdi);
  const kullanici = kutuKullanicisi(ortam, siteNumarasi);
  const dosya = `${gizliKlasor(ortam, kodAdi)}/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  const ic = `/run/secrets/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  return `set -eu
docker run --rm --log-driver none --network ${siteAgi(ortam, kodAdi)} --user ${kullanici}:${kullanici} --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true -v ${dosya}:${ic}:ro -v ${yayinKlasoru}/site:/siteler/${kodAdi}:ro -v ${yayinKlasoru}/demolar:${kutudakiDemoKlasoru}:ro -e VERITABANI_ADRESI_DOSYASI=${ic} -e SITE_KLASORU=/siteler/${kodAdi} ${etiket} node yonetici/yonetici.mjs ${kodAdi} ${argumanlar}
`;
};

// Açılış kontrolünün sitedeki ölçümü (kart 0374): tek satır JSON. Biçimi bozuksa null.
export const acilisOlcumunuOku = (cikti: string): unknown => {
  const satir = /^acilis (\{.*\})$/m.exec(cikti)?.[1];
  if (satir === undefined) return null;
  try {
    return JSON.parse(satir) as unknown;
  } catch {
    return null;
  }
};

export const davetBaglantisiniOku = (cikti: string): string | null =>
  /^baglanti (https:\/\/\S+)$/m.exec(cikti)?.[1] ?? null;
export const iceAktarmaKimliginiOku = (cikti: string): string | null =>
  /^ice-aktarma (\S+)$/m.exec(cikti)?.[1] ?? null;
export const demoDurumunuOku = (cikti: string): { durum: string; hata?: string } | null => {
  const eslesme = /^demo (\S+)(?: (\S+))?$/m.exec(cikti);
  if (!eslesme?.[1]) return null;
  return eslesme[2] ? { durum: eslesme[1], hata: eslesme[2] } : { durum: eslesme[1] };
};

// Kart 0403: sürüm bildiriminin sonucu (cekirdek/moduller/yonetici-bildirimi/surum.ts, SurumBildirimiSonucu).
export const surumBildirimiSonucunuOku = (cikti: string): string | null =>
  /^surum (yazildi|zaten-yazildi|alici-yok|gorunur-degil|surum-eski-degil)$/m.exec(cikti)?.[1] ??
  null;
