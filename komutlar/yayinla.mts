// Bir siteyi yayınlar (kart 0021, karar 0035).
//
//   pnpm yayinla siteler/<kod adı> deneme [--yedekten-onayli]
//
// --yedekten-onayli: yayın geri alınamayan ("yedekten") veritabanı değişikliği getiriyorsa ister; komut önce sitenin
// yedeğini alır, sonra uygular (karar 0244). Onaysız komut sunucuya bir şey kurmadan durur, değişikliklerin adını söyler (başarısız yayın satırı yazılır).
//
// Önce kilitler: kontrol hattı bu kayıt için yeşil, kaydedilmemiş değişiklik yok, hat dosyası ana
// daldakiyle aynı (yayin-hazirligi.mts), ardından hızlı sunucu denetimi yeşil. Site klasörü ve görüntü bu kayıttan gelir; sürüm yalnız
// kimlik dosyasından okunur. Sağlık kontrolü geçmezse eski kutu çalışmaya devam eder ve komut
// sebebi söyleyip kırmızı biter. Her çalıştırma yayın kaydına yazılır. Şimdilik yalnız deneme
// ortamına yayın yapılır (kullanıcı kararı).
//
// Kimlikteki sürüm bu çekirdekten eskiyse (kart 0436, karar 0252) çekirdek deneme sitesinde o sürümü kuran yayının
// kaydından gelir (yayin-hazirligi.mts, "Eski sürümün yayını"); kurallar tutmazsa sunucuya dokunulmadan durulur.

