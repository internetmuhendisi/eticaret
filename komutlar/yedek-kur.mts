// Yedek işini sunucuya kurar (kart 0024, karar 0037). Tekrar çalıştırılabilir.
//
//   pnpm yedek-kur
//
// Veritabanı açılmış her site için anahtar çifti yoksa üretir: açma anahtarı yalnız bu bilgisayara
// (~/.altyapi/yedek-anahtarlari), açık anahtar sunucu/yedek/ayar.json'a yazılır. Kovayı silme
// kilidiyle açar. Betikleri, depo anahtarını ve zamanlayıcıyı sunucuya kurar.
// Yeni site açılınca yeniden çalıştırılır ve yeni açma anahtarının kopyası şifre yöneticisine konur. Gizli kopyanın
// (kart 0444, karar 0259) listesini ve anahtarını da kurar, ortamın gizli kopyasını alır.

import { type Ortam, ortamMi } from "./gizli-bilgi.mts";
import { sahipAdi, sahipOrtami } from "./sahip-paneli-adlari.mts";
import { kayitlariOku } from "./sunucu.mts";
import { siteListesiniOku, sunucudaCalistir, veritabaniOrtamlari } from "./sunucu-veritabani.mts";
import {
  acikAnahtariOku,
  anahtarCiftiUret,
  anahtarDosyasi,
  anahtarDosyasiniYaz,
  ayariOku,
  ayariYaz,
  depoAnahtarlari,
  depoAyariMetni,
  depodaYedekVarBetigi,
  dosyaYedegiBetigi,
  gizliKopyaBetigi,
  ikinciDepoAnahtarlari,
  ikinciDepoAyariMetni,
  kokBetigi,
  kurmaBetigi,
  type YedekAyari,
  yedekAlmaBetigi,
} from "./yedek.mts";

const siteleriHazirla = (ipv4: string, ayar: YedekAyari, ortam: Ortam, yeniler: string[]): void => {
  const siteler = { ...(ayar.siteler[ortam] ?? {}) };
  // Sahip panelinin veritabanı (kart 0398) kendi anahtarıyla, sahip panelinin ortamında yedeklenir.
  for (const kodAdi of [
    ...siteListesiniOku(ipv4, ortam),
    ...(ortam === sahipOrtami ? [sahipAdi] : []),
  ]) {
    if (siteler[kodAdi]) continue;
    let acik = acikAnahtariOku(ortam, kodAdi);
    if (!acik) {
      const cift = anahtarCiftiUret();
      anahtarDosyasiniYaz(ortam, kodAdi, cift.metin);
      // Dosya yazılır yazılmaz listeye girer: sonraki adım düşse de uyarı basılır.
      yeniler.push(anahtarDosyasi(ortam, kodAdi));
      acik = cift.acik;
    }
    siteler[kodAdi] = { acik_anahtar: acik, saklama_gun: ayar.varsayilan_saklama_gun };
    console.log(`eklendi     ${ortam}/${kodAdi}: ${ayar.varsayilan_saklama_gun} gün`);
  }
  ayar.siteler[ortam] = siteler;
};

// Uyarı kurulum yarıda kalsa da basılır: ikinci çalıştırmada bu anahtar "yeni" sayılmaz.
const yeniler: string[] = [];
try {
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const ayar = ayariOku();
  const { erisim, gizli } = depoAnahtarlari();
  // İkinci kopyanın deposu aynı rclone ayarında, kendi bölümündedir (kart 0380, karar 0226).
  const ikinci = ikinciDepoAnahtarlari();
  const depoAyari = `${depoAyariMetni(ayar.depo.konum, erisim, gizli)}\n${ikinciDepoAyariMetni(ikinci.hesap, ikinci.erisim, ikinci.gizli)}`;
  for (const ortam of veritabaniOrtamlari.filter(ortamMi)) {
    siteleriHazirla(sunucu.ipv4, ayar, ortam, yeniler);
    ayariYaz(ayar);
    const cikti = sunucudaCalistir(
      sunucu.ipv4,
      kurmaBetigi(ayar, ortam, depoAyari, ikinci.hesap),
      600_000,
    );
    if (!cikti.includes("yedek=kuruldu")) throw new Error(`Kurulum bitmedi: ${cikti}`);
    // Kova varsa dokunulmaz. Silme kilidi yalnız kova açılırken etkinleşir; kilidin çalıştığını
    // pnpm yedek-denemesi ölçer, kilitli kovada sürümleme kapatılamaz.
    const surumleme = sunucudaCalistir(
      sunucu.ipv4,
      kokBetigi(
        `rc ${ortam} mkdir "depo:$KOVA" --s3-bucket-object-lock-enabled\nrc ${ortam} backend versioning "depo:$KOVA"`,
      ),
    );
    if (!surumleme.includes("Enabled")) throw new Error("Kovada sürümleme açık değil.");
    // Depoda hiç dosyası olmayan sitenin ilk yedeği alınır: denetim ilk geceyi beklemesin. Depoda
    // dosyası olan siteye dokunulmaz: sunucu yeniden kuruluyor olabilir, boş veritabanının yedeği
    // gerçek yedeklerin yanına karışmasın. Denetim ilk gerçek geceye kadar kırmızı kalır.
    for (const kodAdi of Object.keys(ayar.siteler[ortam] ?? {})) {
      if (sunucudaCalistir(sunucu.ipv4, depodaYedekVarBetigi(ortam, kodAdi)).trim()) continue;
      const ilk = sunucudaCalistir(sunucu.ipv4, yedekAlmaBetigi(ortam, kodAdi, "gece"), 900_000);
      console.log(ilk.trim());
    }
    // Dosya yedeği her sitede alınır (kart 0093): yalnız depoda olmayan dosyaları gönderir, veriye dokunmaz;
    // denetim ilk geceyi beklemez.
    for (const kodAdi of Object.keys(ayar.siteler[ortam] ?? {}).filter((k) => k !== sahipAdi)) {
      console.log(
        sunucudaCalistir(sunucu.ipv4, dosyaYedegiBetigi(ortam, kodAdi), 3_600_000).trim(),
      );
    }
    // Gizli kopya (kart 0444, karar 0259): siteleri olan ortamda hemen alınır; denetim ilk geceyi beklemez.
    if (Object.keys(ayar.siteler[ortam] ?? {}).length > 0) {
      console.log(sunucudaCalistir(sunucu.ipv4, gizliKopyaBetigi(ortam), 900_000).trim());
    }
    console.log(
      `kuruldu     ${ortam}: betikler, depo anahtarı, zamanlayıcı, kova ${ayar.depo.kova}`,
    );
  }
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
} finally {
  for (const yol of yeniler) {
    console.log(`\nYENİ AÇMA ANAHTARI: ${yol}\nKopyasını şifre yöneticinize koyun.`);
  }
}
