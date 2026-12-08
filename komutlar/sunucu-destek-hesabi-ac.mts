// Yayındaki sitenin destek hesabını açar (kart 0461, karar 0261). Kurulumun hesabıdır: tam yetkilidir, şifresi
// üretilip hiçbir yere yazılmaz, şifreyle girilmez ve şifre sıfırlama bağlantısı almaz; yalnız destek yoluyla girilir.
// Demo içe aktarmasını bu hesap ister, mağaza sahibinin davetini bu hesap gönderir. Sitede açık bir destek hesabı
// varsa ikincisi açılmaz.
//
//   pnpm sunucu-destek-hesabi-ac <site klasörü> <ortam> <e-posta>

import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { epostaSemasi } from "../cekirdek/moduller/oturum/semalar.ts";
import { siteNumarasiAl } from "./gizli-bilgi.mts";
import { yayindakiSiteleriOku, yayinOrtami } from "./on-kapi.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";
import { destekKimliginiOku, yoneticiBetigi } from "./sunucu-yonetici.mts";
import { yayinGoruntusu } from "./yayin.mts";

try {
  const [klasor, ortam, eposta] = process.argv.slice(2);
  if (!klasor || ortam !== yayinOrtami || !eposta) {
    throw new Error(
      `Kullanım: pnpm sunucu-destek-hesabi-ac <site klasörü> ${yayinOrtami} <e-posta>`,
    );
  }
  const sonuc = siteKlasorunuDogrula(klasor);
  if (!sonuc.gecerli) throw new Error(`${klasor} geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
  const { kodAdi } = sonuc.site.kimlik;
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const no = yayindakiSiteleriOku(sunucu.ipv4)[kodAdi];
  if (no === undefined) throw new Error(`${kodAdi} yayında değil. Önce: pnpm yayinla`);
  const etiket = yayinGoruntusu(yayinOrtami, kodAdi, no);
  const kutu = sshKomutu(
    sunucu.ipv4,
    yoneticiBetigi("destek-ac", yayinOrtami, kodAdi, siteNumarasiAl(kodAdi), etiket, eposta),
  );
  const kimlik = destekKimliginiOku(kutu.stdout);
  if (kimlik === null) throw new Error(kutu.stderr.trim() || "Destek hesabı açılamadı.");
  if (kutu.status !== 0) console.error("Bağlantı sonda hata verdi, hesap açılmış görünüyor.");
  console.log(`açıldı      ${kodAdi}: ${epostaSemasi.parse(eposta)} (destek hesabı, ${kimlik})`);
  console.log("Şifre yok: bu hesaba yalnız destek yoluyla girilir.");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
