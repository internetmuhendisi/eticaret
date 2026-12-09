// Ara katmanın elle yönlendirme çözümü (kart 0472, karar 0269). Sıra yonlendirme.ts'in başında yazılıdır: bugün açılan
// kayıt ve yönlenen eski adres önce gelir; elle yönlendirme yalnız ikisi de yoksa çalışır.
import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import { kayitYolKokleri } from "../../kayitlar/yonlendirme.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { kayitAdresiniCoz, kayitlarinAdresleri } from "./adres.ts";
import { yonlendirmeler } from "./model.ts";
import { type OnbellektekiHedef, yonlendirmeTablosu } from "./yonlendirme-onbellegi.ts";
import { kayitYolu, sorguyuTasi, yolAnahtari } from "./yonlendirme-yolu.ts";

const tabloyuOku = async (vt: Veritabani): Promise<Map<string, OnbellektekiHedef>> => {
  const satirlar = await vt.select().from(yonlendirmeler);
  return new Map(
    satirlar.map((s): [string, OnbellektekiHedef] => [
      s.kaynak_anahtari,
      s.hedef_turu === "kayit"
        ? {
            tur: "kayit",
            kayitTuru: s.hedef_kayit_turu as string,
            kimlik: s.hedef_kayit_kimligi as string,
          }
        : { tur: "yol", yol: s.hedef_yolu as string },
    ]),
  );
};

// Ziyaretçinin yolunun yönlendirileceği adres (sorgusuyla); yönlendirme yoksa null.
export const elleYonlendirmeAdresi = async (
  vt: Veritabani,
  yol: string,
  sorgu: string,
  { an, simdi }: { an?: Date; simdi?: number } = {},
): Promise<string | null> => {
  const anahtar = yolAnahtari(yol);
  if (anahtar === null) return null;
  const tablo = await yonlendirmeTablosu(vt, () => tabloyuOku(vt), simdi);
  const hedef = tablo.get(anahtar);
  if (hedef === undefined) return null;
  // Kaydın adresi bugün açılıyorsa ya da eski adres olarak yönleniyorsa sayfa kendisi karar verir.
  const kayit = kayitYolu(anahtar);
  if (kayit !== undefined) {
    const cozum = await kayitAdresiniCoz(
      vt,
      kayit.tur,
      kayit.adresAdi,
      an === undefined ? {} : { an },
    );
    if (cozum.sonuc !== "yok") return null;
  }
  if (hedef.tur === "yol") return sorguyuTasi(hedef.yol, sorgu);
  const tur = hedef.kayitTuru as AdresliKayitTuru;
  const adres = (
    await kayitlarinAdresleri(vt, tur, [hedef.kimlik], an === undefined ? {} : { an })
  ).get(hedef.kimlik);
  if (adres === undefined) return null;
  return sorguyuTasi(`/${kayitYolKokleri[tur]}/${adres.adresAdi}`, sorgu);
};
