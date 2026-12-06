// Haftalık denetimin raporu (kart 0424, karar 0249): tek biçim. Sahip panelinin ucu, ekranı ve e-postası (kart 0425)
// ile kartları dala yazan komut bu şemayı okur. Raporda gizli bilgi, kişisel veri ve sitelerin verisi yoktur.
import { z } from "zod";
import type { Bulgu as BelgeBulgusu } from "./belge-denetimi.mts";
import type { OrneklemeRaporu } from "./bozma-orneklemesi.mts";
import { type Koruma, kritikMi } from "./korumalar.mts";
import type { KartEslesmesi, SebepsizDusus, Yavaslama } from "./test-gecmisi.mts";

export const onemler = ["kritik", "yuksek", "orta", "dusuk"] as const;
export type Onem = (typeof onemler)[number];
export const bakislar = ["bozma", "sebepsiz-dusen", "yavaslayan", "kural-uyumu"] as const;
export type Bakis = (typeof bakislar)[number];
// Denetimin parçaları; yarıda kalınca yapılmayanlar bu adlarla yazılır.
export const parcalar = ["belge-denetimi", "test-gecmisi", "bozma-orneklemesi", "okuma"] as const;
export type Parca = (typeof parcalar)[number];
const parcaninBakislari: Record<Parca, Bakis[]> = {
  "belge-denetimi": ["kural-uyumu"],
  "test-gecmisi": ["sebepsiz-dusen", "yavaslayan"],
  "bozma-orneklemesi": ["bozma"],
  okuma: ["kural-uyumu"],
};

// Güvenlik ve yetki bulgusu düzelene kadar yalnız panelde ve e-postada durur (karar 0249).
export const guvenlikAlanlari = ["yetki", "veri-ayrimi", "gizli-bilgi"] as const;

const kisaMetin = z.string().min(1).max(500);
const kartNo = z.string().regex(/^\d{4}$/);
export const bulguSemasi = z
  .object({
    // Haftadan haftaya aynı bulguyu tanıyan anahtar (bakış ve konu); süren ve düzelen bununla bulunur.
    anahtar: z.string().min(1).max(300),
    onem: z.enum(onemler),
    bakis: z.enum(bakislar),
    // Hangi parça buldu: süren ya da düzelen, yalnız o parça bu hafta çalıştıysa söylenir.
    parca: z.enum(parcalar),
    baslik: kisaMetin,
    kanit: z.array(kisaMetin).max(20),
    guvenlik: z.boolean(),
    okuyarakBulundu: z.boolean(),
    durum: z.enum(["yeni", "suren", "duzelen"]),
    // Var olan açık kart ya da denetimin açtığı yeni kart (metniyle). Düzelen bulgunun kartı olmayabilir.
    kart: z
      .discriminatedUnion("tur", [
        z.object({ tur: z.literal("var"), no: kartNo }).strict(),
        z
          .object({
            tur: z.literal("yeni"),
            no: kartNo,
            ad: z.string().min(1),
            metin: z.string().min(1).max(20_000),
          })
          .strict(),
      ])
      .optional(),
  })
  .strict();
export type RaporBulgusu = z.infer<typeof bulguSemasi>;

const sayi = z.number().int().min(0);
export const raporSemasi = z
  .object({
    surum: z.literal(1),
    hafta: z.string().regex(/^\d{4}-\d{2}$/),
    baslangic: z.iso.datetime(),
    bitis: z.iso.datetime(),
    kayit: z.string().regex(/^[0-9a-f]{40}$/),
    hat: z.object({ numara: sayi, deneme: sayi }).strict().optional(),
    sonuc: z.enum(["tamam", "yarida-kaldi", "calisamadi"]),
    yapilmayanlar: z.array(z.enum(parcalar)),
    // Denetimin kendi hatası: yalnız kısa neden, ayrıntı yok.
    calisamamaNedenleri: z.array(kisaMetin).max(20),
    // Günlük taraması ayrıntı bulduysa false (karar 0249): o çalışmanın günlüğü elle silinir.
    gunlukTemiz: z.boolean(),
    bulgular: z.array(bulguSemasi).max(500),
    // Bu haftanın bozmaları: gelecek haftanın örneği son denenme anını buradan okur (bozma örneklemesinin --onceki'si).
    bozmalar: z
      .array(
        z
          .object({
            kod: z.string().min(1).max(100),
            sonuc: z.enum(["kirmizi", "koruma-kayip", "kayit-bayat", "olculemedi", "yapilmadi"]),
            an: z.iso.datetime(),
          })
          .strict(),
      )
      .max(200),
    olcumler: z
      .object({
        bozma: z
          .object({
            toplam: sayi,
            kirmizi: sayi,
            kayip: sayi,
            bayat: sayi,
            olculemedi: sayi,
            yapilmadi: sayi,
          })
          .strict(),
        hat: z.object({ okunan: sayi, okunamayan: sayi }).strict(),
        mekanikDenetim: sayi,
        okunanKurallar: z.array(z.string().max(200)).max(10),
      })
      .strict(),
    maliyet: z
      .object({
        sureSn: sayi,
        denetciUsd: z.number().min(0).optional(),
        denetciSureSn: sayi.optional(),
      })
      .strict(),
  })
  .strict();
