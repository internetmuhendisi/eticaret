// Haftalık denetimin rapor anahtarını üç yere kurar (kart 0425, karar 0249): bilgisayarın .env'i, sunucudaki sahip
// panelinin gizli bilgi klasörü ve GitHub'ın gizli bilgisi (DENETIM_RAPOR_ANAHTARI). Raporun gideceği adresi de
// GitHub'ın değişkeni olarak yazar (DENETIM_RAPOR_ADRESI).
//
//   pnpm sunucu-sahip-denetim-anahtari [--yenile]
//
// .env'de anahtar yoksa (ya da --yenile verildiyse) 32 baytlık rastgele anahtar üretilir ve .env'e yazılır. Değer
// sunucuya ssh'ın girdisinden, GitHub'a gh'nin girdisinden gider: komut satırında, ekranda ve günlükte görünmez.
// Kutu dosyayı bir sonraki yayında bağlar (pnpm sahip-paneli-yayinla). Yeni anahtar kurulunca eski anahtarla gelen
// rapor reddedilir; üç yer aynı çalışmada yazılır.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { dosyaKurmaAdimlari } from "./gizli-bilgi.mts";
import { sahipAdresi, yayinKilidiyle } from "./on-kapi.mts";
import { sahipAdi, sahipKullanicisi, sahipOrtami } from "./sahip-paneli-adlari.mts";
import {
  sahipDenetimAnahtari,
  sahipDenetimAnahtariEnvAdi,
  sahipDenetimAnahtariYolu,
} from "./sahip-paneli-yayini.mts";
import { kayitlariOku, kok, sshKomutu } from "./sunucu.mts";

export const denetimAdresiDegiskeni = "DENETIM_RAPOR_ADRESI";

// .env'in metninde anahtarın satırını yazar ya da değiştirir; öteki satırlara dokunmaz.
export const envSatiriniYaz = (metin: string, ad: string, deger: string): string => {
  const satir = `${ad}=${deger}`;
  const kalip = new RegExp(`^${ad}=.*$`, "m");
  if (kalip.test(metin)) return metin.replace(kalip, satir);
  return `${metin}${metin === "" || metin.endsWith("\n") ? "" : "\n"}${satir}\n`;
};

const gh = (args: string[], girdi?: string) => {
  const sonuc = spawnSync("gh", args, { cwd: kok, input: girdi, encoding: "utf8" });
  if (sonuc.status !== 0) throw new Error(`gh ${args[0]} ${args[1]}: ${sonuc.stderr.trim()}`);
};

if (import.meta.main) {
  try {
    const envDosyasi = join(kok, ".env");
    let deger = process.env[sahipDenetimAnahtariEnvAdi]?.trim();
    if (!deger || process.argv.includes("--yenile")) {
      deger = randomBytes(32).toString("base64url");
      const metin = existsSync(envDosyasi) ? readFileSync(envDosyasi, "utf8") : "";
      writeFileSync(envDosyasi, envSatiriniYaz(metin, sahipDenetimAnahtariEnvAdi, deger));
      console.log(`üretildi    ${sahipDenetimAnahtariEnvAdi} .env'e yazıldı`);
    }
    if (/[\r\n]/.test(deger))
      throw new Error(`${sahipDenetimAnahtariEnvAdi} birden çok satır olamaz.`);
    const [sunucu] = kayitlariOku();
    if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
    const yol = sahipDenetimAnahtariYolu();
    const adimlar = dosyaKurmaAdimlari({
      ortam: sahipOrtami,
      klasor: yol.slice(0, yol.lastIndexOf("/")),
      kullanici: sahipKullanicisi,
      dosya: sahipDenetimAnahtari.dosya,
      baslik: `${sahipOrtami}/${sahipAdi}`,
    });
    const anahtar = deger;
    await yayinKilidiyle(sunucu.ipv4, () => {
      const calistir = (komut: string, girdi: string) => {
        const sonuc = sshKomutu(sunucu.ipv4, komut, { girdi });
        if (sonuc.status !== 0) throw new Error(`Sunucuda kurulamadı: ${sonuc.stderr.trim()}`);
        return sonuc;
      };
      calistir("bash -s", adimlar.hazirla);
      calistir(adimlar.yaz, anahtar);
      process.stdout.write(calistir("bash -s", adimlar.bitir).stdout);
    });
    gh(["secret", "set", sahipDenetimAnahtariEnvAdi], anahtar);
    console.log(`kuruldu     GitHub gizli bilgisi ${sahipDenetimAnahtariEnvAdi}`);
    gh(["variable", "set", denetimAdresiDegiskeni, "--body", `https://${sahipAdresi}`]);
    console.log(`kuruldu     GitHub değişkeni ${denetimAdresiDegiskeni}=https://${sahipAdresi}`);
    console.log("bilgi       kutu anahtarı bir sonraki yayında bağlar: pnpm sahip-paneli-yayinla");
  } catch (hata) {
    console.error((hata as Error).message);
    process.exitCode = 1;
  }
}
