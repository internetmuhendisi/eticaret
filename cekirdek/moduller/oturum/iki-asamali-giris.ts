// Yöneticinin iki aşamalı girişi (kart 0028, karar 0044, .claude/rules/guvenlik.md). Şifre doğrulanınca
// oturum değil, kısa ömürlü bir ara adım açılır. Gerçek oturum ancak kod doğrulanınca ya da kurulum
// onaylanınca başlar. Ara adım panele ve yönetici uçlarına girmez; kurulumu atlamanın yolu bu yüzden yoktur.
import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { gunluk } from "../../izleme/gunluk.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { girisAdimiSuresiSaniye, ikiAsamaDenemeSiniri } from "../../kayitlar/oturum.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import {
  yoneticiGirisAdimlari,
  yoneticiIkiAsama,
  yoneticiler,
  yoneticiOturumlari,
  yoneticiYedekKodlari,
} from "../ekip/model.ts";
import { denemeleriSil, denemeyiAyir, denemeyiGeriVer } from "./deneme-siniri.ts";
import { sinirliSifreDogrula } from "./giris.ts";
import {
  altiHaneliMi,
  gizliyiCoz,
  gizliyiSifrele,
  ikiAsamaGizlisiUret,
  kodunAdimi,
  kurulumAdresiUret,
  yedekKodlariUret,
  yedekKodOzeti,
} from "./iki-asama.ts";
import {
  type Anahtarlar,
  anahtarOzeti,
  type DogrulananSifre,
  oturumAc,
  sifreDegismediyse,
} from "./servis.ts";
import { sifreOzetle } from "./sifre.ts";

export type AdimDurumu = "kod" | "kurulum";
export type GirisAdimi = { hesapKimligi: string; eposta: string; durum: AdimDurumu };

// Süresi dolmamış ara adım; hesabın kurulumu bitmişse "kod", bitmemişse "kurulum" durumundadır.
export const girisAdiminiOku = async (
  vt: Veritabani,
  anahtar: string | undefined,
): Promise<GirisAdimi | null> => {
  if (anahtar === undefined) return null;
  const [bulunan] = await vt
    .select({
      hesapKimligi: yoneticiGirisAdimlari.yonetici_kimligi,
      eposta: yoneticiler.eposta,
      kurulu: yoneticiIkiAsama.yonetici_kimligi,
    })
    .from(yoneticiGirisAdimlari)
    .innerJoin(yoneticiler, eq(yoneticiler.kimlik, yoneticiGirisAdimlari.yonetici_kimligi))
    .leftJoin(
      yoneticiIkiAsama,
      eq(yoneticiIkiAsama.yonetici_kimligi, yoneticiGirisAdimlari.yonetici_kimligi),
    )
    .where(
      and(
        eq(yoneticiGirisAdimlari.anahtar_ozeti, anahtarOzeti(anahtar)),
        gt(yoneticiGirisAdimlari.bitis, new Date()),
        isNull(yoneticiler.silinme_zamani),
      ),
    );
  if (bulunan === undefined) return null;
  const { hesapKimligi, eposta, kurulu } = bulunan;
  return { hesapKimligi, eposta, durum: kurulu === null ? "kurulum" : "kod" };
};

// Ara adımı yazar; hesabın süresi dolmuş adımları silinir. Şifresi az önce doğrulanmış ya da konmuş hesap için
// çağrılır: giriş (şifre aşaması) ve davetin kabulü (kart 0275, kişi şifresini aynı işlemde koyar).
export const girisAdimiYaz = async (
  islem: VeritabaniIslemi,
  hesapKimligi: string,
  anahtar: string,
): Promise<void> => {
  const simdi = new Date();
  await islem
    .delete(yoneticiGirisAdimlari)
    .where(
      and(
        eq(yoneticiGirisAdimlari.yonetici_kimligi, hesapKimligi),
        lt(yoneticiGirisAdimlari.bitis, simdi),
      ),
    );
  await islem.insert(yoneticiGirisAdimlari).values({
    yonetici_kimligi: hesapKimligi,
    anahtar_ozeti: anahtarOzeti(anahtar),
    bitis: new Date(simdi.getTime() + girisAdimiSuresiSaniye * 1000),
  });
};

