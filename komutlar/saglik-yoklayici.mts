// Ayrı süreçte sağlık yoklaması (güncelleme denemesi, kart 0403). Ana süreç sunucu komutlarını beklerken (spawnSync)
// olay döngüsü durur; yoklama bu yüzden ayrı süreçtedir ve sonuçları dosyaya yazar (boru dolup yoklamayı
// durdurmasın). Süreç öldürülene kadar her adrese iki saniyede bir sorar.
//
//   node komutlar/saglik-yoklayici.mts <sunucu ipv4> <çıktı dosyası> <adres>...
//
// Her satır: <an (ms)> <adres> <durum kodu ya da "yok">. Bir istek en çok beş saniye bekler.
import { appendFileSync } from "node:fs";
import { request } from "node:https";
import { setTimeout as uyu } from "node:timers/promises";

export const yoklamaAraligiMs = 2_000;
export const yoklamaSuresiMs = 5_000;
export const saglikYolu = "/kapi/herkese-acik/saglik";

const sor = (ipv4: string, adres: string): Promise<string> =>
  new Promise((coz) => {
    const istek = request(
      {
        host: ipv4,
        servername: adres,
        port: 443,
        path: saglikYolu,
        headers: { host: adres },
        timeout: yoklamaSuresiMs,
      },
      (yanit) => {
        yanit.resume();
        yanit.on("end", () => coz(String(yanit.statusCode ?? "yok")));
      },
    );
    istek.on("timeout", () => istek.destroy(new Error("süre")));
    istek.on("error", () => coz("yok"));
    istek.end();
  });

if (import.meta.main) {
  const [ipv4, dosya, ...adresler] = process.argv.slice(2);
  if (!ipv4 || !dosya || adresler.length === 0) {
    throw new Error("Kullanım: node komutlar/saglik-yoklayici.mts <ipv4> <dosya> <adres>...");
  }
  for (;;) {
    const sonuclar = await Promise.all(adresler.map((a) => sor(ipv4, a)));
    const an = Date.now();
    appendFileSync(dosya, adresler.map((a, i) => `${an} ${a} ${sonuclar[i]}\n`).join(""));
    await uyu(yoklamaAraligiMs);
  }
}
