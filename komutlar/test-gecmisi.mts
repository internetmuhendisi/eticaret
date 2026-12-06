// Testlerin sonuç ve süre geçmişi (kart 0421, karar 0249; tarif planlar/duzenli-denetim.md). Kurallar yan etkisizdir:
// hattın test araçlarının çıktısını tek biçime çevirmek, eski hatların günlüğünden düşen testleri okumak, sebepsiz
// düşen ve yavaşlayan testleri çıkarmak, testi açık kartla eşleştirmek. Yazan (hatta) test-gecmisi-yaz.mts, okuyan
// (bilgisayarda ya da denetimde) test-gecmisi-oku.mts.
//
// Kayıtta yalnız adım, dosya, ad, sonuç, süre, sınır ve deneme durur. Hata iletisi hiç yazılmaz: testlerin ürettiği
// rastgele şifreleri ve hattın ortamını taşıyabilir. Kanıt hattın kendi kaydıdır (numarası kayıtta).

// Okuyucunun hat başına önbelleği, depodan göreli. Haftalık denetim bu klasörü GitHub'ın önbelleğinde saklar
// (karar 0251); iş akışının yolu bununla aynı olmalı (komutlar/denetim-is-akisi.mts).
export const onbellekYolu = "sunucu/olusan/test-gecmisi/onbellek";

// Hattın test çalıştıran adımları. Adların sırası hattaki sırasıdır; günlükteki adım adları hattın dosyasındakidir.
export const testAdimlari = {
  birim: "Birim ve entegrasyon testleri (veri ayrımı dahil)",
  tarayici: "Tarayıcı testleri",
  "tarayici-gelistirme": "Tarayıcı testleri (geliştirme sunucusu)",
  sahip: "Sahip panelinin tarayıcı testleri ve hız ölçümü",
  hiz: "Hız ölçümü",
} as const;
export type TestAdimi = keyof typeof testAdimlari;
export const testAdimlariSirasi = Object.keys(testAdimlari) as TestAdimi[];

export type TestSonucu = "gecti" | "dustu" | "atlandi";

export type TestKaydi = {
  adim: TestAdimi;
  dosya: string; // depodan göreli
  ad: string; // grup adları ve testin adı, " > " ile
  sonuc: TestSonucu;
  sure?: number; // milisaniye
  sinir?: number; // milisaniye, testin süre sınırı
  deneme: number; // kaçıncı denemede bu sonuç (1'den başlar)
};

// Bir hat çalışmasının geçmişi. Adımın "tamam" olması içindeki her testin geçtiğini söyler; günlükten okunan eski
// hatlarda geçen birim testi tek tek yazılmadığı için bu bilgi gerekir.
export type AdimDurumu = "tamam" | "dustu" | "calismadi";
export type HatGecmisi = {
  surum: 1;
  hat: number;
  deneme: number;
  kayit: string;
  an: string; // ISO, hattın başladığı an
  kaynak: "kayit" | "gunluk";
  adimlar: Partial<Record<TestAdimi, AdimDurumu>>;
  testler: TestKaydi[];
};

export const testAnahtari = (t: Pick<TestKaydi, "dosya" | "ad">): string => `${t.dosya} > ${t.ad}`;

