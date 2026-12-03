// Sunucuda altyapı sahibinin sahip paneli şifresini yeniden üretir (kart 0408): şifre unutulunca ya da bir yerde
// görününce. Eski şifre ve bütün oturumlar geçmez. Telefon da kaybolduysa --iki-asama-sifirla iki aşamalı girişi ve
// yedek kodları siler, ilk girişte yeniden kurulur.
//
//   pnpm sunucu-sahip-sifre-yenile [--iki-asama-sifirla]
//
// Şifre sunucuda üretilir ve yalnız bu komutun çıktısında bir kez görünür. Komutu kullanıcı kendi terminalinde, ayrı bir
// pencerede çalıştırır: Claude Code'da "!" önekiyle çalıştırılırsa çıktı sohbete girer (kart 0408).
import { sahipSifreYenileBetigi } from "./sahip-paneli-yayini.mts";
import { sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";

const argumanlar = process.argv.slice(2);
try {
  const bilinmeyen = argumanlar.filter((arguman) => arguman !== "--iki-asama-sifirla");
  if (bilinmeyen.length > 0) {
    throw new Error("Kullanım: pnpm sunucu-sahip-sifre-yenile [--iki-asama-sifirla]");
  }
  const [sunucu] = sunuculariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const sonuc = sshKomutu(sunucu.ipv4, "bash -s", {
    girdi: sahipSifreYenileBetigi(sunucu.ipv4, argumanlar.includes("--iki-asama-sifirla")),
  });
  process.stdout.write(sonuc.stdout);
  if (sonuc.status !== 0) throw new Error(sonuc.stderr.trim() || "şifre yenilenemedi");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
