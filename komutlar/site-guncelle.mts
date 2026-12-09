// "Siteyi güncelle" komutu (kart 0403, karar 0236, 0246). Tarifin adımlarını (guncelleme.mts) sırayla yürütür; her
// adım var olan komutu ya da işlevi çağırır.
//
//   pnpm site-guncelle siteler/<kod adı> [--surum=<sürüm>] [--onay=<adım>]...
//
// Sitenin kimliğindeki sürümden bu çekirdeğin sürümüne ya da --surum ile verilen, deneme sitesinde bekleme süresini
// doldurmuş daha eski sürüme geçer (kart 0436, karar 0252). Yarım güncelleme kendi hedefiyle sürer. Önkoşullar tutmazsa hiçbir şeye dokunmadan durur.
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
import {
  type AradakiSurumler,
  aradakiSurumler,
  surumBilgileri,
} from "../cekirdek/surum-notlari/bilgi.ts";
import { geriDonusOkuyucu } from "../cekirdek/surum-notlari/notlar.ts";
import { sahipVeritabaniAdi } from "../sahip-paneli/ad.ts";
import { saglikCoz, sahipOrtami } from "../sahip-paneli/bekci/sunucu-kurallari.ts";
import { etkinYigini, okumaKoku, type YayinKaydi } from "../sahip-paneli/sunucu-kayitlari.ts";
import {
  calistir,
  dalVar,
  git,
  type HatAdimi,
  hattiBekle,
  iceriyor,
  kaydetVeGonder,
} from "./git-kaydi.mts";
import {
  adimYapildi,
  type BekciDurumu,
  baslangicDurumu,
  bekciDurumuSemasi,
  bekciDurumuSorgusu,
  denemeBeklemesi,
  denemeSitesiKodu,
  type GuncellemeAdimKodu,
  type GuncellemeDurumu,
  type GuncellemeKaydi,
  type GuncellemeSonucu,
  gozlemNedenleri,
  gozlemUyarilari,
  guncellemeAdimlari,
  guncellemeDurumuSemasi,
  guncellemeKaydiYolu,
  guncellemeSureleri,
  hedefSurumHatalari,
  kayitEklemeBetigi,
  type OlayOzu,
  type OnkosulGirdisi,
  olayOzu,
  onkosulHatalari,
  sayilmayanUyariSatirlari,
  siradakiGuncellemeAdimi,
  surumunDonemi,
  tarihceSatiri,
  yayinSaatiBekletir,
} from "./guncelleme.mts";
import { sonOlaylariOku } from "./hata-izleme.mts";
import { yayinOrtami } from "./on-kapi.mts";
import { kok, sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import { surumBildirimiGonder } from "./sunucu-site-islemi.mts";
import { sunucudaCalistir, veritabaniKutusu } from "./sunucu-veritabani.mts";
import { disaridanIste, geriDon, kayitlariOku } from "./yayin.mts";
import { eskiSurumuOlc } from "./yayin-hazirligi.mts";
import { dosyaYedegiBetigi, yedekAlmaBetigi } from "./yedek.mts";

export const durumKlasoru = join(kok, "sunucu", "olusan", "guncelleme");

// Komutun dünyaya dokunduğu her iş: gerçek araçlar aşağıda, testte sahteleri.
export type GuncellemeAraclari = {
  simdi: () => Date;
  bekle: (ms: number) => Promise<void>;
  yaz: (satir: string) => void;
  etkinYayin: (kodAdi: string) => YayinKaydi | undefined;
  // Sitenin bütün yayın kayıtları (deneme sitesinde hedef sürümün dönemi buradan okunur).
  yayinKayitlari: (kodAdi: string) => YayinKaydi[];
  // Eski sürümün yayın kuralları (yayın komutunun aynı ölçümü, yayin-hazirligi.mts eskiSurumuOlc): boşsa tutar.
  eskiSurumOlc: (kodAdi: string, surum: string) => string[];
  saglik: (kodAdi: string) => Promise<{ surum?: string; hata?: string }>;
  bekci: (kodAdi: string) => BekciDurumu;
  olaylar: (kodAdi: string, sinirSaniye: number) => OlayOzu[];
  // Kimliğe yeni sürümü yazar, kaydedip gönderir; kaydın kimliğini döndürür.
  kimligiGonder: (kodAdi: string, eski: string, hedef: string) => string;
  hat: (kayit: string) => HatAdimi;
  yedekAl: (kodAdi: string) => void;
  // Yayın komutu; başarısızsa hata fırlatır (eski kutu çalışmaya devam eder). Güncelleme denemesi yayını kendi
  // işleviyle yapar ve bozar (guncelleme-denemesi.mts): sonucu beklenir.
  yayinla: (kodAdi: string, yedektenOnayli: boolean) => void | Promise<void>;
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
  // Ana daldaki çekirdeğin sürümü. Hedef bundan eskiyse eski sürümün yayın kuralları önkoşulda ölçülür (kart 0436);
  // verilmezse hedef çekirdeğin sürümü sayılır.
  cekirdek?: string;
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

// Güncellemenin sonucu önce durum dosyasına, sonra sunucudaki güncelleme kaydına yazılır. Kayıt yazılamazsa
// (ssh kopar) durum bunu taşır, sonraki çalışma yalnız kaydı yeniden dener (kayitYazildi).
const kaydiYaz = (b: Baglam): void => {
  const kayit: GuncellemeKaydi = {
    zaman: b.a.simdi().toISOString(),
    eski: b.durum.eski,
    yeni: b.durum.hedef,
    sonuc: b.durum.sonuc ?? "tamam",
    ...(b.durum.yayinNo === undefined ? {} : { yayinNo: b.durum.yayinNo }),
    ...(b.durum.neden ? { neden: b.durum.neden } : {}),
  };
  b.a.kayitEkle(b.g.kodAdi, kayit);
  b.durum = { ...b.durum, kayitYazildi: true };
  b.durumuYaz(b.durum);
  b.a.yaz(`tarihçe     ${tarihceSatiri(b.g.kodAdi, kayit)}`);
};
const sonucuYaz = (b: Baglam, sonuc: GuncellemeSonucu, neden?: string): void => {
  b.durum = { ...b.durum, sonuc, kayitYazildi: false, ...(neden ? { neden } : {}) };
  b.durumuYaz(b.durum);
  kaydiYaz(b);
};

// Sitenin ve deneme sitesinin hâli (önkoşullar): ilk adımda ve yedekten hemen önce yeniden.
const onkosullariOlc = async ({
  g,
  a,
  durum,
}: Baglam): Promise<{ hatalar: string[]; bekleme: string | undefined }> => {
  const saglik = await a.saglik(g.kodAdi);
  const girdi: OnkosulGirdisi = {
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
            donem: surumunDonemi(a.yayinKayitlari(denemeSitesiKodu), g.hedef),
            bekci: a.bekci(denemeSitesiKodu),
          },
        }),
    ...(g.cekirdek !== undefined && g.hedef !== g.cekirdek
      ? { eskiSurum: a.eskiSurumOlc(g.kodAdi, g.hedef) }
      : {}),
    simdi: a.simdi(),
  };
  for (const satir of sayilmayanUyariSatirlari(girdi)) a.yaz(satir);
  return { hatalar: onkosulHatalari(girdi), bekleme: denemeBeklemesi(girdi) };
};
const onkosulBeklemesi = (hatalar: string[]): AdimSonucu | undefined =>
  hatalar.length > 0
    ? { tur: "bekle", neden: `önkoşullar tutmuyor:\n  ${hatalar.join("\n  ")}` }
    : undefined;

