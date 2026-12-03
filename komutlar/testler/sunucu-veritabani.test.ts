// Sunucudaki veritabanının tanımı ve betikleri (kart 0039, karar 0034). Betikler sunucuya
// gitmeden burada sözdiziminden ve davranışından geçer; her kuralın bozuk bir örneği yakalanır.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { sablonParcalari } from "../gizli-bilgi.mts";
import { kodAdiGecerli } from "../on-kapi.mts";
import { sahipAgi } from "../sahip-paneli-adlari.mts";
import {
  agHatalari,
  guncellemeBetigi,
  kurmaBetigi,
  kutuyuAcmaBetigi,
  portuKapali,
  postgresGoruntusu,
  siteAcmaBetigi,
  siteAgi,
  tanimEtiketi,
  tanimOzeti,
  tanimsizAgHatalari,
  veritabaniTanimi,
  yoneticiDosyasi,
  yoneticiKlasoruAdi,
} from "../sunucu-veritabani.mts";

const kok = join(import.meta.dirname, "..", "..");
const sozdizimi = (betik: string) => spawnSync("bash", ["-n"], { input: betik, encoding: "utf8" });

describe("veritabanı kutusunun tanımı", () => {
  const tanim = veritabaniTanimi("deneme", ["ornek-magaza", "vt-deneme", "ornek-magaza"]);
  const kutu = tanim.services.veritabani;

  it("görüntüsü yerel ortamla aynı", () => {
    const yerel = readFileSync(join(kok, "sunucu", "compose.yaml"), "utf8");
    expect(yerel).toContain(`image: ${postgresGoruntusu}`);
    expect(kutu.image).toBe(postgresGoruntusu);
  });

  it("kısıtlı çalışır, portu açılmaz", () => {
    expect(kutu.user).toBe("70:70");
    expect(kutu.read_only).toBe(true);
    expect(kutu.cap_drop).toEqual(["ALL"]);
    expect(kutu.cap_add).toEqual([]);
    expect(kutu.security_opt).toEqual(["no-new-privileges:true"]);
    expect("ports" in kutu).toBe(false);
  });

  it("her sitenin ağına bir kez, veritabani adıyla bağlanır", () => {
    expect(kutu.networks).toEqual({
      "site-deneme-ornek-magaza": { aliases: ["veritabani"] },
      "site-deneme-vt-deneme": { aliases: ["veritabani"] },
      // Sahip panelinin ağı (kart 0398): sahip panelinin ortamında her zaman.
      [sahipAgi]: { aliases: ["veritabani"] },
    });
    expect(Object.keys(tanim.networks ?? {})).toEqual(Object.keys(kutu.networks ?? {}));
  });

  it("site yoksa yalnız sahip panelinin ağı, sahip panelinin olmadığı ortamda ağ tanımlanmaz", () => {
    const bos = veritabaniTanimi("deneme", []);
    expect(bos.services.veritabani.networks).toEqual({ [sahipAgi]: { aliases: ["veritabani"] } });
    const canli = veritabaniTanimi("canli", []);
    expect("networks" in canli).toBe(false);
    expect("networks" in canli.services.veritabani).toBe(false);
  });

  it("yönetici şifresi dosyadan gelir, ortam değişkeninde değer yok", () => {
    expect(tanim.secrets.yonetici.file).toBe(yoneticiDosyasi("deneme"));
    expect(kutu.environment).toEqual({ POSTGRES_PASSWORD_FILE: "/run/secrets/yonetici_sifresi" });
  });

  it("yönetici klasörü hiçbir sitenin adı olamaz", () => {
    expect(kodAdiGecerli(yoneticiKlasoruAdi)).toBe(false);
  });

  it.each(["Ornek", "a--b", "-a", ""])("geçersiz kod adına ağ verilmez: %j", (kodAdi) => {
    expect(() => siteAgi("deneme", kodAdi)).toThrow();
  });

  it("açık port ölçümü", () => {
    expect(portuKapali("{}\n")).toBe(true);
    expect(portuKapali("null")).toBe(true);
    expect(portuKapali('{"5432/tcp":[{"HostIp":"","HostPort":"5432"}]}')).toBe(false);
    expect(portuKapali("")).toBe(false);
  });
});