// Giriş ucunun işi: şifreyi deneme sınırıyla doğrular, ara adım açar. Hesabın süresi dolmuş adımları silinir.
export const yoneticiSifreAsamasi = async (
  vt: Veritabani,
  girdi: { eposta: string; sifre: string },
  baglanti: string,
): Promise<{ anahtar: string; durum: AdimDurumu }> => {
  const dogrulanan = await sinirliSifreDogrula(vt, "yonetici", girdi, baglanti);
  const { hesapKimligi } = dogrulanan;
  const anahtar = randomBytes(32).toString("base64url");
  await sifreDegismediyse(vt, "yonetici", dogrulanan, (islem) =>
    girisAdimiYaz(islem, hesapKimligi, anahtar),
  );
  const adim = await girisAdiminiOku(vt, anahtar);
  if (adim === null) throw new BilinenHata("oturum-yok");
  return { anahtar, durum: adim.durum };
};

export const girisAdiminiSil = async (vt: Veritabani, anahtar: string | undefined) => {
  if (anahtar === undefined) return;
  await vt
    .delete(yoneticiGirisAdimlari)
    .where(eq(yoneticiGirisAdimlari.anahtar_ozeti, anahtarOzeti(anahtar)));
};

// Kurulum ekranının bilgisi. Gizli bu ara adıma aittir: aynı adımda sayfa yenilenince okutulmuş karekod
// bozulmaz, ama yeni bir şifre girişi yeni gizli alır. Çalınmış şifreyle görülen gizli, gerçek yöneticinin
// sonradan yaptığı kurulumda geçerli olmaz. Kurulumu bitmiş hesapta gizli gösterilmez (null).
export const kurulumuHazirla = async (
  vt: Veritabani,
  adimAnahtari: string,
  adim: GirisAdimi,
  siteAdi: string,
): Promise<{ gizli: string; adres: string } | null> => {
  const { hesapKimligi, eposta, durum } = adim;
  if (durum !== "kurulum") return null;
  const ozet = anahtarOzeti(adimAnahtari);
  await vt
    .update(yoneticiGirisAdimlari)
    .set({ bekleyen_gizli: gizliyiSifrele(ikiAsamaGizlisiUret(), hesapKimligi) })
    .where(
      and(
        eq(yoneticiGirisAdimlari.anahtar_ozeti, ozet),
        isNull(yoneticiGirisAdimlari.bekleyen_gizli),
      ),
    );
  const [kayit] = await vt
    .select({ sifreli: yoneticiGirisAdimlari.bekleyen_gizli })
    .from(yoneticiGirisAdimlari)
    .where(eq(yoneticiGirisAdimlari.anahtar_ozeti, ozet));
  if (!kayit?.sifreli) return null;
  const gizli = gizliyiCoz(kayit.sifreli, hesapKimligi);
  return { gizli, adres: kurulumAdresiUret(gizli, siteAdi, eposta) };
};

// Kod denemesi hesap ve bağlantı başına sayılır. Şifre doğrulansa da sayaç sıfırlanmaz: şifreyi bilen biri
// yeniden girerek deneme hakkı kazanamaz. Yalnız doğru kod sıfırlar.
const sinirliKodDenemesi = async <Sonuc>(
  hesapKimligi: string,
  eposta: string,
  baglanti: string,
  dene: () => Promise<Sonuc | null>,
): Promise<Sonuc> => {
  const hesapAnahtari = `yonetici kod hesap ${hesapKimligi}`;
  const baglantiAnahtari = `yonetici kod baglanti ${baglanti}`;
  const bekle = denemeyiAyir([
    { anahtar: hesapAnahtari, ...ikiAsamaDenemeSiniri.hesap },
    { anahtar: baglantiAnahtari, ...ikiAsamaDenemeSiniri.baglanti },
  ]);
  if (bekle !== null) {
    gunluk.uyari("Kod deneme sınırı doldu.", { hesapTuru: "yonetici", eposta });
    throw new BilinenHata("istek-siniri", undefined, { "Retry-After": String(bekle) });
  }
  let sonuc: Sonuc | null;
  try {
    sonuc = await dene();
  } catch (hata) {
    // Yanlış kod değil: veritabanı hatası, süresi dolmuş adım ya da kurulum durumu.
    denemeyiGeriVer(hesapAnahtari);
    denemeyiGeriVer(baglantiAnahtari);
    throw hata;
  }
  if (sonuc === null) {
    gunluk.uyari("Yanlış kod denemesi.", { hesapTuru: "yonetici", eposta });
    throw new BilinenHata("giris-hatasi");
  }
  denemeleriSil(hesapAnahtari);
  denemeyiGeriVer(baglantiAnahtari);
  return sonuc;
};

