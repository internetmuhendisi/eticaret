// Güncelleme komutunun bozulma denemesi (kart 0403, karar 0246). Çalıştırma: pnpm guncelleme-denemesi
//
// Geçici bir deneme sitesi (guncelleme-deneme) yayın komutunun işleviyle yayınlanır. Sonra güncelleme komutunun
// akışı (guncelle; yayın, gözlem, geri dönüş, kayıt) gerçek araçlarla bu siteye çalıştırılır. İkinci yayın
// sağlıklı açıldıktan sonra yeni kutu bilerek durdurulur: komut bozulmayı gözlemde görüp yalnız bu siteyi önceki
// yayına döndürmelidir. İki yayın sitenin ilk logosuyla ayırt edilir (kart 0209).
//
// Öteki siteler ve sahip paneli denemenin başından temizliğin sonuna kadar ayrı bir süreçte iki saniyede bir
// yoklanır (saglik-yoklayici.mts; ana süreç sunucu komutlarını beklerken olay döngüsü durur). Hiçbir yoklama düşmemeli
// ve iki yoklama arası 15 saniyeyi geçmemeli. Öteki sitelerin etkin yayını başta ve temizlikten sonra aynı olmalı.
//
// Gerçek araçlardan yalnız şunlar değişir:
// - Yayın sitenin klasörü depoda olmadığı için yayın işleviyle yapılır; ikinci yayından sonra kutu durdurulur.
// - Gözlemin yoklama aralığı 15 saniyedir (bozulma yarım saat beklenmeden görülsün).
// - Deneme sitesinin bekçi hâli boş sayılır: bekçi yeni sitenin gece yedeğini bulamayıp uyarı açar, o uyarı geri
//   dönüşün nedeni olurdu. Sağlık ve hata izleme gerçektir.
// - Önkoşullar, kimlik, hat ve yedek adımları yapılmış sayılır: onlar gerçek sitenin işidir, komutun testlerinde
//   denenir.
// Sonunda deneme sitesi site-kaldir'ın yoluyla yayın kilidinin içinde kaldırılır (ön kapı satırı, kutular, yayınlar,
// veritabanı, gizli bilgiler, ağ, güncelleme kaydı) ve tarifin ölçümüyle hiçbir kaydının kalmadığı ölçülür.
// Ctrl-C akışı sonraki adımda durdurur, temizlik yine çalışır.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as uyu } from "node:timers/promises";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { aradakiSurumler } from "../cekirdek/surum-notlari/bilgi.ts";
import { geriDonusOkuyucu } from "../cekirdek/surum-notlari/notlar.ts";
import { okumaKoku } from "../sahip-paneli/sunucu-kayitlari.ts";
import { denemeSiteKlasoru } from "./deneme-sitesi.mts";
import { denemeSiteNumarasi, type Ortam } from "./gizli-bilgi.mts";
import type { GuncellemeDurumu, GuncellemeSonucu } from "./guncelleme.mts";
import { guncellemeKaydiYolu } from "./guncelleme.mts";
import { kayitHatalari, kayitOlcumBetigi, sunucuKayitlari } from "./kurulus-tarifi.mts";
import {
  denemeAdresi,
  onKapiyiKur,
  sahipAdresi,
  siteKutusuAdi,
  yayindakiSiteleriOku,
  yayinKilidiyle,
  yayinOrtami,
} from "./on-kapi.mts";
import { gercekAraclar, guncelle } from "./site-guncelle.mts";
import { kaldirmaBetigi } from "./site-kaldirma.mts";
import { kok, sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import { disaridanIste, yayinla } from "./yayin.mts";
import { denemeLogolari, logoUcu, logoYayiniGosteriyor } from "./yayin-denemesi-logosu.mts";
import { yayinGoruntusunuHazirla, yayinKilitleri } from "./yayin-hazirligi.mts";

export const denemeKodu = "guncelleme-deneme";
export const denemeYoklamaMs = 15_000;
// Ayrı süreçteki yoklamada iki yoklama arası en çok bu kadar olabilir (iki saniye aralık, beş saniye istek süresi).
export const enUzunAralikMs = 15_000;

// --- Karar (saf, komutlar/testler/guncelleme-denemesi.test.ts) ---

export type YoklamaOzeti = {
  adres: string;
  sayi: number;
  hatalar: string[];
  // Başlangıçla ilk yoklama, yoklamalar ve sonuncuyla bitiş arasındaki en uzun boşluk.
  enUzunBoslukMs: number;
};

// Yoklayıcının satırları (saglik-yoklayici.mts) adres başına özetlenir; bas ve bit ölçülen aralığın başı ve sonu.
export const yoklamalariOzetle = (
  satirlar: string,
  adresler: string[],
  bas: number,
  bit: number,
): YoklamaOzeti[] => {
  const yoklamalar = satirlar
    .split("\n")
    .map((s) => s.match(/^(\d+) (\S+) (\S+)$/))
    .filter((e) => e !== null)
    .map((e) => ({ an: Number(e[1]), adres: e[2] ?? "", durum: e[3] ?? "" }));
  return adresler.map((adres) => {
    const kendi = yoklamalar.filter((y) => y.adres === adres);
    const anlar = [bas, ...kendi.map((y) => y.an).sort((x, y) => x - y), bit];
    let enUzun = 0;
    for (let i = 1; i < anlar.length; i++) {
      enUzun = Math.max(enUzun, (anlar[i] ?? 0) - (anlar[i - 1] ?? 0));
    }
    return {
      adres,
      sayi: kendi.length,
      hatalar: kendi
        .filter((y) => y.durum !== "200")
        .map((y) => `${new Date(y.an).toISOString()} ${y.durum}`),
      enUzunBoslukMs: enUzun,
    };
  });
};

export type DenemeOlcumu = {
  // Güncellemenin sonucu ve nedeni.
  sonuc: GuncellemeSonucu | "durdu";
  neden: string | undefined;
  // İlk yayının numarası ve sondaki etkin yayın (geri dönüşün hedefi).
  ilkEtkin: number;
  sondakiEtkin: number | undefined;
  // Sondaki logo ilk yayınınki mi, sağlık ucu ayakta mı.
  ilkLogo: boolean;
  saglikli: boolean;
  // Öteki sitelerin baştaki ve temizlikten sonraki etkin yayın numarası.
  otekiYayinlar: { kodAdi: string; once: number | undefined; sonra: number | undefined }[];
  // Öteki sitelerin ve sahip panelinin ayrı süreçteki yoklaması.
  yoklamalar: YoklamaOzeti[];
  // Temizlikten sonra sunucuda kalan kayıtlar ve temizliğin hataları.
  kalanlar: string[];
};

// Boşsa deneme yeşil.
export const denemeHatalari = (o: DenemeOlcumu): string[] => {
  const hatalar: string[] = [];
  if (o.sonuc !== "geri-donuldu") {
    hatalar.push(
      `güncellemenin sonucu ${o.sonuc}${o.neden ? `: ${o.neden}` : ""}, geri-donuldu değil`,
    );
  } else if (!o.neden?.startsWith("sağlık")) {
    hatalar.push(`geri dönüşün nedeni bilerek yapılan bozma değil: ${o.neden ?? "yok"}`);
  }
  if (o.sondakiEtkin !== o.ilkEtkin) {
    hatalar.push(`sondaki etkin yayın ${o.sondakiEtkin ?? "yok"}, ilk yayın ${o.ilkEtkin}`);
  }
  if (!o.ilkLogo) hatalar.push("site ilk yayının logosunu vermiyor");
  if (!o.saglikli) hatalar.push("geri dönüşten sonra sağlık ucu ayakta değil");
  if (o.otekiYayinlar.length === 0) hatalar.push("öteki site ölçülmedi");
  for (const s of o.otekiYayinlar) {
    if (s.once === undefined || s.once !== s.sonra) {
      hatalar.push(`${s.kodAdi}: etkin yayın ${s.once ?? "yok"} → ${s.sonra ?? "yok"}`);
    }
  }
  if (o.yoklamalar.length === 0) hatalar.push("yoklanan adres yok");
  for (const y of o.yoklamalar) {
    if (y.sayi === 0) hatalar.push(`${y.adres}: hiç yoklanmadı`);
    if (y.hatalar.length > 0) {
      hatalar.push(`${y.adres}: ${y.hatalar.length} yoklamada sağlık hatası (${y.hatalar[0]})`);
    }
    if (y.enUzunBoslukMs > enUzunAralikMs) {
      hatalar.push(
        `${y.adres}: ${Math.round(y.enUzunBoslukMs / 1000)} saniye yoklanmadı (sınır ${enUzunAralikMs / 1000})`,
      );
    }
  }
  for (const k of o.kalanlar) hatalar.push(`temizlik: ${k}`);
  return hatalar;
};

// --- Deneme ---

const ortam: Ortam = yayinOrtami;
const klasorKoku = join(kok, "sunucu", "olusan", "guncelleme-denemesi");
const yoklamaDosyasi = join(klasorKoku, "yoklama.log");

const calis = async (): Promise<boolean> => {
  const [sunucu] = sunuculariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const { ipv4 } = sunucu;
  const araclar = gercekAraclar();
  const logolar = await denemeLogolari();

  // Ctrl-C: o anki sunucu adımı biter, akış sonraki beklemede ya da yayında durur, temizlik yine çalışır.
  let kesildi = false;
  for (const sinyal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(sinyal, () => {
      kesildi = true;
      console.log("kesildi     akış sonraki adımda durur, temizlik çalışır");
    });
  }
  const kesildiyse = () => {
    if (kesildi) throw new Error("Deneme kesildi.");
  };

  const kayitlar = sunucuKayitlari(ortam, denemeKodu, denemeSiteNumarasi);
  const duranlar = (): string[] => {
    const sonuc = sshKomutu(ipv4, "bash -s", { girdi: kayitOlcumBetigi(ortam, kayitlar) });
    if (sonuc.status !== 0) return [`kayıtlar ölçülemedi: ${sonuc.stderr.trim()}`];
    const hatalar = kayitHatalari(kayitlar, sonuc.stdout);
    return kayitlar
      .map((k) => ("yol" in k ? k.yol : k.ad))
      .filter((ad) => !hatalar.includes(`${ad} yok`))
      .map((ad) => `${ad} duruyor`);
  };
  const otekiKodlari = Object.keys(yayindakiSiteleriOku(ipv4)).filter((k) => k !== denemeKodu);
  if (otekiKodlari.length === 0) throw new Error("Sunucuda öteki site yok: ölçülecek bir şey yok.");
  const baslangictaKalan = duranlar();
  if (baslangictaKalan.length > 0) {
    throw new Error(
      `Deneme sitesinin kayıtları sunucuda duruyor (önceki deneme yarım mı?):\n  ${baslangictaKalan.join("\n  ")}`,
    );
  }

  // Kilit doluysa (ör. başka terminalde yayın) beş dakika boyunca yeniden denenir; olmazsa elle yapılacak iş yazılır.
  const temizle = async (): Promise<string[]> => {
    const hatalar: string[] = [];
    // Ctrl-C ssh'ı keser ama sunucudaki betik sürebilir: kalan iş bitsin.
    if (kesildi) await uyu(30_000);
    const kaldir = () =>
      yayinKilidiyle(ipv4, () => {
        const siteler = yayindakiSiteleriOku(ipv4);
        delete siteler[denemeKodu];
        onKapiyiKur(ipv4, siteler);
        const sonuc = sshKomutu(ipv4, "bash -s", {
          sure: 300_000,
          girdi: `${kaldirmaBetigi(ortam, denemeKodu, denemeSiteNumarasi)}\nsudo rm -f ${guncellemeKaydiYolu(okumaKoku, ortam, denemeKodu)}\n`,
        });
        if (!sonuc.stdout.includes(`kaldirildi ${ortam}/${denemeKodu}`)) {
          hatalar.push(`kaldırma betiği bitmedi: ${sonuc.stderr.trim()}`);
        }
      });
    let son: unknown;
    for (let deneme = 0; deneme < 30; deneme++) {
      try {
        await kaldir();
        son = undefined;
        break;
      } catch (hata) {
        son = hata;
        console.log(
          `temizlik    kilit alınamadı, 10 saniye sonra yeniden: ${(hata as Error).message}`,
        );
        await uyu(10_000);
      }
    }
    if (son !== undefined) {
      hatalar.push(
        `${(son as Error).message}; elle: kilit boşalınca ön kapıdan ${denemeKodu} satırını kaldırıp kaldirmaBetigi(${ortam}, ${denemeKodu}, ${denemeSiteNumarasi}) çalıştırılır`,
      );
    }
    hatalar.push(...duranlar());
    console.log(
      hatalar.length === 0
        ? `silindi     deneme sitesi ${denemeKodu} (kayıtları ölçüldü)`
        : `HATA        temizlik: ${hatalar.join("; ")}`,
    );
    return hatalar;
  };

  const kayit = yayinKilitleri();
  console.log(`kilitler    geçti (kayıt ${kayit.slice(0, 12)})`);
  const etiket = yayinGoruntusunuHazirla(cekirdekSurumu, kayit);
  const girdi = (logo: Buffer) => {
    const { klasor, site } = denemeSiteKlasoru({
      klasorKoku,
      kayit,
      kodAdi: denemeKodu,
      gorunenAd: "Güncelleme Denemesi",
      logo,
    });
    return {
      site,
      ipv4,
      ortam,
      kimlik: site.kimlik,
      siteNumarasi: denemeSiteNumarasi,
      klasor,
      etiket,
      kayit,
      yaz: console.log,
    };
  };

  // Yoklama ayrı süreçte başlar; ilk satır gelene kadar beklenir.
  const adresler = [...otekiKodlari.map(denemeAdresi), sahipAdresi];
  mkdirSync(klasorKoku, { recursive: true });
  rmSync(yoklamaDosyasi, { force: true });
  const yoklayici = spawn(
    process.execPath,
    [join(kok, "komutlar", "saglik-yoklayici.mts"), ipv4, yoklamaDosyasi, ...adresler],
    { stdio: "ignore" },
  );
  const bas = Date.now();
  try {
    return await yoklayarak(bas);
  } finally {
    yoklayici.kill();
  }

  async function yoklayarak(bas: number): Promise<boolean> {
    for (let i = 0; i < 30 && readFileSync(yoklamaDosyasi, { flag: "a+" }).length === 0; i++) {
      await uyu(500);
    }
    const once = new Map(otekiKodlari.map((k) => [k, araclar.etkinYayin(k)?.etkin]));
    let olcum: Omit<DenemeOlcumu, "otekiYayinlar" | "yoklamalar" | "kalanlar"> | undefined;
    let kalanlar: string[] = [];
    try {
      kesildiyse();
      const ilk = await yayinla(girdi(logolar.birinci));
      if (ilk.sonuc !== "basarili") throw new Error(`ilk yayın başarısız: ${ilk.neden ?? ""}`);
      console.log(`ilk yayın   ${denemeKodu} yayın ${ilk.etkin}`);
      const ikinciGirdi = girdi(logolar.ikinci);
      kesildiyse();

      const durum: GuncellemeDurumu = {
        eski: cekirdekSurumu,
        hedef: cekirdekSurumu,
        yapilan: ["onkosullar", "kimlik", "hat", "yedek"],
      };
      const son = await guncelle(
        {
          kodAdi: denemeKodu,
          site: ikinciGirdi.site,
          hedef: cekirdekSurumu,
          aradaki: aradakiSurumler(cekirdekSurumu, cekirdekSurumu, {
            geriDonus: geriDonusOkuyucu(join(kok, "cekirdek", "veritabani", "degisiklikler")),
          }),
          onaylar: [],
        },
        {
          ...araclar,
          bekle: async (ms) => {
            kesildiyse();
            await uyu(Math.min(ms, denemeYoklamaMs));
            kesildiyse();
          },
          bekci: (kodAdi) =>
            kodAdi === denemeKodu
              ? { sonRapor: new Date().toISOString(), raporlar: [], uyarilar: [] }
              : araclar.bekci(kodAdi),
          yayinla: async () => {
            kesildiyse();
            const ikinci = await yayinla(ikinciGirdi);
            if (ikinci.sonuc !== "basarili")
              throw new Error(ikinci.neden ?? "ikinci yayın başarısız");
            // Bilerek bozma: yayın sağlıklı açıldı, sonra kutu durur.
            const kutu = siteKutusuAdi(ortam, denemeKodu, ikinci.etkin);
            const dur = sshKomutu(ipv4, `docker stop --timeout 10 ${kutu} >/dev/null`);
            if (dur.status !== 0) throw new Error(`kutu durdurulamadı: ${dur.stderr.trim()}`);
            console.log(`bozuldu     ${kutu} bilerek durduruldu`);
          },
        },
        durum,
        () => {},
      );
      const sonLogo = await disaridanIste(ipv4, denemeKodu, logoUcu);
      const saglik = await araclar.saglik(denemeKodu);
      olcum = {
        sonuc: son.tur === "durdu" ? "durdu" : son.sonuc,
        neden: son.neden,
        ilkEtkin: ilk.etkin,
        sondakiEtkin: araclar.etkinYayin(denemeKodu)?.etkin,
        ilkLogo:
          sonLogo.durum === 200 &&
          logoYayiniGosteriyor(sonLogo.ham, logolar.birinci, logolar.ikinci),
        saglikli: saglik.hata === undefined,
      };
    } catch (hata) {
      console.log(`HATA        deneme çalışmadı: ${(hata as Error).message}`);
    } finally {
      kalanlar = await temizle();
    }
    // Temizlikten sonra: öteki sitelerin etkin yayını, birkaç saniye daha yoklama, yoklamanın özeti.
    const otekiYayinlar = otekiKodlari.map((k) => ({
      kodAdi: k,
      once: once.get(k),
      sonra: araclar.etkinYayin(k)?.etkin,
    }));
    const bit = Date.now();
    await uyu(5_000);
    yoklayici.kill();
    const yoklamalar = yoklamalariOzetle(readFileSync(yoklamaDosyasi, "utf8"), adresler, bas, bit);
    for (const y of yoklamalar) {
      console.log(
        `yoklama     ${y.adres}: ${y.sayi} yoklama, ${y.hatalar.length} hata, en uzun boşluk ${Math.round(y.enUzunBoslukMs / 1000)} sn`,
      );
    }
    if (olcum === undefined) return false;
    const tam: DenemeOlcumu = { ...olcum, otekiYayinlar, yoklamalar, kalanlar };
    console.log(
      `ölçüm       sonuç ${tam.sonuc} (${tam.neden ?? ""}); etkin ${tam.sondakiEtkin}, ilk ${tam.ilkEtkin}; ${otekiYayinlar
        .map((s) => `${s.kodAdi} ${s.once}→${s.sonra}`)
        .join(", ")}`,
    );
    const hatalar = denemeHatalari(tam);
    for (const h of hatalar) console.log(`HATA        ${h}`);
    if (hatalar.length === 0) rmSync(klasorKoku, { recursive: true, force: true });
    return hatalar.length === 0;
  }
};

if (import.meta.main) {
  try {
    const yesil = await calis();
    console.log(yesil ? "Deneme yeşil." : "Deneme kırmızı.");
    process.exitCode = yesil ? 0 : 1;
  } catch (hata) {
    console.error(`Deneme çalışmadı: ${(hata as Error).message}`);
    process.exitCode = 1;
  }
}