describe("veritabanı kutusunun ağları", () => {
  it("yalnız o ortamdaki sitelerin ağları geçer", () => {
    const siteler = ["ornek-magaza", "vt-deneme"];
    expect(
      agHatalari(
        ["site-deneme-ornek-magaza", "site-deneme-vt-deneme", sahipAgi],
        "deneme",
        siteler,
      ),
    ).toEqual([]);
    expect(agHatalari([sahipAgi], "canli", [])).toEqual([`beklenmeyen ağ ${sahipAgi}`]);
  });

  it.each([
    ["ön kapının ortak ağı", "altyapi"],
    ["Docker'ın kendi ağı", "bridge"],
    ["başka ortamın site ağı", "site-canli-ornek-magaza"],
    ["geçersiz kod adlı ağ", "site-deneme-a--b"],
    ["kod adsız ağ", "site-deneme-"],
    ["listede olmayan sitenin kalmış ağı", "site-deneme-vt-deneme"],
  ])("%s kırmızıdır", (_ad, ag) => {
    expect(agHatalari(["site-deneme-ornek-magaza", ag], "deneme", ["ornek-magaza"])).toEqual([
      `beklenmeyen ağ ${ag}`,
    ]);
  });

  it("veritabanı henüz açılmamış sitenin ağı olmaması kırmızı değildir", () => {
    expect(
      agHatalari(["site-deneme-ornek-magaza"], "deneme", ["ornek-magaza", "yeni-site"]),
    ).toEqual([]);
  });
});

// Sunucudaki bütün Docker ağları (kart 0353). Ağ listesi 2026-12-03'te sunucuda ölçülen düzendir.
describe("sunucudaki Docker ağları", () => {
  const siteler = { deneme: ["ornek-magaza", "toprak-atolye"] };
  const olculen = [
    "altyapi",
    "altyapi-hata-izleme-deneme",
    sahipAgi,
    "bridge",
    "host",
    "none",
    "site-deneme-ornek-magaza",
    "site-deneme-toprak-atolye",
  ];

  it("ölçülen düzen ve listedeki sitenin henüz olmayan ağı geçer", () => {
    expect(tanimsizAgHatalari([...olculen, ""], siteler)).toEqual([]);
    expect(tanimsizAgHatalari(olculen, { deneme: [...siteler.deneme, "yeni-site"] })).toEqual([]);
  });

  it.each([
    ["geçici klasörde çalıştırılmış compose projesinin ağı", "tmpgqfqqg9czh_default"],
    ["denemenin kalmış ağı", "gizli-denemesi_default"],
    ["listede olmayan sitenin kalmış ağı", "site-deneme-eski-site"],
    ["başka ortamın site ağı", "site-canli-ornek-magaza"],
    ["geçersiz kod adlı ağ", "site-deneme-a--b"],
    ["başka ortamın hata izleme ağı", "altyapi-hata-izleme-canli"],
  ])("%s kırmızıdır", (_ad, ag) => {
    expect(tanimsizAgHatalari([...olculen, ag], siteler)).toEqual([`tanımsız ağ ${ag}`]);
  });

  it("site listesi verilmeyen ortamın siteleri tanımlı sayılmaz", () => {
    expect(tanimsizAgHatalari(olculen, {})).toEqual([
      "tanımsız ağ site-deneme-ornek-magaza",
      "tanımsız ağ site-deneme-toprak-atolye",
    ]);
  });
});