export type Rapor = z.infer<typeof raporSemasi>;

// Sahip panelinin raporu alan ucu (kart 0425). Gövde bu sınırı aşmaz.
export const raporUcu = "/kapi/denetim/rapor";
export const raporGovdeSiniri = 2 * 1024 * 1024;

// ——— Parçaların sonuçlarından bulgular ———

type YeniBulgu = Omit<RaporBulgusu, "durum" | "kart"> & {
  kartlar: string[];
  kartTaslagi: KartTaslagi;
};
export type KartTaslagi = { ad: string; amac: string; olmazsa: string[]; bitti: string[] };

export const bozmaBulgulari = (r: OrneklemeRaporu, korumalar: readonly Koruma[]): YeniBulgu[] =>
  r.bozmalar.flatMap((b): YeniBulgu[] => {
    const k = korumalar.find((x) => x.kod === b.kod);
    if (k === undefined || (b.sonuc !== "koruma-kayip" && b.sonuc !== "kayit-bayat")) return [];
    const kayip = b.sonuc === "koruma-kayip";
    const test = `\`${k.test.dosya}\`${k.test.ad === undefined ? "" : ` ("${k.test.ad}")`}`;
    return [
      {
        anahtar: `bozma:${k.kod}`,
        onem: kayip ? (kritikMi(k) ? "kritik" : "yuksek") : "orta",
        bakis: "bozma",
        parca: "bozma-orneklemesi",
        baslik: kayip ? `Koruma kayıp: ${k.kural}` : `Bozma kaydı bayat: ${k.kod}`,
        kanit: [
          `Koruma \`${k.kod}\` (kart ${k.kart}, alan ${k.alan}).`,
          `Bozulan dosya \`${k.dosya}\`; beklenen test ${test}.`,
          kayip
            ? "Bozma uygulandı, test yeşil kaldı."
            : `Bozma uygulanamadı: ${b.neden ?? "metin bulunamadı"}.`,
        ],
        guvenlik: (guvenlikAlanlari as readonly string[]).includes(k.alan),
        okuyarakBulundu: false,
        kartlar: [],
        kartTaslagi: kayip
          ? {
              ad: `${k.kural} korumasının kaybı`,
              amac: `Haftalık denetimin bozma örneklemesi bir koruma kaybı buldu: \`${k.dosya}\` bozulunca ${test} yeşil kalıyor. Kural: ${k.kural}.`,
              olmazsa: [
                "Test bozmayı yakalar; sebebi (zayıf beklenti, eksik kapsam) kartta yazılır.",
              ],
              bitti: [
                `\`pnpm bozma-orneklemesi --kod ${k.kod}\` "kırmızı" der.`,
                "Kontrol tablosunun ilgili satırı güncellendi.",
              ],
            }
          : {
              ad: `${k.kod} bozma kaydının yenilenmesi`,
              amac: `Haftalık denetimde \`denetim/korumalar.json\`'daki \`${k.kod}\` bozması uygulanamadı: kod değişmiş.`,
              olmazsa: ["Bozma bugünkü koda göre yeniden yazılır, derlenir bırakır."],
              bitti: [`\`pnpm bozma-orneklemesi --kod ${k.kod}\` "kırmızı" der.`],
            },
      },
    ];
  });