// Ara adımı kilitleyip okur: aynı anda giden ikinci istek bekler, sonra adımı silinmiş bulur.
const adimiKilitle = async (islem: VeritabaniIslemi, anahtar: string, hesapKimligi: string) => {
  const [adim] = await islem
    .select({
      kimlik: yoneticiGirisAdimlari.kimlik,
      bekleyenGizli: yoneticiGirisAdimlari.bekleyen_gizli,
    })
    .from(yoneticiGirisAdimlari)
    .where(
      and(
        eq(yoneticiGirisAdimlari.anahtar_ozeti, anahtarOzeti(anahtar)),
        eq(yoneticiGirisAdimlari.yonetici_kimligi, hesapKimligi),
        gt(yoneticiGirisAdimlari.bitis, new Date()),
      ),
    )
    .for("update");
  if (adim === undefined) throw new BilinenHata("oturum-yok");
  return adim;
};

const ikiAsamayiKilitle = async (islem: VeritabaniIslemi, hesapKimligi: string) => {
  const [kayit] = await islem
    .select({
      sifreli: yoneticiIkiAsama.sifreli_gizli,
      sonAdim: yoneticiIkiAsama.son_kod_adimi,
    })
    .from(yoneticiIkiAsama)
    .where(eq(yoneticiIkiAsama.yonetici_kimligi, hesapKimligi))
    .for("update");
  return kayit;
};

const adimiKapatipOturumAc = async (
  islem: VeritabaniIslemi,
  adimKimligi: string,
  hesapKimligi: string,
  sureSaniye: number,
): Promise<Anahtarlar> => {
  await islem.delete(yoneticiGirisAdimlari).where(eq(yoneticiGirisAdimlari.kimlik, adimKimligi));
  return oturumAc(islem, "yonetici", hesapKimligi, sureSaniye);
};

// Destek oturumu (kart 0461, karar 0261): destek girişinin tek kullanımlık anahtarı kullanılınca açılır. Altyapı sahibinin
// kimliği ve iki aşamalı girişi sahip panelinde doğrulanmıştır; destek hesabının kendi şifresi ve kodu yoktur. Oturumun
// kesin son anı vardır. Yalnız destek servisi çağırır (cekirdek/moduller/ekip/destek.ts), aynı işlemde girişin satırıyla.
export const destekOturumuAc = async (
  islem: VeritabaniIslemi,
  hesapKimligi: string,
  sureSaniye: number,
  enGec: Date,
): Promise<{ anahtarlar: Anahtarlar; oturumKimligi: string }> => {
  const anahtarlar = await oturumAc(islem, "yonetici", hesapKimligi, sureSaniye, enGec);
  const [acilan] = await islem
    .select({ kimlik: yoneticiOturumlari.kimlik })
    .from(yoneticiOturumlari)
    .where(eq(yoneticiOturumlari.kisa_anahtar_ozeti, anahtarOzeti(anahtarlar.kisaAnahtar)));
  if (acilan === undefined) throw new Error("Destek oturumu açılamadı.");
  return { anahtarlar, oturumKimligi: acilan.kimlik };
};

