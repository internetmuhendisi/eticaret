// Korumaların kaydı ve bozma örneklemesinin kuralları (kart 0422, karar 0249; tarif planlar/duzenli-denetim.md).
// Kayıt denetim/korumalar.json'dadır: her koruma bir kural, onu koruyan koddaki bir değişiklik (bozma) ve bozulunca
// kırmızıya düşmesi beklenen testtir. Bozma satır numarasıyla değil değiştirilecek metnin kendisiyle yazılır: kod
// yer değiştirse de bulunur, metin değişirse kayıt bayattır. Bu dosya yan etkisizdir; uygulayan
// komutlar/bozma-orneklemesi.mts.
import { z } from "zod";

// Önemli alanlar (tarif, önem sırası): bu alandaki koruma kaybı kritik bulgudur.
export const kritikAlanlar = [
  "yetki",
  "veri-ayrimi",
  "odeme",
  "stok",
  "vergi",
  "yedek",
  "gizli-bilgi",
] as const;
export const alanlar = [...kritikAlanlar, "oteki"] as const;
export const agirliklar = ["hafif", "veritabani", "tarayici"] as const;

const goreliYol = z
  .string()
  .regex(/^[a-z0-9][a-z0-9._/-]*$/, "depoya göreli yol")
  .refine((y) => !y.split("/").includes(".."), "yol depodan çıkamaz");

export const korumaSemasi = z
  .object({
    kod: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    kart: z.string().regex(/^\d{4}$/),
    alan: z.enum(alanlar),
    kural: z.string().min(10).max(300),
    dosya: goreliYol,
    // Koddaki metin dosyada tam bir kez geçmelidir; yerine yazılan metin ondan farklı olmalıdır.
    bul: z.string().min(8),
    yerine: z.string(),
    test: z
      .object({
        dosya: goreliYol.refine((y) => /\.test\.tsx?$/.test(y), "test dosyası"),
        // İsteğe bağlı: yalnız bu adı taşıyan testler çalışır (Vitest -t, Playwright --grep).
        ad: z.string().min(3).optional(),
      })
      .strict(),
    agirlik: z.enum(agirliklar),
  })
  .strict()
  .refine((k) => k.bul !== k.yerine, { message: "bozma kodu değiştirmiyor", path: ["yerine"] });
export type Koruma = z.infer<typeof korumaSemasi>;
export const kayitSemasi = z.object({ korumalar: z.array(korumaSemasi) }).strict();

export const kritikMi = (k: Pick<Koruma, "alan">): boolean =>
  (kritikAlanlar as readonly string[]).includes(k.alan);
// Playwright'ın testleri: tarayıcı testleri (uctan-uca/) ve hız ölçümü (hiz/). Kayıtta ağırlıkları "tarayici"dir.
export const tarayiciTestiMi = (testDosyasi: string): boolean =>
  /(^|\/)(uctan-uca|hiz)\//.test(testDosyasi);
export const tarayiciMi = (k: Pick<Koruma, "agirlik" | "test">): boolean =>
  k.agirlik === "tarayici" || tarayiciTestiMi(k.test.dosya);

// ——— Kaydın denetimi ———
// Okuyucu dosyayı verir; yoksa undefined. Hata dizisi boşsa kayıt geçerlidir.
export type DosyaOku = (yol: string) => string | undefined;
export const kayitHatalari = (ham: unknown, oku: DosyaOku): string[] => {
  const ayrik = kayitSemasi.safeParse(ham);
  if (!ayrik.success) {
    return ayrik.error.issues.map((s) => `${s.path.join(".") || "kayıt"}: ${s.message}`);
  }
  const hatalar: string[] = [];
  const kodlar = new Set<string>();
  const bozmalar = new Set<string>();
  for (const k of ayrik.data.korumalar) {
    if (kodlar.has(k.kod)) hatalar.push(`${k.kod}: kod iki kez yazılmış`);
    kodlar.add(k.kod);
    const bozma = `${k.dosya}\u0000${k.bul}\u0000${k.yerine}`;
    if (bozmalar.has(bozma)) hatalar.push(`${k.kod}: aynı bozma iki kez yazılmış`);
    bozmalar.add(bozma);
    if (oku(k.dosya) === undefined) hatalar.push(`${k.kod}: korunan dosya yok (${k.dosya})`);
    if (oku(k.test.dosya) === undefined)
      hatalar.push(`${k.kod}: test dosyası yok (${k.test.dosya})`);
    if (tarayiciTestiMi(k.test.dosya) !== (k.agirlik === "tarayici")) {
      hatalar.push(`${k.kod}: tarayıcı testinin ağırlığı "tarayici" olmalı`);
    }
  }
  return hatalar;
};

