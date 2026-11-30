// Yasal metnin bilgi işaretleri (kart 0063, 0368; karar 0216, 0217). Metin saklanırken bilgiler {bilgi}, boşsa
// görünmeyen parça {?bilgi}...{/} ile yazılır. Paneldeki düzenleyici aynı metni kesik çerçeveli kutularla gösterir:
// bilgi <span data-bilgi="..."> öğesi, koşullu parça <span data-kosul="..."> işaretidir. İki yön de buradadır;
// tarayıcı da kullanır, bu yüzden yalnız kayıt dosyasını içe aktarır.
import { type YasalBilgi, yasalBilgiler } from "../../kayitlar/yasal-metinler.ts";

export const yasalBilgiMi = (ad: string): ad is YasalBilgi => Object.hasOwn(yasalBilgiler, ad);

const kacir = (metin: string) =>
  metin
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// Saklanan metinden düzenleyicinin HTML'ine. Bilginin kutusunda adı yazar (etiket).
export const isaretlerdenDuzenleyiciye = (
  html: string,
  etiket: (bilgi: YasalBilgi) => string,
): string =>
  html
    .replace(/\{\?([a-zA-Z]+)\}/g, (_, ad: string) => `<span data-kosul="${ad}">`)
    .replaceAll("{/}", "</span>")
    .replace(/\{([a-zA-Z]+)\}/g, (butun: string, ad: string) =>
      yasalBilgiMi(ad) ? `<span data-bilgi="${ad}">${kacir(etiket(ad))}</span>` : butun,
    );

// Düzenleyicinin HTML'inden saklanan metne. Bilginin kutusu içinde başka öğe yoktur (tek parça); öteki span
// yalnız koşullu parçadır. Başka bir span kalırsa kapanışı {/} olur ve metnin denetimi reddeder.
export const duzenleyicidenIsaretlere = (html: string): string =>
  html
    .replace(
      /<span\b[^>]*\bdata-bilgi="([a-zA-Z]+)"[^>]*>[^<]*<\/span>/g,
      (_, ad: string) => `{${ad}}`,
    )
    .replace(/<span\b[^>]*\bdata-kosul="([a-zA-Z]+)"[^>]*>/g, (_, ad: string) => `{?${ad}}`)
    .replace(/<span\b[^>]*>/g, "{?}")
    .replaceAll("</span>", "{/}");

// Saklanacak metnin işaret hataları: kayıtta olmayan bilgi, kapanmamış ya da iç içe koşullu parça, bir bloktan
// taşan koşullu parça (düzenleyicide işaret tek paragrafın içindedir; satır sonu serbest), etiketin içindeki işaret.
// Düz yazıdaki süslü parantez işarettir: "{?bilgi}...{/}" yazan mağaza sahibi koşullu parça açmış olur (karar 0217).
// Hata yoksa boş liste.
export type IsaretHatasi =
  | { kod: "bilgi-bilinmiyor"; bilgi: string }
  | { kod: "kosul-bozuk" }
  | { kod: "kosul-bloktan-tasiyor" }
  | { kod: "isaret-etikette" };
export const isaretHatalari = (html: string): IsaretHatasi[] => {
  const hatalar: IsaretHatasi[] = [];
  // İşaret yalnız yazının içindedir: bağlantı adresi gibi bir etiketin içinde düzenleyici onu bozar.
  if (/<[^>]*\{/.test(html)) return [{ kod: "isaret-etikette" }];
  const bilinmeyen = new Set<string>();
  for (const [, ad = ""] of html.matchAll(/\{\??([a-zA-Z]*)\}/g)) {
    if (ad !== "" && !yasalBilgiMi(ad)) bilinmeyen.add(ad);
  }
  for (const bilgi of bilinmeyen) hatalar.push({ kod: "bilgi-bilinmiyor", bilgi });
  let acik = false;
  for (const [parca] of html.matchAll(/\{\?[a-zA-Z]*\}|\{\/\}/g)) {
    const acilis = parca !== "{/}";
    if (acilis === acik || parca === "{?}") {
      hatalar.push({ kod: "kosul-bozuk" });
      return hatalar;
    }
    acik = acilis;
  }
  if (acik) return [...hatalar, { kod: "kosul-bozuk" }];
  for (const [, ic = ""] of html.matchAll(/\{\?[a-zA-Z]+\}([\s\S]*?)\{\/\}/g)) {
    if (/<\/?(p|h[1-6]|ul|ol|li|blockquote)\b/i.test(ic))
      return [...hatalar, { kod: "kosul-bloktan-tasiyor" }];
  }
  return hatalar;
};
