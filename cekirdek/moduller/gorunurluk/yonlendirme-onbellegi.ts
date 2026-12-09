// Ara katmanın elle yönlendirme tablosu (kart 0472, karar 0269): süreçte tutulur, her istekte veritabanına sorulmaz.
// Tablo küçüktür (en çok yonlendirmeSinirlari.enCok satır). Servis yazınca aynı süreçte boşaltır; başka süreç (sunucu
// aracı, ikinci kutu) yazdıysa en geç `onbellekSuresi` sonra yeniden okunur. Tablo veritabanı nesnesine bağlıdır:
// canlıda sitenin tek veritabanıdır, testte aynı süreçte birden çok site açılabilir.
//
// Next.js ara katmanı ve uçları ayrı paketlere derler (karar 0043): durum sürecin ortak alanında durur.
export type OnbellektekiHedef =
  | { tur: "yol"; yol: string }
  | { tur: "kayit"; kayitTuru: string; kimlik: string };

export const onbellekSuresi = 60_000;

type Durum = { okunma: number; tablo: Map<string, OnbellektekiHedef> };
const anahtar = Symbol.for("eticaret.yonlendirme-onbellegi");
const alan = globalThis as unknown as Record<symbol, WeakMap<object, Durum> | undefined>;

export const yonlendirmeOnbelleginiBosalt = (): void => {
  alan[anahtar] = new WeakMap();
};

export const yonlendirmeTablosu = async (
  sahip: object,
  oku: () => Promise<Map<string, OnbellektekiHedef>>,
  simdi: number = Date.now(),
): Promise<Map<string, OnbellektekiHedef>> => {
  alan[anahtar] ??= new WeakMap();
  // Okuma sürerken boşaltılırsa (servis yazdı) okunan tablo yeni haritaya girmez: eski haritaya yazılır, kaybolur.
  const harita = alan[anahtar];
  const durum = harita.get(sahip);
  if (durum !== undefined && simdi - durum.okunma < onbellekSuresi) return durum.tablo;
  const tablo = await oku();
  harita.set(sahip, { okunma: simdi, tablo });
  return tablo;
};
