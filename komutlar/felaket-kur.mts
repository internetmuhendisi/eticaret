// Yedeklerden sunucu kurmak (kart 0445; tarif komutlar/felaket-kurulumu.mts, plan planlar/felaket-kurulumu.md).
//
//   pnpm felaket-kur --prova              Kuru: hiçbir sunucuya dokunmaz. İkinci kopyadan (R2) yedekleri ve gizli
//                                         kopyayı yalnız okuyan anahtarla okur, her adımın ve her sitenin planını yazar.
//   pnpm felaket-kur --gercek [--ana-dustu]
//                                         Aynısı, gerçek felaketin planı. --ana-dustu: ana sunucunun veri merkezi
//                                         düştü, sunucu öteki Alman veri merkezinde açılır (karar 0260).
//   ... --onayli                          Çalıştırır. Yarıda kalırsa aynı komut kaldığı adımdan sürer.
//   ... --son-adim=<kod>                  Bu adım bitince durur.
//   ... --adim-onayi=<kod>                Gerçek kipte dışarıyı değiştiren adımın onayı.
//
// Prova geçici sunucuda, geçici adreslerle (*.felaket.<alan>) ve dış etkiler kapalı çalışır; korumaları tarifte.

import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { type Saglik, saglikHatasi } from "../sahip-paneli/bekci/sunucu-kurallari.ts";
import { yayinKayitlariniCoz } from "../sahip-paneli/sunucu-kayitlari.ts";
import { depodakiler, depodanOku } from "./depo-okuma.mts";
import {
  durumuOku,
  durumuYaz,
  type FelaketKipi,
  type FelaketSunucusuTanimi,
  felaketAdimlari,
  felaketKayitDosyasi,
  felaketSunucusuTanimi,
  gercekKonum,
  gizliKopyadanKurulurMu,
  planHatalari,
  planSatirlari,
  type SitePlani,
  sitePlani,
} from "./felaket-kurulumu.mts";
import { type FelaketIsleri, felaketiYurut, sureSatirlari } from "./felaket-yurutucu.mts";
import {
  type Ortam,
  ortamMi,
  sahipUretmeBetigi,
  siteNumarasiAl,
  uretmeBetigi,
} from "./gizli-bilgi.mts";
import { gizliKopyadanKayit, gizliKopyadanSuz, gizliKopyaYollari } from "./gizli-kopya-acma.mts";
import { hataIzlemeOrtamlari, hataIzlemeyiKur } from "./hata-izleme.mts";
import { denemeAdresi, onKapiyiKur, sahipAdresi, yayinKilidiyle } from "./on-kapi.mts";
import { provaDepoAnahtarlari } from "./prova-sunucusu.mts";
import { sahipAdi } from "./sahip-paneli-adlari.mts";
import { sahipPaneliniYayinla, sahipVeritabaniAcmaBetigi } from "./sahip-paneli-yayini.mts";
import {
  felaketProvasiDegiskeni,
  felaketProvasiMi,
  kayitlariOku,
  kok,
  sshKomutu,
} from "./sunucu.mts";
import { sunucuyuAc } from "./sunucu-acma.mts";
import {
  siteAcmaBetigi,
  sunucudaCalistir,
  veritabaniKutusu,
  veritabaniKutusunuKur,
} from "./sunucu-veritabani.mts";
import { yayinla } from "./yayin.mts";
import { eskiCekirdegiHazirla, kayittanSiteKlasoru } from "./yayin-hazirligi.mts";
import {
  acmaAnahtariniOku,
  ayariOku,
  bosaYerlestirmeBetigi,
  depoAnahtarlari,
  depoAyariMetni,
  gizliKopyaAdi,
  ikinciDepoAnahtarlari,
  ikinciDepoAyariMetni,
  kurmaBetigi,
  okunanDepoyuSec,
  provaYap,
  yanaAcmaBetigi,
  yanDosyalariGetirmeBetigi,
  yedekVeritabaniAdi,
} from "./yedek.mts";

export type FelaketGirdisi = {
  kip: FelaketKipi;
  anaDustu: boolean;
  onayli: boolean;
  adimOnaylari: string[];
  sonAdim: string | undefined;
};

