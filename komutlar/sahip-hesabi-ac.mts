// Sahip panelinde altyapı sahibinin hesabını açar (kart 0398, karar 0237). Şifreyi komut üretir ve ekranda bir kez
// gösterir; hiçbir dosyaya ve günlüğe yazılmaz. Panelde zaten bir hesap varsa hiçbir şey yapmaz. Yerel veritabanına
// bağlanır (SAHIP_VERITABANI_ADRESI); ilk girişte iki aşamalı giriş kurulur.
// Çalıştırma: pnpm sahip-hesabi-ac <eposta>

import { randomBytes } from "node:crypto";
import { BilinenHata } from "../cekirdek/kapi/zarf.ts";
import { baglan } from "../cekirdek/veritabani/baglanti.ts";
import { sahipHesabiAc } from "../sahip-paneli/hesap.ts";

const hataMesajlari: Record<string, string> = {
  dogrulama: "E-posta geçersiz.",
  cakisma: "Sahip panelinde zaten bir hesap var. Panelde yalnız altyapı sahibinin tek hesabı olur.",
};

const eposta = process.argv[2];
const adres = process.env["SAHIP_VERITABANI_ADRESI"];
if (!eposta || !adres) {
  console.error(
    "Kullanım: pnpm sahip-hesabi-ac <eposta>. SAHIP_VERITABANI_ADRESI .env'de olmalı (pnpm sahip-veritabani-ac).",
  );
  process.exit(1);
}
const veritabani = baglan(adres);
try {
  const sifre = randomBytes(24).toString("base64url");
  await sahipHesabiAc(veritabani, { eposta, sifre });
  console.log(`açıldı      sahip paneli: ${eposta}`);
  console.log(`şifre       ${sifre}`);
  console.log("Şifre bir daha gösterilmez, güvenli bir yere yazın.");
} catch (hata) {
  const mesaj = hata instanceof BilinenHata ? hataMesajlari[hata.kod] : undefined;
  console.error(mesaj ?? (hata as Error).message);
  process.exitCode = 1;
} finally {
  await veritabani.$client.end();
}