// Kod ekranının işi: zamanlı kod ya da yedek kod doğruysa oturum açar. Her şey tek işlemdedir: kod
// tükendiyse oturum da açılmıştır, biri olmadan öteki olmaz.
export const kodlaGirisiBitir = async (
  vt: Veritabani,
  adimAnahtari: string | undefined,
  kod: string,
  baglanti: string,
  sureSaniye: number,
): Promise<Anahtarlar> => {
  const adim = await girisAdiminiOku(vt, adimAnahtari);
  if (adim === null || adimAnahtari === undefined) throw new BilinenHata("oturum-yok");
  if (adim.durum !== "kod") throw new BilinenHata("is-kurali");
  const { hesapKimligi, eposta } = adim;
  const sonuc = await sinirliKodDenemesi(hesapKimligi, eposta, baglanti, () =>
    vt.transaction(async (islem) => {
      const { kimlik: adimKimligi } = await adimiKilitle(islem, adimAnahtari, hesapKimligi);
      const kayit = await ikiAsamayiKilitle(islem, hesapKimligi);
      if (kayit === undefined) throw new BilinenHata("is-kurali");

      if (altiHaneliMi(kod)) {
        const gizli = gizliyiCoz(kayit.sifreli, hesapKimligi);
        const kodAdimi = kodunAdimi(gizli, kod, kayit.sonAdim);
        if (kodAdimi === null) return null;
        await islem
          .update(yoneticiIkiAsama)
          .set({ son_kod_adimi: kodAdimi, guncellenme_zamani: new Date() })
          .where(eq(yoneticiIkiAsama.yonetici_kimligi, hesapKimligi));
        return {
          anahtarlar: await adimiKapatipOturumAc(islem, adimKimligi, hesapKimligi, sureSaniye),
          yedekKalan: null,
        };
      }

      const [kullanilan] = await islem
        .update(yoneticiYedekKodlari)
        .set({ kullanilma_zamani: new Date() })
        .where(
          and(
            eq(yoneticiYedekKodlari.yonetici_kimligi, hesapKimligi),
            eq(yoneticiYedekKodlari.kod_ozeti, yedekKodOzeti(kod)),
            isNull(yoneticiYedekKodlari.kullanilma_zamani),
          ),
        )
        .returning({ kimlik: yoneticiYedekKodlari.kimlik });
      if (kullanilan === undefined) return null;
      const [kalan] = await islem
        .select({ sayi: sql<number>`count(*)::int` })
        .from(yoneticiYedekKodlari)
        .where(
          and(
            eq(yoneticiYedekKodlari.yonetici_kimligi, hesapKimligi),
            isNull(yoneticiYedekKodlari.kullanilma_zamani),
          ),
        );
      return {
        anahtarlar: await adimiKapatipOturumAc(islem, adimKimligi, hesapKimligi, sureSaniye),
        yedekKalan: kalan?.sayi ?? 0,
      };
    }),
  );
  if (sonuc.yedekKalan === null) {
    gunluk.bilgi("Giriş yapıldı.", { hesapTuru: "yonetici", eposta });
  } else {
    // Uyarı: telefonu elinde olmayan biri ya da gerçekten kaybolmuş telefon olabilir.
    gunluk.uyari("Yedek kodla giriş yapıldı.", {
      hesapTuru: "yonetici",
      eposta,
      kalanYedek: sonuc.yedekKalan,
    });
  }
  return sonuc.anahtarlar;
};

// Kurulum ekranının işi: ilk kodu doğrular, kurulumu bitirir, yedek kodları bir kez döner, oturum açar.
export const kurulumuOnayla = async (
  vt: Veritabani,
  adimAnahtari: string | undefined,
  kod: string,
  baglanti: string,
  sureSaniye: number,
): Promise<{ anahtarlar: Anahtarlar; yedekKodlari: string[] }> => {
  const adim = await girisAdiminiOku(vt, adimAnahtari);
  if (adim === null || adimAnahtari === undefined) throw new BilinenHata("oturum-yok");
  if (adim.durum !== "kurulum") throw new BilinenHata("is-kurali");
  const { hesapKimligi, eposta } = adim;
  const sonuc = await sinirliKodDenemesi(hesapKimligi, eposta, baglanti, () =>
    vt.transaction(async (islem) => {
      const { kimlik: adimKimligi, bekleyenGizli } = await adimiKilitle(
        islem,
        adimAnahtari,
        hesapKimligi,
      );
      // Kurulum ekranı açılmadan gelen istekte gizli yoktur.
      if (bekleyenGizli === null) throw new BilinenHata("is-kurali");
      if (!altiHaneliMi(kod)) return null;
      const kodAdimi = kodunAdimi(gizliyiCoz(bekleyenGizli, hesapKimligi), kod, null);
      if (kodAdimi === null) return null;
      const simdi = new Date();
      // İki ayrı ara adımdan aynı anda gelen onayda yalnız biri satırı yazar.
      const [yazilan] = await islem
        .insert(yoneticiIkiAsama)
        .values({
          yonetici_kimligi: hesapKimligi,
          sifreli_gizli: bekleyenGizli,
          son_kod_adimi: kodAdimi,
          onay_zamani: simdi,
        })
        .onConflictDoNothing()
        .returning({ kimlik: yoneticiIkiAsama.yonetici_kimligi });
      if (yazilan === undefined) throw new BilinenHata("is-kurali");
      // Öteki ara adımlardaki gizliler artık geçersizdir, satırda kalmaz.
      await islem
        .update(yoneticiGirisAdimlari)
        .set({ bekleyen_gizli: null })
        .where(eq(yoneticiGirisAdimlari.yonetici_kimligi, hesapKimligi));
      const yedekKodlari = yedekKodlariUret();
      await islem.insert(yoneticiYedekKodlari).values(
        yedekKodlari.map((yedek) => ({
          yonetici_kimligi: hesapKimligi,
          kod_ozeti: yedekKodOzeti(yedek),
        })),
      );
      return {
        anahtarlar: await adimiKapatipOturumAc(islem, adimKimligi, hesapKimligi, sureSaniye),
        yedekKodlari,
      };
    }),
  );
  gunluk.bilgi("İki aşamalı giriş kuruldu.", { hesapTuru: "yonetici", eposta });
  return sonuc;
};