const yurutuculer: Record<GuncellemeAdimKodu, (b: Baglam) => Promise<AdimSonucu> | AdimSonucu> = {
  // Deneme sitesinin beklemesi (yalnız zamanla geçer) ilk adımda kimliği ve hattı durdurmaz: hat gündüz koşar, yayın
  // bekleme dolunca güncelleme saatinde yapılır (kart 0468, karar 0264). Yedek adımı önkoşulları beklemeyle birlikte
  // yeniden ölçer. Başka her önkoşul hatası burada durdurur.
  onkosullar: async (b) => {
    const { hatalar, bekleme } = await onkosullariOlc(b);
    if (hatalar.some((h) => h !== bekleme)) return onkosulBeklemesi(hatalar) ?? bitti;
    if (bekleme !== undefined) {
      b.a.yaz(`bekleme     ${bekleme}; kimlik ve hat şimdi, yayın bekleme dolunca`);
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
  // Satıştaki mağazada güncelleme saati beklenir; hat ve saat beklenirken geçen sürede site ya da deneme sitesi
  // bozulmuş olabilir: önkoşullar yeniden ölçülür. Yedek ondan sonra, yayından hemen önce alınır.
  yedek: async (b) => {
    const saat = yayinSaatiBekletir(b.g.site, b.a.simdi());
    if (saat !== undefined) return { tur: "bekle", neden: saat };
    const bekleme = onkosulBeklemesi((await onkosullariOlc(b)).hatalar);
    if (bekleme !== undefined) return bekleme;
    b.a.yedekAl(b.g.kodAdi);
    return bitti;
  },
  yayin: async (b) => {
    const { g, a } = b;
    // Yayın komutu başlamış, durum yazılmadan yarıda kalmışsa yeniden yayınlanmaz: sonucu etkin yayından okunur
    // (ikinci yayın geri dönüşün hedefini yeni sürüme kaydırırdı).
    const onceki = a.etkinYayin(g.kodAdi);
    if (b.durum.yayinBasi !== undefined && onceki?.surum === g.hedef) {
      b.durum = { ...b.durum, yayinNo: onceki.no };
      b.durumuYaz(b.durum);
      return bitti;
    }
    // Yedek alındıktan sonra saat geçtiyse (komut yarıda kaldı) yedek yeniden alınır: yayından hemen önce.
    if (yayinSaatiBekletir(g.site, a.simdi()) !== undefined) {
      b.durum = { ...b.durum, yapilan: b.durum.yapilan.filter((k) => k !== "yedek") };
      b.durumuYaz(b.durum);
      return { tur: "bekle", neden: "güncelleme saati geçti, yedek saatinde yeniden alınır" };
    }
    b.durum = { ...b.durum, yayinBasi: a.simdi().toISOString() };
    b.durumuYaz(b.durum);
    try {
      await a.yayinla(g.kodAdi, g.aradaki.yedektenDonus);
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
    // Yayından önceki yedi günün olayları bir kez okunur; her yoklamada yalnız yayından sonrakiler.
    const once = a
      .olaylar(
        g.kodAdi,
        Math.floor((yayinBasi.getTime() - guncellemeSureleri.olayGecmisiMs) / 1000),
      )
      .filter((o) => o.an < yayinBasi.getTime());
    const saglik: (string | undefined)[] = [];
    const soylenen = new Set<string>();
    for (;;) {
      const kalan = bitis - a.simdi().getTime();
      if (kalan > 0) await a.bekle(Math.min(kalan, guncellemeSureleri.yoklamaMs));
      saglik.push((await a.saglik(g.kodAdi)).hata);
      const girdi = {
        yayinBasi,
        saglik,
        bekci: a.bekci(g.kodAdi),
        olaylar: [...once, ...a.olaylar(g.kodAdi, Math.floor(yayinBasi.getTime() / 1000))],
      };
      for (const uyari of gozlemUyarilari(girdi).filter((u) => !soylenen.has(u))) {
        soylenen.add(uyari);
        a.yaz(`uyarı       ${uyari}`);
      }
      const nedenler = gozlemNedenleri(girdi);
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
        // Dönüldüğü ölçülür: etkin yayın eski sürümde olmalı.
        const etkin = a.etkinYayin(g.kodAdi)?.surum;
        const dondu = donus.basarili && etkin === b.durum.eski;
        sonucuYaz(
          b,
          dondu ? "geri-donuldu" : "ileri-duzeltilecek",
          dondu
            ? nedenler[0]
            : `${nedenler[0]}; geri dönülemedi: ${donus.neden ?? `etkin sürüm ${etkin ?? "yok"}`}`,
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
  // Sonucu kayda yazılamamış güncelleme: yalnız kayıt yeniden denenir.
  if (b.durum.sonuc !== undefined && b.durum.kayitYazildi === false) kaydiYaz(b);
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
    yayinKayitlari: (kodAdi) => kayitlariOku(ipv4, yayinOrtami, kodAdi),
    eskiSurumOlc: (kodAdi, surum) => {
      const olcum = eskiSurumuOlc({
        kayit: git(["rev-parse", "HEAD"]),
        klasor: `siteler/${kodAdi}`,
        kodAdi,
        surum,
        denemeKayitlari: kayitlariOku(ipv4, yayinOrtami, denemeSitesiKodu),
      });
      olcum.temizle();
      return olcum.hatalar;
    },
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
      const surumu = (yol: string) =>
        (JSON.parse(readFileSync(yol, "utf8")) as { cekirdekSurumu: string }).cekirdekSurumu;
      // Kopya yalnız kimlik henüz ana dalda değişmediyse ve dal yoksa açılır; dal duruyorsa kaydetVeGonder onu
      // kaldığı yerden sürer (yarıda kalan kayıt).
      if (!existsSync(kopya) && !dalVar(dal) && surumu(join(kok, dosya)) !== hedef) {
        git(["worktree", "add", "-b", dal, kopya, "main"]);
      }
      const yol = join(kopya, dosya);
      if (existsSync(yol) && surumu(yol) !== hedef) {
        const kimlik = JSON.parse(readFileSync(yol, "utf8")) as Record<string, unknown>;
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
      // Yayın komutu HEAD'in hattını ister: kayıt yeşil olsa da ana dal ilerlediyse HEAD'in hattı beklenir.
      const hat = hattiBekle(kayit);
      const bas = git(["rev-parse", "HEAD"]);
      return hat.tur === "bitti" && hat.kayit !== bas ? hattiBekle(bas) : hat;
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

// Hedef: --surum; verilmezse yarım güncellemenin (ya da kaydı yazılamamış sonucun) hedefi; geri dönülmüş ya da yayını
// düşmüş güncellemenin hedefi kimliğe yazılmışsa o hedef (yeniden deneme hedefi sessizce değiştirmez); o da yoksa
// çekirdeğin sürümü. Yarım güncellemeye başka hedef verilirse baslangicDurumu durdurur.
export const komutunHedefi = (
  surum: string | undefined,
  onceki: GuncellemeDurumu | undefined,
  kimlikSurumu: string,
  cekirdek: string = cekirdekSurumu,
): string => {
  if (surum !== undefined) return surum;
  if (onceki === undefined) return cekirdek;
  if (onceki.sonuc === undefined || onceki.kayitYazildi === false) return onceki.hedef;
  const tekrar =
    onceki.hedef === kimlikSurumu &&
    (onceki.sonuc === "geri-donuldu" || onceki.sonuc === "yayin-basarisiz");
  return tekrar ? onceki.hedef : cekirdek;
};

// Komutun başlangıç durumu: hedef (komutunHedefi), başlangıç (baslangicDurumu) ve yeni güncellemede hedefin denetimi.
// Hedef, güncellemenin başladığı sürümle denetlenir: yarım ya da geri dönülmüş güncellemede kimlik hedefe geçmiştir.
// Çekirdeğin sürümüne giden güncellemede "güncellenecek bir şey yok" önkoşulda söylenir.
export const komutunBaslangici = (
  surum: string | undefined,
  onceki: GuncellemeDurumu | undefined,
  kimlikSurumu: string,
  cekirdek: string = cekirdekSurumu,
  bilinenler: readonly string[] = Object.keys(surumBilgileri),
): GuncellemeDurumu | { hata: string } => {
  const durum = baslangicDurumu(
    onceki,
    kimlikSurumu,
    komutunHedefi(surum, onceki, kimlikSurumu, cekirdek),
  );
  if ("hata" in durum || durum.yapilan.length > 0 || durum.hedef === cekirdek) return durum;
  const hatalar = hedefSurumHatalari(durum.hedef, { eski: durum.eski, cekirdek, bilinenler });
  return hatalar.length > 0 ? { hata: `hedef: ${hatalar.join("; ")}` } : durum;
};

const durumDosyasi = (kodAdi: string) => join(durumKlasoru, `${kodAdi}.durum.json`);

const calis = async (argumanlar: string[]): Promise<void> => {
  const klasor = argumanlar.find((a) => !a.startsWith("--"));
  const kullanim =
    "Kullanım: pnpm site-guncelle siteler/<kod adı> [--surum=<sürüm>] [--onay=<adım>]";
  if (!klasor) throw new Error(kullanim);
  if (argumanlar.some((a) => a.startsWith("--") && !/^--(onay|surum)=/.test(a))) {
    throw new Error(kullanim);
  }
  const surumler = argumanlar.filter((a) => a.startsWith("--surum=")).map((a) => a.slice(8));
  if (surumler.length > 1) throw new Error("--surum bir kez verilir.");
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
  const durum = komutunBaslangici(surumler[0], onceki, kimlik.cekirdekSurumu);
  if ("hata" in durum) throw new Error(`${dosya}: ${durum.hata}`);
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
    {
      kodAdi: kimlik.kodAdi,
      site: { kimlik, ayarlar },
      hedef: durum.hedef,
      aradaki,
      onaylar,
      cekirdek: cekirdekSurumu,
    },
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
      `            sonra: pnpm site-guncelle ${klasor}${surumler.map((v) => ` --surum=${v}`).join("")}${onaylar.map((o) => ` --onay=${o}`).join("")}`,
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
