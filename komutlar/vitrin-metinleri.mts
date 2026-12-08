// Vitrinin tarayıcı koduna giden metin dosyasını tr.json'dan üretir (kart 0253, karar 0152): her dil için yalnız
// vitrinMetinBolumleri. Metinler yine yalnız tr.json'da yazılır; bu dosya elle değiştirilmez. tr.json değişince
// çalıştırılır; testi (cekirdek/metinler/testler/vitrin-metinleri.test.ts) eski kalan dosyayı yakalar.
// Aynı komut sahip panelinin tarayıcı metinlerini de üretir (kart 0413): sahip-metinleri.json yalnız sahip panelinin
// tarayıcı kodunun kullandığı anahtarlardır (cekirdek/metinler/sahip-metinleri-uret.ts).
// Çalıştırma: pnpm vitrin-metinleri
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { sahipMetinleriniUret } from "../cekirdek/metinler/sahip-metinleri-uret.ts";
import { vitrinMetinleriniUret } from "../cekirdek/metinler/vitrin-metinleri-uret.ts";

const yol = join(import.meta.dirname, "..", "cekirdek", "metinler", "vitrin-metinleri.json");
writeFileSync(yol, `${JSON.stringify(vitrinMetinleriniUret(), null, 2)}\n`);
console.log(`yazıldı     ${yol}`);

const sahipYolu = join(import.meta.dirname, "..", "cekirdek", "metinler", "sahip-metinleri.json");
writeFileSync(sahipYolu, `${JSON.stringify(sahipMetinleriniUret(), null, 2)}\n`);
console.log(`yazıldı     ${sahipYolu}`);
