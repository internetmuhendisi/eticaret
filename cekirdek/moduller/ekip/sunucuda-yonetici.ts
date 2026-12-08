// Sunucuda sitenin yöneticisini açar ya da kapatır (kart 0048, karar 0054). Çekirdeğin görüntüsünde tek dosya
// olarak durur (/uygulama/yonetici/yonetici.mjs). Komut sitenin kutu kullanıcısıyla, sitenin ağında ve gizli
// bilgi dosyasıyla, günlüğü kapalı geçici kutuda çalıştırır (komutlar/sunucu-yonetici.mts):
//   node yonetici/yonetici.mjs <kod adı> ac <e-posta>
//   node yonetici/yonetici.mjs <kod adı> destek-ac <e-posta>
//   node yonetici/yonetici.mjs <kod adı> kapat <e-posta>
//   node yonetici/yonetici.mjs <kod adı> sahip-sayisi
//   node yonetici/yonetici.mjs <kod adı> iki-asama-sifirla <e-posta>
//   node yonetici/yonetici.mjs <kod adı> sahip-davet <gönderen e-posta> <e-posta> <ad, base64url>
//   node yonetici/yonetici.mjs <kod adı> demo-iste <isteyen e-posta> <demo> ornekli|orneksiz [tema]
//   node yonetici/yonetici.mjs <kod adı> demo-durum <içe aktarma kimliği>
//   node yonetici/yonetici.mjs <kod adı> acilis-durumu
//   node yonetici/yonetici.mjs <kod adı> surum-bildirimi <eski sürüm>
//   node yonetici/yonetici.mjs <kod adı> kayitsiz-durum
//   node yonetici/yonetici.mjs <kod adı> kayitsiz-bilinen <görülen sayı> <neden, base64url>
// kayitsiz-durum ve kayitsiz-bilinen (kart 0416, karar 0247) sitenin dosya klasörünü ister (DOSYA_KLASORU, salt okunur
// bağlanır). kayitsiz-durum yeni ve bilinen kayıtsız dosyaların sayısını yazar ("kayitsiz <yeni> bilinen <n>"), hiçbir
// şey yazmaz. kayitsiz-bilinen o anki yeni kayıtsız dosyaların hepsini nedeniyle bilinen sayar; sayı görülenle
// tutmazsa hiçbir şey yazmaz ("kayitsiz-tutmadi <sayı>").
// surum-bildirimi (kart 0403, karar 0246): güncellemeden sonra mağaza sahibine yeni sürümün panel bildirimi; aradaki
// sürümlerin hiçbiri görünür değilse yazmaz ("surum gorunur-degil"). Aynı sürüm için ikinci çağrı yeni satır yazmaz.
// acilis-durumu (kart 0374): açılış kontrolünün sitedeki ölçümü, tek satır JSON ("acilis {...}"). Sitenin klasörünü
// ister; bağlantı salt okunurdur (saltOkunurAdres), hiçbir şey yazılmaz.
// sahip-davet, demo-iste ve demo-durum (kart 0350, karar 0212) sitenin klasörünü ister (SITE_KLASORU): komut onu ve
// yayının demo paketlerini salt okunur bağlar. sahip-davet mağaza sahibinin davetini hazırlar ya da yeniler, bağlantıyı
// bir kez yazar. demo-iste Demolar ekranının içe aktarmasını ister (işi sitenin arka plan kutusu yapar), demo-durum onu
// sorar. Ad kabuğa base64url gider: tırnak ve boşluk taşıyabilir.
// destek-ac (kart 0461, karar 0261): sitenin destek hesabını açar; tam yetkilidir, şifresi hiçbir yere yazılmaz, şifreyle
// girilmez ("destek <kimlik>" yazar). Sitede açık bir destek hesabı varsa açmaz. Kurulumun hesabıdır: demo içe
// aktarmasını o ister, mağaza sahibinin davetini o gönderir.
// iki-asama-sifirla (kart 0053, karar 0178): telefonunu ve yedek kodlarını kaybeden yöneticinin iki aşamalı girişini
// altyapı sahibi sıfırlar; kimliği önce elle doğrulanır (karar 0178). Panelde bunu mağaza sahibi yapar; komut son
// mağaza sahibi kendi telefonunu kaybedince gerekir.
// Şifreyi burada üretir, yalnız standart çıktıya bir kez yazar. Adres verilen siteye ait değilse hiçbir şey yapmaz.
import { randomBytes } from "node:crypto";
import { and, countDistinct, eq, isNull } from "drizzle-orm";
import { isEkle } from "../../arka-plan-isleri/kuyruk.ts";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import { dosyaKlasoruDegiskeni } from "../../kayitlar/dosya.ts";
import { surumBicimi } from "../../surum-notlari/bilgi.ts";
import { baglan, siteninAdresi } from "../../veritabani/baglanti.ts";
import { davetKabulAdresi } from "../../yonetim-paneli/adresler.ts";
import { acilisOlcumu, saltOkunurAdres } from "../acilis/olcum.ts";
import { calisanSiteninDemoServisi, demoIceAktarmaIsi } from "../demo/isler.ts";
import { diskiKarsilastir, kayitsizlariBilinenYap } from "../dosya/temizlik.ts";
import { epostaSemasi } from "../oturum/semalar.ts";
import { surumBildirimiYaz } from "../yonetici-bildirimi/surum.ts";
import { magazaSahibiDavetiHazirla } from "./davet.ts";
import { destekErisimiKayitli } from "./destek.ts";
import { roller, yoneticiler, yoneticiRolleri } from "./model.ts";
import { ikiAsamaliGirisiSifirla, tamYetkiliYoneticiAc, yoneticiHesabiKapat } from "./servis.ts";