const sinirlariGecen = (ms: number) => `${(ms / 1000).toFixed(1)} sn`;
// Okuyucunun kart eşleşmesinden (kart 0421, karar 0250): bulgu yalnız kesin eşleşen açık karta bağlanır. Olası
// karta (testin adı kartta geçmiyor) ya da yalnız bitmiş karta eşleşen bulgu yeni kart açar; taslağa "aynı
// olabilir" ve bitmiş kart yazılır (planlar/duzenli-denetim.md, "Var olan kart").
const acikKart = (k: KartEslesmesi) => k.durum === "yapılacak" || k.durum === "çalışılıyor";
export const kesinAcikKartlar = (e: readonly KartEslesmesi[]): string[] =>
  e.filter((k) => k.kesin && acikKart(k)).map((k) => k.no);
export const kartNotu = (e: readonly KartEslesmesi[]): string => {
  const olasi = e.filter((k) => !k.kesin).map((k) => k.no);
  const biten = e.filter((k) => k.kesin && !acikKart(k)).map((k) => `${k.no} (${k.durum})`);
  return [
    olasi.length > 0 ? ` ${olasi.join(", ")} ile aynı olabilir.` : "",
    biten.length > 0 ? ` Testin daha önceki kartı: ${biten.join(", ")}.` : "",
  ].join("");
};
export const gecmisBulgulari = (
  sonuc: {
    sebepsizDusenler: (SebepsizDusus & { kartlar: KartEslesmesi[] })[];
    yavaslayanlar: (Yavaslama & { kartlar: KartEslesmesi[] })[];
  },
  simdi: Date,
): YeniBulgu[] => [
  ...sonuc.sebepsizDusenler.map((t): YeniBulgu => {
    const dortHafta = simdi.getTime() - 28 * 86_400_000;
    const yakin = t.dususler.filter((d) => Date.parse(d.an) >= dortHafta).length;
    return {
      anahtar: `sebepsiz-dusen:${t.adim}:${t.dosya} > ${t.ad}`,
      // Hattı son 4 haftada en az iki kez durduran sebepsiz düşüş yüksektir (karar 0249).
      onem: yakin >= 2 ? "yuksek" : "orta",
      bakis: "sebepsiz-dusen",
      parca: "test-gecmisi",
      baslik: `Sebepsiz düşen test: ${t.ad}`,
      kanit: [
        `\`${t.dosya}\` (${t.adim}).`,
        ...t.dususler
          .slice(0, 5)
          .map(
            (d) =>
              `Hat ${d.hat}/${d.deneme} (${d.kayit.slice(0, 8)}) düştü; hat ${d.gecen.hat}/${d.gecen.deneme} (${d.gecen.kayit.slice(0, 8)}) ${d.tur === "duzeltilmeden" ? "düzeltilmeden" : "aynı kodda"} geçti.`,
          ),
      ],
      guvenlik: false,
      okuyarakBulundu: false,
      kartlar: kesinAcikKartlar(t.kartlar),
      kartTaslagi: {
        ad: `${t.dosya.split("/").at(-1)} ara sıra düşüyor`,
        amac: `Haftalık denetim \`${t.dosya}\`'daki "${t.ad}" testinin düşüp sebepsiz yeniden geçtiğini buldu (son 8 hafta, ${t.dususler.length} düşüş; aynı kodda ya da düzeltilmeden, karar 0250). Hata iletisi hattın günlüğünde, tarayıcı testinin izi hattın sonucunda.${kartNotu(t.kartlar)}`,
        olmazsa: [
          "Sebep ölçümle bulunur (günlük ya da iz), tahminle düzeltilmez.",
          "Düzeltmeden önce kırmızı, sonra yeşil gösterilir.",
        ],
        bitti: ["Sebep kartta yazılı, testin düşüşü yerelde üretildi ya da üretilemediği yazıldı."],
      },
    };
  }),
  ...sonuc.yavaslayanlar.map((t): YeniBulgu => {
    const yakin = t.neden === "sinira-yakin";
    return {
      anahtar: `yavaslayan:${t.adim}:${t.dosya} > ${t.ad}`,
      onem: yakin ? "orta" : "dusuk",
      bakis: "yavaslayan",
      parca: "test-gecmisi",
      baslik: `${yakin ? "Sınırına yaklaşan" : "Yavaşlayan"} test: ${t.ad}`,
      kanit: [
        `\`${t.dosya}\` (${t.adim}).`,
        `Son 4 haftanın ortancası ${sinirlariGecen(t.sonOrtanca)}${t.oncekiOrtanca === undefined ? "" : `, önceki ${sinirlariGecen(t.oncekiOrtanca)}`}${t.sinir === undefined ? "" : `, sınır ${sinirlariGecen(t.sinir)}`}; ${t.olcum} ölçüm.`,
      ],
      guvenlik: false,
      okuyarakBulundu: false,
      kartlar: kesinAcikKartlar(t.kartlar),
      kartTaslagi: {
        ad: `${t.dosya.split("/").at(-1)} yavaşladı`,
        amac: `Haftalık denetim \`${t.dosya}\`'daki "${t.ad}" testinin ${yakin ? "süre sınırına yaklaştığını" : "yavaşladığını"} buldu.${kartNotu(t.kartlar)}`,
        olmazsa: ["Yavaşlamanın sebebi ölçülür (test mi, kod mu, hattın makinesi mi)."],
        bitti: ["Sebep kartta yazılı; düzeltme ya da sınırın gerekçesi ölçümle."],
      },
    };
  }),
];