// Oturumu açık yöneticinin bir işi telefonundaki zamanlı kodla onaylaması (kart 0053, 0408): kurulumu kilitler, kod
// doğruysa son adımı yazar (kod ikinci kez geçmez) ve true döner; yanlışsa hiçbir şey yazmaz. Kurulumu olmayan
// hesapta "is-kurali". Çağıran işlemin içinde çalışır: onaylanan iş yazılamazsa kodun adımı da geri alınır. Deneme
// sınırını çağıran sinirliKodDenemesi ile koyar.
const kodlaOnayla = async (
  islem: VeritabaniIslemi,
  hesapKimligi: string,
  kod: string,
): Promise<boolean> => {
  const kayit = await ikiAsamayiKilitle(islem, hesapKimligi);
  if (kayit === undefined) throw new BilinenHata("is-kurali");
  if (!altiHaneliMi(kod)) return false;
  const kodAdimi = kodunAdimi(gizliyiCoz(kayit.sifreli, hesapKimligi), kod, kayit.sonAdim);
  if (kodAdimi === null) return false;
  await islem
    .update(yoneticiIkiAsama)
    .set({ son_kod_adimi: kodAdimi, guncellenme_zamani: new Date() })
    .where(eq(yoneticiIkiAsama.yonetici_kimligi, hesapKimligi));
  return true;
};

// Kart 0053 (karar 0178): oturumu açık yönetici kendi yedek kodlarını yeniler. Telefonundaki zamanlı kodu ister: açık
// kalmış bir oturumu ele geçiren, kodları yenileyip hesaba kalıcı giriş kazanamasın. Yanlış kod giriş koduyla aynı
// sınıra sayılır; kod ikinci kez geçmez (son adım). Eski yedek kodların hepsi silinir, yenileri bir kez döner. Hepsi tek
// işlemde: yeni kodlar yazılamazsa eskiler de kalır.
export const yedekKodlariniYenile = (
  vt: Veritabani,
  girdi: { hesapKimligi: string; eposta: string; kod: string; baglanti: string },
): Promise<string[]> =>
  sinirliKodDenemesi(girdi.hesapKimligi, girdi.eposta, girdi.baglanti, () =>
    vt.transaction(async (islem) => {
      if (!(await kodlaOnayla(islem, girdi.hesapKimligi, girdi.kod))) return null;
      await islem
        .delete(yoneticiYedekKodlari)
        .where(eq(yoneticiYedekKodlari.yonetici_kimligi, girdi.hesapKimligi));
      const yedekKodlari = yedekKodlariUret();
      await islem.insert(yoneticiYedekKodlari).values(
        yedekKodlari.map((yedek) => ({
          yonetici_kimligi: girdi.hesapKimligi,
          kod_ozeti: yedekKodOzeti(yedek),
        })),
      );
      // Kodlar kayda girmez: kim, ne zaman yeniledi.
      await degisikligiKaydet(islem, {
        kim: { tur: "yonetici", kimlik: girdi.hesapKimligi },
        islem: "yonetici.yedek-kodlari-yenilendi",
        kayit: { tur: "yonetici", kimlik: girdi.hesapKimligi },
        eski: null,
        yeni: { adet: yedekKodlari.length },
      });
      return yedekKodlari;
    }),
  );

const sifreYanlis = () =>
  new BilinenHata("dogrulama", [{ alan: "mevcutSifre", kod: "sifre-yanlis" }]);
const kodYanlis = () => new BilinenHata("dogrulama", [{ alan: "kod", kod: "kod-yanlis" }]);

