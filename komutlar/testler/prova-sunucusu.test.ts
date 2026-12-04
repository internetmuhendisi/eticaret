// Prova sunucusu (kart 0411, karar 0248). Sitenin prova betiği bu bilgisayarda, gerçek veritabanının gerçek dökümü ve
// gerçek geçici PostgreSQL kutusuyla çalışır; depo yerel bir klasördür (sahte rc), şifreleme yoktur (age kopyayı
// olduğu gibi verir). Gerçek R2 ve gerçek şifreleme prova sunucusunda ölçülür. Sonucun kuralları, kurulum ve anahtar
// betikleri, çalıştırıcı ve sonuç paketi de burada.
import { execFile, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../cekirdek/veritabani/testler/deneme-sitesi.ts";
import { provaAnahtari } from "../../sahip-paneli/prova/sonuc.ts";
import { provaSatiriMi, yayiniDurdurmayanSatir } from "../on-kapi.mts";
import {
  anahtarGondermeBetigi,
  provaAnahtariGondermeBetigi,
  provaAnahtariOkumaBetigi,
  provaBeklenen,
  provaDenetimHatalari,
  provaDenetimHatasiSatiri,
  provaKoku,
  provaKurmaBetigi,
  provaOlcumOneki,
  provaOzetKomutu,
  provaSiteBetigi,
  provaSunucusunuOlc,
} from "../prova-sunucusu.mts";
import { provaSunucusuSonucu, yedeksizAd } from "../prova-sunucusu-sonucu.mts";
import { tabloOzetiKomutu, yedekKoku } from "../yedek.mts";

// Gerçek döküm ve geçici kutu: yüklü makinede ilk görüntü çekimi uzun sürebilir.
vi.setConfig({ testTimeout: 180_000 });

const kok = join(import.meta.dirname, "..", "..");
const anahtar = `AGE-SECRET-KEY-1${"Q".repeat(58)}`;
const yedekAdi = "20261204T000000Z.dump.age";

const kutu = spawnSync(
  "docker",
  [
    ...["compose", "-f", join(kok, "sunucu", "compose.yaml"), "--env-file", join(kok, ".env")],
    ...["ps", "-q", "veritabani"],
  ],
  { encoding: "utf8" },
).stdout.trim();

let site: { vt: Veritabani; sil: () => Promise<void> };
let ad = "";
let kodAdi = "";
let gecici = "";
let sitenin = "";

const ortak = join(kok, "sunucu", "yedek", "ortak.sh");
const sahte = `
rc() {
  shift
  local komut="$1"; shift
  case "$komut" in
    lsf)
      local yol="\${@: -1}"; yol="$DEPO/\${yol#ikinci:}"
      [ -d "$yol" ] || return 0
      if [[ " $* " == *" -R "* ]]; then
        (cd "$yol" && find . -type f | sed 's|^\\./||' | sort)
      else
        (cd "$yol" && find . -maxdepth 1 -type f | sed 's|^\\./||' | sort)
      fi ;;
    cat) cat "$DEPO/\${1#ikinci:}" ;;
    copy)
      local kaynak="$DEPO/\${1#ikinci:}" bag="\${RC_BAGLA%%:*}"
      mkdir -p "$bag/\${2#/g/}"
      while read -r f; do cp "$kaynak/$f" "$bag/\${2#/g/}/$f"; done <"$bag/\${4#/g/}" ;;
  esac
}
age() { cat; }
`;

const calistir = (betik: string, ek = "") =>
  spawnSync(
    "bash",
    [
      "-c",
      betik
        .replace(`. ${yedekKoku}/ortak.sh`, `. ${ortak}\n${sahte}\n${ek}`)
        .replaceAll(provaKoku, join(gecici, "prova")),
    ],
    {
      encoding: "utf8",
      env: { ...process.env, YEDEK_KOKU: gecici, DEPO: join(gecici, "depo") },
    },
  );

// Gece yedeğinin yaptığı gibi: döküm ve yedeğin anının özeti depoya.
const yedekAl = (ozetiBoz?: (ozet: string) => string, dokumuBoz = false) => {
  rmSync(sitenin, { recursive: true, force: true });
  mkdirSync(join(sitenin, "ozetler"), { recursive: true });
  const dokum = spawnSync("docker", ["exec", kutu, "pg_dump", "-U", "postgres", "-Fc", "-d", ad], {
    maxBuffer: 256 * 1024 * 1024,
  }).stdout;
  writeFileSync(join(sitenin, yedekAdi), dokumuBoz ? dokum.subarray(0, 200) : dokum);
  const ozet = spawnSync(
    "bash",
    [
      "-c",
      `. ${ortak}\nprintf 'ANLIK sema %s\\n' "$(sema_ozeti ${kutu} ${ad})"\n${tabloOzetiKomutu(kutu, ad, ad, "sed 's/^/ANLIK tablo /'")}`,
    ],
    { encoding: "utf8", env: { ...process.env, YEDEK_KOKU: gecici } },
  ).stdout;
  writeFileSync(join(sitenin, "ozetler", yedekAdi), ozetiBoz ? ozetiBoz(ozet) : ozet);
};

const prova = () => {
  const sonuc = calistir(provaSiteBetigi("deneme", kodAdi));
  return {
    ...sonuc,
    karar: provaSunucusuSonucu(`deneme/${kodAdi}`, sonuc.stdout, sonuc.status ?? 1),
  };
};

beforeAll(async () => {
  if (!kutu) throw new Error("Veritabanı kutusu bulunamadı (pnpm veritabani-baslat).");
  const acilan = await denemeSitesiAc("prova-sunucusu");
  site = acilan;
  ad = decodeURIComponent(new URL(acilan.baglantiAdresi).pathname.slice(1));
  kodAdi = ad.replace(/^site_/, "").replaceAll("_", "-");
  gecici = mkdtempSync(join(tmpdir(), "prova-sunucusu-"));
  sitenin = join(gecici, "depo", "kova", "deneme", kodAdi);
  mkdirSync(join(gecici, "gecici"), { recursive: true });
  writeFileSync(join(gecici, "ayar"), "KOVA=\nIKINCI_KOVA=kova\nRCLONE_GORUNTUSU=x\n");
  mkdirSync(join(gecici, "prova", "anahtarlar", "deneme"), { recursive: true });
}, 60_000);

afterAll(async () => {
  await site?.sil();
  if (gecici) rmSync(gecici, { recursive: true, force: true });
});

const anahtariYaz = () =>
  writeFileSync(join(gecici, "prova", "anahtarlar", "deneme", kodAdi), anahtar);

describe("sitenin prova betiği (gerçek döküm ve geçici kutu)", () => {
  it("anahtar yoksa hiçbir şey açılmaz: anahtar-yok", () => {
    rmSync(join(gecici, "prova", "anahtarlar", "deneme", kodAdi), { force: true });
    const { karar } = prova();
    expect(karar).toMatchObject({ sonuc: "basarisiz", sebep: "anahtar-yok", yedek: yedeksizAd });
  });

  it("depo okunamazsa depo-okunamadi; betik işaretsiz düşerse açılamadı", () => {
    anahtariYaz();
    const sonuc = calistir(provaSiteBetigi("deneme", kodAdi), "rc() { return 1; }");
    expect(provaSunucusuSonucu(`deneme/${kodAdi}`, sonuc.stdout, sonuc.status ?? 1)).toMatchObject({
      sonuc: "basarisiz",
      sebep: "depo-okunamadi",
    });
    expect(provaSunucusuSonucu("deneme/a", "", 1)).toMatchObject({ sebep: "acilamadi" });
  });

  it("depoda yedek yoksa yedek-yok", () => {
    anahtariYaz();
    rmSync(sitenin, { recursive: true, force: true });
    expect(prova().karar).toMatchObject({ sonuc: "basarisiz", sebep: "yedek-yok" });
  });

  it("yedek yedeğin anının özetiyle aynı: başarılı, canlı ölçülmez", () => {
    anahtariYaz();
    yedekAl();
    const { karar, stdout, stderr } = prova();
    expect(stderr).toBe("");
    expect(karar).toMatchObject({ sonuc: "basarili", sebep: "", yedek: yedekAdi, farklar: [] });
    expect(karar.tablolar).toBeGreaterThan(10);
    expect(stdout).not.toMatch(/^CANLI /m);
    expect(stdout).toMatch(/^YEDEK dosya 0 0 0$/m);
  });

  it("yedekte eksik satır (yedeğin anında bir satır daha vardı): fark-var", () => {
    anahtariYaz();
    yedekAl((ozet) =>
      ozet.replace(/^(ANLIK tablo [^|]+)\|(\d+)\|/m, (_, ad, sayi) => `${ad}|${Number(sayi) + 1}|`),
    );
    const { karar } = prova();
    expect(karar).toMatchObject({ sonuc: "basarisiz", sebep: "fark-var" });
    expect(karar.farklar[0]).toMatch(/satır, yedekte/);
  });

  it("açılamayan yedek: acilamadi", () => {
    anahtariYaz();
    yedekAl(undefined, true);
    expect(prova().karar).toMatchObject({ sonuc: "basarisiz", sebep: "acilamadi" });
  });

  it("özeti olmayan eski yedek: canlıya düşmez, fark-var", () => {
    anahtariYaz();
    yedekAl();
    rmSync(join(sitenin, "ozetler"), { recursive: true });
    const { karar } = prova();
    expect(karar).toMatchObject({ sonuc: "basarisiz", sebep: "fark-var" });
    expect(karar.farklar).toEqual(["yedeğin anlık özeti yok"]);
  });

  it("depodaki en yeni yedek seçilir, özetler klasörü ve başka adlar yedek sayılmaz", () => {
    anahtariYaz();
    yedekAl();
    writeFileSync(join(sitenin, "20261101T000000Z.dump.age"), "eski");
    writeFileSync(join(sitenin, "zzz-bozuk.dump.age"), "x");
    expect(prova().karar).toMatchObject({ sonuc: "basarili", yedek: yedekAdi });
  });
});

describe("sonucun kuralları", () => {
  const satirlar = (...s: string[]) => `${s.join("\n")}\n`;
  const yedekli = [
    `YEDEK_DOSYASI ${yedekAdi}`,
    "YEDEK sema aa",
    "YEDEK tablo t|2|x",
    "ANLIK sema aa",
    "ANLIK tablo t|2|x",
  ];

  it("dosyaların depodaki kopyası eksik ya da tutmuyorsa farktır", () => {
    expect(
      provaSunucusuSonucu("deneme/a", satirlar(...yedekli, "YEDEK dosya 3 3 3"), 0).sonuc,
    ).toBe("basarili");
    expect(
      provaSunucusuSonucu("deneme/a", satirlar(...yedekli, "YEDEK dosya 3 2 2"), 0).farklar,
    ).toEqual(["dosyalar (yedek): 1 dosyanın depoda kopyası yok"]);
    expect(
      provaSunucusuSonucu("deneme/a", satirlar(...yedekli, "YEDEK dosya 3 3 1"), 0).farklar,
    ).toEqual(["dosyalar (yedek): 2 dosyanın kopyası açılınca kayıtla tutmuyor"]);
    expect(provaSunucusuSonucu("deneme/a", satirlar(...yedekli), 0).farklar).toEqual([
      "dosyalar (yedek): özet okunamadı",
    ]);
  });

  it("çıkış kodu sıfır değilse açılamadı; farklar en çok 20 satır", () => {
    expect(
      provaSunucusuSonucu("deneme/a", satirlar(...yedekli, "YEDEK dosya 0 0 0"), 1),
    ).toMatchObject({ sonuc: "basarisiz", sebep: "acilamadi" });
    const cok = Array.from({ length: 30 }, (_, i) => `ANLIK tablo t${i}|1|x`);
    expect(
      provaSunucusuSonucu("deneme/a", satirlar(...yedekli, ...cok, "YEDEK dosya 0 0 0"), 0).farklar,
    ).toHaveLength(20);
  });

  it("boş yedek özeti eşit sayılmaz", () => {
    expect(
      provaSunucusuSonucu(
        "deneme/a",
        satirlar(
          `YEDEK_DOSYASI ${yedekAdi}`,
          "ANLIK sema aa",
          "ANLIK tablo t|2|x",
          "YEDEK dosya 0 0 0",
        ),
        0,
      ).sonuc,
    ).toBe("basarisiz");
  });
});

describe("kurulum ve anahtarlar", () => {
  const kurulum = {
    ortamlar: ["deneme" as const],
    depoAyari: "[ikinci]\ntype = s3\n",
    ikinciKova: "altyapi-yedek-ikinci",
    ikinciHesap: "0".repeat(32),
    rcloneGoruntusu: "rclone/rclone:1.75.2",
    nodeGoruntusu: "node:22-alpine",
    sahipAdresi: "https://sahip.eticaretmagazasi.com",
    siteler: [
      { ortam: "deneme" as const, kodAdi: "ornek-magaza" },
      { ortam: "deneme" as const, kodAdi: "altyapi--sahip" },
    ],
    paket: "console.log(1);\n",
  };

  it("kurulum betiği sözdizimli, anahtar taşımaz, her sitenin betiğini ve zamanlayıcıyı kurar", () => {
    const betik = provaKurmaBetigi(kurulum);
    expect(spawnSync("bash", ["-n"], { input: betik }).status).toBe(0);
    expect(betik).toContain(`${provaKoku}/siteler/deneme/ornek-magaza.sh`);
    expect(betik).toContain(`${provaKoku}/siteler/deneme/altyapi--sahip.sh`);
    expect(betik).toContain("systemctl enable --now altyapi-prova.timer");
    expect(betik).not.toMatch(/AGE-SECRET-KEY-1[0-9A-Z]{58}/);
    // Prova sunucusunda asıl deponun ayarı yoktur: rclone ayarı yalnız ikinci depoyu taşır.
    expect(betik).not.toContain("[depo]");
  });

  it.each([
    ["hesap", { ikinciHesap: "x" }],
    ["sahip adresi", { sahipAdresi: "http://sahip" }],
    ["görüntü", { nodeGoruntusu: "node:22;rm" }],
    ["kod adı", { siteler: [{ ortam: "deneme" as const, kodAdi: "a;b" }] }],
  ])("bozuk %s kabuğa gitmez", (_, degisen) => {
    expect(() => provaKurmaBetigi({ ...kurulum, ...degisen })).toThrow();
  });

  it("anahtar betikleri değeri yalnız girdide taşır, biçimsiz değeri reddeder", () => {
    const betik = anahtarGondermeBetigi("deneme", "ornek-magaza", anahtar);
    expect(spawnSync("bash", ["-n"], { input: betik }).status).toBe(0);
    expect(betik).toContain(`chmod 0400 "${provaKoku}/anahtarlar/deneme/ornek-magaza.yeni"`);
    expect(() => anahtarGondermeBetigi("deneme", "ornek-magaza", "x")).toThrow();
    expect(() => anahtarGondermeBetigi("deneme", "../x", anahtar)).toThrow();
    expect(() => provaAnahtariGondermeBetigi("a".repeat(63))).toThrow();
    expect(
      spawnSync("bash", ["-n"], { input: provaAnahtariGondermeBetigi("a".repeat(64)) }).status,
    ).toBe(0);
  });

  it("sitenin betiği yalnız ikinci depodan okur, anahtarı dosyadan alır, canlıya dokunmaz", () => {
    const betik = provaSiteBetigi("deneme", "ornek-magaza");
    expect(spawnSync("bash", ["-n"], { input: betik }).status).toBe(0);
    expect(betik).toContain("DEPO_KAYNAGI=ikinci");
    expect(betik).not.toMatch(/veritabani-deneme|\$D\/|site_dosyasi_oku|CANLI/);
    expect(betik).not.toMatch(/AGE-SECRET-KEY-1[0-9A-Z]{58}/);
  });

  it("çalıştırıcı ve zamanlayıcı", () => {
    const calistirici = readFileSync(join(kok, "sunucu", "prova", "prova.sh"), "utf8");
    expect(spawnSync("bash", ["-n"], { input: calistirici }).status).toBe(0);
    expect(calistirici).toContain("flock -n 9");
    expect(readFileSync(join(kok, "sunucu", "prova", "altyapi-prova.timer"), "utf8")).toMatch(
      /^OnCalendar=/m,
    );
  });
});

describe("sonuç paketi", () => {
  it("paketlenir, yan etkisizdir, sonucu prova anahtarıyla sahip paneline gönderir", async () => {
    const klasor = mkdtempSync(join(tmpdir(), "prova-paket-"));
    try {
      const paket = join(klasor, "sonuc.mjs");
      const derleme = spawnSync(
        "pnpm",
        [
          "exec",
          "esbuild",
          join(kok, "komutlar", "prova-sunucusu", "sonuc.mts"),
          "--bundle",
          "--platform=node",
          "--format=esm",
          `--outfile=${paket}`,
          "--log-level=error",
        ],
        { encoding: "utf8", cwd: kok },
      );
      expect(derleme.status, derleme.stderr).toBe(0);
      expect(readFileSync(paket, "utf8")).not.toContain("ozet.sql");
      writeFileSync(
        join(klasor, "cikti"),
        `YEDEK_DOSYASI ${yedekAdi}\nYEDEK sema aa\nYEDEK tablo t|2|x\nANLIK sema aa\nANLIK tablo t|2|x\nYEDEK dosya 1 1 1\n`,
      );
      writeFileSync(join(klasor, "anahtar"), `${"b".repeat(64)}\n`);
      const gelen: { yol: string | undefined; yetki: string | undefined; govde: unknown }[] = [];
      const sunucu = createServer((istek, yanit) => {
        let govde = "";
        istek.on("data", (p) => (govde += p));
        istek.on("end", () => {
          gelen.push({
            yol: istek.url,
            yetki: istek.headers.authorization,
            govde: JSON.parse(govde),
          });
          yanit.end("{}");
        });
      });
      await new Promise<void>((r) => sunucu.listen(0, "127.0.0.1", r));
      const port = (sunucu.address() as { port: number }).port;
      // spawnSync sunucuyu bekletirdi: paket ayrı süreçte, eşzamansız çalışır.
      const sonuc = await new Promise<{ status: number; stdout: string }>((coz) =>
        execFile(
          process.execPath,
          [paket, "deneme/ornek-magaza", "0", "1234"],
          {
            env: {
              ...process.env,
              SAHIP_ADRESI: `http://127.0.0.1:${port}`,
              PROVA_CIKTI: join(klasor, "cikti"),
              PROVA_ANAHTARI: join(klasor, "anahtar"),
            },
          },
          (hata, stdout) => coz({ status: hata ? 1 : 0, stdout }),
        ),
      );
      sunucu.close();
      expect(sonuc.status).toBe(0);
      expect(gelen).toEqual([
        {
          yol: "/kapi/herkese-acik/prova-sonucu",
          yetki: `Bearer ${"b".repeat(64)}`,
          govde: {
            site: "deneme/ornek-magaza",
            yedek: yedekAdi,
            sonuc: "basarili",
            sebep: "",
            tablolar: 1,
            satirlar: 2,
            dosyalar: 1,
            farklar: [],
            sureMs: 1234,
          },
        },
      ]);
      expect(sonuc.stdout).not.toContain("b".repeat(64));
      // Gönderilen başarısız sonuç 2 ile, gönderilemeyen 1 ile biter (prova.sh sayar).
      const calistir = (cikis: string, adres: string) =>
        spawnSync(process.execPath, [paket, "deneme/ornek-magaza", cikis, "1"], {
          encoding: "utf8",
          env: {
            ...process.env,
            SAHIP_ADRESI: adres,
            PROVA_CIKTI: join(klasor, "cikti"),
            PROVA_ANAHTARI: join(klasor, "anahtar"),
          },
        });
      const sunucu2 = createServer((_, yanit) => yanit.end("{}"));
      await new Promise<void>((r) => sunucu2.listen(0, "127.0.0.1", r));
      const port2 = (sunucu2.address() as { port: number }).port;
      const basarisiz = await new Promise<number | null>((coz) =>
        execFile(
          process.execPath,
          [paket, "deneme/ornek-magaza", "1", "1"],
          {
            env: {
              ...process.env,
              SAHIP_ADRESI: `http://127.0.0.1:${port2}`,
              PROVA_CIKTI: join(klasor, "cikti"),
              PROVA_ANAHTARI: join(klasor, "anahtar"),
            },
          },
          (hata) => coz(hata ? ((hata as { code?: number }).code ?? null) : 0),
        ),
      );
      sunucu2.close();
      expect(basarisiz).toBe(2);
      expect(calistir("0", `http://127.0.0.1:${port}`).status).toBe(1);
    } finally {
      rmSync(klasor, { recursive: true, force: true });
    }
  });
});

describe("prova sunucusunun denetimi", () => {
  const siteler = [{ ortam: "deneme" as const, kodAdi: "ornek-magaza" }];
  const beklenen = {
    siteler,
    dosyalar: new Map([
      [`${provaKoku}/prova.sh`, "a".repeat(64)],
      [`${provaKoku}/siteler/deneme/ornek-magaza.sh`, "b".repeat(64)],
    ]),
  };
  const simdi = 1_800_000_000;
  const cikti = (
    degisen: Record<string, string> = {},
    { izinler, ozetler }: { izinler?: string[]; ozetler?: string[] } = {},
  ) =>
    [
      `zamanlayici ${degisen["zamanlayici"] ?? "enabled active"}`,
      ...(ozetler ?? [
        `ozet ${"a".repeat(64)}  ${provaKoku}/prova.sh`,
        `ozet ${"b".repeat(64)}  ${provaKoku}/siteler/deneme/ornek-magaza.sh`,
      ]),
      ...(izinler ?? [
        `izin d 700 0 4096 ${provaKoku}/anahtarlar`,
        `izin d 700 0 4096 ${provaKoku}/anahtarlar/deneme`,
        `izin f 400 0 74 ${provaKoku}/anahtarlar/deneme/ornek-magaza`,
        `izin d 700 0 4096 ${provaKoku}/gizli`,
        `izin f 400 0 64 ${provaKoku}/gizli/prova-anahtari`,
      ]),
      `son ${degisen["son"] ?? `${simdi - 3600} 3 0 0`}`,
      `simdi ${simdi}`,
    ].join("\n");

  it("her şey yerindeyse yeşil", () => {
    expect(provaDenetimHatalari(cikti(), beklenen)).toEqual([]);
  });

  it.each([
    ["kapalı zamanlayıcı", { zamanlayici: "disabled inactive" }, "zamanlayıcısı açık değil"],
    ["hiç çalışmamış", { son: "" }, "hiç çalışmamış"],
    ["eski çalışma", { son: `${simdi - 27 * 3600} 3 0 0` }, "saat önce"],
    ["başarısız prova", { son: `${simdi - 60} 2 1 0` }, "1 sitenin provası başarısız"],
    ["gönderilemeyen sonuç", { son: `${simdi - 60} 2 0 1` }, "gönderilemedi"],
    ["provadan geçen site yok", { son: `${simdi - 60} 0 0 0` }, "provadan geçen site yok"],
  ])("%s kırmızı", (_, degisen, beklenenMetin) => {
    expect(provaDenetimHatalari(cikti(degisen), beklenen).join(";")).toContain(beklenenMetin);
  });

  it("eskimiş, eksik ve listede olmayan betik kırmızı", () => {
    const eski = [
      `ozet ${"a".repeat(64)}  ${provaKoku}/prova.sh`,
      `ozet ${"c".repeat(64)}  ${provaKoku}/siteler/deneme/ornek-magaza.sh`,
    ];
    expect(provaDenetimHatalari(cikti({}, { ozetler: eski }), beklenen)).toEqual([
      `${provaKoku}/siteler/deneme/ornek-magaza.sh projedekiyle aynı değil`,
    ]);
    expect(
      provaDenetimHatalari(
        cikti({}, { ozetler: [`ozet ${"a".repeat(64)}  ${provaKoku}/prova.sh`] }),
        beklenen,
      ),
    ).toHaveLength(1);
    const fazla = [
      `ozet ${"a".repeat(64)}  ${provaKoku}/prova.sh`,
      `ozet ${"b".repeat(64)}  ${provaKoku}/siteler/deneme/ornek-magaza.sh`,
      `ozet ${"d".repeat(64)}  ${provaKoku}/siteler/deneme/kalkan.sh`,
    ];
    expect(provaDenetimHatalari(cikti({}, { ozetler: fazla }), beklenen).join(";")).toContain(
      "listede olmayan sitenin betiği",
    );
  });

  it("anahtar herkese açık, kökün olmayan dosya, bağ, eksik ve listede olmayan anahtar kırmızı", () => {
    const temel = [
      `izin f 400 0 64 ${provaKoku}/gizli/prova-anahtari`,
      `izin f 400 0 74 ${provaKoku}/anahtarlar/deneme/ornek-magaza`,
    ];
    for (const izin of [
      `izin f 444 0 74 ${provaKoku}/anahtarlar/deneme/a`,
      `izin f 400 1000 74 ${provaKoku}/anahtarlar/deneme/b`,
      `izin d 755 0 4096 ${provaKoku}/anahtarlar`,
      `izin l 777 0 10 ${provaKoku}/anahtarlar/deneme/c`,
    ]) {
      expect(
        provaDenetimHatalari(cikti({}, { izinler: [...temel, izin] }), beklenen).length,
      ).toBeGreaterThan(0);
    }
    expect(provaDenetimHatalari(cikti({}, { izinler: [temel[0] as string] }), beklenen)).toEqual([
      "deneme/ornek-magaza: açma anahtarı yok",
    ]);
    expect(provaDenetimHatalari(cikti({}, { izinler: [temel[1] as string] }), beklenen)).toEqual([
      "prova anahtarı yok",
    ]);
    // Boş dosya anahtar sayılmaz.
    expect(
      provaDenetimHatalari(
        cikti(
          {},
          {
            izinler: [
              temel[0] as string,
              `izin f 400 0 0 ${provaKoku}/anahtarlar/deneme/ornek-magaza`,
            ],
          },
        ),
        beklenen,
      ),
    ).toEqual(["deneme/ornek-magaza: açma anahtarı yok"]);
    expect(
      provaDenetimHatalari(
        cikti({}, { izinler: [...temel, `izin f 400 0 74 ${provaKoku}/anahtarlar/deneme/kalkan`] }),
        beklenen,
      ),
    ).toEqual(["deneme/kalkan: listede olmayan sitenin açma anahtarı duruyor"]);
    expect(provaDenetimHatalari(cikti({}, { izinler: [] }), beklenen)).toEqual([
      "anahtar klasörleri okunamadı",
    ]);
  });

  it("beklenen dosyalar projeden: çalıştırıcı, ortak parça, birimler, her sitenin betiği; ölçüm komutu sözdizimli", () => {
    const b = provaBeklenen(siteler);
    expect([...b.dosyalar.keys()]).toEqual([
      `${provaKoku}/prova.sh`,
      `${yedekKoku}/ortak.sh`,
      "/etc/systemd/system/altyapi-prova.service",
      "/etc/systemd/system/altyapi-prova.timer",
      `${provaKoku}/siteler/deneme/ornek-magaza.sh`,
    ]);
    expect(spawnSync("bash", ["-n"], { input: provaOzetKomutu }).status).toBe(0);
  });

  it("denetim yarıda kalırsa satır yayını durdurmaz; ana sunucunun hatası fırlar", () => {
    const satir = provaDenetimHatasiSatiri("altyapi-prova-1", new Error("Hetzner 404\nayrıntı"));
    expect(satir).toBe(`HATA   ${provaOlcumOneki}: denetim tamamlanamadı: Hetzner 404`);
    expect(yayiniDurdurmayanSatir(satir as string)).toBe(true);
    expect(provaDenetimHatasiSatiri("altyapi-1", new Error("x"))).toBeNull();
  });

  it("ölçülemeyen sunucu kırmızıdır", () => {
    const olculenler: [boolean, string][] = [];
    provaSunucusunuOlc(
      "192.0.2.1",
      (tamam, metin) => olculenler.push([tamam, metin]),
      () => spawnSync("false", { encoding: "utf8" }),
      [],
    );
    expect(olculenler).toHaveLength(1);
    expect(olculenler[0]?.[0]).toBe(false);
  });

  it("prova sunucusunun satırları yayını durdurmaz, öteki satırlar durdurur", () => {
    expect(yayiniDurdurmayanSatir(`HATA   ${provaOlcumOneki}: prova hiç çalışmamış`)).toBe(true);
    expect(provaSatiriMi(`HATA   ${provaOlcumOneki}: sunucu Almanya'da`)).toBe(true);
    expect(yayiniDurdurmayanSatir("HATA   sunucu Almanya'da")).toBe(false);
    expect(provaSatiriMi(`HATA   dıştaki duvar: ${provaOlcumOneki}`)).toBe(false);
  });
});

describe("anahtar türetme ve gece işi", () => {
  it("ana sunucunun openssl türetmesi sahip panelinin provaAnahtari ile aynı", () => {
    const klasor = mkdtempSync(join(tmpdir(), "prova-anahtar-"));
    try {
      const ana = "0123456789abcdef".repeat(4);
      writeFileSync(join(klasor, "ana"), `${ana}\n`);
      // Yol kuralı küçük harf ister; betik geçerli bir yolla kurulup geçici yol sonradan konur.
      const betik = provaAnahtariOkumaBetigi("/yer/tutucu/ana").replaceAll(
        "/yer/tutucu/ana",
        join(klasor, "ana"),
      );
      const govde = betik
        .split("\n")
        .slice(2, betik.split("\n").indexOf("PROVA_ANAHTARI_SONU"))
        .join("\n");
      const sonuc = spawnSync("sh", ["-c", govde], { encoding: "utf8" });
      expect(sonuc.stdout.trim()).toBe(`PROVA_ANAHTARI ${provaAnahtari(ana)}`);
      expect(() => provaAnahtariOkumaBetigi("/a b")).toThrow();
    } finally {
      rmSync(klasor, { recursive: true, force: true });
    }
  });

  // prova.sh sahte docker ile: sonuc.mjs'in çıkış kodu sitenin adından (a başarılı, b başarısız, c gönderilemedi).
  const geceIsi = (kilitli = false) => {
    const P = mkdtempSync(join(tmpdir(), "prova-gece-"));
    const arac = join(P, "arac");
    for (const k of ["siteler/deneme", "gecici", "gizli", "arac"])
      mkdirSync(join(P, k), { recursive: true });
    writeFileSync(join(P, "ayar"), "NODE_GORUNTUSU=node:x\nSAHIP_ADRESI=https://sahip.test\n");
    for (const site of ["a", "b", "c"])
      writeFileSync(join(P, "siteler", "deneme", `${site}.sh`), `echo "YEDEK_DOSYASI x-${site}"\n`);
    writeFileSync(
      join(arac, "docker"),
      `#!/bin/bash\ncikti=""; for a in "$@"; do case "$a" in *:/g/cikti:ro) cikti="\${a%%:/g/cikti:ro}";; esac; done\n[ -s "$cikti" ] || exit 9\nsite="\${@: -3:1}"\ncase "$site" in deneme/a) exit 0;; deneme/b) exit 2;; *) exit 1;; esac\n`,
      { mode: 0o755 },
    );
    const betik = join(kok, "sunucu", "prova", "prova.sh");
    // Kilitli: dıştaki flock kilidi tutarken çalıştırıcı kendi açtığı kilidi alamaz.
    const komut = kilitli ? `flock ${join(P, "kilit")} bash ${betik}` : `bash ${betik}`;
    const sonuc = spawnSync("bash", ["-c", komut], {
      encoding: "utf8",
      env: { ...process.env, PROVA_KOKU: P, PATH: `${arac}:${process.env["PATH"]}` },
    });
    return { P, sonuc };
  };

  it("bir sitenin provası düşse de ötekiler sürer; sonuç durum dosyasında; iş 1 ile biter; geçici dosya kalmaz", () => {
    const { P, sonuc } = geceIsi();
    try {
      expect(sonuc.status).toBe(1);
      expect(sonuc.stderr).toContain("deneme/c: sonuç gönderilemedi");
      const [an, ...sayilar] = readFileSync(join(P, "son-calisma"), "utf8").trim().split(" ");
      expect(sayilar).toEqual(["1", "1", "1"]);
      expect(Math.abs(Number(an) - Date.now() / 1000)).toBeLessThan(60);
      expect(readdirSync(join(P, "gecici"))).toEqual([]);
    } finally {
      rmSync(P, { recursive: true, force: true });
    }
  });

  it("süren prova varken ikinci iş hiçbir şey yapmadan 0 ile çıkar", () => {
    const { P, sonuc } = geceIsi(true);
    try {
      expect(sonuc.status).toBe(0);
      expect(sonuc.stderr).toContain("süren prova var");
      expect(existsSync(join(P, "son-calisma"))).toBe(false);
    } finally {
      rmSync(P, { recursive: true, force: true });
    }
  });
});
