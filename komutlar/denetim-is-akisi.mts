// Haftalık denetimin iş akışının sınırları (kart 0424, karar 0249). Testi bozuk örneklerle:
// komutlar/testler/haftalik-denetim.test.ts. Okuyucu yalnız bu dosyanın yazıldığı düz YAML biçimini tanır; tanımadığı
// yapı (çapa, akış biçimi, çok satırlı anahtar) hata sayılır.
import { onbellekYolu } from "./test-gecmisi.mts";

export const izinliGizliler = {
  // Denetçinin (Claude) anahtarı yalnız denetimi çalıştıran adıma.
  ANTHROPIC_API_KEY: "komutlar/haftalik-denetim.mts",
  // Raporu gönderen anahtar yalnız gönderim adımına (sahip panelinin ucu, kart 0425).
  DENETIM_RAPOR_ANAHTARI: "komutlar/denetim-raporu-gonder.mts",
} as const;
export const izinliTetikler = ["schedule", "workflow_dispatch"] as const;
export const izinliYetkiler = ["contents", "actions"] as const;
// Tek izinli önbellek: testlerin geçmişi (karar 0251). Yalnız bu sabit sürümün geri yükleme ve saklama parçası, yalnız
// bu klasörle; düz `actions/cache` (ikisini birden yapar) ve başka yol yasaktır.
export const onbellekEylemi =
  "actions/cache/(restore|save)@55cc8345863c7cc4c66a329aec7e433d2d1c52a9";

type Adim = { baslik: string; metin: string };
const girinti = (s: string) => s.length - s.trimStart().length;

// Üst düzey bir anahtarın bloğu (anahtar satırı hariç), ya da aynı satırdaki değeri.
const blok = (
  satirlar: readonly string[],
  anahtar: string,
  ust = 0,
): { deger: string; icerik: string[] } | undefined => {
  const i = satirlar.findIndex(
    (s) => girinti(s) === ust && s.trimStart().startsWith(`${anahtar}:`),
  );
  if (i === -1) return undefined;
  const deger = (satirlar[i] as string)
    .trimStart()
    .slice(anahtar.length + 1)
    .trim();
  const icerik: string[] = [];
  for (const s of satirlar.slice(i + 1)) {
    if (s.trim() !== "" && girinti(s) <= ust) break;
    icerik.push(s);
  }
  return { deger, icerik };
};
const anahtarlar = (icerik: readonly string[]): { ad: string; deger: string }[] => {
  const dolu = icerik.filter((s) => s.trim() !== "");
  const en = Math.min(...dolu.map(girinti));
  return dolu
    .filter((s) => girinti(s) === en && /^[\w-]+:/.test(s.trim()))
    .map((s) => {
      const [ad = "", ...d] = s.trim().split(":");
      return { ad, deger: d.join(":").trim() };
    });
};
const adimlar = (satirlar: readonly string[]): Adim[] => {
  const sonuc: Adim[] = [];
  for (const s of satirlar) {
    if (/^\s+- (name|uses|run):/.test(s)) sonuc.push({ baslik: s.trim(), metin: `${s}\n` });
    else if (sonuc.length > 0) (sonuc.at(-1) as Adim).metin += `${s}\n`;
  }
  return sonuc;
};

export const isAkisiHatalari = (yml: string): string[] => {
  const hatalar: string[] = [];
  const satirlar = yml.split("\n").filter((s) => !/^\s*#/.test(s));
  const metin = satirlar.join("\n");
  if (/(:|^\s*-)\s+[&*][\w-]+\s*$|<<:|:\s*[{[]/m.test(metin))
    hatalar.push("tanınmayan YAML yapısı (çapa ya da akış biçimi)");

  // Tetikler: yalnız zamanlanmış ve elle.
  const on = blok(satirlar, "on");
  if (on === undefined || on.deger !== "") hatalar.push("tetikler blok olarak yazılmalı");
  else
    for (const { ad } of anahtarlar(on.icerik))
      if (!(izinliTetikler as readonly string[]).includes(ad)) hatalar.push(`izinsiz tetik: ${ad}`);

  // Yetki: üst düzeyde, yalnız okuma; işlerde ayrı yetki yok.
  const yetki = blok(satirlar, "permissions");
  if (yetki === undefined || yetki.deger !== "") hatalar.push("yetki blok olarak yazılmalı");
  else
    for (const { ad, deger } of anahtarlar(yetki.icerik)) {
      if (!(izinliYetkiler as readonly string[]).includes(ad)) hatalar.push(`izinsiz yetki: ${ad}`);
      if (deger !== "read") hatalar.push(`yazma yetkisi: ${ad}: ${deger}`);
    }
  if (satirlar.filter((s) => /^\s*permissions:/.test(s)).length !== 1)
    hatalar.push("işte ayrı yetki");

  // Yalnız ana dalda.
  if (!/^\s{4}if: github\.ref == 'refs\/heads\/main'\s*$/m.test(metin))
    hatalar.push("iş yalnız ana dalda çalışmalı");

  // Gizli bilgiler: yalnız iki tane, her biri yalnız kendi adımında.
  const adimListesi = adimlar(satirlar);
  for (const m of metin.matchAll(/secrets\.([A-Za-z_][\w]*)/g)) {
    const ad = m[1] ?? "";
    if (!(ad in izinliGizliler)) hatalar.push(`izinsiz gizli bilgi: ${ad}`);
  }
  if (/secrets\[|toJSON\(secrets\)/.test(metin)) hatalar.push("gizli bilgilerin hepsine erişim");
  for (const [ad, komut] of Object.entries(izinliGizliler)) {
    const kullanan = adimListesi.filter((a) => a.metin.includes(`secrets.${ad}`));
    const disarida = (metin.match(new RegExp(`secrets\\.${ad}\\b`, "g")) ?? []).length;
    if (disarida !== kullanan.length) hatalar.push(`${ad} bir adımın dışında`);
    for (const a of kullanan)
      if (!a.metin.includes(komut)) hatalar.push(`${ad} başka adımda: ${a.baslik}`);
    if (kullanan.length > 1) hatalar.push(`${ad} birden çok adımda`);
  }

  // Hiçbir dosya yüklenmez; depoya yazılmaz, başka iş tetiklenmez.
  if (/actions\/upload-artifact/.test(metin)) hatalar.push("dosya yükleme");
  const izinliOnbellek = new RegExp(`^\\s+(- )?uses: ${onbellekEylemi}(\\s+#.*)?$`);
  for (const a of adimListesi.filter((x) => x.metin.includes("actions/cache"))) {
    const uses = a.metin.split("\n").filter((s) => /uses:/.test(s));
    const yollar = a.metin.split("\n").filter((s) => /^\s+path:/.test(s));
    if (
      uses.length !== 1 ||
      !izinliOnbellek.test(uses[0] as string) ||
      yollar.length !== 1 ||
      (yollar[0] as string).trim() !== `path: ${onbellekYolu}`
    )
      hatalar.push(`izinsiz önbellek: ${a.baslik}`);
  }
  if (/git push|gh workflow run|\/dispatches|repository_dispatch/.test(metin))
    hatalar.push("depoya yazma ya da tetikleme");
  for (const s of satirlar.filter((x) => /uses: actions\/checkout/.test(x))) {
    const i = satirlar.indexOf(s);
    if (!satirlar.slice(i, i + 4).some((x) => /persist-credentials: false/.test(x)))
      hatalar.push("checkout kimliği saklıyor");
  }
  return hatalar;
};
