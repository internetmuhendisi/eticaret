// Teslim edilmemiş bir siteyi deneme ortamından kaldırır (kart 0350, karar 0212).
//
//   pnpm site-kaldir <kod adı>            kaldırılacakları yazar, hiçbir şey değiştirmez
//   pnpm site-kaldir <kod adı> --onayli   kaldırır
//
// Sırayla: ön kapı sitesiz kurulur, sunucudaki kayıtlar kaldırılır (site-kaldirma.mts), kayıtların gittiği ölçülür,
// sunucu/yedek/ayar.json'dan sitenin satırı silinir, siteler/<kod adı> silinir. Kayıt ve gönderme yapılmaz: değişen
// dosyalar kaydedilmek üzere söylenir. Kod adının numara satırı kalır (karar 0212). Yalnız komutla kurulmuş site
// (sunucu/olusan/yeni-site/<kod>.durum.json) kaldırılır; projenin kendi siteleri kaldırılamaz. Asıl adresi olan sitede alan adı
// kaydı ayrıca kaldırılır: pnpm alan-adi --onayli --sil (geri alınamaz, kendi onayıyla).

import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { siteKlasorunuOku } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { siteNumaralariniOku } from "./gizli-bilgi.mts";
import { kayitHatalari, kayitOlcumBetigi, sunucuKayitlari } from "./kurulus-tarifi.mts";
import {
  kodAdiGecerli,
  onKapiyiKur,
  yayindakiSiteleriOku,
  yayinKilidiyle,
  yayinOrtami,
} from "./on-kapi.mts";
import { kaldirmaBetigi, kaldirmaHatalari } from "./site-kaldirma.mts";
import { kayitlariOku, kok, sshKomutu } from "./sunucu.mts";
import { ayariOku, ayariYaz } from "./yedek.mts";

try {
  const [kodAdi] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const onayli = process.argv.includes("--onayli");
  if (!kodAdi) throw new Error("Kullanım: pnpm site-kaldir <kod adı> [--onayli]");
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  const ortam = yayinOrtami;
  const klasor = join(kok, "siteler", kodAdi);
  const kimlik = existsSync(klasor) ? siteKlasorunuOku(klasor).kimlik : undefined;
  const durumDosyasi = join(kok, "sunucu", "olusan", "yeni-site", `${kodAdi}.durum.json`);
  const engeller = kaldirmaHatalari(kodAdi, kimlik, existsSync(durumDosyasi));
  if (engeller.length > 0) throw new Error(engeller.join("\n"));
  const numara = siteNumaralariniOku()[kodAdi];
  if (numara === undefined) throw new Error(`${kodAdi} site numaraları dosyasında yok.`);
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const kayitlar = sunucuKayitlari(ortam, kodAdi, numara);

  const olc = () => {
    const sonuc = sshKomutu(sunucu.ipv4, "bash -s", { girdi: kayitOlcumBetigi(ortam, kayitlar) });
    if (sonuc.status !== 0) throw new Error(`Kayıtlar ölçülemedi: ${sonuc.stderr.trim()}`);
    return kayitHatalari(kayitlar, sonuc.stdout);
  };
  // Tarifin beklediğinden farklı olan kayıtlar; "yok" diye gelmeyen her kayıt sunucuda duruyor demektir.
  const duranlar = () => {
    const hatalar = olc();
    return kayitlar.filter(
      (kayit) => !hatalar.includes(`${"yol" in kayit ? kayit.yol : kayit.ad} yok`),
    );
  };

  const once = duranlar();
  console.log(
    `site        ${kodAdi} (numara ${numara}, ${kimlik ? kimlik.tur : "site klasörü yok"})`,
  );
  for (const kayit of once) console.log(`kaldırılacak ${"yol" in kayit ? kayit.yol : kayit.ad}`);
  if (kimlik?.adresler.canli)
    console.log(`alan adı    ${kimlik.adresler.canli}: ayrıca pnpm alan-adi --onayli --sil`);
  if (!onayli) {
    console.log(`Hiçbir şey değiştirilmedi. Onaydan sonra: pnpm site-kaldir ${kodAdi} --onayli`);
    process.exit(0);
  }

  await yayinKilidiyle(sunucu.ipv4, () => {
    const siteler = yayindakiSiteleriOku(sunucu.ipv4);
    delete siteler[kodAdi];
    onKapiyiKur(sunucu.ipv4, siteler);
    const sonuc = sshKomutu(sunucu.ipv4, "bash -s", {
      girdi: kaldirmaBetigi(ortam, kodAdi, numara),
      sure: 300_000,
    });
    if (!sonuc.stdout.includes(`kaldirildi ${ortam}/${kodAdi}`)) {
      throw new Error(`Kaldırma betiği bitmedi: ${sonuc.stderr.trim()}`);
    }
  });
  const kalanlar = duranlar();
  if (kalanlar.length > 0) {
    throw new Error(
      `Sunucuda kalanlar:\n  ${kalanlar.map((k) => ("yol" in k ? k.yol : k.ad)).join("\n  ")}`,
    );
  }
  console.log("sunucu      bütün kayıtlar kaldırıldı (ölçüldü)");

  const ayar = ayariOku();
  if (ayar.siteler[ortam]?.[kodAdi] !== undefined) {
    delete ayar.siteler[ortam][kodAdi];
    ayariYaz(ayar);
    console.log(`yedek       sunucu/yedek/ayar.json: ${ortam}.${kodAdi} silindi`);
  }
  if (existsSync(klasor)) {
    rmSync(klasor, { recursive: true });
    console.log(`klasör      siteler/${kodAdi} silindi`);
  }
  rmSync(durumDosyasi, { force: true });
  console.log(
    "Kaydedilecekler: siteler/ ve sunucu/yedek/ayar.json. Numara satırı kalır (karar 0212).",
  );
  console.log(
    "Kalanlar: hata izleme projesi, bilgisayardaki açma anahtarı, depodaki yedekler (silme kilidi dolana kadar). Veritabanı kutusunun tanımı eski ağ listesini taşır; bir sonraki kurulumda kutu yeniden kurulur.",
  );
  if (kimlik?.adresler.canli) {
    console.log("Alan adı kaydı: kayıttan sonra pnpm alan-adi --onayli --sil (geri alınamaz).");
  }
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
