// Sunucuda altyapı sahibinin sahip paneli hesabını açar (kart 0398, karar 0237): yalnız bir kez, kayıt ve davet yoktur.
//
//   pnpm sunucu-sahip-hesabi-ac <e-posta>
//
// Şifre sunucuda üretilir ve yalnız bu komutun çıktısında bir kez görünür: komutu kullanıcı kendi terminalinde, ayrı bir
// pencerede çalıştırır; Claude Code'da "!" önekiyle çalıştırılırsa çıktı sohbete girer (kart 0408). Çıktı kayda ve
// günlüğe girmez. İlk girişte iki aşamalı giriş kurulur.
import { sahipHesabiAcBetigi } from "./sahip-paneli-yayini.mts";
import { sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";

const [eposta] = process.argv.slice(2);
try {
  if (!eposta) throw new Error("Kullanım: pnpm sunucu-sahip-hesabi-ac <e-posta>");
  const [sunucu] = sunuculariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const sonuc = sshKomutu(sunucu.ipv4, "bash -s", {
    girdi: sahipHesabiAcBetigi(sunucu.ipv4, eposta),
  });
  process.stdout.write(sonuc.stdout);
  if (sonuc.status !== 0) throw new Error(sonuc.stderr.trim() || "hesap açılamadı");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
