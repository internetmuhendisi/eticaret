// Elle yönlendirme girdisinin şemaları (kart 0472). Panelin ekranı ve uçlar aynı şemayı kullanır; yolun kuralları
// servistedir (yonlendirme-yolu.ts), hata kodlarını servis alanın yoluyla döndürür.
import { z } from "zod";
import { adresliKayitTurleri } from "../../kayitlar/adres.ts";
import { yonlendirmeSinirlari } from "../../kayitlar/yonlendirme.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";

// Uzunluğu servis kendi koduyla söyler: şema yalnız açıkça büyük gövdeyi durdurur.
const yol = z.string().max(yonlendirmeSinirlari.yolEnCok * 4);

export const yonlendirmeHedefSemasi = z.discriminatedUnion("tur", [
  z.object({ tur: z.literal("yol"), yol }).strict(),
  z
    .object({
      tur: z.literal("kayit"),
      kayitTuru: z.enum(adresliKayitTurleri),
      kimlik: kimlikSemasi,
    })
    .strict(),
]);
export type YonlendirmeHedefGirdisi = z.infer<typeof yonlendirmeHedefSemasi>;

export const yonlendirmeGirdisi = z.object({ kaynak: yol, hedef: yonlendirmeHedefSemasi }).strict();
export type YonlendirmeGirdisi = z.infer<typeof yonlendirmeGirdisi>;
