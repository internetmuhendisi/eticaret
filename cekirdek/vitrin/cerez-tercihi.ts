// Ziyaretçinin çerez seçimi (kart 0370, karar 0215, karar 0219): zorunlu çerezde (cerezTercihi) durur. Sunucu
// sayfayı çizerken okur (bant gerekli mi), tarayıcı seçimden sonra yazar. Değer çerez politikasının sürümünü taşır:
// politika yeni sürümle değişince seçim geçersizdir, bant yeniden sorar. Saf dosyadır: sunucu ve tarayıcı kullanır.
import { cerezTercihi } from "../kayitlar/cerez-tercihi";
import type { SecimliCerezGrubu } from "../kayitlar/cerezler";

export type CerezSecimi = Record<SecimliCerezGrubu, boolean>;

// Çerezin değeri bu politika sürümü için geçerli bir seçimse seçim, değilse null.
export const cerezSeciminiOku = (
  deger: string | undefined,
  politikaSurumu: number,
): CerezSecimi | null => {
  const eslesme = /^(\d+)\.(\d+)\.([01])([01])$/.exec(deger ?? "");
  if (eslesme === null) return null;
  const [, bicim, surum, olcum, pazarlama] = eslesme;
  if (Number(bicim) !== cerezTercihi.bicim || Number(surum) !== politikaSurumu) return null;
  return { olcum: olcum === "1", pazarlama: pazarlama === "1" };
};

export const cerezSecimiYazisi = (secim: CerezSecimi, politikaSurumu: number): string =>
  `${cerezTercihi.bicim}.${politikaSurumu}.${secim.olcum ? 1 : 0}${secim.pazarlama ? 1 : 0}`;

// Tarayıcıda seçimi yazar: bütün yollara, 12 ay, şifreli bağlantıda Secure.
export const cerezSeciminiYaz = (secim: CerezSecimi, politikaSurumu: number): void => {
  const guvenli = window.location.protocol === "https:" ? "; Secure" : "";
  // biome-ignore lint/suspicious/noDocumentCookie: zorunlu tercih çerezi; Cookie Store API her tarayıcıda yok.
  document.cookie = `${cerezTercihi.ad}=${cerezSecimiYazisi(secim, politikaSurumu)}; Path=${cerezTercihi.yol}; Max-Age=${cerezTercihi.saniye}; SameSite=Lax${guvenli}`;
};
