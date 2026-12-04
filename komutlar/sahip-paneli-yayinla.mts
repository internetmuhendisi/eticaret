// Sahip panelini yayınlar (kart 0398, karar 0237).
//
//   pnpm sahip-paneli-yayinla
//
// Sitenin yayınıyla aynı kilitler: kontrol hattı bu kayıt için yeşil, kaydedilmemiş değişiklik yok, hat dosyası ana
// daldakiyle aynı, ardından hızlı sunucu denetimi yeşil (yalnız sahip panelinin kendi ölçümleri kırmızıysa sürer:
// bozuk panele düzeltme yayınlanabilmeli). Görüntü bu kaydın çekirdeğidir. Yayın komutu: sahip-paneli-yayini.mts.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { provaSatiriMi } from "./on-kapi.mts";
import { sahipOlcumOneki } from "./sahip-paneli-adlari.mts";
import { sahipPaneliniYayinla } from "./sahip-paneli-yayini.mts";
import { kok, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import { yayinGoruntusunuHazirla, yayinKilitleri } from "./yayin-hazirligi.mts";

try {
  const kayit = yayinKilitleri();
  console.log(`kilitler    geçti (kayıt ${kayit.slice(0, 12)})`);
  const [sunucu] = sunuculariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const denetim = spawnSync("node", [join(kok, "komutlar", "sunucu-denetle.mts"), "--hizli"], {
    encoding: "utf8",
  });
  const kalanlar = (denetim.stdout ?? "").split("\n").filter((satir) => satir.startsWith("HATA"));
  const ozet = (denetim.stdout ?? "").match(/Denetim kırmızı: (\d+) ölçüm tutmadı\./);
  const tamamlandi =
    ozet !== null && Number(ozet[1]) === kalanlar.length && !denetim.stderr?.trim();
  const sahibinki = (satir: string) => satir.includes(sahipOlcumOneki) || provaSatiriMi(satir);
  if (
    denetim.status !== 0 &&
    (!tamamlandi || kalanlar.length === 0 || !kalanlar.every(sahibinki))
  ) {
    throw new Error(
      `Sunucu denetimi kırmızı, yayın yapılmaz:\n  ${kalanlar.filter((k) => !sahibinki(k)).join("\n  ") || denetim.stderr.trim()}`,
    );
  }
  console.log(
    denetim.status === 0
      ? "denetim     sunucu denetimi yeşil"
      : `denetim     yalnız sahip paneli kırmızı, yayın sürüyor: ${kalanlar.join("; ")}`,
  );
  const etiket = yayinGoruntusunuHazirla(cekirdekSurumu, kayit);
  const yayin = await sahipPaneliniYayinla({
    ipv4: sunucu.ipv4,
    etiket,
    kayit,
    surum: cekirdekSurumu,
    yaz: (satir) => console.log(satir),
  });
  if (yayin.sonuc !== "basarili") throw new Error(`Yayın ${yayin.no} başarısız: ${yayin.neden}`);
  console.log(`yayında     sahip paneli yayın ${yayin.no}, sürüm ${yayin.surum}`);
  if (yayin.neden) console.log(yayin.neden);
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
