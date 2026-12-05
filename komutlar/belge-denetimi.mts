// Kural dosyalarıyla kodun ve belgelerin mekanik uyumu (kart 0423, karar 0249; tarif planlar/duzenli-denetim.md).
// Her denetim yan etkisiz bir işlevdir: girdisini (dosya metinleri, depodaki dosya listesi) alır, bulguları döner.
// Bulgu kanıtını (dosya, satır) taşır. Açık bir kartın metni bulgunun bütün anahtarlarını içeriyorsa bulgu o kartla
// eşleşir: aynı bulgu için yeni kart açılmaz. Makinenin ölçemediği uyumsuzlukları denetçi okuyarak bulur
// (denetim/okuma-talimati.md); bu dosya yalnız mekanik olanlardır.
// Çalıştırma: pnpm belge-denetimi [--json] [--rapor <dosya>]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, matchesGlob, relative } from "node:path";

export type Onem = "orta" | "dusuk";
export type Bulgu = {
  denetim: string;
  onem: Onem;
  dosya: string;
  satir?: number | undefined;
  aciklama: string;
  // Açık kartla eşleşme: kartın metni bunların hepsini içermeli.
  anahtarlar: string[];
};

// Bir yolun depoda var olup olmadığı: tam yol, ya da başı yazılmamış göreli yol (belge çoğu kez klasörün içinden
// konuşur: "testler/x.test.ts"). Göreli yolda aynı sonla biten bir dosya yetişir.
export type Depo = { dosyalar: readonly string[]; klasorler: ReadonlySet<string> };
export const depoKur = (dosyalar: readonly string[]): Depo => {
  const klasorler = new Set<string>();
  for (const d of dosyalar) {
    const parca = d.split("/");
    for (let i = 1; i < parca.length; i++) klasorler.add(parca.slice(0, i).join("/"));
  }
  return { dosyalar, klasorler };
};
export const yolVarMi = (depo: Depo, yol: string): boolean => {
  const temiz = yol.replace(/^\.\//, "").replace(/\/$/, "");
  if (depo.klasorler.has(temiz) || depo.dosyalar.includes(temiz)) return true;
  return (
    depo.dosyalar.some((d) => d.endsWith(`/${temiz}`)) ||
    [...depo.klasorler].some((k) => k.endsWith(`/${temiz}`))
  );
};

const satirNo = (metin: string, indis: number): number => metin.slice(0, indis).split("\n").length;

// ——— 1. Klasör düzeni ağacı ———
// `klasor-duzeni.md`'nin "Kod klasörleri" bloğundaki her klasör ve dosya, ve `moduller/<modul>/` satırında sayılan her
// modül depoda olmalıdır. Yer tutuculu (<...>) adın altı atlanır. Açıklama sütununun devamı (derin girintili satır)
// ad sayılmaz.
export const agacDenetimi = (dosya: string, metin: string, depo: Depo): Bulgu[] => {
  const blok = metin.match(/## Kod klasörleri[^\n]*\n+```\n([\s\S]*?)```/);
  if (blok === null)
    return [
      {
        denetim: "klasor-agaci",
        onem: "dusuk",
        dosya,
        aciklama: "Kod klasörleri bloğu bulunamadı.",
        anahtarlar: [dosya],
      },
    ];
  const blokBasi = satirNo(metin, metin.indexOf(blok[1] ?? "", blok.index ?? 0));
  const bulgular: Bulgu[] = [];
  const yigin: { girinti: number; yol: string | null }[] = [];
  const satirlar = (blok[1] ?? "").split("\n");
  satirlar.forEach((ham, i) => {
    const e = ham.match(/^( *)(\S+)(.*)$/);
    if (e === null) return;
    const girinti = (e[1] ?? "").length;
    if (girinti >= 12) return;
    while (yigin.length > 0 && (yigin.at(-1)?.girinti ?? 0) >= girinti) yigin.pop();
    const ad = (e[2] ?? "").replace(/\/$/, "");
    const ust = yigin.at(-1);
    const yerTutucu = ad.includes("<") || ust?.yol === null;
    const yol = yerTutucu ? null : ust === undefined ? ad : `${ust.yol}/${ad}`;
    yigin.push({ girinti, yol });
    if (yol !== null && !yolVarMi(depo, yol)) {
      bulgular.push({
        denetim: "klasor-agaci",
        onem: "dusuk",
        dosya,
        satir: blokBasi + i,
        aciklama: `Ağaçta yazılı \`${yol}\` depoda yok.`,
        anahtarlar: [yol],
      });
    }
    if ((e[2] ?? "").startsWith("moduller/<")) {
      // Modül listesi bu satırın açıklaması ve derin girintili devam satırlarıdır.
      const sonra = satirlar.slice(i + 1);
      let liste = e[3] ?? "";
      for (const s of sonra) {
        if ((s.match(/^ */)?.[0].length ?? 0) < 12) break;
        liste += ` ${s.trim()}`;
      }
      const ustYol = ust?.yol ?? "cekirdek";
      for (const modul of liste
        .split(",")
        .map((m) => m.trim())
        .filter((m) => /^[a-z0-9-]+$/.test(m))) {
        if (!yolVarMi(depo, `${ustYol}/moduller/${modul}`)) {
          bulgular.push({
            denetim: "klasor-agaci",
            onem: "dusuk",
            dosya,
            satir: blokBasi + i,
            aciklama: `Modül listesindeki \`${modul}\` için \`${ustYol}/moduller/${modul}/\` yok.`,
            anahtarlar: [`moduller/${modul}`],
          });
        }
      }
    }
  });
  return bulgular;
};

// ——— 2. Kural dosyalarının `paths` satırları ———
export type GlobEsle = (dosya: string, kalip: string) => boolean;
export const yolKaliplariDenetimi = (
  dosya: string,
  metin: string,
  depo: Depo,
  esle: GlobEsle,
): Bulgu[] => {
  const ust = metin.match(/^---\n([\s\S]*?)\n---/);
  if (ust === null) return [];
  const bulgular: Bulgu[] = [];
  const satirlar = (ust[1] ?? "").split("\n");
  satirlar.forEach((s, i) => {
    const kalip = s.match(/^\s*-\s*"([^"]+)"\s*$/)?.[1];
    if (kalip === undefined) return;
    if (!depo.dosyalar.some((d) => esle(d, kalip))) {
      bulgular.push({
        denetim: "kural-yolu",
        onem: "dusuk",
        dosya,
        satir: i + 2,
        aciklama: `\`paths\` satırındaki \`${kalip}\` hiçbir dosyayı göstermiyor.`,
        anahtarlar: [dosya, kalip],
      });
    }
  });
  return bulgular;
};

// ——— 3. Belgede adı geçen dosyalar ———
// Ters tırnak içindeki, uzantılı ve yer tutucusuz yol depoda olmalıdır.
// Depoda olmayan ama belgede bilerek anılan yollar: Docker görüntüsünün içindeki yol.
const depoDisiYollar = new Set(["sahip/sunucuda.mjs"]);
const dosyaUzantisi = /\.(ts|tsx|mts|mjs|js|json|sh|yml|yaml|sql|md|css|grit|toml|conf)$/;
export const anilanYollar = (metin: string): { yol: string; satir: number }[] =>
  [...metin.matchAll(/`([^`\s]+)`/g)]
    .map((e) => ({
      yol: (e[1] ?? "").replace(/[:,.;)]+$/, "").replace(/:\d+(:\d+)?$/, ""),
      satir: satirNo(metin, e.index ?? 0),
    }))
    .filter(
      ({ yol }) =>
        dosyaUzantisi.test(yol) &&
        // Adı olmayan uzantı (`.md`), yer tutucu (`<ad>`, `...`, `YYYY`), adres ve kök yolu yol değildir.
        /^[\w(]/.test(yol) &&
        !/[*<>{}$|\\]|\.\.\.|[A-Z]{2,}/.test(yol) &&
        !/^(https?:|\/)/.test(yol) &&
        // Uzantılı ürün adı (`next.js`) yol değildir: eğik çizgisiz yalnız projenin kendi uzantıları sayılır.
        (yol.includes("/") || /\.(ts|tsx|mts|json|md|sh|sql|grit)$/.test(yol)) &&
        !depoDisiYollar.has(yol),
    );
export const anilanDosyaDenetimi = (
  dosya: string,
  metin: string,
  depo: Depo,
  denetim = "belgedeki-dosya",
): Bulgu[] =>
  anilanYollar(metin)
    .filter(({ yol }) => !yolVarMi(depo, yol))
    .map(({ yol, satir }) => ({
      denetim,
      onem: "dusuk" as const,
      dosya,
      satir,
      aciklama: `\`${yol}\` depoda yok.`,
      anahtarlar: [yol],
    }));

