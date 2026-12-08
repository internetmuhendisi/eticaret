// Destek erişimi (kart 0461, karar 0261). Altyapının desteği mağaza paneline yalnız bu yoldan girer:
// 1. Sahip paneli (altyapı sahibinin kendi hesabı ve iki aşamalı girişi) sitenin sahip ucuna nedenle sorar
//    (`destekGirisiHazirla`): erişim açıksa tek kullanımlık, kısa ömürlü bir giriş anahtarı yazılır (yalnız özeti) ve
//    giriş sayfasının adresi döner. Destek hesabı yoksa açılır (kurulum hesabı olmayan eski siteler).
// 2. Altyapı sahibinin tarayıcısı o adresi açar, sayfa anahtarı herkese açık uca gönderir (`destekGirisiniKullan`):
//    anahtar geçerliyse destek oturumu açılır (en çok bir saat), giriş kayda girer ve mağaza sahibine (tam yetkili
//    yöneticiler, destek hesabı hariç) ayara bakmadan e-posta gider.
// Mağaza sahibi erişimi kapatır ve açar (`destekErisiminiDegistir`): kapatınca açık destek oturumu kapanır ve
// kullanılmamış giriş anahtarları geçmez. Üç iş aynı danışma kilidiyle sıralanır: kapatmayla aynı anda gelen giriş
// ya kilitten önce tamamlanıp kapatmayla kapanır ya da kilitten sonra kapalı erişimi görür.
import { randomBytes } from "node:crypto";
import { and, count, desc, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { destekAyari } from "../../kayitlar/oturum.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { destekGirisiAdresi } from "../../yonetim-paneli/adresler.ts";
import { degisiklikKayitlari } from "../degisiklik-kaydi/model.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { epostaGidebilirMi } from "../eposta/gonderici.ts";
import { epostaGonder } from "../eposta/servis.ts";
import { magazaAyarlari } from "../magaza-ayarlari/model.ts";
import { siteninServisi } from "../magaza-ayarlari/servis.ts";
import { destekOturumuAc } from "../oturum/iki-asamali-giris.ts";
import { type Anahtarlar, anahtarOzeti } from "../oturum/servis.ts";
import { aliciOzeti } from "../yonetici-bildirimi/gonderim.ts";
import { destekGirisleri, yoneticiler, yoneticiOturumlari } from "./model.ts";
import { tamYetkiliYoneticiAc, tamYetkiliYoneticiEpostalari } from "./servis.ts";

const kilitAnahtari = "destek-erisimi";
const kilitle = (islem: VeritabaniIslemi) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext(${kilitAnahtari}))`);

// Kapalı erişim için tek hata: uç ve sunucu aracı aynı kodu verir.
export const destekKapaliHatasi = () =>
  new BilinenHata("is-kurali", [{ alan: "destek", kod: "destek-kapali" }]);

const erisimAcikMi = async (vt: Veritabani | VeritabaniIslemi, site: Site): Promise<boolean> =>
  (await siteninServisi(site).oku(vt)).destekErisimi;

// Sitenin klasörü olmadan (sunucu aracının hesap açma işi): kayıtlı değer, satır yoksa şemanın varsayılanı (açık).
export const destekErisimiKayitli = async (vt: Veritabani): Promise<boolean> => {
  const [satir] = await vt
    .select({ deger: magazaAyarlari.deger })
    .from(magazaAyarlari)
    .where(eq(magazaAyarlari.anahtar, "destekErisimi"));
  return satir?.deger !== false;
};

const acikDestekHesabi = async (vt: Veritabani | VeritabaniIslemi) => {
  const [hesap] = await vt
    .select({ kimlik: yoneticiler.kimlik })
    .from(yoneticiler)
    .where(and(eq(yoneticiler.acilis_yolu, "destek"), isNull(yoneticiler.silinme_zamani)));
  return hesap?.kimlik;
};

// Açık destek oturumu: kapanmamış, kesin son anı ve hareketsizlik sınırı gelmemiş, destek girişine bağlı oturum.
const acikOturumKosulu = (simdi: Date) =>
  and(
    isNull(yoneticiOturumlari.kapanma_zamani),
    gt(yoneticiOturumlari.oturum_bitis, simdi),
    isNotNull(destekGirisleri.giris_zamani),
  );

// Çerçevenin şeridi: açık destek oturumu varsa en eskisinin başladığı an, yoksa null.
export const acikDestekOturumuBaslangici = async (vt: Veritabani): Promise<Date | null> => {
  const [satir] = await vt
    .select({ giris: destekGirisleri.giris_zamani })
    .from(destekGirisleri)
    .innerJoin(yoneticiOturumlari, eq(yoneticiOturumlari.kimlik, destekGirisleri.oturum_kimligi))
    .where(acikOturumKosulu(new Date()))
    .orderBy(destekGirisleri.giris_zamani)
    .limit(1);
  return satir?.giris ?? null;
};

export type DestekDurumu = { acik: boolean; oturumAcik: boolean };

export const destekDurumu = async (vt: Veritabani, site: Site): Promise<DestekDurumu> => {
  const simdi = new Date();
  const [acikOturum] = await vt
    .select({ sayi: count() })
    .from(destekGirisleri)
    .innerJoin(yoneticiOturumlari, eq(yoneticiOturumlari.kimlik, destekGirisleri.oturum_kimligi))
    .where(acikOturumKosulu(simdi));
  return { acik: await erisimAcikMi(vt, site), oturumAcik: (acikOturum?.sayi ?? 0) > 0 };
};

// Sahip panelinin isteği. eposta: altyapı sahibinin hesabının e-postası; destek hesabı yoksa onunla açılır.
export const destekGirisiHazirla = async (
  vt: Veritabani,
  site: Site,
  girdi: { neden: string; eposta: string },
): Promise<{ adres: string; bitis: Date }> => {
  const kok = siteAdresi(site.kimlik);
  if (kok === undefined) throw new BilinenHata("is-kurali", [{ alan: "destek", kod: "adres-yok" }]);
  if (!(await erisimAcikMi(vt, site))) throw destekKapaliHatasi();
  if ((await acikDestekHesabi(vt)) === undefined) {
    try {
      await tamYetkiliYoneticiAc(
        vt,
        {
          eposta: girdi.eposta,
          sifre: randomBytes(32).toString("base64url"),
          acilisYolu: "destek",
        },
        { tur: "sistem", ad: "destek-erisimi" },
      );
    } catch (hata) {
      // Aynı anda başka bir istek açtıysa sorun yok; aynı e-postayla olağan bir hesap varsa açılamaz.
      if ((await acikDestekHesabi(vt)) === undefined) {
        throw hata instanceof BilinenHata && hata.kod === "cakisma"
          ? new BilinenHata("is-kurali", [{ alan: "destek", kod: "eposta-kullanimda" }])
          : hata;
      }
    }
  }
  const anahtar = randomBytes(32).toString("base64url");
  const bitis = new Date(Date.now() + destekAyari.girisAnahtariSaniye * 1000);
  await vt.transaction(async (islem) => {
    await kilitle(islem);
    if (!(await erisimAcikMi(islem, site))) throw destekKapaliHatasi();
    const hesap = await acikDestekHesabi(islem);
    if (hesap === undefined) throw new BilinenHata("bulunamadi");
    await islem.insert(destekGirisleri).values({
      yonetici_kimligi: hesap,
      neden: girdi.neden,
      anahtar_ozeti: anahtarOzeti(anahtar),
      anahtar_bitis: bitis,
    });
  });
  return { adres: `${kok}${destekGirisiAdresi}#anahtar=${anahtar}`, bitis };
};