// Mekanik belge denetimi (kart 0423). Kural ve kod uyumsuzluğu orta, bayat belge düşük (denetimin kendi önemi).
export const belgeBulgulari = (
  bulgular: readonly (BelgeBulgusu & { kartlar: string[] })[],
): YeniBulgu[] =>
  bulgular.map((b) => ({
    // Açıklama konuyu taşır (klasör, yol, komut); satır numarası kayabileceği için anahtara girmez.
    anahtar: `kural-uyumu:${b.denetim}:${b.dosya}:${b.aciklama}`,
    onem: b.onem,
    bakis: "kural-uyumu",
    parca: "belge-denetimi",
    baslik: b.aciklama.length > 200 ? `${b.aciklama.slice(0, 199)}…` : b.aciklama,
    kanit: [`\`${b.dosya}\`${b.satir === undefined ? "" : ` satır ${b.satir}`} (${b.denetim}).`],
    guvenlik: false,
    okuyarakBulundu: false,
    kartlar: b.kartlar,
    kartTaslagi: {
      ad: `${b.dosya.split("/").at(-1)}: ${b.denetim}`,
      amac: `Haftalık denetimin mekanik belge denetimi (\`pnpm belge-denetimi\`) buldu: ${b.aciklama}`,
      olmazsa: [
        "Kural, kod ya da belge bugünkü duruma göre düzelir; hangisinin doğru olduğu kartta söylenir.",
      ],
      bitti: ["`pnpm belge-denetimi` bu bulguyu vermez."],
    },
  }));

// Denetçinin okuyarak bulduğu (denetim/okuma-talimati.md). Şeması denetçinin cevabıdır.
export const okumaCevabiSemasi = z
  .object({
    bulgular: z
      .array(
        z
          .object({
            baslik: kisaMetin,
            onem: z.enum(["orta", "dusuk"]),
            dosyalar: z.array(z.string().min(1).max(300)).min(1).max(10),
            kanit: z.array(kisaMetin).min(1).max(10),
            olcum: kisaMetin,
            kartlar: z.array(kartNo).max(5),
            guvenlik: z.boolean(),
          })
          .strict(),
      )
      .max(10),
  })
  .strict();
export const okumaBulgulari = (cevap: z.infer<typeof okumaCevabiSemasi>): YeniBulgu[] =>
  cevap.bulgular.map((b) => ({
    anahtar: `okuma:${[...b.dosyalar].sort().join(",")}:${b.baslik}`,
    onem: b.onem,
    bakis: "kural-uyumu",
    parca: "okuma",
    baslik: b.baslik,
    kanit: [...b.kanit, `Ölçüm: ${b.olcum}`],
    guvenlik: b.guvenlik,
    okuyarakBulundu: true,
    kartlar: b.kartlar,
    kartTaslagi: {
      ad: b.baslik.length > 80 ? `${b.baslik.slice(0, 79)}…` : b.baslik,
      amac: `Haftalık denetimin okuması buldu (okuyarak bulundu): ${b.baslik}\n\n${b.kanit.map((k) => `- ${k}`).join("\n")}\n\nÖlçüm: ${b.olcum}`,
      olmazsa: [
        "Kural ile kodun hangisinin doğru olduğu kartta söylenir; koruma zayıfsa bozuk örneği testte.",
      ],
      bitti: ["Bulgunun kanıtındaki uyumsuzluk yok; korumanın bozması kırmızıya düşer."],
    },
  }));