// Oturumu açık yöneticinin şifre değiştirmesi (kart 0408; bugün sahip paneli kullanır). Şu anki şifre girişin deneme
// sınırıyla, telefondaki zamanlı kod kod girişinin deneme sınırıyla doğrulanır: açık kalmış bir oturumu ele geçiren ya
// da şifreyi gören biri tek başına şifreyi değiştiremez. Şifre, kodun adımı, bütün oturumların ve yarım girişlerin
// kapanması, ekIs ve bu cihazın yeni oturumu tek işlemdedir. Doğrulamayla bu işlem arasında şifre değiştiyse (aynı
// anda iki değişiklik) şu anki şifre yanlış sayılır, hiçbir şey yazılmaz. Yanlış şifre ve yanlış kod alanın hatasıdır
// (401 değil: oturum düşmedi). ekIs: aynı işlemde yapılacak ek temizlik (mağaza panelinde açık şifre bağlantıları).
export const yoneticiSifreDegistir = async (
  vt: Veritabani,
  hesap: { kimlik: string; eposta: string },
  girdi: { mevcutSifre: string; yeniSifre: string; kod: string },
  baglanti: string,
  sureSaniye: number,
  ekIs: (islem: VeritabaniIslemi) => Promise<void> = async () => {},
): Promise<Anahtarlar> => {
  let dogrulanan: DogrulananSifre;
  try {
    dogrulanan = await sinirliSifreDogrula(
      vt,
      "yonetici",
      { eposta: hesap.eposta, sifre: girdi.mevcutSifre },
      baglanti,
    );
  } catch (hata) {
    if (hata instanceof BilinenHata && hata.kod === "giris-hatasi") throw sifreYanlis();
    throw hata;
  }
  if (dogrulanan.hesapKimligi !== hesap.kimlik) throw new BilinenHata("oturum-yok");
  // Özet yavaştır: kilit tutulurken beklenmesin.
  const yeniOzet = await sifreOzetle(girdi.yeniSifre);
  let anahtarlar: Anahtarlar;
  try {
    anahtarlar = await sinirliKodDenemesi(hesap.kimlik, hesap.eposta, baglanti, async () => {
      try {
        return await sifreDegismediyse(
          vt,
          "yonetici",
          dogrulanan,
          async (islem) => {
            if (!(await kodlaOnayla(islem, hesap.kimlik, girdi.kod))) return null;
            const simdi = new Date();
            await islem
              .update(yoneticiler)
              .set({ sifre_ozeti: yeniOzet, guncellenme_zamani: simdi })
              .where(eq(yoneticiler.kimlik, hesap.kimlik));
            await yoneticiOturumlariniKapat(islem, hesap.kimlik, simdi);
            await ekIs(islem);
            return oturumAc(islem, "yonetici", hesap.kimlik, sureSaniye);
          },
          "update",
        );
      } catch (hata) {
        // sifreDegismediyse'nin "giris-hatasi"si: şifre bu arada değişti. Kod denemesi sayılmaz.
        if (hata instanceof BilinenHata && hata.kod === "giris-hatasi") throw sifreYanlis();
        throw hata;
      }
    });
  } catch (hata) {
    // sinirliKodDenemesi'nin "giris-hatasi"si yalnız yanlış koddur.
    if (hata instanceof BilinenHata && hata.kod === "giris-hatasi") throw kodYanlis();
    throw hata;
  }
  gunluk.bilgi("Yönetici şifresini değiştirdi, oturumlar kapatıldı.", {
    hesapTuru: "yonetici",
    eposta: hesap.eposta,
  });
  return anahtarlar;
};

// Yöneticinin bütün oturumlarını ve yarım kalmış giriş adımlarını kapatır: eski şifreyle açılmış ya da şifresi bilinen
// birinin başlattığı her şey düşer (kart 0408; sahip panelinin sunucudan yeniden şifresi de kullanır).
export const yoneticiOturumlariniKapat = async (
  islem: VeritabaniIslemi,
  hesapKimligi: string,
  simdi: Date,
): Promise<void> => {
  await islem
    .update(yoneticiOturumlari)
    .set({ kapanma_zamani: simdi })
    .where(
      and(
        eq(yoneticiOturumlari.hesap_kimligi, hesapKimligi),
        isNull(yoneticiOturumlari.kapanma_zamani),
      ),
    );
  await islem
    .delete(yoneticiGirisAdimlari)
    .where(eq(yoneticiGirisAdimlari.yonetici_kimligi, hesapKimligi));
};
