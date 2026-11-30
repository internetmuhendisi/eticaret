// Müşteri kaydı, girişi ve hesabı (kart 0033, karar 0051). Oturum motoru cekirdek/moduller/oturum/.
// Müşterinin iki aşamalı girişi yoktur: şifreden geçen kişinin oturumu burada açılır.
import { and, desc, eq, isNull } from "drizzle-orm";
import type { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { MusteriOnayKaynagi, MusteriOnayTuru } from "../../kayitlar/musteri-onaylari.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { epostaGonder } from "../eposta/servis.ts";
import { sinirliSifreDogrula } from "../oturum/giris.ts";
import { type Anahtarlar, hesapAc, oturumAc, sifreDegismediyse } from "../oturum/servis.ts";
import { sifreOzetle } from "../oturum/sifre.ts";
import { onayMetniniKaydet } from "../yasal-metinler/servis.ts";
import {
  musteriler,
  musteriOnaylari,
  musteriOturumlari,
  musteriSifreSifirlamalari,
} from "./model.ts";
import type { kayitFormuSemasi } from "./semalar.ts";

// Hesap, onaylar, hoş geldin e-postası ve oturum aynı işlemdedir: biri olmazsa hiçbiri olmaz. Kayıtlı
// e-posta "cakisma" döner (karar 0051: müşteriye söylenir).
export const musteriKaydet = (
  vt: Veritabani,
  girdi: z.output<typeof kayitFormuSemasi>,
  oturumSuresiSaniye: number,
  site: Site = calisanSite(),
): Promise<Anahtarlar> =>
  vt.transaction(async (islem) => {
    const { anahtarlar } = await musteriHesabiAc(islem, girdi, oturumSuresiSaniye, site);
    return anahtarlar;
  });

// Onayın verildiği yer (kart 0371, karar 0220): ödemede verilen onay ödeme oturumuna bağlanır.
export type OnayYeri =
  | { kaynak: Exclude<MusteriOnayKaynagi, "odeme"> }
  | { kaynak: "odeme"; odemeOturumu: string };
const onayYeriAlanlari = (yer: OnayYeri) => ({
  kaynak: yer.kaynak,
  odeme_oturumu: yer.kaynak === "odeme" ? yer.odemeOturumu : null,
});

// Onayların sürümü ve metnin kopyası sitenin yasal metninden (onayMetniniKaydet); KVKK satırı bilgilendirmedir, her
// zaman "verildi".
// Çağıranın işleminde hesap, onaylar, hoş geldin e-postası ve oturum (ödemede hesap açma da kullanır, kart 0213).
export const musteriHesabiAc = async (
  islem: VeritabaniIslemi,
  girdi: z.output<typeof kayitFormuSemasi>,
  oturumSuresiSaniye: number,
  site: Site = calisanSite(),
  yer: OnayYeri = { kaynak: "kayit" },
): Promise<{ anahtarlar: Anahtarlar; musteri: string }> => {
  const { eposta, sifre, pazarlamaIzni } = girdi;
  const { hesapKimligi } = await hesapAc(islem, "musteri", { eposta, sifre });
  const verilenler: Record<MusteriOnayTuru, boolean> = {
    "uyelik-sozlesmesi": girdi.uyelikOnayi,
    "kvkk-aydinlatma": true,
    pazarlama: pazarlamaIzni,
  };
  // Onay satırı metnin sürümünü ve onay anında gösterilen dolu metnin kopyasını taşır (kart 0368).
  const satirlar = [];
  for (const [tur, verildi] of Object.entries(verilenler) as [MusteriOnayTuru, boolean][]) {
    const { metinSurumu, metinKopyasi } = await onayMetniniKaydet(islem, site, tur);
    satirlar.push({
      musteri_kimligi: hesapKimligi,
      tur,
      verildi,
      metin_surumu: metinSurumu,
      metin_kopyasi: metinKopyasi,
      ...onayYeriAlanlari(yer),
    });
  }
  await islem.insert(musteriOnaylari).values(satirlar);
  await epostaGonder(islem, { kime: eposta, sablon: "hos-geldin" });
  const anahtarlar = await oturumAc(islem, "musteri", hesapKimligi, oturumSuresiSaniye);
  gunluk.bilgi("Müşteri hesabı açıldı.", { hesapTuru: "musteri", eposta });
  return { anahtarlar, musteri: hesapKimligi };
};

export const musteriGirisi = async (
  vt: Veritabani,
  girdi: { eposta: string; sifre: string },
  baglanti: string,
  oturumSuresiSaniye: number,
): Promise<Anahtarlar> => {
  const dogrulanan = await sinirliSifreDogrula(vt, "musteri", girdi, baglanti);
  return sifreDegismediyse(vt, "musteri", dogrulanan, (islem) =>
    oturumAc(islem, "musteri", dogrulanan.hesapKimligi, oturumSuresiSaniye),
  );
};

// Hesap bilgileri ekranı (kart 0237): e-posta ve kampanya izninin bugünkü hâli (en yeni onay satırı) ve o satırın
// zamanı (kart 0371: "izni ... verdiniz / geri aldınız"; hiç satır yoksa null).
export const hesapBilgileri = async (
  vt: Veritabani,
  hesapKimligi: string,
): Promise<{
  eposta: string;
  pazarlamaIzni: boolean;
  pazarlamaZamani: Date | null;
  // İzin bir kez verilmiş ve şu an yok: "geri aldınız" (kayıtta işaretlenmemiş izin geri alınmış sayılmaz).
  pazarlamaGeriAlindi: boolean;
} | null> => {
  const hesap = await musteriHesabi(vt, hesapKimligi);
  if (hesap === null) return null;
  const son = await sonPazarlamaOnayi(vt, hesapKimligi);
  const verilmis =
    son?.verildi === false
      ? (
          await vt
            .select({ kimlik: musteriOnaylari.kimlik })
            .from(musteriOnaylari)
            .where(
              and(
                eq(musteriOnaylari.musteri_kimligi, hesapKimligi),
                eq(musteriOnaylari.tur, "pazarlama"),
                eq(musteriOnaylari.verildi, true),
              ),
            )
            .limit(1)
        ).length > 0
      : false;
  return {
    eposta: hesap.eposta,
    pazarlamaIzni: son?.verildi === true,
    pazarlamaZamani: son?.zaman ?? null,
    pazarlamaGeriAlindi: verilmis,
  };
};

export const pazarlamaIzniVarMi = async (
  vt: Veritabani | VeritabaniIslemi,
  hesapKimligi: string,
): Promise<boolean> => (await sonPazarlamaOnayi(vt, hesapKimligi))?.verildi === true;

const sonPazarlamaOnayi = async (
  vt: Veritabani | VeritabaniIslemi,
  hesapKimligi: string,
): Promise<{ verildi: boolean; zaman: Date } | undefined> => {
  const [son] = await vt
    .select({ verildi: musteriOnaylari.verildi, zaman: musteriOnaylari.zaman })
    .from(musteriOnaylari)
    .where(
      and(eq(musteriOnaylari.musteri_kimligi, hesapKimligi), eq(musteriOnaylari.tur, "pazarlama")),
    )
    .orderBy(desc(musteriOnaylari.zaman), desc(musteriOnaylari.kimlik))
    .limit(1);
  return son;
};

// Kampanya iznini verir ya da geri alır: onaylar değiştirilemez, yeni satır yazılır (karar 0051). İzin zaten
// istenen hâldeyse satır yazılmaz. Müşterinin satırı kilitlenir: aynı anda iki değişiklik sırayla yazılır. Satır
// ticari ileti metninin geçerli sürümünü ve kopyasını taşır, yeri Hesabım'dır (kart 0371, karar 0220).
export const pazarlamaIzniniDegistir = (
  vt: Veritabani,
  hesapKimligi: string,
  verildi: boolean,
  site: Site = calisanSite(),
): Promise<void> =>
  vt.transaction(async (islem) => {
    await islem
      .select({ kimlik: musteriler.kimlik })
      .from(musteriler)
      .where(eq(musteriler.kimlik, hesapKimligi))
      .for("update");
    if ((await pazarlamaIzniVarMi(islem, hesapKimligi)) === verildi) return;
    const { metinSurumu, metinKopyasi } = await onayMetniniKaydet(islem, site, "pazarlama");
    await islem.insert(musteriOnaylari).values({
      musteri_kimligi: hesapKimligi,
      tur: "pazarlama",
      verildi,
      metin_surumu: metinSurumu,
      metin_kopyasi: metinKopyasi,
      ...onayYeriAlanlari({ kaynak: "hesabim" }),
    });
  });

// Şifre değiştirme (kart 0237): şu anki şifre girişle aynı deneme sınırıyla doğrulanır. Yanlışsa alanın hatası
// ("sifre-yanlis"). Doğruysa şifre değişir, hesabın bütün oturumları ve açık sıfırlama bağlantıları kapanır, bu cihaz
// için yeni oturum açılır
// (uç çerezi yazar); şifre sıfırlamayla aynı ilke: başka cihazda açık kalan oturum eski şifreyle açılmıştır.
// Müşteriye "şifreniz değişti" e-postası gider.
export const musteriSifreDegistir = async (
  vt: Veritabani,
  hesapKimligi: string,
  girdi: { mevcutSifre: string; yeniSifre: string },
  baglanti: string,
  oturumSuresiSaniye: number,
): Promise<Anahtarlar> => {
  const hesap = await musteriHesabi(vt, hesapKimligi);
  if (hesap === null) throw new BilinenHata("oturum-yok");
  let dogrulanan: Awaited<ReturnType<typeof sinirliSifreDogrula>>;
  try {
    dogrulanan = await sinirliSifreDogrula(
      vt,
      "musteri",
      { eposta: hesap.eposta, sifre: girdi.mevcutSifre },
      baglanti,
    );
  } catch (hata) {
    if (hata instanceof BilinenHata && hata.kod === "giris-hatasi") {
      throw new BilinenHata("dogrulama", [{ alan: "mevcutSifre", kod: "sifre-yanlis" }]);
    }
    throw hata;
  }
  if (dogrulanan.hesapKimligi !== hesapKimligi) throw new BilinenHata("oturum-yok");
  const yeniOzet = await sifreOzetle(girdi.yeniSifre);
  let anahtarlar: Anahtarlar;
  try {
    anahtarlar = await sifreDegismediyse(
      vt,
      "musteri",
      dogrulanan,
      async (islem) => {
        const simdi = new Date();
        await islem
          .update(musteriler)
          .set({ sifre_ozeti: yeniOzet, guncellenme_zamani: simdi })
          .where(eq(musteriler.kimlik, hesapKimligi));
        await islem
          .update(musteriOturumlari)
          .set({ kapanma_zamani: simdi })
          .where(
            and(
              eq(musteriOturumlari.hesap_kimligi, hesapKimligi),
              isNull(musteriOturumlari.kapanma_zamani),
            ),
          );
        // Açık şifre sıfırlama bağlantıları da ölür: şifre sıfırlamayla aynı ilke (bağımsız kontrolün bulgusu).
        await islem
          .delete(musteriSifreSifirlamalari)
          .where(eq(musteriSifreSifirlamalari.hesap_kimligi, hesapKimligi));
        await epostaGonder(islem, { kime: hesap.eposta, sablon: "sifre-degisti" });
        return oturumAc(islem, "musteri", hesapKimligi, oturumSuresiSaniye);
      },
      "update",
    );
  } catch (hata) {
    // Doğrulamayla bu işlem arasında şifre değişti (aynı anda iki değişiklik): şu anki şifre artık yanlıştır. Oturumun
    // düştüğü sanılmasın diye 401 değil alanın hatası döner.
    if (hata instanceof BilinenHata && hata.kod === "giris-hatasi") {
      throw new BilinenHata("dogrulama", [{ alan: "mevcutSifre", kod: "sifre-yanlis" }]);
    }
    throw hata;
  }
  gunluk.bilgi("Müşteri şifresini değiştirdi, oturumlar kapatıldı.", {
    hesapTuru: "musteri",
    eposta: hesap.eposta,
  });
  return anahtarlar;
};

// Kimlik kapıdan gelir, girdiden alınmaz (karar 0040).
export const musteriHesabi = async (
  vt: Veritabani | VeritabaniIslemi,
  hesapKimligi: string,
): Promise<{ eposta: string } | null> => {
  const [bulunan] = await vt
    .select({ eposta: musteriler.eposta })
    .from(musteriler)
    .where(and(eq(musteriler.kimlik, hesapKimligi), isNull(musteriler.silinme_zamani)));
  return bulunan ?? null;
};
