// Bir sitenin sunucudaki veritabanını açar ve değişikliklerini uygular (kart 0039, karar 0034).
//
//   pnpm sunucu-veritabani <site klasörü> <ortam>
//
// Tekrar çalıştırılabilir: var olan gizli bilgiye, veritabanına ve uygulanmış değişikliğe
// dokunmaz; yalnız eksik olanı kurar ve bekleyen değişiklikleri uygular. Şimdilik yalnız
// deneme ortamında veritabanı vardır (sunucu-veritabani.mts, veritabaniOrtamlari).
// Yayındaki siteye yalnız yayındaki çekirdeğin görüntüsüyle dokunur (kart 0355, kural kart 0058'in): başka bir çekirdeğin
// değişiklikleri yayın yapılmadan çalışan sitenin veritabanını değiştirirdi; komut hiçbir şeye dokunmadan durur, yeni
// çekirdeğin değişiklikleri yayınla gider. Görüntü sunucuya komutun kendi etiketiyle gider, sürümün etiketi kaymaz.

import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { siteNumarasiAl } from "./gizli-bilgi.mts";
import { kayitlariOku } from "./sunucu.mts";
import {
  kendiEtiketi,
  kendiEtiketiniKaldir,
  siteVeritabaniniHazirla,
  veritabaniOrtamlari,
} from "./sunucu-veritabani.mts";
import { sitedeKullanilirMi } from "./yayindaki-cekirdek.mts";

try {
  const [klasor, ortam] = process.argv.slice(2);
  const ortamlar: readonly string[] = veritabaniOrtamlari;
  if (!klasor || !ortam || !ortamlar.includes(ortam)) {
    throw new Error(
      `Kullanım: pnpm sunucu-veritabani <site klasörü> <${veritabaniOrtamlari.join("|")}>`,
    );
  }
  const sonuc = siteKlasorunuDogrula(klasor);
  if (!sonuc.gecerli) throw new Error(`${klasor} geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
  const { kodAdi, cekirdekSurumu } = sonuc.site.kimlik;
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const ortami = ortam as (typeof veritabaniOrtamlari)[number];
  // Etiket siteye özeldir: iki site için aynı anda çalışan komutlar birbirinin etiketini silmez.
  const etiket = kendiEtiketi(cekirdekSurumu, `vt-${kodAdi}`);
  try {
    const karar = sitedeKullanilirMi(sunucu.ipv4, ortami, kodAdi, {
      surum: cekirdekSurumu,
      etiket,
    });
    if (!karar.kullanilir) {
      throw new Error(
        `${kodAdi} yayında ve bu görüntü yayındaki çekirdek değil (${karar.neden}); veritabanına dokunulmadı. Yeni çekirdeğin değişiklikleri yayınla gider: pnpm yayinla ${klasor} ${ortam}`,
      );
    }
    const { yeni, toplam } = siteVeritabaniniHazirla(
      sunucu.ipv4,
      ortami,
      { kodAdi, numara: siteNumarasiAl(kodAdi), surum: cekirdekSurumu, etiket },
      (satir) => console.log(satir),
    );
    console.log(`güncellendi ${ortam}/${kodAdi}: ${yeni} yeni değişiklik, toplam ${toplam}.`);
  } finally {
    kendiEtiketiniKaldir(sunucu.ipv4, etiket);
  }
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