describe("sunucuda çalışan betikler", () => {
  it.each([
    ["kurma", kurmaBetigi("deneme", ["ornek-magaza"])],
    ["sitenin veritabanını açma", siteAcmaBetigi("deneme", "ornek-magaza")],
    [
      "değişiklikleri uygulama",
      guncellemeBetigi("deneme", "ornek-magaza", 1, "altyapi-cekirdek:0.1.0"),
    ],
  ])("%s betiğinin sözdizimi geçerli", (_ad, betik) => {
    const sonuc = sozdizimi(betik);
    expect(sonuc.stderr).toBe("");
    expect(sonuc.status).toBe(0);
  });

  it("kurma, kutu yeniden kurulmasa da yazdığı bağlantı kuralını okutur", () => {
    const betik = kurmaBetigi("deneme", ["ornek-magaza"]);
    const yazma = betik.indexOf('"$k/ayar/pg_hba.conf"');
    const acma = betik.indexOf("docker compose");
    const okutma = betik.indexOf("pg_reload_conf()");
    expect(yazma).toBeGreaterThan(0);
    expect(acma).toBeGreaterThan(yazma);
    expect(okutma).toBeGreaterThan(acma);
  });

  it("değişiklikler sitenin kullanıcısıyla, ağında ve yalnız kendi dosyasıyla uygulanır", () => {
    const betik = guncellemeBetigi("deneme", "ornek-magaza", 1, "altyapi-cekirdek:0.1.0");
    expect(betik).toContain("--network site-deneme-ornek-magaza");
    expect(betik).toContain("--user 30001:30001");
    expect(betik).toContain("-v /srv/altyapi/gizli/deneme/ornek-magaza/veritabani_adresi:");
    expect(betik).toContain("--read-only --cap-drop ALL");
    expect(betik).not.toMatch(/VERITABANI_ADRESI=/);
  });
});

// Sitenin veritabanını açan betiğin kök kabuğunda çalışan kısmı, sahte bir gizli bilgi dosyası ve
// psql yerine girdiyi kaydeden bir komutla burada çalıştırılır.
describe("sitenin veritabanını açan betik", () => {
  const klasor = mkdtempSync(join(tmpdir(), "vt-betik-"));
  afterAll(() => rmSync(klasor, { recursive: true, force: true }));
  const sifre = "a".repeat(32) + "0123456789abcdef".repeat(2);
  // Adresler gizli bilgi kaydının parçalarından kurulur: kayıtta şifreli adres kalıbı durmaz
  // (veri ayrımı testi).
  const [on, son] = sablonParcalari("VERITABANI_ADRESI", "ornek-magaza");
  const [baskaOn, baskaSon] = sablonParcalari("VERITABANI_ADRESI", "baska");
  const adres = (deger: string) => `${on}${deger}${son}`;

  // psql yerine geçen komut: girdiyi kaydeder; hata istenirse psql gibi şifreyi ve komutun metnini
  // hata çıktısına basıp hatayla biter.
  const calistir = (deger: string, { psqlHatasi = false } = {}) => {
    const dosya = join(klasor, "veritabani_adresi");
    const cikti = join(klasor, "psql-girdisi");
    writeFileSync(dosya, deger);
    rmSync(cikti, { force: true });
    const betik = siteAcmaBetigi("deneme", "ornek-magaza");
    const ic = betik.split("<<'KOK_SONU'\n")[1]?.split("\nKOK_SONU\n")[0] ?? "";
    const yerel = ic
      .replace(/^f=.*$/m, `f=${dosya}`)
      .replace(
        /docker exec -i -e PGOPTIONS='[^']*' \S+ psql .* -f - (>\/dev\/null 2>"\$e")/,
        psqlHatasi
          ? `{ cat > ${cikti}; printf '%s\\n' "psql:<stdin>:21: ERROR:  syntax error at or near $s" "LINE 1: ALTER ROLE x PASSWORD '$s'" "                                ^" >&2; false; } $1`
          : `cat > ${cikti}`,
      );
    const sonuc = spawnSync("bash", ["-c", yerel], { encoding: "utf8" });
    let girdi = "";
    try {
      girdi = readFileSync(cikti, "utf8");
    } catch {}
    return { ...sonuc, girdi };
  };

  it("şifreyi psql'e girdinin ilk satırında verir, ardından SQL betiği gelir", () => {
    const sonuc = calistir(adres(sifre));
    expect(sonuc.status).toBe(0);
    expect(sonuc.stdout).not.toContain(sifre);
    expect(sonuc.stderr).not.toContain(sifre);
    const [ilk, ...geri] = sonuc.girdi.split("\n");
    expect(ilk).toBe(`\\set sifre '${sifre}'`);
    expect(geri.join("\n")).toContain('ALTER ROLE :"ad"');
  });

  it("psql hatasında yalnız ERROR: iletisi görünür, şifre ve komutun metni görünmez", () => {
    const sonuc = calistir(adres(sifre), { psqlHatasi: true });
    expect(sonuc.status).not.toBe(0);
    expect(sonuc.stderr).toContain("veritabanı açılamadı");
    expect(sonuc.stderr).not.toContain(sifre);
    expect(sonuc.stderr).not.toContain(sifre.slice(0, 16));
    expect(sonuc.stderr).not.toContain("LINE 1");
  });

  it.each([
    ["başka sitenin adresi", `${baskaOn}${sifre}${baskaSon}`],
    ["kısa şifre", adres("abc")],
    ["tırnaklı şifre", adres(`${sifre.slice(1)}'`)],
    ["boş dosya", ""],
    ["şifreden sonra satır sonuyla eklenmiş komut", adres(`${sifre}\nselect 1/0;\n`)],
    ["şifreden önce satır sonuyla eklenmiş komut", adres(`select 1/0;\n${sifre}`)],
  ])("%s reddedilir, psql'e bir şey gitmez", (_ad, deger) => {
    const sonuc = calistir(deger);
    expect(sonuc.status).not.toBe(0);
    expect(sonuc.girdi).toBe("");
  });
});