export const girdiyiOku = (argumanlar: string[]): FelaketGirdisi => {
  const bilinen = ["--prova", "--gercek", "--ana-dustu", "--onayli"];
  const sonAdim = argumanlar.find((a) => a.startsWith("--son-adim="))?.slice("--son-adim=".length);
  if (sonAdim !== undefined && !felaketAdimlari.some((a) => a.kod === sonAdim))
    throw new Error(`Bilinmeyen adım: ${sonAdim}`);
  const adimOnaylari = argumanlar
    .filter((a) => a.startsWith("--adim-onayi="))
    .map((a) => a.slice("--adim-onayi=".length));
  const bilinmeyen = argumanlar.filter(
    (a) => !bilinen.includes(a) && !a.startsWith("--adim-onayi=") && !a.startsWith("--son-adim="),
  );
  if (bilinmeyen.length > 0) throw new Error(`Bilinmeyen seçenek: ${bilinmeyen.join(" ")}`);
  const prova = argumanlar.includes("--prova");
  const gercek = argumanlar.includes("--gercek");
  if (prova === gercek) throw new Error("Kip seçin: --prova ya da --gercek.");
  if (prova && argumanlar.includes("--ana-dustu"))
    throw new Error("--ana-dustu yalnız --gercek ile verilir.");
  return {
    kip: prova ? "prova" : "gercek",
    anaDustu: argumanlar.includes("--ana-dustu"),
    onayli: argumanlar.includes("--onayli"),
    adimOnaylari,
    sonAdim,
  };
};

// Her ortamın en yeni gizli kopyası ve her sitenin planı, ikinci kopyadan okunarak. Hiçbir sunucuya bağlanmaz.
export const planiOku = (): { gizliKopyalar: Record<string, string>; planlar: SitePlani[] } => {
  const ayar = ayariOku();
  const gizliKopyalar: Record<string, string> = {};
  const planlar: SitePlani[] = [];
  for (const [ortam, siteler] of Object.entries(ayar.siteler)) {
    const kodlar = Object.keys(siteler ?? {});
    if (kodlar.length === 0) continue;
    const son = depodakiler(`${ortam}/${gizliKopyaAdi}`).at(-1);
    if (!son) throw new Error(`${ortam}: ikinci kopyada gizli kopya yok (karar 0259).`);
    gizliKopyalar[ortam] = son.ad;
    const paket = depodanOku(`${ortam}/${gizliKopyaAdi}/${son.ad}`);
    for (const kodAdi of kodlar) {
      const kayitYolu =
        kodAdi === sahipAdi ? "sahip/kayit.jsonl" : `yayin/${ortam}/${kodAdi}/kayit.jsonl`;
      let kayitlar: ReturnType<typeof yayinKayitlariniCoz> = [];
      try {
        kayitlar = yayinKayitlariniCoz(gizliKopyadanKayit(paket, kayitYolu));
      } catch {
        // Kayıt pakette yoksa site yayınlanmamıştır; planın hatası söyler.
      }
      planlar.push(
        sitePlani({
          ortam,
          kodAdi,
          dosyalar: depodakiler(`${ortam}/${kodAdi}`),
          ozetler: depodakiler(`${ortam}/${kodAdi}/ozetler`).map((d) => d.ad),
          kayitlar,
        }),
      );
    }
  }
  return { gizliKopyalar, planlar };
};

const ortami = (deger: string): Ortam => {
  if (!ortamMi(deger)) throw new Error(`Bilinmeyen ortam: ${deger}`);
  return deger;
};
const yaz = (satir: string): void => console.log(satir);