// ——— Kartlar ve geçen hafta ———

export const kartMetni = (no: string, t: KartTaslagi, kanit: readonly string[]): string =>
  [
    `# ${no} · ${t.ad}`,
    "",
    "## Amaç",
    "",
    t.amac,
    "",
    "Kanıt:",
    "",
    ...kanit.map((k) => `- ${k}`),
    "",
    "Bölüm: Düzenli denetim, haftalık denetimin bulgusu.",
    "",
    "## Olmazsa olmazlar",
    "",
    ...t.olmazsa.map((m) => `- ${m}`),
    "",
    "## Sınırlar",
    "",
    "- Yalnız bu bulgu; başka bulgu ayrı karttır.",
    "",
    "## Bitti sayılır",
    "",
    ...t.bitti.map((m) => `- ${m}`),
    "",
    "## Durum",
    "",
    "yapılacak",
    "",
  ].join("\n");

const kartAdresAdi = (ad: string): string =>
  ad
    .toLocaleLowerCase("tr")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .normalize("NFD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
export const kartDosyaAdi = (no: string, ad: string): string =>
  `isler/${no}-${kartAdresAdi(ad)}.md`;

// Bulguları geçen haftaya göre işaretler ve kartlarını verir:
// - geçen hafta da olan bulgu "süren"dir, geçen haftanın kartını taşır (yeni kart açılmaz);
// - açık kartla eşleşen bulgu o kartı gösterir;
// - kalanlar yeni karttır, numaralar ana dalın en büyük numarasından sırayla verilir;
// - geçen haftanın bu hafta görülmeyen bulgusu, yalnız onu bulan parça bu hafta çalıştıysa "düzelen"dir.
//   Bozmada parça yetmez: o koruma bu haftanın örneğinde kırmızıya düşmüş olmalı. Ölçülmeyen bulgu sürer.
export const bulgulariBirlestir = (
  yeniler: readonly YeniBulgu[],
  onceki: Rapor | undefined,
  calisanParcalar: ReadonlySet<Parca>,
  kirmiziBozmalar: ReadonlySet<string>,
  enBuyukKart: number,
): RaporBulgusu[] => {
  const oncekiler = new Map(
    (onceki?.bulgular ?? []).filter((b) => b.durum !== "duzelen").map((b) => [b.anahtar, b]),
  );
  let sonraki = enBuyukKart;
  const gorulen = new Set<string>();
  const bulgular: RaporBulgusu[] = [];
  for (const b of yeniler) {
    if (gorulen.has(b.anahtar)) continue;
    gorulen.add(b.anahtar);
    const { kartlar, kartTaslagi, ...geri } = b;
    const eski = oncekiler.get(b.anahtar);
    if (eski !== undefined) {
      const kart = kartlar[0] !== undefined ? { tur: "var" as const, no: kartlar[0] } : eski.kart;
      bulgular.push({ ...geri, durum: "suren", ...(kart === undefined ? {} : { kart }) });
      continue;
    }
    if (kartlar[0] !== undefined) {
      bulgular.push({ ...geri, durum: "yeni", kart: { tur: "var", no: kartlar[0] } });
      continue;
    }
    sonraki++;
    const no = String(sonraki).padStart(4, "0");
    bulgular.push({
      ...geri,
      durum: "yeni",
      kart: { tur: "yeni", no, ad: kartTaslagi.ad, metin: kartMetni(no, kartTaslagi, b.kanit) },
    });
  }
  for (const [anahtar, eski] of oncekiler) {
    if (gorulen.has(anahtar)) continue;
    // Bulan parça bu hafta çalışmadıysa (ya da koruma bu haftanın örneğinde denenmediyse) bulgu sürer.
    if (
      !calisanParcalar.has(eski.parca) ||
      (eski.bakis === "bozma" && !kirmiziBozmalar.has(anahtar.slice("bozma:".length)))
    ) {
      bulgular.push({ ...eski, durum: "suren" });
      continue;
    }
    // Düzelen bulgu kartının metnini taşımaz: kart zaten açıldı ya da açılmadan düzeldi.
    const kart = eski.kart === undefined ? undefined : { tur: "var" as const, no: eski.kart.no };
    bulgular.push({ ...eski, durum: "duzelen", ...(kart === undefined ? {} : { kart }) });
  }
  return bulgulariSirala(bulgular);
};

const bulgulariSirala = (b: RaporBulgusu[]): RaporBulgusu[] =>
  [...b].sort(
    (x, y) =>
      Number(x.durum === "duzelen") - Number(y.durum === "duzelen") ||
      onemler.indexOf(x.onem) - onemler.indexOf(y.onem) ||
      bakislar.indexOf(x.bakis) - bakislar.indexOf(y.bakis) ||
      x.anahtar.localeCompare(y.anahtar),
  );

// Bir parça çalışmadıysa ondan gelen bulgu yoktur: rapor "yarıda kaldı" der, düzelen işaretlenmez.
export const calisanParcalar = (yapilmayanlar: readonly Parca[]): Set<Parca> =>
  new Set(parcalar.filter((p) => !yapilmayanlar.includes(p)));
export const parcaninBakisi = (p: Parca): readonly Bakis[] => parcaninBakislari[p];

// Çalışamama nedeninin biçimi: "<parça>:<kod>". Kod kısa ve sabit bir sözcüktür (sure, baslatilamadi, cikis-<n>,
// cikti-okunamadi, denetci-<Claude Code'un sonuç türü>, bicim, kural-yok); ayrıntı taşımaz, günlüğe yazılır.
export const nedenKodlari = (r: Rapor): string[] =>
  r.calisamamaNedenleri.map((n) => (/^[a-z-]+:[a-z0-9_-]{1,60}$/.test(n) ? n : "bilinmeyen"));

// Kaybolan ve bayat korumaların korumalar.json'daki sıra numarası (1'den). Kodun kendisi günlüğe yazılmaz: hangi
// korumanın zayıf olduğu herkese açık günlükte görünmez (karar 0249); numara yalnız depodaki kayıtla eşleşir.
export const korumaSiralari = (
  r: Rapor,
  korumaKodlari: readonly string[],
  sonuc: "koruma-kayip" | "kayit-bayat",
): number[] =>
  r.bozmalar
    .filter((b) => b.sonuc === sonuc)
    .map((b) => korumaKodlari.indexOf(b.kod) + 1)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);