// Giriş sayfasının isteği: anahtar geçerliyse destek oturumu açılır. Geçersiz, kullanılmış ve süresi dolmuş anahtar aynı
// cevabı alır (is-kurali). sureSaniye: sitenin yönetici oturumu hareketsizlik süresi.
export const destekGirisiniKullan = async (
  vt: Veritabani,
  site: Site,
  girdi: { anahtar: string },
  sureSaniye: number,
): Promise<{ anahtarlar: Anahtarlar; hesapKimligi: string }> =>
  vt.transaction(async (islem) => {
    await kilitle(islem);
    const simdi = new Date();
    const [giris] = await islem
      .select({
        kimlik: destekGirisleri.kimlik,
        hesap: destekGirisleri.yonetici_kimligi,
        neden: destekGirisleri.neden,
      })
      .from(destekGirisleri)
      .innerJoin(yoneticiler, eq(yoneticiler.kimlik, destekGirisleri.yonetici_kimligi))
      .where(
        and(
          eq(destekGirisleri.anahtar_ozeti, anahtarOzeti(girdi.anahtar)),
          isNull(destekGirisleri.giris_zamani),
          gt(destekGirisleri.anahtar_bitis, simdi),
          isNull(yoneticiler.silinme_zamani),
          eq(yoneticiler.acilis_yolu, "destek"),
        ),
      )
      .for("update", { of: destekGirisleri });
    if (giris === undefined) throw new BilinenHata("is-kurali");
    if (!(await erisimAcikMi(islem, site))) throw destekKapaliHatasi();
    const enGec = new Date(simdi.getTime() + destekAyari.oturumEnCokSaniye * 1000);
    const { anahtarlar, oturumKimligi } = await destekOturumuAc(
      islem,
      giris.hesap,
      sureSaniye,
      enGec,
    );
    await islem
      .update(destekGirisleri)
      .set({ giris_zamani: simdi, oturum_kimligi: oturumKimligi, bitis: enGec })
      .where(eq(destekGirisleri.kimlik, giris.kimlik));
    await degisikligiKaydet(islem, {
      kim: { tur: "yonetici", kimlik: giris.hesap },
      islem: "destek-girisi.acildi",
      kayit: { tur: "destek-girisi", kimlik: giris.kimlik },
      eski: null,
      yeni: { giris: "acildi" },
    });
    if (epostaGidebilirMi(site.ayarlar)) {
      for (const alici of await tamYetkiliYoneticiEpostalari(islem)) {
        await epostaGonder(islem, {
          kime: alici,
          sablon: "yonetici-destek-girisi",
          veri: { zaman: simdi.toISOString(), neden: giris.neden },
          olayAnahtari: `destek-girisi:${giris.kimlik}:${aliciOzeti(alici)}`,
        });
      }
    }
    return { anahtarlar, hesapKimligi: giris.hesap };
  });

