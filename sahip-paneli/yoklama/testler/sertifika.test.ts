// Yoklamanın sertifika okuması gerçek bir TLS sunucusuyla (kart 0412): arka arkaya sorularda, her soru yeni bağlantıyla
// gelse de sertifikanın bitişi her seferinde okunur. TLS oturumu yeni bağlantıda devam edince Node karşı tarafın
// sertifikasını boş döner; sunucuda iki sitenin sertifika kontrolü bu yüzden çoğu turda "ölçülemedi" idi.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { saglikSor, siteyeSor } from "../sor";

const klasor = mkdtempSync(join(tmpdir(), "sahip-sertifika-"));
let sunucu: Server;
let adres: string;
let eskiDogrulama: string | undefined;

beforeAll(async () => {
  const sonuc = spawnSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-days",
      "30",
      "-subj",
      "/CN=127.0.0.1",
      "-keyout",
      join(klasor, "anahtar.pem"),
      "-out",
      join(klasor, "sertifika.pem"),
    ],
    { encoding: "utf8" },
  );
  if (sonuc.status !== 0) throw new Error(`openssl çalışmadı: ${sonuc.stderr}`);
  // Her cevap bağlantıyı kapatır: her soru yeni bağlantıyla gelir, oturum devam edebilir.
  sunucu = createServer(
    {
      key: readFileSync(join(klasor, "anahtar.pem")),
      cert: readFileSync(join(klasor, "sertifika.pem")),
    },
    (_istek, yanit) => {
      yanit.writeHead(200, { "content-type": "application/json", connection: "close" });
      yanit.end(JSON.stringify({ basarili: true, veri: {} }));
    },
  );
  await new Promise<void>((coz) => sunucu.listen(0, "127.0.0.1", coz));
  adres = `https://127.0.0.1:${(sunucu.address() as AddressInfo).port}`;
  // Kendinden imzalı sertifika: doğrulama yalnız bu testin süresince kapalıdır.
  eskiDogrulama = process.env["NODE_TLS_REJECT_UNAUTHORIZED"];
  process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0";
});

afterAll(async () => {
  if (eskiDogrulama === undefined) delete process.env["NODE_TLS_REJECT_UNAUTHORIZED"];
  else process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = eskiDogrulama;
  await new Promise((coz) => sunucu?.close(coz));
  rmSync(klasor, { recursive: true, force: true });
});

it("sağlık ucu arka arkaya her soruda sertifikanın bitişini okur", async () => {
  const bitisler: (string | null)[] = [];
  for (let i = 0; i < 4; i++) {
    const sonuc = await saglikSor(adres);
    bitisler.push("hata" in sonuc ? null : sonuc.sertifikaBitis);
  }
  expect(bitisler[0]).not.toBeNull();
  expect(bitisler).toEqual([bitisler[0], bitisler[0], bitisler[0], bitisler[0]]);
});

it("durum ucu da arka arkaya her soruda okur", async () => {
  const bitisler: (string | null | undefined)[] = [];
  for (let i = 0; i < 3; i++) bitisler.push((await siteyeSor(adres, "anahtar")).sertifikaBitis);
  expect(bitisler[0]).toBeTruthy();
  expect(bitisler).toEqual([bitisler[0], bitisler[0], bitisler[0]]);
});