// Sitenin dosya klasörü (kart 0416): dosya servisi sharp'ı yüklediği için oradan alınmaz, paket sharp'ı gömmez.
const dosyaKlasoru = (): string => {
  const klasor = process.env[dosyaKlasoruDegiskeni];
  if (!klasor) throw new Error(`${dosyaKlasoruDegiskeni} yok: sitenin dosya klasörü bağlanmadı.`);
  return klasor;
};

const yaz = (satir: string): void => {
  process.stdout.write(`${satir}\n`);
};
const hata = (satir: string): void => {
  process.stderr.write(`${satir}\n`);
  process.exitCode = 1;
};

const hataMesajlari: Record<string, string> = {
  dogrulama: "E-posta geçersiz.",
  cakisma: "Bu e-postayla bir yönetici zaten var.",
  bulunamadi: "Tam yetkili rol yok, önce veritabanı güncellenmeli.",
  "son-sahip": "Son tam yetkili yönetici kapatılamaz.",
  "destek-var": "Sitede açık bir destek hesabı var, ikincisi açılmaz.",
  "kurulu-degil": "Bu yöneticinin iki aşamalı girişi kurulu değil, sıfırlanacak bir şey yok.",
  ekipte: "Bu e-postayla açık bir yönetici var: davet kabul edilmiş, yenilenmez.",
  "ad-gecersiz": "Ad geçersiz.",
  "adres-yok": "Sitenin adresi yok.",
  "davet-siniri": "Bekleyen davet sınırı dolu.",
  "demolar-kapali": "Sitede Demolar ekranı kapalı.",
  "demo-uygun-degil": "Demo paketi siteye uygun değil.",
  "tema-degistirilemez": "Sitede tema değiştirilemiyor.",
  "is-suruyor": "Sürmekte olan bir içe aktarma var.",
  yetki: "Gönderen yöneticinin izni yok.",
};

// Açık yöneticinin kimliği e-postasıyla.
const acikYonetici = async (
  veritabani: ReturnType<typeof baglan>,
  eposta: string,
): Promise<string | undefined> => {
  const [bulunan] = await veritabani
    .select({ kimlik: yoneticiler.kimlik })
    .from(yoneticiler)
    .where(and(eq(yoneticiler.eposta, eposta), isNull(yoneticiler.silinme_zamani)));
  return bulunan?.kimlik;
};

const yeniIslemler = [
  "destek-ac",
  "sahip-davet",
  "demo-iste",
  "demo-durum",
  "acilis-durumu",
  "surum-bildirimi",
  "kayitsiz-durum",
  "kayitsiz-bilinen",
] as const;

// İş kuralı hatasının hangisi olduğu ayrıntının ilk kodundadır (son-sahip, kurulu-degil).
const ayrintiKodu = (ayrinti: unknown): string | undefined => {
  const ilk: unknown = Array.isArray(ayrinti) ? ayrinti[0] : undefined;
  return typeof ilk === "object" && ilk !== null && "kod" in ilk && typeof ilk.kod === "string"
    ? ilk.kod
    : undefined;
};

