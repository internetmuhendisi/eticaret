// Bekçilerin toplayıcısı (sunucu/bekci/topla.sh, kart 0400) sahte araçlarla: docker, df, systemctl ve nproc PATH'teki
// sahte betiklerdir; /proc gerçektir. Çıktı çözümleyiciden (olcumleriCoz) geçer.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { gizliKok, hataIzlemeGizliBilgisi } from "../../../komutlar/gizli-bilgi.mts";
import { hataIzlemePortu } from "../../../komutlar/on-kapi.mts";
import { olcumleriCoz } from "../olcumler";
import { hataIzlemeKutusu, hataIzlemeOrtami } from "../sunucu-kurallari";

const okumaAnahtari = "a".repeat(40);
const betik = join(import.meta.dirname, "..", "..", "..", "sunucu", "bekci", "topla.sh");
const kok = mkdtempSync(join(tmpdir(), "bekci-toplayici-"));
afterAll(() => rmSync(kok, { recursive: true, force: true }));

const sahteDocker = `#!/bin/bash
[ -n "\${DOCKER_TAKIL:-}" ] && sleep 30
if [ "$1" = ps ]; then
  printf 'on-kapi\\trunning\\tUp 2 days (healthy)\\n'
  printf 'veritabani-deneme\\trunning\\tUp 2 days (unhealthy)\\n'
  printf 'site-deneme-ornek-3\\trunning\\tUp 5 seconds (health: starting)\\n'
  printf 'eski\\texited\\tExited (0) 3 days ago\\n'
elif [ "$1" = network ]; then
  printf 'bridge\\naltyapi\\n'
elif [ "$1" = exec ]; then
  # Hata izleme okuyucusu (kart 0440): argümanlar ve girdi ayrı dosyalara yazılır; okuyucunun çıktısını taklit eder.
  printf '%s\\n' "$@" > "$KAYIT_KLASORU/exec-argumanlari"
  cat > "$KAYIT_KLASORU/exec-girdisi"
  [ -n "\${HATA_BOZUK:-}" ] && { echo "hata deneme ornek"; exit 0; }
  printf 'hata deneme ornek 120\\nhata-sorun deneme ornek 0b6f7a2e-4c1d-4e8a-9f3b-1a2b3c4d5e6f 40\\n'
fi
`;

const calistir = (ek: Record<string, string> = {}, { df = "77%" } = {}) => {
  const klasor = mkdtempSync(join(kok, "c-"));
  const bin = join(klasor, "bin");
  mkdirSync(bin);
  const yaz = (ad: string, icerik: string) => {
    writeFileSync(join(bin, ad), icerik);
    chmodSync(join(bin, ad), 0o755);
  };
  yaz("docker", sahteDocker);
  yaz(
    "df",
    `#!/bin/bash\necho 'Filesystem 1024-blocks Used Available Capacity Mounted on'\necho '/dev/sda1 100 77 23 ${df} /'\n`,
  );
  yaz(
    "systemctl",
    `#!/bin/bash\n[ "$2" = altyapi-yedek.timer ] && { [ "$1" = is-enabled ] && echo enabled || echo active; exit 0; }\necho not-found; exit 4\n`,
  );
  yaz("nproc", "#!/bin/bash\necho 4\n");
  mkdirSync(join(klasor, "sahip"));
  writeFileSync(join(klasor, "sahip", "etkin"), "4\n");
  const anahtar = join(klasor, "okuma_anahtari");
  writeFileSync(anahtar, okumaAnahtari);
  const sonuc = spawnSync("bash", [betik], {
    env: {
      PATH: `${bin}:${process.env["PATH"]}`,
      OKUMA_KOKU: join(klasor, "okuma"),
      SAHIP_KOKU: join(klasor, "sahip"),
      HATA_IZLEME_ANAHTARI: anahtar,
      KAYIT_KLASORU: klasor,
      ...ek,
      NODE_ENV: "test",
    },
    encoding: "utf8",
    timeout: 20_000,
  });
  const dosya = join(klasor, "okuma", "bekci", "olcumler.txt");
  const oku = (ad: string) => {
    try {
      return readFileSync(join(klasor, ad), "utf8");
    } catch {
      return null;
    }
  };
  return {
    sonuc,
    dosya,
    metin: readFileSync(dosya, "utf8"),
    execArgumanlari: oku("exec-argumanlari"),
    execGirdisi: oku("exec-girdisi"),
  };
};