// Bozmanın uygulanabilirliği: metin tam bir kez geçmiyorsa kayıt bayattır.
export type Uygulama = { durum: "uygulandi"; metin: string } | { durum: "bayat"; neden: string };
export const bozmayiUygula = (
  icerik: string | undefined,
  k: Pick<Koruma, "bul" | "yerine">,
): Uygulama => {
  if (icerik === undefined) return { durum: "bayat", neden: "dosya yok" };
  const ilk = icerik.indexOf(k.bul);
  if (ilk === -1) return { durum: "bayat", neden: "bozulacak metin dosyada yok" };
  if (icerik.indexOf(k.bul, ilk + 1) !== -1)
    return { durum: "bayat", neden: "bozulacak metin dosyada birden çok" };
  return {
    durum: "uygulandi",
    metin: icerik.slice(0, ilk) + k.yerine + icerik.slice(ilk + k.bul.length),
  };
};

// ——— Sonuç ———
// Test aracının sonucundan: düşen test varsa kırmızı (koruma çalışıyor), hepsi geçtiyse koruma kayıp, hiçbir test
// sonuçlanmadıysa (dosya yüklenemedi, araç düştü, süre doldu) ölçülemedi.
export type BozmaSonucu = "kirmizi" | "koruma-kayip" | "kayit-bayat" | "olculemedi";
export const testSonucundan = (s: { gecen: number; dusen: number } | undefined): BozmaSonucu =>
  s === undefined || s.gecen + s.dusen === 0
    ? "olculemedi"
    : s.dusen > 0
      ? "kirmizi"
      : "koruma-kayip";

type VitestJson = { testResults?: { assertionResults?: { status?: string }[] }[] };
export const vitestSayilari = (r: VitestJson): { gecen: number; dusen: number } => {
  const t = (r.testResults ?? []).flatMap((d) => d.assertionResults ?? []);
  return {
    gecen: t.filter((x) => x.status === "passed").length,
    dusen: t.filter((x) => x.status === "failed").length,
  };
};
type PlaywrightJson = { stats?: { expected?: number; unexpected?: number; flaky?: number } };
export const playwrightSayilari = (r: PlaywrightJson): { gecen: number; dusen: number } => ({
  gecen: (r.stats?.expected ?? 0) + (r.stats?.flaky ?? 0),
  dusen: r.stats?.unexpected ?? 0,
});

// ——— Örnekleme ———
// Haftanın örneği: önem ve son denenme tarihine göre ağırlıklı, tekrarsız. Kritik alandaki koruma üç kat ağırdır;
// uzun süredir denenmeyen ağırlaşır (hiç denenmemiş en çok). Seçim haftanın adından türeyen sayıyla yapılır: aynı
// hafta aynı örneği verir. En çok `sayi` bozma, bunların en çok `tarayici` tanesi tarayıcı bozmasıdır.
export const ornekKurali = { sayi: 20, tarayici: 2, kritikKat: 3, enCokGun: 90 } as const;
const tohum = (metin: string): (() => number) => {
  let h = 2166136261;
  for (const c of metin) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const ornekAgirligi = (k: Koruma, sonDeneme: string | undefined, simdi: Date): number => {
  const gun =
    sonDeneme === undefined
      ? ornekKurali.enCokGun
      : Math.min(
          ornekKurali.enCokGun,
          Math.max(0, (simdi.getTime() - Date.parse(sonDeneme)) / 86_400_000),
        );
  return (kritikMi(k) ? ornekKurali.kritikKat : 1) * (1 + gun);
};
export const ornekSec = (
  korumalar: Koruma[],
  sonDenemeler: Record<string, string>,
  hafta: string,
  simdi: Date,
  sinir: { sayi: number; tarayici: number } = ornekKurali,
): Koruma[] => {
  const rastgele = tohum(hafta);
  const havuz = korumalar.map((k) => ({ k, a: ornekAgirligi(k, sonDenemeler[k.kod], simdi) }));
  const secilen: Koruma[] = [];
  let tarayici = 0;
  while (secilen.length < sinir.sayi) {
    const uygun = havuz.filter((h) => !(tarayiciMi(h.k) && tarayici >= sinir.tarayici));
    const toplam = uygun.reduce((t, h) => t + h.a, 0);
    if (uygun.length === 0 || toplam <= 0) break;
    const hedef = rastgele() * toplam;
    let birikim = 0;
    const sec =
      uygun.find((h) => {
        birikim += h.a;
        return hedef < birikim;
      }) ?? (uygun.at(-1) as (typeof uygun)[number]);
    secilen.push(sec.k);
    if (tarayiciMi(sec.k)) tarayici++;
    havuz.splice(havuz.indexOf(sec), 1);
  }
  // Ağır işler sona: süre sınırı dolarsa önce hafif olanlar ölçülmüş olur.
  const sira = { hafif: 0, veritabani: 1, tarayici: 2 } as const;
  return secilen.sort((a, b) => sira[a.agirlik] - sira[b.agirlik]);
};