// ——— 4. "Kuruldu" denen kontrolün hatta çalışması ———
// Kontrol tablosunun "her yayında" ya da "her gönderimde" çalışan ve "Kuruldu" diye başlayan satırında adı geçen
// her `pnpm <komut>` hattın dosyasından (doğrudan ya da package.json betikleri üzerinden) çağrılmalıdır.
const pnpmKomutlari = (metin: string): string[] =>
  [...metin.matchAll(/\bpnpm(?:\s+-r(?:\s+--[\w-]+)*)?(?:\s+run)?\s+([a-z][a-z0-9-]*)/g)].map(
    (e) => e[1] ?? "",
  );
// Yorum satırları sayılmaz: yorumda anılan komut hatta çalışmaz.
export const hattinKomutlari = (hat: string): string =>
  hat
    .split("\n")
    .filter((s) => !/^\s*#/.test(s))
    .map((s) => s.replace(/\s#\s.*$/, ""))
    .join("\n");
export const hattaCalisanBetikler = (
  hat: string,
  betikler: Record<string, string>,
): Set<string> => {
  const sira = pnpmKomutlari(hattinKomutlari(hat));
  const gorulen = new Set<string>();
  while (sira.length > 0) {
    const ad = sira.pop() as string;
    if (gorulen.has(ad)) continue;
    gorulen.add(ad);
    if (betikler[ad] !== undefined) sira.push(...pnpmKomutlari(betikler[ad]));
  }
  return gorulen;
};
// Kontrol hatta çalışır: ilk cümlesinde anılan komutlardan biri hattan çağrılıyorsa, anılan dosyalardan biri hattın
// komutlarında geçiyorsa ya da anılan bir test dosyasıysa (hat bütün testleri çalıştırır; öteki komut kilit ya da araç
// olabilir).
export const kurulanKontrolDenetimi = (
  dosya: string,
  metin: string,
  hattakiler: ReadonlySet<string>,
  hatMetni: string,
): Bulgu[] => {
  const bulgular: Bulgu[] = [];
  metin.split("\n").forEach((s, i) => {
    if (!s.startsWith("| ")) return;
    const [kontrol = "", , ne = "", durum = ""] = s
      .replace(/^\|\s*/, "")
      .split(" | ")
      .map((x) => x.trim());
    if (!/her (yayında|gönderimde)/i.test(ne) || !/^Kuruldu\b/.test(durum)) return;
    const ilkCumle = durum.split(/\.\s/)[0] ?? "";
    const komutlar = [...new Set(pnpmKomutlari(ilkCumle))];
    const yollar = anilanYollar(ilkCumle).map(({ yol }) => yol);
    if (komutlar.length === 0 && yollar.length === 0) return;
    if (komutlar.some((k) => hattakiler.has(k))) return;
    if (yollar.some((y) => /\.test\.tsx?$/.test(y) || hatMetni.includes(y))) return;
    bulgular.push({
      denetim: "kurulan-kontrol",
      onem: "orta",
      dosya,
      satir: i + 1,
      aciklama: `"${kontrol}" her yayında çalışır ve kuruldu diyor, ama ${komutlar.map((k) => `\`pnpm ${k}\``).join(", ")} hattan çağrılmıyor.`,
      anahtarlar: komutlar.map((k) => `pnpm ${k}`),
    });
  });
  return bulgular;
};

// ——— 5. CLAUDE.md'nin satır sınırı ———
export const satirSiniriDenetimi = (dosya: string, metin: string, sinir = 200): Bulgu[] => {
  const sayi = metin.replace(/\n$/, "").split("\n").length;
  return sayi <= sinir
    ? []
    : [
        {
          denetim: "satir-siniri",
          onem: "orta",
          dosya,
          aciklama: `${sayi} satır, sınır ${sinir}.`,
          anahtarlar: [dosya, "200 satır"],
        },
      ];
};

// ——— 6. Karar kayıtlarının değişmemesi ———
// Yazıldığı hâli korunur; yalnız "yerine ... geçti" notu eklenebilir. Satırın silinmesi ya da değişmesi bulgudur.
export const kararDenetimi = (dosya: string, ilk: string, simdi: string): Bulgu[] => {
  const ilkSatirlar = ilk.replace(/\s+$/, "").split("\n");
  const simdiSatirlar = simdi.replace(/\s+$/, "").split("\n");
  // Eklenen satırları çıkarınca ilk hâl aynen kalmalı (sıra korunarak).
  let j = 0;
  const eklenenler: { satir: string; no: number }[] = [];
  simdiSatirlar.forEach((s, no) => {
    if (j < ilkSatirlar.length && s === ilkSatirlar[j]) j++;
    else eklenenler.push({ satir: s, no: no + 1 });
  });
  if (j < ilkSatirlar.length) {
    return [
      {
        denetim: "karar-degisti",
        onem: "orta",
        dosya,
        satir: j + 1,
        aciklama: "Karar kaydının yazıldığı hâldeki bir satırı değişmiş ya da silinmiş.",
        anahtarlar: [dosya],
      },
    ];
  }
  const izinsiz = eklenenler.filter(
    ({ satir }) => satir.trim() !== "" && !/yerine.*geçti/i.test(satir),
  );
  return izinsiz.length === 0
    ? []
    : [
        {
          denetim: "karar-degisti",
          onem: "orta",
          dosya,
          satir: izinsiz[0]?.no,
          aciklama: 'Karar kaydına "yerine geçti" notu dışında satır eklenmiş.',
          anahtarlar: [dosya],
        },
      ];
};

// Kaydın "yazıldığı hâli": onu yazan kart bitene kadarki son hâl. Kart karar kaydını yazarken (bağımsız kontrolün
// bulgularıyla da) düzeltir; kart bittikten sonraki değişiklik denetlenir. Yazan kart ilk kaydın mesajındaki kartlardır;
// biten kart "Kart <no> bitti" kaydından (/is-bitti) bilinir. Kartlardan hiçbirinin bitti kaydı yoksa yazım ilk
// kayıttan sonra ilk başka kartın kaydına (mesajının ilk kartı yazan kartlardan değil) kadar sürer.
export type KayitBilgisi = { kayit: string; mesaj: string; zaman: number };
export const kartNumaralari = (mesaj: string): string[] =>
  [...mesaj.matchAll(/\b[Kk]art(?:lar)?\s+(\d{4}(?:\s*(?:,|ve)\s*\d{4})*)/g)].flatMap((e) =>
    (e[1] ?? "").split(/\s*(?:,|ve)\s*/),
  );
export const kararTemeli = (
  kayitlar: readonly KayitBilgisi[],
  bitisler: ReadonlyMap<string, readonly number[]>,
): string | undefined => {
  const ilk = kayitlar[0];
  if (ilk === undefined) return undefined;
  const kartlar = new Set(kartNumaralari(ilk.mesaj));
  const bitis = [...kartlar]
    .flatMap((k) => bitisler.get(k) ?? [])
    .filter((z) => z >= ilk.zaman)
    .sort((a, b) => a - b)[0];
  let temel = ilk.kayit;
  for (const k of kayitlar.slice(1)) {
    if (bitis !== undefined) {
      if (k.zaman > bitis) break;
    } else {
      const asil = kartNumaralari(k.mesaj)[0];
      if (asil !== undefined && !kartlar.has(asil)) break;
    }
    temel = k.kayit;
  }
  return temel;
};

// ——— 7. Belgede adı geçen komut ———
const pnpmYerlesik = new Set([
  "exec",
  "install",
  "add",
  "remove",
  "update",
  "dlx",
  "why",
  "list",
  "store",
  "audit",
  "outdated",
  "run",
  "i",
  "test",
  "create",
  "init",
  "import",
  "link",
  "patch",
  "patch-commit",
]);
export const komutDenetimi = (
  dosya: string,
  metin: string,
  betikler: ReadonlySet<string>,
): Bulgu[] =>
  [...metin.matchAll(/`pnpm\s+(?:-r\s+)?(?:run\s+)?([a-z][a-z0-9-]*)/g)]
    .filter((e) => !pnpmYerlesik.has(e[1] ?? "") && !betikler.has(e[1] ?? ""))
    .map((e) => ({
      denetim: "belgedeki-komut",
      onem: "dusuk" as const,
      dosya,
      satir: satirNo(metin, e.index ?? 0),
      aciklama: `\`pnpm ${e[1]}\` package.json'da yok.`,
      anahtarlar: [`pnpm ${e[1]}`],
    }));

// ——— 8. Bitmiş kartın dosyaları ———
export const bitenKartDenetimi = (dosya: string, metin: string, depo: Depo): Bulgu[] => {
  if (metin.match(/## Durum\s+(\S+)/)?.[1] !== "bitti") return [];
  const bolum = metin.match(/## Bitti sayılır\n([\s\S]*?)\n## /);
  if (bolum === null) return [];
  const bas = satirNo(metin, bolum.index ?? 0);
  return anilanDosyaDenetimi(dosya, bolum[1] ?? "", depo, "biten-kartin-dosyasi").map((b) => ({
    ...b,
    satir: (b.satir ?? 1) + bas,
  }));
};

// ——— 9. Kopyalanmış kurallar ———
// En az 12 sözcüklü aynı cümle iki ayrı kural dosyasında geçiyorsa kural iki yerde yazılmıştır ("bir konunun kuralını
// tek dosyada yaz", belgeleme.md).
const cumleler = (metin: string): { cumle: string; satir: number }[] => {
  const sonuc: { cumle: string; satir: number }[] = [];
  metin.split("\n").forEach((s, i) => {
    for (const c of s.replace(/^[-*|#>\s\d.]+/, "").split(/(?<=[.!?:])\s+/)) {
      const n = c
        .toLocaleLowerCase("tr")
        .replace(/[`*_"'()]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (n.split(" ").length >= 12) sonuc.push({ cumle: n, satir: i + 1 });
    }
  });
  return sonuc;
};
export const kopyaKuralDenetimi = (dosyalar: { dosya: string; metin: string }[]): Bulgu[] => {
  const ilk = new Map<string, { dosya: string; satir: number }>();
  const bulgular: Bulgu[] = [];
  for (const { dosya, metin } of dosyalar) {
    for (const { cumle, satir } of cumleler(metin)) {
      const once = ilk.get(cumle);
      if (once === undefined) ilk.set(cumle, { dosya, satir });
      else if (once.dosya !== dosya) {
        bulgular.push({
          denetim: "kopya-kural",
          onem: "dusuk",
          dosya,
          satir,
          aciklama: `Aynı cümle ${once.dosya}:${once.satir}'de de yazılı.`,
          anahtarlar: [dosya, once.dosya],
        });
      }
    }
  }
  return bulgular;
};

// ——— 10. Test dosyalarının tür kontrolü ———
// test.md: "Test dosyaları da tür kontrolünden geçer (pnpm tur-kontrolu)". Tür kontrolünün ayarlarından birinin
// dosya listesinde olmayan test dosyası bulgudur. Klasör başına tek bulgu yazılır.
export const turKontroluDenetimi = (
  testler: readonly string[],
  denetlenenler: ReadonlySet<string>,
): Bulgu[] => {
  const klasorler = new Map<string, string[]>();
  for (const t of testler) {
    if (denetlenenler.has(t)) continue;
    const k = t.split("/").slice(0, -1).join("/");
    klasorler.set(k, [...(klasorler.get(k) ?? []), t]);
  }
  return [...klasorler].map(([klasor, dosyalar]) => ({
    denetim: "tur-kontrolu-disi",
    onem: "orta" as const,
    dosya: ".claude/rules/test.md",
    aciklama: `\`${klasor}/\` altındaki ${dosyalar.length} test dosyası \`pnpm tur-kontrolu\`'ndan geçmiyor (ör. \`${dosyalar[0]}\`).`,
    anahtarlar: ["tur-kontrolu", "tsconfig.json"],
  }));
};

// ——— Açık kartla eşleşme ———
export type Kart = { no: string; durum: string; metin: string };
export const kartlaEslestir = (b: Bulgu, kartlar: readonly Kart[]): string[] =>
  kartlar
    .filter(
      (k) =>
        (k.durum === "yapılacak" || k.durum === "çalışılıyor") &&
        b.anahtarlar.every((a) => k.metin.includes(a)),
    )
    .map((k) => k.no);

// ——— Çalıştırma ———
const kok = join(import.meta.dirname, "..");
const git = (...a: string[]): string =>
  execFileSync("git", a, { cwd: kok, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
const oku = (y: string): string => readFileSync(join(kok, y), "utf8");

// Tür kontrolünün denetlediği dosyalar: kök ayar ve `pnpm -r tur-kontrolu`'nun alt paketleri.
const turKontroluDosyalari = (): Set<string> => {
  const ayarlar = ["tsconfig.json"];
  for (const paket of git("ls-files", "*/package.json").split("\n").filter(Boolean)) {
    const betikler = (JSON.parse(oku(paket)) as { scripts?: Record<string, string> }).scripts ?? {};
    const komut = betikler["tur-kontrolu"];
    const ayar = komut?.match(/-p\s+(\S+)/)?.[1];
    if (ayar !== undefined) ayarlar.push(join(paket, "..", ayar));
  }
  const sonuc = new Set<string>();
  for (const ayar of ayarlar) {
    const liste = execFileSync(
      join(kok, "node_modules", ".bin", "tsc"),
      ["--listFilesOnly", "-p", ayar],
      {
        cwd: kok,
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
      },
    );
    for (const d of liste.split("\n").filter(Boolean)) sonuc.add(relative(kok, d));
  }
  return sonuc;
};

export const belgeDenetimiYap = (): { bulgular: (Bulgu & { kartlar: string[] })[] } => {
  const dosyalar = git("ls-files").split("\n").filter(Boolean);
  const depo = depoKur(dosyalar);
  const kurallar = dosyalar.filter((d) => /^\.claude\/rules\/.+\.md$/.test(d));
  const belgeler = [
    "CLAUDE.md",
    ...kurallar,
    ...dosyalar.filter((d) => /^\.claude\/commands\/.+\.md$/.test(d)),
  ];
  const kokBetikleri = (JSON.parse(oku("package.json")) as { scripts: Record<string, string> })
    .scripts;
  const butunBetikler: Record<string, string> = { ...kokBetikleri };
  for (const paket of dosyalar.filter((d) => /\/package\.json$/.test(d))) {
    for (const [ad, komut] of Object.entries(
      (JSON.parse(oku(paket)) as { scripts?: Record<string, string> }).scripts ?? {},
    )) {
      butunBetikler[ad] =
        butunBetikler[ad] === undefined ? komut : `${butunBetikler[ad]} && ${komut}`;
    }
  }
  // Kartların bitti kayıtları (/is-bitti): karar kaydının yazımının bittiği an.
  const bitisler = new Map<string, number[]>();
  for (const s of git("log", "--format=%ct%x09%s", "--grep=^Kart [0-9]\\{4\\} bitti")
    .split("\n")
    .filter(Boolean)) {
    const [zaman = "0", mesaj = ""] = s.split("\t");
    const kart = mesaj.match(/^Kart (\d{4}) bitti/)?.[1];
    if (kart !== undefined) bitisler.set(kart, [...(bitisler.get(kart) ?? []), Number(zaman)]);
  }
  const hattakiler = hattaCalisanBetikler(
    oku(".github/workflows/kontrol-hatti.yml"),
    butunBetikler,
  );
  const bulgular: Bulgu[] = [
    ...agacDenetimi(".claude/rules/klasor-duzeni.md", oku(".claude/rules/klasor-duzeni.md"), depo),
    ...kurallar.flatMap((d) =>
      yolKaliplariDenetimi(d, oku(d), depo, (dosya, kalip) => matchesGlob(dosya, kalip)),
    ),
    ...belgeler.flatMap((d) => anilanDosyaDenetimi(d, oku(d), depo)),
    ...kurulanKontrolDenetimi(
      ".claude/rules/kurallari-koruyan-kontroller.md",
      oku(".claude/rules/kurallari-koruyan-kontroller.md"),
      hattakiler,
      hattinKomutlari(oku(".github/workflows/kontrol-hatti.yml")),
    ),
    ...satirSiniriDenetimi("CLAUDE.md", oku("CLAUDE.md")),
    ...dosyalar
      .filter((d) => /^kararlar\/\d{4}-.+\.md$/.test(d))
      .flatMap((d) => {
        const kayitlar = git("log", "--reverse", "--format=%H%x09%ct%x09%s", "--", d)
          .split("\n")
          .filter(Boolean)
          .map((s) => {
            const [kayit = "", zaman = "0", ...mesaj] = s.split("\t");
            return { kayit, zaman: Number(zaman), mesaj: mesaj.join("\t") };
          });
        const temel = kararTemeli(kayitlar, bitisler);
        return temel === undefined ? [] : kararDenetimi(d, git("show", `${temel}:${d}`), oku(d));
      }),
    ...belgeler.flatMap((d) => komutDenetimi(d, oku(d), new Set(Object.keys(butunBetikler)))),
    ...dosyalar
      .filter((d) => /^isler\/\d{4}-.+\.md$/.test(d))
      .flatMap((d) => bitenKartDenetimi(d, oku(d), depo)),
    ...kopyaKuralDenetimi(["CLAUDE.md", ...kurallar].map((d) => ({ dosya: d, metin: oku(d) }))),
    ...turKontroluDenetimi(
      dosyalar.filter((d) => /\.test\.tsx?$/.test(d)),
      turKontroluDosyalari(),
    ),
  ];
  // Kartlar klasörden okunur: kaydedilmemiş yeni kart da eşleşir.
  const kartlar: Kart[] = readdirSync(join(kok, "isler"))
    .filter((d) => /^\d{4}-.+\.md$/.test(d))
    .map((d) => `isler/${d}`)
    .map((d) => {
      const metin = oku(d);
      return { no: d.slice(6, 10), durum: metin.match(/## Durum\s+(\S+)/)?.[1] ?? "", metin };
    });
  return { bulgular: bulgular.map((b) => ({ ...b, kartlar: kartlaEslestir(b, kartlar) })) };
};

if (import.meta.main) {
  const { bulgular } = belgeDenetimiYap();
  const i = process.argv.indexOf("--rapor");
  const rapor =
    i === -1 ? join(kok, "sunucu", "olusan", "belge-denetimi.json") : process.argv[i + 1];
  if (rapor !== undefined) {
    mkdirSync(join(rapor, ".."), { recursive: true });
    writeFileSync(
      rapor,
      `${JSON.stringify({ an: new Date().toISOString(), bulgular }, null, 2)}\n`,
    );
  }
  const sayilar = new Map<string, number>();
  for (const b of bulgular) sayilar.set(b.denetim, (sayilar.get(b.denetim) ?? 0) + 1);
  if (process.argv.includes("--json")) console.log(JSON.stringify(bulgular, null, 2));
  else {
    console.log(
      `belge denetimi: ${bulgular.length} bulgu, ${bulgular.filter((b) => b.kartlar.length > 0).length}'i açık kartla eşleşti`,
    );
    for (const [d, n] of sayilar) console.log(`  ${d}: ${n}`);
  }
  void existsSync;
}