describe("toplayıcı", () => {
  it("bütün bölümleri yazar, dosya herkese okunur", () => {
    const { sonuc, dosya, metin } = calistir();
    expect(sonuc.status).toBe(0);
    expect(statSync(dosya).mode & 0o777).toBe(0o644);
    const o = olcumleriCoz(metin);
    expect(o.eksik).toEqual([]);
    expect(o.kutular).toEqual([
      { ad: "on-kapi", durum: "running", saglik: "healthy" },
      { ad: "veritabani-deneme", durum: "running", saglik: "unhealthy" },
      { ad: "site-deneme-ornek-3", durum: "running", saglik: "starting" },
      { ad: "eski", durum: "exited", saglik: "-" },
    ]);
    expect(o.aglar).toEqual(["bridge", "altyapi"]);
    expect(o.disk).toBe(77);
    expect(o.yuk?.cekirdek).toBe(4);
    expect(o.bellek?.toplamKb).toBeGreaterThan(0);
    expect(o.sahipEtkin).toBe(4);
    expect(o.zamanlayicilar["altyapi-yedek.timer"]).toEqual({
      etkin: "enabled",
      calisiyor: "active",
    });
    expect(o.zamanlayicilar["altyapi-bekci.timer"]?.etkin).toBe("not-found");
    expect(Math.abs((o.an ?? 0) - Date.now() / 1000)).toBeLessThan(30);
    expect(o.hata).toEqual([
      {
        ortam: "deneme",
        proje: "ornek",
        toplam: 120,
        sorunlar: [{ kimlik: "0b6f7a2e-4c1d-4e8a-9f3b-1a2b3c4d5e6f", sayi: 40 }],
      },
    ]);
  });

  it("hata izleme: anahtar yalnız girdiden gider, komut satırında yoktur; kutu, ortam ve port tanımdaki adlar (kart 0440)", () => {
    const { execArgumanlari, execGirdisi } = calistir();
    expect(execGirdisi).toBe(`${okumaAnahtari}\n`);
    const argumanlar = (execArgumanlari ?? "").split("\n");
    expect(argumanlar.join(" ")).not.toContain(okumaAnahtari);
    expect(argumanlar.slice(0, 3)).toEqual(["exec", "-i", hataIzlemeKutusu]);
    expect(argumanlar.slice(-3, -1)).toEqual([hataIzlemeOrtami, String(hataIzlemePortu)]);
    const varsayilan = (ad: string) =>
      readFileSync(betik, "utf8").match(new RegExp(`${ad}="\\$\\{${ad}:-([^}]+)\\}"`))?.[1];
    expect(varsayilan("HATA_IZLEME_ANAHTARI")).toBe(
      `${gizliKok}/${hataIzlemeOrtami}/${hataIzlemeGizliBilgisi.klasor}/okuma_anahtari`,
    );
    expect("okuma_anahtari" in hataIzlemeGizliBilgisi.dosyalar).toBe(true);
  });

  it("anahtar yoksa ya da okuyucunun çıktısı bozuksa yalnız hata bölümü eksik; araca sorulmaz", () => {
    const yok = calistir({ HATA_IZLEME_ANAHTARI: "/olmayan/anahtar" });
    expect(olcumleriCoz(yok.metin).eksik).toEqual(["hata"]);
    expect(yok.execArgumanlari).toBeNull();
    const bozuk = calistir({ HATA_BOZUK: "1" });
    const o = olcumleriCoz(bozuk.metin);
    expect(o.eksik).toEqual(["hata"]);
    expect(o.sahipEtkin).toBe(4);
  });

  it("takılan docker yalnız kendi bölümlerini eksik yapar; okunamayan disk de", () => {
    const { metin } = calistir({ DOCKER_TAKIL: "1", BEKCI_BOLUM_SN: "1" }, { df: "yok" });
    const o = olcumleriCoz(metin);
    expect(o.eksik).toEqual(["aglar", "disk", "hata", "kutular"]);
    expect(o.bellek).not.toBeNull();
    expect(o.sahipEtkin).toBe(4);
  });
});
