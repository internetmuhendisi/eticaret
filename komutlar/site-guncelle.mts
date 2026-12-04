// "Siteyi güncelle" komutu (kart 0403, karar 0236, 0246). Tarifin adımlarını (guncelleme.mts) sırayla yürütür; her
// adım var olan komutu ya da işlevi çağırır.
//
//   pnpm site-guncelle siteler/<kod adı> [--onay=<adım>]...
//
// Sitenin kimliğindeki sürümden bu çekirdeğin sürümüne geçer. Önkoşullar tutmazsa hiçbir şeye dokunmadan durur.
// Onay isteyen adımın (istekler, kimliğin gönderilmesi, "yedekten" değişiklikli yayın) önünde durur; o adımın
// onayıyla yeniden çalıştırılınca sürer. Hat ya da güncelleme saati beklenirken durur. Yapılan adımlar
// sunucu/olusan/guncelleme/<kod>.durum.json'dadır: yeniden çalıştırılınca kaldığı yerden sürer. Gözlemde site
// bozulursa yalnız bu site önceki yayına döner ("yedekten" değişiklikte dönülmez, ileri düzeltilir), kimlik yeni
// sürümde kalır. Komut ana klasörün main dalında çalışır. Yürütücü araçları dışarıdan alır: akış sahte araçlarla
// denenir (komutlar/testler/site-guncelle.test.ts).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as uyu } from "node:timers/promises";
import type { GuncellemeSitesi } from "../cekirdek/ayar-semasi/guncelleme-saati.ts";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { type AradakiSurumler, aradakiSurumler } from "../cekirdek/surum-notlari/bilgi.ts";
import { geriDonusOkuyucu } from "../cekirdek/surum-notlari/notlar.ts";
import { sahipVeritabaniAdi } from "../sahip-paneli/ad.ts";
import { saglikCoz, sahipOrtami } from "../sahip-paneli/bekci/sunucu-kurallari.ts";
import { etkinYigini, okumaKoku, type YayinKaydi } from "../sahip-paneli/sunucu-kayitlari.ts";
import {
  calistir,
  git,
  type HatAdimi,
  hattiBekle,
  iceriyor,
  kaydetVeGonder,
} from "./git-kaydi.mts";
import {
  adimYapildi,
  type BekciDurumu,
  bekciDurumuSemasi,
  bekciDurumuSorgusu,
  denemeSitesiKodu,
  type GuncellemeAdimKodu,
  type GuncellemeDurumu,
  type GuncellemeKaydi,
  type GuncellemeSonucu,
  gozlemNedenleri,
  guncellemeAdimlari,
  guncellemeDurumuSemasi,
  guncellemeKaydiYolu,
  guncellemeSureleri,
  kayitEklemeBetigi,
  type OlayOzu,
  olayOzu,
  onkosulHatalari,
  siradakiGuncellemeAdimi,
  tarihceSatiri,
  yayinSaatiBekletir,
} from "./guncelleme.mts";
import { sonOlaylariOku } from "./hata-izleme.mts";
import { yayinOrtami } from "./on-kapi.mts";
import { kok, sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import { surumBildirimiGonder } from "./sunucu-site-islemi.mts";
import { sunucudaCalistir, veritabaniKutusu } from "./sunucu-veritabani.mts";
import { disaridanIste, geriDon, kayitlariOku } from "./yayin.mts";
import { dosyaYedegiBetigi, yedekAlmaBetigi } from "./yedek.mts";

export const durumKlasoru = join(kok, "sunucu", "olusan", "guncelleme");

// Komutun dünyaya dokunduğu her iş: gerçek araçlar aşağıda, testte sahteleri.
export type GuncellemeAraclari = {
  simdi: () => Date;
  bekle: (ms: number) => Promise<void>;
  yaz: (satir: string) => void;
  etkinYayin: (kodAdi: string) => YayinKaydi | undefined;
  saglik: (kodAdi: string) => Promise<{ surum?: string; hata?: string }>;
  bekci: (kodAdi: string) => BekciDurumu;
  olaylar: (kodAdi: string, sinirSaniye: number) => OlayOzu[];
  // Kimliğe yeni sürümü yazar, kaydedip gönderir; kaydın kimliğini döndürür.
  kimligiGonder: (kodAdi: string, eski: string, hedef: string) => string;
  hat: (kayit: string) => HatAdimi;
  yedekAl: (kodAdi: string) => void;
  // Yayın komutu; başarısızsa hata fırlatır (eski kutu çalışmaya devam eder).
  yayinla: (kodAdi: string, yedektenOnayli: boolean) => void;
  geriDon: (kodAdi: string) => Promise<{ basarili: boolean; neden?: string }>;
  bildirim: (kodAdi: string, eski: string) => string;
  kayitEkle: (kodAdi: string, kayit: GuncellemeKaydi) => void;
};

export type GuncellemeGirdisi = {
  kodAdi: string;
  site: GuncellemeSitesi;
  hedef: string;
  aradaki: AradakiSurumler;
  onaylar: readonly string[];
};

export type GuncellemeSonu =
  | { tur: "bitti"; sonuc: GuncellemeSonucu; neden?: string }
  | { tur: "durdu"; neden: string };

const etkinKaydi = (kayitlar: YayinKaydi[]): YayinKaydi | undefined => {
  const etkin = etkinYigini(kayitlar).at(-1);
  return etkin === undefined
    ? undefined
    : kayitlar.findLast((k) => k.sonuc === "basarili" && k.etkin === etkin);
};

// Adımların yürütücüsü. Tarifte olup burada olmayan adım tür kontrolünde kırmızıdır.
type Baglam = {
  g: GuncellemeGirdisi;
  a: GuncellemeAraclari;
  durum: GuncellemeDurumu;
  durumuYaz: (d: GuncellemeDurumu) => void;
};
type AdimSonucu = { tur: "bitti" } | { tur: "bekle"; neden: string } | { tur: "son" };
const bitti: AdimSonucu = { tur: "bitti" };

// Güncellemenin sonucu yazılır: durum, sunucudaki güncelleme kaydı.
const sonucuYaz = (b: Baglam, sonuc: GuncellemeSonucu, neden?: string): void => {
  b.durum = { ...b.durum, sonuc, ...(neden ? { neden } : {}) };
  b.durumuYaz(b.durum);
  const kayit: GuncellemeKaydi = {
    zaman: b.a.simdi().toISOString(),
    eski: b.durum.eski,
    yeni: b.durum.hedef,
    sonuc,
    ...(b.durum.yayinNo === undefined ? {} : { yayinNo: b.durum.yayinNo }),
    ...(neden ? { neden } : {}),
  };
  b.a.kayitEkle(b.g.kodAdi, kayit);
  b.a.yaz(`tarihçe     ${tarihceSatiri(b.g.kodAdi, kayit)}`);
};

const yurutuculer: Record<GuncellemeAdimKodu, (b: Baglam) => Promise<AdimSonucu> | AdimSonucu> = {
  onkosullar: async ({ g, a, durum }) => {
    const saglik = await a.saglik(g.kodAdi);
    const hatalar = onkosulHatalari({
      kodAdi: g.kodAdi,
      eski: durum.eski,
      hedef: g.hedef,
      aradaki: g.aradaki,
      etkinSurum: a.etkinYayin(g.kodAdi)?.surum,
      saglikSurumu: saglik.surum,
      saglikHatasi: saglik.hata,
      bekci: a.bekci(g.kodAdi),
      ...(g.kodAdi === denemeSitesiKodu
        ? {}
        : {
            deneme: {
              etkin: a.etkinYayin(denemeSitesiKodu),
              bekci: a.bekci(denemeSitesiKodu),
            },
          }),
      simdi: a.simdi(),
    });
    if (hatalar.length > 0) {
      return { tur: "bekle", neden: `önkoşullar tutmuyor:\n  ${hatalar.join("\n  ")}` };
    }
    return bitti;
  },
  // Onayla gelir: altyapı sahibi istekleri yaptı.
  istekler: () => bitti,
  kimlik: (b) => {
    if (b.durum.kayit === undefined) {
      b.durum = { ...b.durum, kayit: b.a.kimligiGonder(b.g.kodAdi, b.durum.eski, b.g.hedef) };
      b.durumuYaz(b.durum);
    }
    return bitti;
  },
  hat: (b) => {
    const hat = b.a.hat(b.durum.kayit ?? "");
    if (hat.tur === "bekle") return hat;
    if (hat.kayit !== b.durum.kayit) {
      b.durum = { ...b.durum, kayit: hat.kayit };
      b.durumuYaz(b.durum);
    }
    return bitti;
  },
  yedek: ({ g, a }) => {
    a.yedekAl(g.kodAdi);
    return bitti;
  },
  yayin: (b) => {
    const { g, a } = b;
    const saat = yayinSaatiBekletir(g.site, a.simdi());
    if (saat !== undefined) return { tur: "bekle", neden: saat };
    b.durum = { ...b.durum, yayinBasi: a.simdi().toISOString() };
    b.durumuYaz(b.durum);
    try {
      a.yayinla(g.kodAdi, g.aradaki.yedektenDonus);
    } catch (hata) {
      sonucuYaz(b, "yayin-basarisiz", (hata as Error).message.split("\n")[0]);
      return { tur: "son" };
    }
    const etkin = a.etkinYayin(g.kodAdi);
    if (etkin?.surum !== g.hedef) {
      sonucuYaz(b, "yayin-basarisiz", `yayından sonra etkin sürüm ${etkin?.surum ?? "yok"}`);
      return { tur: "son" };
    }
    b.durum = { ...b.durum, yayinNo: etkin.no };
    b.durumuYaz(b.durum);
    return bitti;
  },
  gozlem: async (b) => {
    const { g, a } = b;
    if (b.durum.gozlemBasi === undefined) {
      b.durum = { ...b.durum, gozlemBasi: a.simdi().toISOString() };
      b.durumuYaz(b.durum);
    }
    const yayinBasi = new Date(b.durum.yayinBasi ?? b.durum.gozlemBasi ?? "");
    const bitis = Date.parse(b.durum.gozlemBasi ?? "") + guncellemeSureleri.gozlemMs;
    const sinir = Math.floor((yayinBasi.getTime() - guncellemeSureleri.olayGecmisiMs) / 1000);
    const saglik: (string | undefined)[] = [];
    for (;;) {
      const kalan = bitis - a.simdi().getTime();
      if (kalan > 0) await a.bekle(Math.min(kalan, guncellemeSureleri.yoklamaMs));
      saglik.push((await a.saglik(g.kodAdi)).hata);
      const nedenler = gozlemNedenleri({
        yayinBasi,
        saglik,
        bekci: a.bekci(g.kodAdi),
        olaylar: a.olaylar(g.kodAdi, sinir),
      });
      if (nedenler.length > 0) {
        a.yaz(`BOZULDU     ${nedenler.join("; ")}`);
        if (g.aradaki.yedektenDonus) {
          sonucuYaz(
            b,
            "ileri-duzeltilecek",
            `${nedenler[0]}; "yedekten" değişiklik var, geri dönülmez`,
          );
          return { tur: "son" };
        }
        const donus = await a.geriDon(g.kodAdi);
        sonucuYaz(
          b,
          donus.basarili ? "geri-donuldu" : "ileri-duzeltilecek",
          donus.basarili ? nedenler[0] : `${nedenler[0]}; geri dönülemedi: ${donus.neden ?? ""}`,
        );
        return { tur: "son" };
      }
      if (a.simdi().getTime() >= bitis) return bitti;
      a.yaz(`gözlem      temiz, ${Math.ceil((bitis - a.simdi().getTime()) / 60_000)} dakika kaldı`);
    }
  },
  bildirim: ({ g, a, durum }) => {
    a.yaz(`bildirim    ${a.bildirim(g.kodAdi, durum.eski)}`);
    return bitti;
  },
  kayit: (b) => {
    sonucuYaz(b, "tamam");
    return bitti;
  },
};

// Sıradaki adımları yürütür; bir adım beklerse ya da onay isterse durur.
export const guncelle = async (
  g: GuncellemeGirdisi,
  a: GuncellemeAraclari,
  durum: GuncellemeDurumu,
  durumuYaz: (d: GuncellemeDurumu) => void,
): Promise<GuncellemeSonu> => {
  const b: Baglam = { g, a, durum, durumuYaz };
  for (;;) {
    const siradaki = siradakiGuncellemeAdimi(b.durum, g.aradaki, g.onaylar);
    if (siradaki.tur === "bitti") return { tur: "bitti", sonuc: "tamam" };
    if (siradaki.tur === "durdu") {
      return {
        tur: "bitti",
        sonuc: siradaki.sonuc,
        ...(b.durum.neden ? { neden: b.durum.neden } : {}),
      };
    }
    const { adim } = siradaki;
    if (siradaki.tur === "onay-gerekli") {
      return {
        tur: "durdu",
        neden: `${adim.kod}: ${adim.ad}; onaydan sonra --onay=${adim.kod}`,
      };
    }
    a.yaz(`adım        ${adim.kod}: ${adim.ad}`);
    const sonuc = await yurutuculer[adim.kod](b);
    if (sonuc.tur === "bekle") return { tur: "durdu", neden: `${adim.kod}: ${sonuc.neden}` };
    if (sonuc.tur === "son") {
      return {
        tur: "bitti",
        sonuc: b.durum.sonuc ?? "tamam",
        ...(b.durum.neden ? { neden: b.durum.neden } : {}),
      };
    }
    b.durum = adimYapildi(b.durum, adim.kod);
    b.durumuYaz(b.durum);
    a.yaz(`tamam       ${adim.kod}`);
  }
};

// --- Gerçek araçlar ---

const sunucu = () => {
  const [kayit] = sunuculariOku();
  if (!kayit) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  return kayit;
};

export const gercekAraclar = (): GuncellemeAraclari => {
  const { ipv4 } = sunucu();
  return {
    simdi: () => new Date(),
    bekle: (ms) => uyu(ms),
    yaz: (satir) => console.log(satir),
    etkinYayin: (kodAdi) => etkinKaydi(kayitlariOku(ipv4, yayinOrtami, kodAdi)),
    saglik: async (kodAdi) => {
      const yanit = await disaridanIste(ipv4, kodAdi, "/kapi/herkese-acik/saglik");
      if (yanit.durum !== 200) return { hata: `sağlık ucu ${yanit.durum || "yanıt vermedi"}` };
      const s = saglikCoz(yanit.govde);
      return {
        ...(s.cekirdekSurumu === undefined ? {} : { surum: s.cekirdekSurumu }),
        ...(s.veritabani === "ayakta"
          ? {}
          : { hata: `veritabanı ${s.veritabani ?? "bilinmiyor"}` }),
      };
    },
    bekci: (kodAdi) => {
      const sonuc = sshKomutu(
        ipv4,
        `docker exec -i ${veritabaniKutusu(sahipOrtami)} psql -U postgres -d ${sahipVeritabaniAdi} -At -v ON_ERROR_STOP=1 -f -`,
        { girdi: bekciDurumuSorgusu(`${yayinOrtami}/${kodAdi}`) },
      );
      if (sonuc.status !== 0) throw new Error(`Bekçi raporları okunamadı: ${sonuc.stderr.trim()}`);
      return bekciDurumuSemasi.parse(JSON.parse(sonuc.stdout));
    },
    olaylar: (kodAdi, sinir) => sonOlaylariOku(ipv4, yayinOrtami, kodAdi, sinir).map(olayOzu),
    kimligiGonder: (kodAdi, eski, hedef) => {
      const dal = `guncelle-${kodAdi}`;
      const kopya = join(kok, ".claude", "worktrees", dal);
      const dosya = join("siteler", kodAdi, "kimlik.json");
      if (!existsSync(kopya)) git(["worktree", "add", "-b", dal, kopya, "main"]);
      const yol = join(kopya, dosya);
      const kimlik = JSON.parse(readFileSync(yol, "utf8")) as { cekirdekSurumu: string };
      if (kimlik.cekirdekSurumu !== hedef) {
        writeFileSync(yol, `${JSON.stringify({ ...kimlik, cekirdekSurumu: hedef }, null, 2)}\n`);
      }
      return kaydetVeGonder({
        kopya,
        dal,
        dosyalar: [dosya],
        mesaj: `Güncelleme: ${kodAdi} ${eski} → ${hedef} (kart 0403)`,
      });
    },
    hat: (kayit) => {
      if (!iceriyor(kayit, "HEAD"))
        throw new Error(`Ana dal ${kayit.slice(0, 12)} kaydını içermiyor.`);
      return hattiBekle(kayit);
    },
    yedekAl: (kodAdi) => {
      console.log(
        sunucudaCalistir(
          ipv4,
          yedekAlmaBetigi(yayinOrtami, kodAdi, "guncelleme-oncesi"),
          900_000,
        ).trim(),
      );
      console.log(sunucudaCalistir(ipv4, dosyaYedegiBetigi(yayinOrtami, kodAdi), 3_600_000).trim());
    },
    yayinla: (kodAdi, yedektenOnayli) => {
      calistir("pnpm", [
        "yayinla",
        `siteler/${kodAdi}`,
        yayinOrtami,
        ...(yedektenOnayli ? ["--yedekten-onayli"] : []),
      ]);
    },
    geriDon: async (kodAdi) => {
      const kayit = await geriDon({ ipv4, ortam: yayinOrtami, kodAdi, yaz: console.log });
      return {
        basarili: kayit.sonuc === "basarili",
        ...(kayit.neden ? { neden: kayit.neden } : {}),
      };
    },
    bildirim: (kodAdi, eski) => surumBildirimiGonder(`siteler/${kodAdi}`, eski),
    kayitEkle: (kodAdi, kayit) => {
      sunucudaCalistir(
        ipv4,
        kayitEklemeBetigi(guncellemeKaydiYolu(okumaKoku, yayinOrtami, kodAdi), kayit),
      );
    },
  };
};

// --- Komut satırı ---

const durumDosyasi = (kodAdi: string) => join(durumKlasoru, `${kodAdi}.durum.json`);

const calis = async (argumanlar: string[]): Promise<void> => {
  const klasor = argumanlar.find((a) => !a.startsWith("--"));
  if (!klasor) throw new Error("Kullanım: pnpm site-guncelle siteler/<kod adı> [--onay=<adım>]");
  if (git(["rev-parse", "--abbrev-ref", "HEAD"]) !== "main") {
    throw new Error("Komut ana klasörün main dalında çalışır.");
  }
  const onaylar = argumanlar.filter((a) => a.startsWith("--onay=")).map((a) => a.slice(7));
  for (const onay of onaylar) {
    if (!guncellemeAdimlari.some((a) => a.kod === onay)) {
      throw new Error(`Tarifte böyle adım yok: ${onay}`);
    }
  }
  const dogrulama = siteKlasorunuDogrula(join(kok, klasor));
  if (!dogrulama.gecerli) {
    throw new Error(`${klasor} geçersiz:\n  ${dogrulama.hatalar.join("\n  ")}`);
  }
  const { kimlik, ayarlar } = dogrulama.site;
  const dosya = durumDosyasi(kimlik.kodAdi);
  const onceki = existsSync(dosya)
    ? guncellemeDurumuSemasi.parse(JSON.parse(readFileSync(dosya, "utf8")))
    : undefined;
  // Biten ya da durmuş güncelleme yeniden başlamaz: yeni güncelleme kimlikteki sürümden başlar.
  const surer = onceki !== undefined && onceki.sonuc === undefined;
  if (surer && onceki.hedef !== cekirdekSurumu) {
    throw new Error(
      `${dosya}: ${onceki.hedef} güncellemesi yarım. Çekirdek ${cekirdekSurumu}: önce o güncelleme bitirilir.`,
    );
  }
  // Geri dönülmüş güncellemeden sonra kimlik o güncellemenin sürümünde kalır, site eski sürümde çalışır: yeni
  // güncelleme çalışan sürümden başlar.
  const geriDonulmus =
    onceki?.sonuc === "geri-donuldu" && onceki.hedef === kimlik.cekirdekSurumu
      ? onceki.eski
      : undefined;
  const durum: GuncellemeDurumu = surer
    ? onceki
    : { eski: geriDonulmus ?? kimlik.cekirdekSurumu, hedef: cekirdekSurumu, yapilan: [] };
  const aradaki = aradakiSurumler(durum.eski, durum.hedef, {
    geriDonus: geriDonusOkuyucu(join(kok, "cekirdek", "veritabani", "degisiklikler")),
  });
  console.log(`site        ${kimlik.kodAdi}: ${durum.eski} → ${durum.hedef}`);
  console.log(`sürümler    ${aradaki.surumler.join(", ") || "yok"}`);
  if (aradaki.guvenlik.length > 0) console.log(`güvenlik    ${aradaki.guvenlik.join(", ")}`);
  for (const istek of aradaki.istekler) {
    console.log(`istek       ${istek.surum} ${istek.tur}: ${istek.aciklama}`);
  }
  if (aradaki.yedektenDonus) {
    console.log("yedekten    aradaki değişikliklerden biri geri alınamaz: bozulursa geri dönülmez");
  }
  const sonuc = await guncelle(
    { kodAdi: kimlik.kodAdi, site: { kimlik, ayarlar }, hedef: durum.hedef, aradaki, onaylar },
    gercekAraclar(),
    durum,
    (d) => {
      mkdirSync(durumKlasoru, { recursive: true });
      writeFileSync(dosya, `${JSON.stringify(d, null, 2)}\n`);
    },
  );
  if (sonuc.tur === "durdu") {
    console.log(`DURDU       ${sonuc.neden}`);
    console.log(
      `            sonra: pnpm site-guncelle ${klasor}${onaylar.map((o) => ` --onay=${o}`).join("")}`,
    );
    return;
  }
  console.log(`sonuç       ${sonuc.sonuc}${sonuc.neden ? `: ${sonuc.neden}` : ""}`);
  if (sonuc.sonuc === "tamam") {
    // Kopya ve dal ana dala alındıysa kaldırılmıştır; durum dosyası bir sonraki güncellemeye kalmaz.
    rmSync(dosya, { force: true });
  } else {
    process.exitCode = 1;
  }
};

if (import.meta.main) {
  try {
    await calis(process.argv.slice(2));
  } catch (hata) {
    console.error((hata as Error).message);
    console.error("Yapılmış adımlar durum dosyasındadır; düzeltmeden sonra yeniden çalıştırılır.");
    process.exitCode = 1;
  }
}