// Gerçek işler: her biri var olan parçayı felaket sunucusunun adresiyle çağırır. Provada komut kendini
// ALTYAPI_FELAKET_PROVASI=1 ile yeniden başlatır (calistir): kayıt okuyan her parça felaket sunucusunu görür,
// adresler felaket alanındadır, ana sunucunun ön kapısı kurulamaz.
export const gercekIsler = (
  kip: FelaketKipi,
  tanim: FelaketSunucusuTanimi,
  gizliKopyalar: Record<string, string>,
): FelaketIsleri => {
  // Provada yedekler yalnız okuyan anahtarla ikinci kopyadan okunur; gerçekte asıl depodan (karar 0260).
  if (kip === "prova") okunanDepoyuSec("ikinci");
  const depoAyari = (): string => {
    const ikinci = ikinciDepoAnahtarlari();
    if (kip === "prova") {
      const { erisim, gizli } = provaDepoAnahtarlari();
      return ikinciDepoAyariMetni(ikinci.hesap, erisim, gizli);
    }
    const { erisim, gizli } = depoAnahtarlari();
    return `${depoAyariMetni(ayariOku().depo.konum, erisim, gizli)}\n${ikinciDepoAyariMetni(ikinci.hesap, ikinci.erisim, ikinci.gizli)}`;
  };
  return {
    sunucuyuAc: () => sunucuyuAc(tanim),
    sunucuAdresi: () => {
      const kayit = kayitlariOku(felaketKayitDosyasi).find((k) => k.ad === tanim.ad);
      if (!kayit) throw new Error(`${tanim.ad} kaydı yok (${felaketKayitDosyasi}).`);
      return kayit.ipv4;
    },
    gizliKopyayiKur: (ipv4, ortam) => {
      const ad = gizliKopyalar[ortam];
      if (!ad) throw new Error(`${ortam}: gizli kopya seçilmedi.`);
      const paket = depodanOku(`${ortam}/${gizliKopyaAdi}/${ad}`);
      const butun = gizliKopyaYollari(paket);
      const yollar = butun.filter((y) => gizliKopyadanKurulurMu(kip, y, ortam));
      // Sahibi ve izni pakettekidir (--numeric-owner -p); var olan klasörün izni değişmez. Gizli klasörler yalnız kök.
      const sonuc = sshKomutu(
        ipv4,
        "sudo sh -c 'set -eu; umask 077; install -d -m 0755 -o root -g root /srv/altyapi; tar -x -p --numeric-owner --no-overwrite-dir -C /srv/altyapi; [ ! -d /srv/altyapi/gizli ] || find /srv/altyapi/gizli -mindepth 0 -maxdepth 2 -type d -exec chmod 0700 {} +; echo gizli=kuruldu'",
        { girdi: gizliKopyadanSuz(paket, yollar), sure: 300_000 },
      );
      if (sonuc.status !== 0 || !sonuc.stdout.includes("gizli=kuruldu"))
        throw new Error(`Gizli kopya kurulamadı: ${sonuc.stderr.trim()}`);
      yaz(
        `kuruldu     gizli kopya ${ortam}/${ad}: ${yollar.length} dosya, ${butun.length - yollar.length} atıldı`,
      );
    },
    veritabaniniKur: (ipv4, ortam, kodlar) => {
      const o = ortami(ortam);
      const ayar = ayariOku();
      const cikti = sunucudaCalistir(
        ipv4,
        kurmaBetigi(ayar, o, depoAyari(), ikinciDepoAnahtarlari().hesap, {
          zamanlayici: kip === "gercek",
        }),
        600_000,
      );
      if (!cikti.includes("yedek=kuruldu")) throw new Error(`Yedek kurulumu bitmedi: ${cikti}`);
      for (const kodAdi of kodlar) {
        const betik =
          kodAdi === sahipAdi
            ? sahipUretmeBetigi(o)
            : uretmeBetigi(o, kodAdi, siteNumarasiAl(kodAdi));
        for (const satir of sunucudaCalistir(ipv4, betik).split("\n")) if (satir.trim()) yaz(satir);
      }
      veritabaniKutusunuKur(ipv4, o, yaz);
      for (const kodAdi of kodlar) {
        yaz(
          sunucudaCalistir(
            ipv4,
            kodAdi === sahipAdi ? sahipVeritabaniAcmaBetigi() : siteAcmaBetigi(o, kodAdi),
          ).trim(),
        );
      }
    },
    adresleriKur: (ipv4) => yayinKilidiyle(ipv4, () => onKapiyiKur(ipv4)),
    hataIzlemeyiKur: (ipv4) =>
      yayinKilidiyle(ipv4, () => {
        for (const ortam of hataIzlemeOrtamlari) hataIzlemeyiKur(ipv4, ortam, yaz);
      }),
    siteyiGeriYukle: (ipv4, p) => {
      if (!p.yedek) throw new Error(`${p.ortam}/${p.kodAdi}: yedek yok.`);
      const o = ortami(p.ortam);
      const anahtar = acmaAnahtariniOku(o, p.kodAdi);
      // Yarıda kalan adım yeniden çalışınca: canlı veritabanında tablo varsa yedek önceki çalışmada yerine
      // konmuştur, yeniden yüklenmez; aşağıdaki karşılaştırma tutmazsa durulur.
      const tablo = sunucudaCalistir(
        ipv4,
        `set -eu\ndocker exec ${veritabaniKutusu(o)} psql -U postgres -d ${yedekVeritabaniAdi(p.kodAdi)} -Atc "select count(*) from information_schema.tables where table_schema not in ('pg_catalog','information_schema')" </dev/null\n`,
      ).trim();
      if (!/^\d+$/.test(tablo)) throw new Error(`${p.kodAdi}: tablo sayısı okunamadı (${tablo}).`);
      if (tablo !== "0")
        yaz(
          `yerinde     ${p.ortam}/${p.kodAdi}: yedek önceki çalışmada konmuş (${tablo} tablo), karşılaştırılıyor`,
        );
      else {
        sunucudaCalistir(ipv4, yanaAcmaBetigi(o, p.kodAdi, p.yedek.ad, anahtar), 900_000);
        if (p.kodAdi !== sahipAdi) {
          const site = { kodAdi: p.kodAdi, numara: siteNumarasiAl(p.kodAdi) };
          const cikti = sunucudaCalistir(
            ipv4,
            yanDosyalariGetirmeBetigi(o, site, anahtar),
            900_000,
          );
          const sayilar = /dosya=(\d+) yerinde=(\d+) indirilen=(\d+)/.exec(cikti);
          if (!sayilar) throw new Error(`Dosyalar getirilemedi: ${cikti.trim()}`);
          yaz(`dosyalar    ${p.kodAdi}: ${sayilar[1]} dosya, ${sayilar[3]} indirildi`);
        }
        const yer = sunucudaCalistir(ipv4, bosaYerlestirmeBetigi(o, p.kodAdi));
        if (!yer.includes("yerlesti=1")) throw new Error(`Yerleştirilemedi: ${yer.trim()}`);
      }
      const prova = provaYap(ipv4, o, p.kodAdi, p.yedek.ad, anahtar);
      if (prova.farklar.length > 0)
        throw new Error(`${p.kodAdi} yedeğin özetiyle tutmuyor:\n  ${prova.farklar.join("\n  ")}`);
      yaz(
        `açıldı      ${p.ortam}/${p.kodAdi}: ${prova.tablolar} tablo, ${prova.satirlar} satır, ${prova.dosyalar} dosya (${prova.karsilastirilan})`,
      );
    },
    cekirdegiYayinla: async (ipv4, p) => {
      const c = p.cekirdek;
      if (!c) throw new Error(`${p.ortam}/${p.kodAdi}: yayın kaydı yok.`);
      // Her yayın kendi kopyasını açar ve kaldırır: aynı sürüm iki kayıtta olabilir.
      const hazir = eskiCekirdegiHazirla(c.surum, c.kayit);
      let gecici: string | undefined;
      try {
        if (p.kodAdi === sahipAdi) {
          const yayin = await sahipPaneliniYayinla({
            ipv4,
            etiket: hazir.etiket,
            kayit: c.kayit,
            surum: c.surum,
            yaz,
          });
          if (yayin.sonuc !== "basarili")
            throw new Error(`Sahip panelinin yayını başarısız: ${yayin.neden}`);
          return;
        }
        const klasor = kayittanSiteKlasoru(c.siteKaydi, `siteler/${p.kodAdi}`);
        gecici = dirname(dirname(klasor));
        const dogrulama = siteKlasorunuDogrula(klasor);
        if (!dogrulama.gecerli)
          throw new Error(`${p.kodAdi} geçersiz: ${dogrulama.hatalar.join("; ")}`);
        const yayin = await yayinla({
          ipv4,
          ortam: ortami(p.ortam),
          kimlik: dogrulama.site.kimlik,
          siteNumarasi: siteNumarasiAl(p.kodAdi),
          klasor,
          etiket: hazir.etiket,
          kayit: c.kayit,
          eskiSurum: {
            siteKaydi: c.siteKaydi,
            degisiklikKlasoru: join(hazir.klasor, "cekirdek", "veritabani", "degisiklikler"),
          },
          yaz,
        });
        if (yayin.sonuc !== "basarili") throw new Error(`Yayın başarısız: ${yayin.neden}`);
      } finally {
        if (gecici) rmSync(gecici, { recursive: true, force: true });
        const hata = hazir.kaldir();
        if (hata) yaz(`uyarı       eski çekirdeğin kopyası kaldırılamadı: ${hata}`);
      }
    },
    dogrula: (ipv4) => {
      const sorunlar: string[] = [];
      for (const kayit of [sahipAdi, ...kayitliSiteler()]) {
        const adres = kayit === sahipAdi ? sahipAdresi : denemeAdresi(kayit);
        const sonuc = sshKomutu(
          ipv4,
          `curl -fsS --max-time 20 --resolve ${adres}:443:127.0.0.1 https://${adres}/kapi/herkese-acik/saglik`,
        );
        if (sonuc.status !== 0) {
          sorunlar.push(`${kayit}: sağlık ucu açılmadı (${sonuc.stderr.trim()})`);
          continue;
        }
        const saglik = (JSON.parse(sonuc.stdout) as { veri?: Saglik }).veri ?? ({} as Saglik);
        const hata = saglikHatasi(saglik, saglik.cekirdekSurumu ?? "");
        if (hata) sorunlar.push(`${kayit}: ${hata}`);
        else yaz(`sağlıklı    ${kayit} (${adres}, ${saglik.cekirdekSurumu})`);
      }
      const denetim = spawnSync("node", [join(kok, "komutlar", "sunucu-denetle.mts"), "--hizli"], {
        encoding: "utf8",
      });
      for (const satir of (denetim.stdout ?? "").split("\n").filter((s) => s.startsWith("HATA")))
        yaz(`denetim     ${satir}`);
      if (sorunlar.length > 0) throw new Error(`Doğrulama kırmızı:\n  ${sorunlar.join("\n  ")}`);
    },
    bagla: () => {
      throw new Error(
        "Bağlama adımı (bekçiler, gece yedeği, prova sunucusu) henüz elle yapılır: planlar/felaket-provasi.md.",
      );
    },
  };
};