const [kodAdi, islem, epostaGirdisi, ...ekler] = process.argv.slice(2);
const eposta = epostaSemasi.safeParse(epostaGirdisi);
const adres = kodAdi ? siteninAdresi(kodAdi) : null;
const yeniIslem = (yeniIslemler as readonly (string | undefined)[]).includes(islem);

if (
  !kodAdi ||
  (islem !== "ac" &&
    islem !== "kapat" &&
    islem !== "sahip-sayisi" &&
    islem !== "iki-asama-sifirla" &&
    !yeniIslem)
) {
  hata(
    "Kullanım: yonetici.mjs <kod adı> ac|destek-ac|kapat|iki-asama-sifirla <e-posta>, sahip-davet, demo-iste, demo-durum, acilis-durumu, surum-bildirimi <eski sürüm>, kayitsiz-durum, kayitsiz-bilinen <sayı> <neden> ya da sahip-sayisi",
  );
} else if (
  islem !== "sahip-sayisi" &&
  islem !== "demo-durum" &&
  islem !== "acilis-durumu" &&
  islem !== "surum-bildirimi" &&
  islem !== "kayitsiz-durum" &&
  islem !== "kayitsiz-bilinen" &&
  !eposta.success
) {
  hata("E-posta geçersiz.");
} else if (islem === "surum-bildirimi" && !surumBicimi.test(epostaGirdisi ?? "")) {
  hata("Eski sürüm geçersiz.");
} else if (islem === "kayitsiz-bilinen" && !/^\d{1,7}$/.test(epostaGirdisi ?? "")) {
  hata("Görülen sayı geçersiz.");
} else if (adres === null) {
  hata(`Veritabanı adresi ${kodAdi} sitesinin değil, hiçbir şey yapılmadı.`);
} else {
  const veritabani = baglan(islem === "acilis-durumu" ? saltOkunurAdres(adres) : adres);
  const kim = sistemIslemi("sunucu-yonetici");
  try {
    if (islem === "acilis-durumu") {
      yaz(`acilis ${JSON.stringify(await acilisOlcumu(veritabani, calisanSite()))}`);
    } else if (islem === "kayitsiz-durum") {
      const disk = await diskiKarsilastir(veritabani, dosyaKlasoru());
      yaz(`kayitsiz ${disk.kayitsiz.length} bilinen ${disk.bilinenKayitsiz}`);
    } else if (islem === "kayitsiz-bilinen") {
      const sonuc = await kayitsizlariBilinenYap(veritabani, dosyaKlasoru(), {
        beklenen: Number(epostaGirdisi),
        neden: Buffer.from(ekler[0] ?? "", "base64url").toString("utf8"),
      });
      if (sonuc.tamam) yaz(`bilinen ${sonuc.eklenen}`);
      else if (sonuc.kod === "sayi-tutmadi") yaz(`kayitsiz-tutmadi ${sonuc.kayitsiz}`);
      else hata("Neden geçersiz: boş, 300 harften uzun ya da denetim karakterli.");
    } else if (islem === "surum-bildirimi") {
      yaz(`surum ${await surumBildirimiYaz(veritabani, { eski: epostaGirdisi ?? "" })}`);
    } else if (islem === "demo-durum") {
      const durum = await calisanSiteninDemoServisi().durumOku(veritabani);
      const satir = durum.acik
        ? [durum.suren, durum.son, durum.sonHata].find((s) => s?.kimlik === epostaGirdisi)
        : undefined;
      yaz(
        `demo ${satir === undefined ? "yok" : satir.durum}${satir?.hata ? ` ${satir.hata}` : ""}`,
      );
    } else if (islem === "sahip-sayisi") {
      const [sonuc] = await veritabani
        .select({ sayi: countDistinct(yoneticiler.kimlik) })
        .from(yoneticiler)
        .innerJoin(yoneticiRolleri, eq(yoneticiRolleri.yonetici_kimligi, yoneticiler.kimlik))
        .innerJoin(roller, eq(roller.kimlik, yoneticiRolleri.rol_kimligi))
        .where(and(eq(roller.tam_yetki, true), isNull(yoneticiler.silinme_zamani)));
      yaz(`sahip ${sonuc?.sayi ?? 0}`);
    } else if (!eposta.success) {
      hata("E-posta geçersiz.");
    } else if (islem === "sahip-davet" || islem === "demo-iste") {
      const kimlik = await acikYonetici(veritabani, eposta.data);
      if (kimlik === undefined) {
        hata("Bu e-postayla açık bir yönetici yok.");
      } else if (islem === "sahip-davet") {
        const davetli = epostaSemasi.safeParse(ekler[0]);
        const ad = Buffer.from(ekler[1] ?? "", "base64url").toString("utf8");
        if (!davetli.success) {
          hata("Davet edilen e-posta geçersiz.");
        } else {
          const sonuc = await magazaSahibiDavetiHazirla(
            veritabani,
            { eposta: davetli.data, ad, yenilemeYolu: davetKabulAdresi },
            { tur: "yonetici", kimlik },
          );
          yaz(`davet ${sonuc.yenilendi ? "yenilendi" : "hazir"}`);
          yaz(`baglanti ${sonuc.baglanti}`);
        }
      } else {
        const [demo, ornek, tema] = ekler;
        if (!demo || (ornek !== "ornekli" && ornek !== "orneksiz")) {
          hata("Kullanım: demo-iste <isteyen e-posta> <demo> ornekli|orneksiz [tema]");
        } else {
          const { kimlik: iceAktarma } = await calisanSiteninDemoServisi().iste(
            veritabani,
            { tur: "yonetici", kimlik },
            { demo, ornekVeri: ornek === "ornekli", temaDegissin: tema === "tema" },
            async (islem_, yazilan) => {
              await isEkle(
                islem_,
                demoIceAktarmaIsi,
                { kimlik: yazilan },
                { tekillikAnahtari: `demo:${yazilan}` },
              );
            },
          );
          yaz(`ice-aktarma ${iceAktarma}`);
        }
      }
    } else if (islem === "destek-ac") {
      const { hesapKimligi } = await tamYetkiliYoneticiAc(
        veritabani,
        { eposta: eposta.data, sifre: randomBytes(32).toString("base64url"), acilisYolu: "destek" },
        kim,
      );
      yaz(`destek ${hesapKimligi}`);
    } else if (islem === "ac" && !(await destekErisimiKayitli(veritabani))) {
      // Kart 0461 (karar 0261): destek erişimi kapalıyken altyapı yeni tam yetkili hesap açamaz.
      hata("Destek erişimi kapalı: mağaza sahibi açmadan hesap açılmaz.");
    } else if (islem === "ac") {
      const sifre = randomBytes(24).toString("base64url");
      await tamYetkiliYoneticiAc(veritabani, { eposta: eposta.data, sifre }, kim);
      yaz(`sifre ${sifre}`);
    } else {
      const [bulunan] = await veritabani
        .select({ kimlik: yoneticiler.kimlik })
        .from(yoneticiler)
        .where(and(eq(yoneticiler.eposta, eposta.data), isNull(yoneticiler.silinme_zamani)));
      if (bulunan === undefined) {
        hata("Bu e-postayla açık bir yönetici yok.");
      } else {
        if (islem === "kapat") {
          await yoneticiHesabiKapat(veritabani, { yoneticiKimligi: bulunan.kimlik }, kim);
          yaz("kapatildi");
        } else {
          await ikiAsamaliGirisiSifirla(veritabani, { yoneticiKimligi: bulunan.kimlik }, kim);
          yaz("sifirlandi");
        }
      }
    }
  } catch (yakalanan) {
    // Açılış ölçümünün bağlantısı salt okunurdur: ilk okumada yazılan bir şey (başlangıç ayarları, düzen, yeni
    // çekirdeğin yeni ayarı) henüz yoksa veritabanı reddeder, ölçüm yapılamaz.
    const salt =
      islem === "acilis-durumu" &&
      /read-only transaction/.test(String((yakalanan as { cause?: unknown }).cause));
    // Beklenmeyen hatanın iletisi yazılmaz: veritabanı hatası sorgu değerini, yani şifre özetini taşıyabilir.
    hata(
      salt
        ? "Ölçüm yazılmamış bir başlangıç kaydına rastladı (site açılışını bitirmemiş ya da yeni çekirdeğin bir ayarı henüz yazılmadı; site açılınca yazılır), ölçülemedi."
        : yakalanan instanceof BilinenHata
          ? (hataMesajlari[ayrintiKodu(yakalanan.ayrinti) ?? ""] ??
            hataMesajlari[yakalanan.kod] ??
            yakalanan.kod)
          : "Beklenmeyen hata, işlem geri alındı.",
    );
  } finally {
    await veritabani.$client.end();
  }
}