// Kutunun açılması (kart 0355): yalnız ağ değişince kutu yeniden kurulmaz. Betik, çağrıları kaydeden sahte bir
// docker komutuyla çalışır; kutunun varlığı, etiketi ve bağlı ağları ortam değişkenleriyle verilir.
describe("veritabanı kutusunun açılması", () => {
  const klasor = mkdtempSync(join(tmpdir(), "vt-kutu-"));
  afterAll(() => rmSync(klasor, { recursive: true, force: true }));
  const kayit = join(klasor, "cagrilar");
  writeFileSync(
    join(klasor, "docker"),
    `#!/bin/sh
echo "$*" >> "${kayit}"
case "$1 $2" in
  "ps -aq") printf '%s' "$VAR" ;;
  "inspect -f") case "$3" in *Labels*) printf '%s\\n' "$ETIKET" ;; *Networks*) printf '%s\\n' "$BAGLI" ;; esac ;;
esac
`,
    { mode: 0o755 },
  );
  const calistir = (
    siteler: string[],
    durum: { kutuVar: boolean; etiket?: string; bagli?: string[] },
    ortam: "deneme" | "canli" = "deneme",
  ) => {
    rmSync(kayit, { force: true });
    const sonuc = spawnSync("bash", ["-eu"], {
      input: kutuyuAcmaBetigi(ortam, siteler, "/yok/compose.json"),
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${klasor}:${process.env["PATH"]}`,
        VAR: durum.kutuVar ? "abc123" : "",
        ETIKET: durum.etiket ?? "",
        BAGLI: (durum.bagli ?? []).map((ag) => `${ag} `).join(""),
      },
    });
    let cagrilar: string[] = [];
    try {
      cagrilar = readFileSync(kayit, "utf8").trim().split("\n");
    } catch {}
    return { ...sonuc, cagrilar };
  };
  const ozet = tanimOzeti("deneme");
  const ag = (kodAdi: string) => siteAgi("deneme", kodAdi);
  const compose = (cagrilar: string[]) => cagrilar.filter((c) => c.startsWith("compose "));

  it("ağlar dışındaki tanımın özeti etikette, site listesiyle değişmez", () => {
    const bir = veritabaniTanimi("deneme", ["ornek-magaza"]).services.veritabani;
    const iki = veritabaniTanimi("deneme", ["ornek-magaza", "toprak-atolye"]).services.veritabani;
    expect(bir.labels[tanimEtiketi]).toBe(ozet);
    expect(iki.labels[tanimEtiketi]).toBe(ozet);
    expect(ozet).toMatch(/^[0-9a-f]{64}$/);
  });

  it("yeni sitenin ağı canlı kutuya bağlanır, kutu yeniden kurulmaz", () => {
    const sonuc = calistir(["ornek-magaza", "yeni-site"], {
      kutuVar: true,
      etiket: ozet,
      bagli: [ag("ornek-magaza"), sahipAgi],
    });
    expect(sonuc.stderr).toBe("");
    expect(sonuc.status).toBe(0);
    expect(compose(sonuc.cagrilar)).toEqual([
      expect.stringContaining("up -d --no-recreate --wait"),
    ]);
    expect(sonuc.cagrilar).toContain(
      `network connect --alias veritabani ${ag("yeni-site")} veritabani-deneme`,
    );
    expect(sonuc.cagrilar.filter((c) => c.startsWith("network "))).toHaveLength(1);
    expect(sonuc.stdout).not.toContain("yeniden kuruldu");
  });

  it("kalkan sitenin ağından ve tanımda olmayan ağdan ayrılır", () => {
    const sonuc = calistir(["ornek-magaza"], {
      kutuVar: true,
      etiket: ozet,
      bagli: [ag("ornek-magaza"), ag("eski-site"), sahipAgi, "altyapi-veritabani-deneme_default"],
    });
    expect(sonuc.status).toBe(0);
    expect(sonuc.cagrilar.filter((c) => c.startsWith("network "))).toEqual([
      `network disconnect ${ag("eski-site")} veritabani-deneme`,
      "network disconnect altyapi-veritabani-deneme_default veritabani-deneme",
    ]);
  });

  it("ağlar aynıysa ne bağlanır ne ayrılır", () => {
    const sonuc = calistir(["ornek-magaza"], {
      kutuVar: true,
      etiket: ozet,
      bagli: [ag("ornek-magaza"), sahipAgi],
    });
    expect(sonuc.status).toBe(0);
    expect(sonuc.cagrilar.filter((c) => c.startsWith("network "))).toEqual([]);
    expect(sonuc.stdout).toBe("");
  });

  it.each([
    ["etiketi başka tanımın", "0".repeat(64)],
    ["etiketsiz (bu karttan önce kurulmuş)", ""],
  ])("kutu %s ise yeniden kurulur ve bu söylenir", (_ad, etiket) => {
    const sonuc = calistir(["ornek-magaza"], {
      kutuVar: true,
      etiket,
      bagli: [ag("ornek-magaza")],
    });
    expect(sonuc.status).toBe(0);
    expect(compose(sonuc.cagrilar)).toEqual([expect.stringContaining("up -d --wait")]);
    expect(sonuc.cagrilar.filter((c) => c.startsWith("network "))).toEqual([]);
    expect(sonuc.stdout).toContain("yeniden kuruldu veritabani-deneme");
  });

  it("kutu yoksa kurulur, kesinti söylenmez", () => {
    const sonuc = calistir(["ornek-magaza"], { kutuVar: false });
    expect(sonuc.status).toBe(0);
    expect(compose(sonuc.cagrilar)).toEqual([expect.stringContaining("up -d --wait")]);
    expect(sonuc.stdout).toBe("");
  });

  it("hiç ağ yokken (site ve sahip paneli yok) etiket tutuyorsa yeniden kurmaz, kutuyu ağından ayırmaz", () => {
    const sonuc = calistir(
      [],
      { kutuVar: true, etiket: tanimOzeti("canli"), bagli: ["altyapi-veritabani-canli_default"] },
      "canli",
    );
    expect(sonuc.status).toBe(0);
    expect(compose(sonuc.cagrilar)).toEqual([
      expect.stringContaining("up -d --no-recreate --wait"),
    ]);
    expect(sonuc.cagrilar.filter((c) => c.startsWith("network "))).toEqual([]);
    expect(sonuc.stdout).toBe("");
  });

  it("durmuş kutuda etiket tutuyorsa kutu yeniden kurulmadan açılır", () => {
    const sonuc = calistir(["ornek-magaza"], {
      kutuVar: true,
      etiket: ozet,
      bagli: [ag("ornek-magaza"), sahipAgi],
    });
    expect(compose(sonuc.cagrilar)).toEqual([expect.stringContaining("--no-recreate")]);
  });
});
