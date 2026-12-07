// Sahip panelinin olaylarını sunucuda, panele girmeden okur ve kapatır (kart 0443). Araç çalışan sahip kutusunda
// (docker exec) çalışır, panelin servisiyle kapatır, kapatan "sunucu aracı" yazılır; veritabanına elle yazılmaz.
//
//   pnpm sunucu-sahip-acik-olaylar
//   pnpm sunucu-sahip-olay-kapat <olay kimliği> <not dosyası>
//   pnpm sunucu-sahip-olay-ac <olay dosyası>                  { "baslik", "tur", "onem", "siteler", "baslangic" }
//   pnpm sunucu-sahip-olay-haberi <olay kimliği> <haber dosyası> { "yer", "tur", "konu", "metin" }
//
// Not dosyası beş alanlı JSON'dur: { "neOldu", "neden", "yapilanlar", "etkisi", "acilanKartlar" }. Not ssh'ın
// girdisinden gider, kabuğa yazılmaz. Kurallar (boş, uzun, kişisel veri, kapanmış olay) servistedir; ihlalde hiçbir
// şey yazılmaz ve araç alanın adıyla söyler.
import { readFileSync } from "node:fs";
import { kimlikMi } from "../cekirdek/veritabani/kimlik-bicimi.ts";
import {
  haberGirdisiniOku,
  kapanisNotunuOku,
  olayGirdisiniOku,
} from "../sahip-paneli/olaylar/arac.ts";
import { sahipEtkiniOku } from "./on-kapi.mts";
import { sahipKutusu } from "./sahip-paneli-adlari.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";

// Sunucudaki komut: yalnız sabit işler ve biçimi denetlenmiş kimlik kabuğa girer.
export const sahipOlayKomutu = (
  no: number,
  is: { tur: "liste" } | { tur: "ac" } | { tur: "kapat" | "haber"; kimlik: string },
): string => {
  if (!Number.isInteger(no) || no < 1) throw new Error(`Geçersiz yayın numarası: ${no}`);
  const kutu = sahipKutusu(no);
  if (is.tur === "liste") return `docker exec ${kutu} node sahip/sunucuda.mjs acik-olaylar`;
  if (is.tur === "ac") return `docker exec -i ${kutu} node sahip/sunucuda.mjs olay-ac`;
  if (!kimlikMi(is.kimlik)) throw new Error(`Geçersiz olay kimliği: ${is.kimlik}`);
  const komut = is.tur === "kapat" ? "olay-kapat" : "olay-haberi";
  return `docker exec -i ${kutu} node sahip/sunucuda.mjs ${komut} ${is.kimlik.toLowerCase()}`;
};

if (import.meta.main) {
  try {
    const [islem, kimlik, dosya] = process.argv.slice(2);
    const [sunucu] = kayitlariOku();
    if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
    const no = sahipEtkiniOku(sunucu.ipv4);
    if (no === undefined) throw new Error("Sahip paneli yayında değil.");
    let sonuc: ReturnType<typeof sshKomutu>;
    if (islem === "liste" && kimlik === undefined) {
      sonuc = sshKomutu(sunucu.ipv4, sahipOlayKomutu(no, { tur: "liste" }));
    } else if (islem === "ac" && kimlik !== undefined && dosya === undefined) {
      // Tek argüman olay dosyasıdır.
      const metin = readFileSync(kimlik, "utf8");
      olayGirdisiniOku(metin);
      sonuc = sshKomutu(sunucu.ipv4, sahipOlayKomutu(no, { tur: "ac" }), { girdi: metin });
    } else if (islem === "haber" && kimlik !== undefined && dosya !== undefined) {
      const metin = readFileSync(dosya, "utf8");
      haberGirdisiniOku(metin);
      sonuc = sshKomutu(sunucu.ipv4, sahipOlayKomutu(no, { tur: "haber", kimlik }), {
        girdi: metin,
      });
    } else if (islem === "kapat" && kimlik !== undefined && dosya !== undefined) {
      const metin = readFileSync(dosya, "utf8");
      // Bilgisayarda da biçim denetlenir: bozuk dosya sunucuya gitmez.
      kapanisNotunuOku(metin);
      sonuc = sshKomutu(sunucu.ipv4, sahipOlayKomutu(no, { tur: "kapat", kimlik }), {
        girdi: metin,
      });
    } else {
      throw new Error(
        "Kullanım: pnpm sunucu-sahip-acik-olaylar | pnpm sunucu-sahip-olay-ac <olay dosyası> | pnpm sunucu-sahip-olay-haberi <olay kimliği> <haber dosyası> | pnpm sunucu-sahip-olay-kapat <olay kimliği> <not dosyası>",
      );
    }
    process.stdout.write(sonuc.stdout);
    process.stderr.write(sonuc.stderr);
    process.exitCode = sonuc.status === 0 ? 0 : 1;
  } catch (hata) {
    console.error((hata as Error).message);
    process.exitCode = 1;
  }
}