// Mağaza sahibinin anahtarı. Kapatınca açık destek oturumları kapanır, kullanılmamış anahtarlar artık geçmez (erişim
// kullanırken yeniden sorulur). Ayar kayda kendi işlemiyle girer (magaza-ayari.degisti).
export const destekErisiminiDegistir = async (
  vt: Veritabani,
  site: Site,
  girdi: { acik: boolean },
  kim: DegisikligiYapan,
): Promise<DestekDurumu> => {
  await vt.transaction(async (islem) => {
    await kilitle(islem);
    await siteninServisi(site).degistir(
      islem,
      kim,
      { destekErisimi: girdi.acik },
      { kendiIslevi: true },
    );
    if (!girdi.acik) {
      const simdi = new Date();
      const oturumlar = islem
        .select({ kimlik: destekGirisleri.oturum_kimligi })
        .from(destekGirisleri)
        .where(isNotNull(destekGirisleri.oturum_kimligi));
      await islem
        .update(yoneticiOturumlari)
        .set({ kapanma_zamani: simdi })
        .where(
          and(
            isNull(yoneticiOturumlari.kapanma_zamani),
            sql`${yoneticiOturumlari.kimlik} in ${oturumlar}`,
          ),
        );
    }
  });
  return destekDurumu(vt, site);
};

export type DestekGirisSatiri = {
  kimlik: string;
  giris: Date;
  // Oturumun bittiği an: kapandıysa kapanış, değilse kesin son an ya da hareketsizlik sınırı (hangisi önceyse).
  bitis: Date;
  acik: boolean;
  neden: string;
  degisiklik: number;
};

// Mağaza sahibinin listesi: kullanılmış girişler en yeni önce, sınırlı. Değişiklik sayısı destek hesabının oturum
// süresince yazdığı kayıtlardır (girişin kendi kaydı hariç); tek sorguyla.
export const destekGirisListesi = async (vt: Veritabani): Promise<DestekGirisSatiri[]> => {
  const simdi = new Date();
  const bitisSql = sql<Date>`least(coalesce(${yoneticiOturumlari.kapanma_zamani}, ${yoneticiOturumlari.oturum_bitis}), ${destekGirisleri.bitis})`;
  const satirlar = await vt
    .select({
      kimlik: destekGirisleri.kimlik,
      giris: destekGirisleri.giris_zamani,
      bitis: bitisSql.mapWith((d: string | Date) => new Date(d)),
      kapanma: yoneticiOturumlari.kapanma_zamani,
      oturumBitis: yoneticiOturumlari.oturum_bitis,
      neden: destekGirisleri.neden,
      degisiklik: sql<number>`(select count(*)::int from ${degisiklikKayitlari} where ${degisiklikKayitlari.kim_turu} = 'yonetici' and ${degisiklikKayitlari.kim_kimligi} = ${destekGirisleri.yonetici_kimligi} and ${degisiklikKayitlari.zaman} >= ${destekGirisleri.giris_zamani} and ${degisiklikKayitlari.zaman} <= ${bitisSql} and ${degisiklikKayitlari.islem} <> 'destek-girisi.acildi')`,
    })
    .from(destekGirisleri)
    .innerJoin(yoneticiOturumlari, eq(yoneticiOturumlari.kimlik, destekGirisleri.oturum_kimligi))
    .where(isNotNull(destekGirisleri.giris_zamani))
    .orderBy(desc(destekGirisleri.giris_zamani))
    .limit(destekAyari.listeEnCok);
  return satirlar.map((s) => ({
    kimlik: s.kimlik,
    giris: s.giris ?? simdi,
    bitis: s.bitis,
    acik: s.kapanma === null && s.oturumBitis > simdi && s.bitis > simdi,
    neden: s.neden,
    degisiklik: s.degisiklik,
  }));
};