// Günlüğün ikinci satırı (kart 0424): nedenlerin kodu, denetçinin harcaması, okunamayan hat ve korumaların sırası.
export const nedenSatiri = (r: Rapor, korumaKodlari: readonly string[]): string => {
  const liste = (x: readonly (string | number)[]) => (x.length === 0 ? "yok" : x.join(", "));
  const denetci =
    r.maliyet.denetciUsd === undefined
      ? "ölçülmedi"
      : `${r.maliyet.denetciUsd.toFixed(2)} USD${r.maliyet.denetciSureSn === undefined ? "" : `, ${r.maliyet.denetciSureSn} sn`}`;
  return `nedenler: ${liste(nedenKodlari(r))}; denetçi ${denetci}; okunamayan hat ${r.olcumler.hat.okunamayan}; kayıp koruma sırası ${liste(korumaSiralari(r, korumaKodlari, "koruma-kayip"))}; bayat koruma sırası ${liste(korumaSiralari(r, korumaKodlari, "kayit-bayat"))}`;
};

// Günlüğe yazılan özet satırı: yalnız sayılar.
export const ozetSatiri = (r: Rapor): string => {
  const say = (o: Onem) => r.bulgular.filter((b) => b.onem === o && b.durum !== "duzelen").length;
  const durum = (d: RaporBulgusu["durum"]) => r.bulgular.filter((b) => b.durum === d).length;
  return `denetim ${r.hafta}: ${r.sonuc}; bulgu kritik ${say("kritik")}, yüksek ${say("yuksek")}, orta ${say("orta")}, düşük ${say("dusuk")}; yeni ${durum("yeni")}, süren ${durum("suren")}, düzelen ${durum("duzelen")}; yapılmayan parça ${r.yapilmayanlar.length}; ${r.maliyet.sureSn} sn`;
};