import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { cekirdekIzi } from "./cekirdek-izi.mts";
import { siteNumarasiAl } from "./gizli-bilgi.mts";
import { denemeSitesiKodu } from "./guncelleme.mts";
import { yayiniDurdurmayanSatir, yayinOrtami } from "./on-kapi.mts";
import { kok, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import { kayitlariOku, yayinla } from "./yayin.mts";
import {
  asilAdresKilidi,
  denemedekiSurumYayini,
  eskiCekirdegiHazirla,
  eskiSurumHatalari,
  kayittanSiteKlasoru,
  siteKlasoruFarklari,
  yayinGoruntusunuHazirla,
  yayinKilitleri,
} from "./yayin-hazirligi.mts";

let gecici: string | undefined;
let eskiGecici: string | undefined;
let eskiKopyayiKaldir: (() => string | undefined) | undefined;
try {
  const [klasor, ortam] = process.argv.slice(2);
  const secenekler = process.argv.slice(4);
  if (!klasor || ortam !== yayinOrtami || secenekler.some((s) => s !== "--yedekten-onayli")) {
    throw new Error(`Kullanım: pnpm yayinla siteler/<kod adı> ${yayinOrtami} [--yedekten-onayli]`);
  }
  const kayit = yayinKilitleri();
  console.log(`kilitler    geçti (kayıt ${kayit.slice(0, 12)})`);
  const yerel = kayittanSiteKlasoru(kayit, klasor);
  gecici = dirname(dirname(yerel));
  const sonuc = siteKlasorunuDogrula(yerel);
  if (!sonuc.gecerli) throw new Error(`${klasor} geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
  const { kimlik } = sonuc.site;
  const [sunucu] = sunuculariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  // Kimlikteki asıl adres (karar 0202) sunucuya çözülmeden yayın yapılmaz.
  const asilAdres = await asilAdresKilidi(kimlik.adresler.canli, sunucu);
  if (asilAdres) console.log(`asıl adres  ${asilAdres} sunucuya çözülüyor`);
  // Sunucu denetimi kırmızıysa yayın yapılmaz (hızlı kapı taramasıyla, yaklaşık bir dakika).
  // Yalnız bu sitenin yayındaki kutusuyla ilgili bir ölçüm kırmızıysa yayın sürer: bozuk bir
  // siteye düzeltme yayınlanabilmeli.
  const denetim = spawnSync("node", [join(kok, "komutlar", "sunucu-denetle.mts"), "--hizli"], {
    encoding: "utf8",
  });
  const kalanlar = (denetim.stdout ?? "").split("\n").filter((satir) => satir.startsWith("HATA"));
  // Süzgeç yalnız denetim sonuna kadar çalıştıysa geçerlidir: özet satırındaki sayı HATA satırlarının
  // sayısıyla aynı olmalı, hata çıktısı boş olmalı. Sitenin numarası yoksa süzgeç geçirmez.
  const ozet = (denetim.stdout ?? "").match(/Denetim kırmızı: (\d+) ölçüm tutmadı\./);
  const tamamlandi =
    ozet !== null && Number(ozet[1]) === kalanlar.length && !denetim.stderr?.trim();
  const buSiteninki = (satir: string) =>
    yayiniDurdurmayanSatir(satir) ||
    ((satir.includes(`${yayinOrtami}/${kimlik.kodAdi} yayındaki kutusu`) ||
      satir.includes(`${yayinOrtami}/${kimlik.kodAdi} arka plan kutusu`)) &&
      !satir.includes("site numarası yok"));
  if (
    denetim.status !== 0 &&
    (!tamamlandi || kalanlar.length === 0 || !kalanlar.every(buSiteninki))
  ) {
    throw new Error(
      `Sunucu denetimi kırmızı, yayın yapılmaz:\n  ${kalanlar.filter((k) => !buSiteninki(k)).join("\n  ") || denetim.stderr.trim()}`,
    );
  }
  console.log(
    denetim.status === 0
      ? "denetim     sunucu denetimi yeşil"
      : `denetim     yalnız bu sitenin kutusu kırmızı, düzeltme yayını sürüyor: ${kalanlar.join("; ")}`,
  );
  let etiket: string;
  let cekirdekKaydi = kayit;
  let siteKlasoru = yerel;
  let eskiSurum: { siteKaydi: string; degisiklikKlasoru: string } | undefined;
  if (kimlik.cekirdekSurumu === cekirdekSurumu) {
    etiket = yayinGoruntusunuHazirla(kimlik.cekirdekSurumu, kayit);
  } else {
    const denemeYayini = denemedekiSurumYayini(
      kayitlariOku(sunucu.ipv4, yayinOrtami, denemeSitesiKodu),
      kimlik.cekirdekSurumu,
    );
    let iz: string | undefined;
    let ataMi = false;
    let farklar: string[] = [];
    if (denemeYayini !== undefined) {
      const k = denemeYayini.kayit;
      ataMi = spawnSync("git", ["-C", kok, "merge-base", "--is-ancestor", k, kayit]).status === 0;
      try {
        iz = cekirdekIzi(kok, k);
      } catch {
        iz = undefined;
      }
      if (ataMi) {
        // Demo paketleri çekirdeğin kaydından; site klasörü iki kayıtta karşılaştırılır.
        if (gecici) rmSync(gecici, { recursive: true, force: true });
        siteKlasoru = kayittanSiteKlasoru(kayit, klasor, k);
        gecici = dirname(dirname(siteKlasoru));
        const eski = kayittanSiteKlasoru(k, klasor, k);
        eskiGecici = dirname(dirname(eski));
        farklar = siteKlasoruFarklari(siteKlasoru, eski);
      }
    }
    const hatalar = eskiSurumHatalari({
      surum: kimlik.cekirdekSurumu,
      cekirdek: cekirdekSurumu,
      kodAdi: kimlik.kodAdi,
      denemeSitesi: denemeSitesiKodu,
      denemeYayini,
      ataMi,
      iz,
      farklar,
    });
    if (hatalar.length > 0 || denemeYayini === undefined) {
      throw new Error(`Eski sürümün yayını yapılmaz:\n  ${hatalar.join("\n  ")}`);
    }
    cekirdekKaydi = denemeYayini.kayit;
    console.log(
      `eski sürüm  ${kimlik.cekirdekSurumu}: çekirdek ${cekirdekKaydi.slice(0, 12)} (deneme sitesinin yayın ${denemeYayini.no}), site klasörü ${kayit.slice(0, 12)}`,
    );
    const hazir = eskiCekirdegiHazirla(kimlik.cekirdekSurumu, cekirdekKaydi);
    eskiKopyayiKaldir = hazir.kaldir;
    etiket = hazir.etiket;
    eskiSurum = {
      siteKaydi: kayit,
      degisiklikKlasoru: join(hazir.klasor, "cekirdek", "veritabani", "degisiklikler"),
    };
  }
  const yayin = await yayinla({
    ipv4: sunucu.ipv4,
    ortam: yayinOrtami,
    kimlik,
    siteNumarasi: siteNumarasiAl(kimlik.kodAdi),
    klasor: siteKlasoru,
    etiket,
    kayit: cekirdekKaydi,
    ...(eskiSurum ? { eskiSurum } : {}),
    yedektenOnayli: secenekler.includes("--yedekten-onayli"),
    yaz: (satir) => console.log(satir),
  });
  if (yayin.sonuc !== "basarili") throw new Error(`Yayın ${yayin.no} başarısız: ${yayin.neden}`);
  console.log(`yayında     ${kimlik.kodAdi} yayın ${yayin.no}, sürüm ${yayin.surum}`);
  if (yayin.neden) console.log(yayin.neden);
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
} finally {
  // Kayıttan çıkarılan geçici klasörler ve eski çekirdeğin kopyası silinir.
  if (gecici) rmSync(gecici, { recursive: true, force: true });
  if (eskiGecici) rmSync(eskiGecici, { recursive: true, force: true });
  const kalan = eskiKopyayiKaldir?.();
  if (kalan) console.error(`uyarı: eski çekirdeğin kopyası kaldırılamadı: ${kalan}`);
}
