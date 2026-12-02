// Teslim edilmemiş bir siteyi sunucudan kaldırmanın kuralları (kart 0350, karar 0212). Kaldırılacak kayıtlar tarifin
// sunucu kayıtlarıdır (kurulus-tarifi.mts, sunucuKayitlari): tarife eklenen kayıt kaldırmaya da girer, kaldırmadan
// sonra aynı ölçüm hepsinin gittiğini denetler. Komut: komutlar/site-kaldir.mts. Yayın denemesinin geçici siteleri de
// bu betikle silinir.

import type { Kimlik } from "../cekirdek/ayar-semasi/kimlik.ts";
import type { Ortam } from "./gizli-bilgi.mts";
import { sunucuKayitlari } from "./kurulus-tarifi.mts";
import { onKapiKlasoru, siteAgiAdi } from "./on-kapi.mts";
import { veritabaniKutusu } from "./sunucu-veritabani.mts";

// Yalnız "yeni site kur" komutuyla kurulmuş (durum dosyası olan) ve teslim edilmemiş site kaldırılır. Projenin kendi
// siteleri (Örnek Mağaza, Tema Galerisi) komutla kurulmadı: onlar bu komutla kaldırılamaz. Kimlikte teslim tarihi
// varsa (kart 0382) ya da teslim adımlarından biri "tamam"sa durur (devir başka iştir, karar 0014). Site klasörü yoksa
// (kurulum yarıda kaldı) durum dosyası yeter.
export const kaldirmaHatalari = (
  kodAdi: string,
  kimlik: Kimlik | undefined,
  komutlaKuruldu: boolean,
): string[] => [
  ...(komutlaKuruldu
    ? []
    : [
        `${kodAdi} "yeni site kur" komutuyla kurulmadı (sunucu/olusan/yeni-site/${kodAdi}.durum.json yok): bu komutla kaldırılmaz.`,
      ]),
  ...(kimlik?.teslimTarihi !== undefined
    ? [
        `${kodAdi} ${kimlik.teslimTarihi} tarihinde teslim edildi: kaldırılmaz, devir başka iştir (karar 0014).`,
      ]
    : kimlik !== undefined && Object.values(kimlik.teslimDurumu).some((durum) => durum === "tamam")
      ? [
          `${kodAdi} teslim edilmiş (teslim adımı tamam): kaldırılmaz, devir başka iştir (karar 0014).`,
        ]
      : []),
];

const guvenliYol = /^\/srv\/altyapi\/[A-Za-z0-9_./-]+$/;
const guvenliAd = /^[A-Za-z0-9_-]+$/;

// Sunucuda çalışan kaldırma betiği. Sıra: kutular ve görüntüleri, veritabanı ve kullanıcısı, ağ (veritabanı kutusu
// ağdan çıkarılır, yeniden kurulmaz: öteki siteler kesilmez), sunucudaki klasör ve dosyalar, bakım işareti. Var
// olmayan kayıt hata değildir (yarıda kalmış kurulum da kaldırılır). Ön kapıdan çıkarmak bu betiğin işi değildir:
// çağıran ön kapıyı önce sitesiz kurar.
export const kaldirmaBetigi = (ortam: Ortam, kodAdi: string, numara: number): string => {
  const kayitlar = sunucuKayitlari(ortam, kodAdi, numara);
  const ag = siteAgiAdi(ortam, kodAdi);
  const satirlar = [
    "set +e",
    `for c in $(docker ps -aq --filter 'name=^${ag}-[0-9]+(-arka-plan)?$'); do docker rm -f "$c" >/dev/null; done`,
    // Görüntüler etiket adıyla ve zorlamadan silinir: bütün yayın etiketleri aynı görüntüyü gösterebilir.
    `for g in $(docker images --format '{{.Repository}}:{{.Tag}}' 'altyapi-yayin' | grep -E '^altyapi-yayin:${ortam}-${kodAdi}-[0-9]+$'); do docker image rm "$g" >/dev/null 2>&1; done`,
  ];
  const sql: string[] = [];
  for (const kayit of kayitlar) {
    if (kayit.tur === "veritabani" || kayit.tur === "rol") {
      if (!guvenliAd.test(kayit.ad)) throw new Error(`Betiğe girmeyecek ad: ${kayit.ad}`);
      sql.push(
        kayit.tur === "veritabani"
          ? `DROP DATABASE IF EXISTS "${kayit.ad}" WITH (FORCE);`
          : `DROP ROLE IF EXISTS "${kayit.ad}";`,
      );
    }
  }
  // Veritabanı rolden önce silinir.
  sql.sort((a, b) => Number(a.startsWith("DROP ROLE")) - Number(b.startsWith("DROP ROLE")));
  satirlar.push(
    `printf '%s\\n' ${sql.map((s) => `'${s}'`).join(" ")} | docker exec -i ${veritabaniKutusu(ortam)} psql -U postgres -d postgres -q >/dev/null`,
  );
  for (const kayit of kayitlar) {
    if (kayit.tur === "ag") {
      if (!guvenliAd.test(kayit.ad)) throw new Error(`Betiğe girmeyecek ad: ${kayit.ad}`);
      satirlar.push(
        `docker network disconnect -f ${kayit.ad} ${veritabaniKutusu(ortam)} >/dev/null 2>&1`,
        `docker network rm ${kayit.ad} >/dev/null 2>&1`,
      );
    }
  }
  for (const kayit of kayitlar) {
    if (kayit.tur === "klasor" || kayit.tur === "dosya") {
      if (!guvenliYol.test(kayit.yol) || kayit.yol.includes("..")) {
        throw new Error(`Betiğe girmeyecek yol: ${kayit.yol}`);
      }
      satirlar.push(`sudo rm -rf ${kayit.yol}`);
    }
  }
  satirlar.push(
    `sudo rm -f ${onKapiKlasoru}/bakim-acik/${kodAdi}`,
    `echo "kaldirildi ${ortam}/${kodAdi}"`,
  );
  return `${satirlar.join("\n")}\n`;
};