// Felaket sunucusunda yayınlanmış siteler (sağlık ölçümü için).
const kayitliSiteler = (): string[] =>
  planiOku()
    .planlar.filter((p) => p.kodAdi !== sahipAdi && p.cekirdek)
    .map((p) => p.kodAdi);

const calistir = async (girdi: FelaketGirdisi): Promise<void> => {
  const tanim = felaketSunucusuTanimi(
    girdi.kip,
    girdi.kip === "prova" ? undefined : gercekKonum(!girdi.anaDustu),
  );
  const { gizliKopyalar, planlar } = planiOku();
  for (const satir of planSatirlari(
    girdi.kip,
    tanim,
    Object.entries(gizliKopyalar)
      .map(([o, ad]) => `${o}/${ad}`)
      .join(", "),
    planlar,
  ))
    console.log(satir);
  const hatalar = planHatalari(planlar);
  for (const h of hatalar) console.log(`UYARI       ${h}`);
  const durum = durumuOku(girdi.kip);
  if (durum) {
    const biten = Object.keys(durum.adimlar);
    console.log(
      `Yarıda kalan kurulum (${durum.baslangic}): biten adımlar ${biten.join(", ") || "yok"}.`,
    );
  }
  if (!girdi.onayli) {
    console.log(`Hiçbir şey açılmadı. Çalıştırmak için: pnpm felaket-kur --${girdi.kip} --onayli`);
    return;
  }
  if (hatalar.length > 0 && girdi.kip === "prova") {
    console.log(
      "Prova uyarılı planla sürer: yedeği olmayan site atlanır, yayın kaydı olmayanın yayını yapılmaz.",
    );
  }
  const sonuc = await felaketiYurut({
    kip: girdi.kip,
    planlar,
    isler: gercekIsler(girdi.kip, tanim, gizliKopyalar),
    durum,
    durumuYaz: (d) => durumuYaz(d),
    onaylananAdimlar: girdi.adimOnaylari,
    sonAdim: girdi.sonAdim,
    yaz,
  });
  for (const satir of sureSatirlari(sonuc.durum)) console.log(satir);
  if (sonuc.sonuc === "onay-bekliyor") process.exitCode = 2;
};

if (import.meta.main) {
  const argumanlar = process.argv.slice(2);
  // Provanın kipi modüller yüklenirken okunur: kip kapalıysa komut kendini kiple yeniden başlatır.
  if (argumanlar.includes("--prova") && !felaketProvasiMi) {
    const sonuc = spawnSync(
      process.execPath,
      [...process.execArgv, process.argv[1] ?? "", ...argumanlar],
      {
        stdio: "inherit",
        env: { ...process.env, [felaketProvasiDegiskeni]: "1" },
      },
    );
    process.exitCode = sonuc.status ?? 1;
  } else {
    try {
      await calistir(girdiyiOku(argumanlar));
    } catch (hata) {
      console.error((hata as Error).message);
      process.exitCode = 1;
    }
  }
}