const goreli = (yol: string, kok: string): string =>
  yol.startsWith(`${kok}/`) ? yol.slice(kok.length + 1) : yol.replace(/^\.\//, "");

// ——— Vitest'in JSON çıktısı ———
type VitestRaporu = {
  testResults?: {
    name?: string;
    assertionResults?: {
      ancestorTitles?: string[];
      title?: string;
      status?: string;
      duration?: number | null;
    }[];
  }[];
};
export const vitestRaporunuCevir = (rapor: VitestRaporu, kok: string, sinir: number): TestKaydi[] =>
  (rapor.testResults ?? []).flatMap((dosya) =>
    (dosya.assertionResults ?? []).map((t) => ({
      adim: "birim" as const,
      dosya: goreli(dosya.name ?? "", kok),
      ad: [...(t.ancestorTitles ?? []), t.title ?? ""].join(" > "),
      sonuc: t.status === "passed" ? "gecti" : t.status === "failed" ? "dustu" : "atlandi",
      ...(typeof t.duration === "number" ? { sure: Math.round(t.duration) } : {}),
      sinir,
      deneme: 1,
    })),
  );

// ——— Playwright'ın JSON çıktısı ———
type PlaywrightTesti = {
  timeout?: number;
  projectName?: string;
  results?: { status?: string; duration?: number; retry?: number }[];
};
type PlaywrightTakimi = {
  title?: string;
  file?: string;
  specs?: { title?: string; file?: string; tests?: PlaywrightTesti[] }[];
  suites?: PlaywrightTakimi[];
};
type PlaywrightRaporu = {
  config?: { rootDir?: string; projects?: { name?: string; timeout?: number }[] };
  suites?: PlaywrightTakimi[];
};
export const playwrightRaporunuCevir = (
  rapor: PlaywrightRaporu,
  adim: TestAdimi,
  kok: string,
): TestKaydi[] => {
  const sinirlar = new Map((rapor.config?.projects ?? []).map((p) => [p.name ?? "", p.timeout]));
  // Dosya yolu ayarın kök klasörüne görelidir; kayıtta depoya göreli yazılır.
  const kokKlasor = rapor.config?.rootDir ?? kok;
  const yol = (dosya: string): string =>
    goreli(dosya.startsWith("/") ? dosya : `${kokKlasor}/${dosya}`, kok);
  const kayitlar: TestKaydi[] = [];
  const gez = (takim: PlaywrightTakimi, gruplar: string[]) => {
    for (const spec of takim.specs ?? []) {
      for (const test of spec.tests ?? []) {
        const sonuclar = test.results ?? [];
        const son = sonuclar.at(-1);
        if (son === undefined) continue;
        // Testin kendi sınırı (test.setTimeout dahil), yoksa projeninki.
        const sinir = test.timeout ?? sinirlar.get(test.projectName ?? "");
        kayitlar.push({
          adim,
          dosya: yol(spec.file ?? takim.file ?? ""),
          ad: [`[${test.projectName ?? ""}]`, ...gruplar, spec.title ?? ""].join(" > "),
          sonuc: son.status === "passed" ? "gecti" : son.status === "skipped" ? "atlandi" : "dustu",
          ...(typeof son.duration === "number" ? { sure: son.duration } : {}),
          ...(typeof sinir === "number" && sinir > 0 ? { sinir } : {}),
          deneme: (son.retry ?? 0) + 1,
        });
        // Yeniden denemede geçen testin önceki düşüşü de kayda girer: sebepsiz düşüşün en açık kanıtıdır.
        for (const onceki of sonuclar.slice(0, -1)) {
          if (onceki.status === "passed" || onceki.status === "skipped") continue;
          kayitlar.push({
            adim,
            dosya: yol(spec.file ?? takim.file ?? ""),
            ad: [`[${test.projectName ?? ""}]`, ...gruplar, spec.title ?? ""].join(" > "),
            sonuc: "dustu",
            ...(typeof onceki.duration === "number" ? { sure: onceki.duration } : {}),
            ...(typeof sinir === "number" && sinir > 0 ? { sinir } : {}),
            deneme: (onceki.retry ?? 0) + 1,
          });
        }
      }
    }
    // Dosyanın kendi takımı (başlığı dosya adı) grup sayılmaz; içindeki describe takımları sayılır.
    for (const alt of takim.suites ?? []) gez(alt, [...gruplar, alt.title ?? ""]);
  };
  for (const dosya of rapor.suites ?? []) gez(dosya, []);
  return kayitlar;
};

// Kayıtta yalnız bu alanlar durur; çevirici başka bir alanı (hata iletisi, ek, çıktı) geçirmez.
export const kayitAlanlari = ["adim", "dosya", "ad", "sonuc", "sure", "sinir", "deneme"] as const;
export const yalnizKayitAlanlari = (t: TestKaydi): TestKaydi =>
  Object.fromEntries(kayitAlanlari.filter((a) => a in t).map((a) => [a, t[a]])) as TestKaydi;

// ——— Eski hatların günlüğü ———
// `gh run view --log` satırları: "<iş>\t<adım>\t<an> <metin>". Eski hatlarda adım adı çoğu kez "UNKNOWN STEP"tir;
// adım o zaman satırın biçiminden çıkarılır. Vitest yalnız düşen testi yazar (FAIL), Playwright her testi yazar.
// Renk kodları günlükte ya kaçış karakteriyle ya da "^[" yazısıyla gelir. Satırın başında BOM olabilir.
const renkKodu = new RegExp(`(?:${String.fromCharCode(27)}|\\^\\[)\\[[0-9;]*m`, "g");
const renkleriSil = (metin: string): string => metin.replace(renkKodu, "").replace(/\uFEFF/g, "");
const adimAdindan = (ad: string): TestAdimi | undefined =>
  testAdimlariSirasi.find((k) => testAdimlari[k] === ad);

export const gunluktenTestler = (gunluk: string): TestKaydi[] => {
  const kayitlar: TestKaydi[] = [];
  const gorulen = new Set<string>();
  for (const ham of gunluk.split("\n")) {
    const [, adimAdi = "", geri = ""] = ham.split("\t");
    const satir = renkleriSil(geri).replace(/^\S+Z /, "");
    const vitest = satir.match(/^\s*FAIL\s+(\S+\.test\.tsx?)\s+>\s+(.+?)\s*$/);
    if (vitest !== null) {
      const t: TestKaydi = {
        adim: "birim",
        dosya: vitest[1] ?? "",
        ad: vitest[2] ?? "",
        sonuc: "dustu",
        deneme: 1,
      };
      const anahtar = `birim ${testAnahtari(t)}`;
      if (!gorulen.has(anahtar)) {
        gorulen.add(anahtar);
        kayitlar.push(t);
      }
      continue;
    }
    // Projesi olmayan ayarda (hız ölçümü) satırda "[proje] ›" yazmaz.
    const pw = satir.match(
      /^\s*(✓|✘|-)\s+\d+\s+(?:\[([^\]]+)\]\s+›\s+)?(\S+\.test\.tsx?):\d+:\d+\s+›\s+(.+?)\s*$/,
    );
    if (pw === null) continue;
    // Satırın sonu: "(retry #1)" ve "(1.2s)", ikisi de isteğe bağlı, sırası Playwright'ın sürümüne göre.
    let baslik = pw[4] ?? "";
    let sure: number | undefined;
    let deneme = 1;
    for (;;) {
      const s1 = baslik.match(/^(.*?)\s*\(([\d.]+)(ms|s|m)\)$/);
      if (s1 !== null) {
        const sayi = Number(s1[2]);
        sure = Math.round(s1[3] === "ms" ? sayi : s1[3] === "s" ? sayi * 1000 : sayi * 60_000);
        baslik = s1[1] ?? "";
        continue;
      }
      const r = baslik.match(/^(.*?)\s*\(retry #(\d+)\)$/);
      if (r !== null) {
        deneme = Number(r[2]) + 1;
        baslik = r[1] ?? "";
        continue;
      }
      break;
    }
    const proje = pw[2] ?? "";
    const adim =
      adimAdindan(adimAdi) ??
      (proje.startsWith("sahip")
        ? "sahip"
        : proje.startsWith("gelistirme")
          ? "tarayici-gelistirme"
          : /(^|\/)hiz\//.test(pw[3] ?? "")
            ? "hiz"
            : "tarayici");
    kayitlar.push({
      adim,
      dosya: pw[3] ?? "",
      ad: [`[${proje}]`, ...baslik.split(" › ")].join(" > "),
      sonuc: pw[1] === "✓" ? "gecti" : pw[1] === "✘" ? "dustu" : "atlandi",
      ...(sure === undefined ? {} : { sure }),
      deneme,
    });
  }
  return kayitlar;
};

// Hattın adımlarının sonucu (gh run view --json jobs): adım adından test adımına.
export const adimDurumlari = (
  adimlar: { name?: string; conclusion?: string | null }[],
): Partial<Record<TestAdimi, AdimDurumu>> => {
  const sonuc: Partial<Record<TestAdimi, AdimDurumu>> = {};
  for (const a of adimlar) {
    const k = adimAdindan(a.name ?? "");
    if (k === undefined) continue;
    sonuc[k] =
      a.conclusion === "success" ? "tamam" : a.conclusion === "failure" ? "dustu" : "calismadi";
  }
  return sonuc;
};

// ——— Bir testin bir hattaki sonucu ———
// Kayıtta yazılıysa son denemenin sonucu. Yazılı değilse adımın sonucundan: adım "tamam" ise geçti. Günlükten
// okunan birim adımı düştüyse düşmeyen testler de geçmiştir (Vitest bütün dosyaları çalıştırır).
export const testinSonucu = (
  h: HatGecmisi,
  adim: TestAdimi,
  anahtar: string,
): TestSonucu | undefined => {
  const kayitlar = h.testler.filter((t) => t.adim === adim && testAnahtari(t) === anahtar);
  if (kayitlar.length > 0) {
    const son = kayitlar.reduce((a, b) => (b.deneme > a.deneme ? b : a));
    return son.sonuc;
  }
  const durum = h.adimlar[adim];
  if (durum === "tamam") return "gecti";
  if (durum === "dustu" && adim === "birim" && h.kaynak === "gunluk") return "gecti";
  return undefined;
};

// ——— Sebepsiz düşen testler ———
// Ölçüt (planlar/duzenli-denetim.md) iki türlüdür:
// - "ayni-kod": aynı kayıtta (yeniden deneme ya da yeniden çalışma) ya da testin dosyasına ve içe aktardığı koda
//   dokunmayan bir sonraki kayıtta geçmiş test.
// - "duzeltilmeden": bir sonraki bilinen sonucunda geçmiş, arada düzeltildiğine dair iz olmayan test
//   (testDuzeltildiMi). Tarayıcı testinde her kod değişikliği teste dokunduğu için ara sıra düşenler çoğu kez
//   yalnız böyle görünür (kart 0421).
// Kod değiştiği için düşüp düzelen test sayılmaz.
export type Dokunma = (dosya: string, eskiKayit: string, yeniKayit: string) => boolean;
// Düşen testin düzeltildiğine dair iz var mı. oncekiKayit: düşüşten önce testin geçtiği son kayıt (bilinmiyorsa
// undefined), eskiKayit: düştüğü, yeniKayit: yeniden geçtiği kayıt.
export type Duzeltme = (
  dosya: string,
  hat: number,
  oncekiKayit: string | undefined,
  eskiKayit: string,
  yeniKayit: string,
) => boolean;
export type SebepsizTuru = "ayni-kod" | "duzeltilmeden";
export type SebepsizDusus = {
  adim: TestAdimi;
  dosya: string;
  ad: string;
  dususler: {
    hat: number;
    deneme: number;
    kayit: string;
    an: string;
    tur: SebepsizTuru;
    gecen: { hat: number; deneme: number; kayit: string };
  }[];
};

// Düzeltme izi (yan etkisiz): testin kendi dosyası düşüşten önceki son geçişinden yeniden geçtiği kayda kadar
// değişti (yeni yazılan ya da elden geçen test), ya da aradaki bir kaydın iletisi düşen hattın numarasını ya da test
// dosyasının adını anıyor. Önceki geçişi bilinmeyen test (pencerede ilk kez görülen) düzeltilmiş sayılır: sebepsiz
// düşüş az bulunsun, yanlış bulunmasın. Değişenler ya da iletiler okunamadıysa (undefined) düzeltilmiş sayılır.
// Depoyu tarayan birim testi (taramaTestiMi) her zaman düzeltilmiş sayılır: sonucu her dosyanın içeriğine bağlıdır,
// onu düzelten kayıt testi anmaz ("çekirdekte site adı geçmez", kart 0421'in ölçümü).
export const testDuzeltildiMi = (g: {
  dosya: string;
  tarama: boolean;
  hat: number;
  oncekiKayit: string | undefined;
  degisenler: string[] | undefined; // oncekiKayit..yeniKayit
  iletiler: string[] | undefined; // eskiKayit..yeniKayit
}): boolean => {
  if (
    g.tarama ||
    g.oncekiKayit === undefined ||
    g.degisenler === undefined ||
    g.iletiler === undefined
  )
    return true;
  if (g.degisenler.includes(g.dosya)) return true;
  const dosyaAdi = g.dosya.split("/").at(-1) ?? g.dosya;
  return g.iletiler.some((i) => i.includes(String(g.hat)) || i.includes(dosyaAdi));
};
export const sebepsizPenceresiGun = 56;

const sira = (a: HatGecmisi, b: HatGecmisi): number =>
  a.an.localeCompare(b.an) || a.hat - b.hat || a.deneme - b.deneme;

export const sebepsizDusenler = (
  hatlar: HatGecmisi[],
  dokunuyorMu: Dokunma,
  simdi: Date,
  duzeltildiMi: Duzeltme = () => true,
): SebepsizDusus[] => {
  const sinir = simdi.getTime() - sebepsizPenceresiGun * 86_400_000;
  const sirali = [...hatlar].sort(sira);
  const sonuc = new Map<string, SebepsizDusus>();
  sirali.forEach((h, i) => {
    if (Date.parse(h.an) < sinir) return;
    const dusenler = new Map<string, TestKaydi>();
    for (const t of h.testler)
      if (t.sonuc === "dustu") dusenler.set(`${t.adim} ${testAnahtari(t)}`, t);
    for (const t of dusenler.values()) {
      const anahtar = testAnahtari(t);
      // Aynı hatta yeniden denemede geçtiyse: aynı kod, sebepsiz.
      const ayniHattaGecti = testinSonucu(h, t.adim, anahtar) === "gecti";
      let gecen: HatGecmisi | undefined = ayniHattaGecti ? h : undefined;
      let tur: SebepsizTuru = "ayni-kod";
      if (gecen === undefined) {
        // Testin sonucu bilinen ilk sonraki hat. Düştüyse sebep aranmaz: o düşüş kendi hattında sayılır.
        for (const s of sirali.slice(i + 1)) {
          const sonucu = testinSonucu(s, t.adim, anahtar);
          if (sonucu === undefined || sonucu === "atlandi") continue;
          if (sonucu !== "gecti") break;
          if (s.kayit === h.kayit || !dokunuyorMu(t.dosya, h.kayit, s.kayit)) gecen = s;
          else {
            // Düşüşten önce testin geçtiği son hat: düzeltme izi oradan aranır.
            const onceki = sirali
              .slice(0, i)
              .reverse()
              .find((o) => testinSonucu(o, t.adim, anahtar) === "gecti");
            if (!duzeltildiMi(t.dosya, h.hat, onceki?.kayit, h.kayit, s.kayit)) {
              gecen = s;
              tur = "duzeltilmeden";
            }
          }
          break;
        }
      }
      if (gecen === undefined) continue;
      const k = `${t.adim} ${anahtar}`;
      const kayit = sonuc.get(k) ?? { adim: t.adim, dosya: t.dosya, ad: t.ad, dususler: [] };
      kayit.dususler.push({
        hat: h.hat,
        deneme: h.deneme,
        kayit: h.kayit,
        an: h.an,
        tur,
        gecen: { hat: gecen.hat, deneme: gecen.deneme, kayit: gecen.kayit },
      });
      sonuc.set(k, kayit);
    }
  });
  return [...sonuc.values()].sort(
    (a, b) => b.dususler.length - a.dususler.length || a.dosya.localeCompare(b.dosya),
  );
};

// ——— Yavaşlayan testler ———
// Ölçüt (planlar/duzenli-denetim.md): son 4 haftanın süre ortancası önceki 4 haftanınkinden en az %50 ve en az
// 1 saniye fazla; ya da son 4 haftanın ortancası testin sınırının %60'ını geçmiş. Yalnız geçen denemelerin süresi.
// Sınırı yazılı olmayan kayıtta (günlükten okunan eski hat) sınır bilinmez: testin kendi uzattığı sınır günlüğe
// yazılmaz (ör. 400 sn'lik demo testi), adımın sınırı varsayılırsa yanlış bulgu çıkar. O kayıt yalnız artışa sayılır.
export const yavaslamaKurali = {
  haftaGun: 28,
  artisOrani: 1.5,
  artisEnAz: 1000,
  sinirOrani: 0.6,
  enAzOlcum: 3,
} as const;
export type Yavaslama = {
  adim: TestAdimi;
  dosya: string;
  ad: string;
  sonOrtanca: number;
  oncekiOrtanca?: number;
  sinir?: number;
  neden: "artti" | "sinira-yakin";
  olcum: number;
};
const ortanca = (dizi: number[]): number => {
  const s = [...dizi].sort((a, b) => a - b);
  const o = Math.floor(s.length / 2);
  return s.length % 2
    ? (s[o] as number)
    : Math.round(((s[o - 1] as number) + (s[o] as number)) / 2);
};
export const yavaslayanlar = (hatlar: HatGecmisi[], simdi: Date): Yavaslama[] => {
  const k = yavaslamaKurali;
  const son = simdi.getTime() - k.haftaGun * 86_400_000;
  const onceki = son - k.haftaGun * 86_400_000;
  const olcumler = new Map<
    string,
    { t: TestKaydi; son: number[]; onceki: number[]; sinir?: number }
  >();
  for (const h of hatlar) {
    const an = Date.parse(h.an);
    if (an < onceki) continue;
    for (const t of h.testler) {
      if (t.sonuc !== "gecti" || t.sure === undefined) continue;
      const anahtar = `${t.adim} ${testAnahtari(t)}`;
      const o = olcumler.get(anahtar) ?? { t, son: [], onceki: [] };
      (an >= son ? o.son : o.onceki).push(t.sure);
      if (t.sinir !== undefined) o.sinir = t.sinir;
      olcumler.set(anahtar, o);
    }
  }
  const sonuc: Yavaslama[] = [];
  for (const { t, son: s, onceki: p, sinir } of olcumler.values()) {
    if (s.length < k.enAzOlcum) continue;
    const so = ortanca(s);
    const temel = { adim: t.adim, dosya: t.dosya, ad: t.ad, sonOrtanca: so, olcum: s.length };
    // Ortancası sınırı aşan test kendi sınırını uzatmıştır (test.setTimeout); günlükte yazmayan o sınır bilinmez.
    if (sinir !== undefined && so >= sinir * k.sinirOrani && so <= sinir) {
      sonuc.push({
        ...temel,
        sinir,
        ...(p.length >= k.enAzOlcum ? { oncekiOrtanca: ortanca(p) } : {}),
        neden: "sinira-yakin",
      });
      continue;
    }
    if (p.length < k.enAzOlcum) continue;
    const po = ortanca(p);
    if (so >= po * k.artisOrani && so - po >= k.artisEnAz) {
      sonuc.push({
        ...temel,
        oncekiOrtanca: po,
        ...(sinir === undefined ? {} : { sinir }),
        neden: "artti",
      });
    }
  }
  return sonuc.sort((a, b) => b.sonOrtanca - a.sonOrtanca);
};

// ——— Bir kaydın bir testi etkileyip etkilemediği ———
// Yalnız belge değiştiyse (kart, karar, tarihçe, plan, .md) dokunmaz. Birim testinde kod dosyası yalnız testin
// içe aktarma zincirindeyse dokunur; kod olmayan her dosya (site klasörü, veritabanı değişikliği, paket, ayar)
// dokunur. Tarayıcı, sahip paneli ve hız adımlarında test bütün uygulamayı çalıştırır: başka test dosyası dışındaki
// her değişiklik dokunur. Depoyu tarayan test (taramaTestiMi: kodu içe aktarmadan dosya olarak okur, örneğin
// "çekirdekte site adı geçmez") zincire bakılmadan belge dışındaki her değişiklikten, başka test dosyası dahil,
// etkilenir. Bilinmeyen dokunmuş sayılır: sebepsiz düşüş az bulunsun, yanlış bulunmasın.
const belgeMi = (yol: string): boolean =>
  /\.md$/.test(yol) || /^(isler|kararlar|tarihce|planlar)\//.test(yol);
const testDosyasiMi = (yol: string): boolean => /\.test\.tsx?$/.test(yol);
// Testin kaynağı depoyu dosya olarak okuyorsa (klasör gezmek, git'in dosya listesi, içe aktarma zinciri taraması).
export const taramaTestiMi = (kaynak: string): boolean =>
  /\b(readdirSync|readdir|globSync|opendirSync)\b|ls-files|ice-aktarma-zinciri/.test(kaynak);
export const kayitTesteDokunuyorMu = (
  adim: TestAdimi,
  testDosyasi: string,
  degisenler: string[],
  zincir: ReadonlySet<string>,
  tarama = false,
): boolean =>
  degisenler.some((yol) => {
    if (belgeMi(yol)) return false;
    if (yol === testDosyasi || tarama) return true;
    if (adim !== "birim") return !testDosyasiMi(yol);
    if (/\.(ts|tsx|mts)$/.test(yol) && !/(^|\/)(vitest|playwright)[^/]*\.config\.ts$/.test(yol))
      return zincir.has(yol);
    return true;
  });

// ——— Kartla eşleşme ———
// Kartın metninde testin dosya yolu geçiyorsa aday. Geçmiyorsa dosyanın adı, yalnız depoda o adla tek test dosyası
// varsa aday sayılır ("servis.test.ts" gibi ortak adlar yanlış kartı göstermesin). Bütün kartlar (bitenler de)
// aranır. Testin adının başı (ilk 25 harf) adayın metninde de geçiyorsa eşleşme kesindir; bitmiş kart da döner
// (testin kartı bitmiş, düşüş sonradan da sürüyor). Ad hiçbir adayda geçmiyorsa yalnız açık adaylar "olası" döner:
// kart aynı dosyanın başka bir testini anlatıyor olabilir.
export type Kart = { no: string; durum: string; metin: string };
export type KartEslesmesi = { no: string; durum: string; kesin: boolean };
const acikMi = (k: { durum: string }): boolean =>
  k.durum === "yapılacak" || k.durum === "çalışılıyor";
export const kartlaEslestir = (
  t: Pick<TestKaydi, "dosya" | "ad">,
  kartlar: Kart[],
  ayniAdliDosyaSayisi: number,
): KartEslesmesi[] => {
  const dosyaAdi = t.dosya.split("/").at(-1) ?? t.dosya;
  let adaylar = kartlar.filter((k) => k.metin.includes(t.dosya));
  if (adaylar.length === 0 && ayniAdliDosyaSayisi === 1)
    adaylar = kartlar.filter((k) => k.metin.includes(dosyaAdi));
  const adBasi = (t.ad.split(" > ").at(-1) ?? "").slice(0, 25);
  const adli = adBasi.length >= 10 ? adaylar.filter((k) => k.metin.includes(adBasi)) : [];
  const olasilar = adaylar
    .filter((k) => acikMi(k) && !adli.includes(k))
    .map((k) => ({ no: k.no, durum: k.durum, kesin: false }));
  if (adli.length === 0) return olasilar;
  // Ad yalnız bitmiş kartlarda geçiyorsa açık adaylar da olası yazılır: düşüş sürüyor, açık kart onu taşıyor olabilir.
  const kesinler = adli.map((k) => ({ no: k.no, durum: k.durum, kesin: true }));
  return adli.some(acikMi) ? kesinler : [...kesinler, ...olasilar];
};
// Raporun yazısı: kesin açık kart numarasıyla, bitmiş kart durumuyla, olası kart soru işaretiyle.
export const kartYazisi = (e: KartEslesmesi[]): string =>
  e.map((k) => (!k.kesin ? `${k.no}?` : acikMi(k) ? k.no : `${k.no} (${k.durum})`)).join(", ") ||
  "yok";
