// Prova sunucusu (kart 0411, karar 0248): sitelerin açma anahtarlarını tutan, yedekleri her gece ikinci kopyadan
// (Cloudflare R2, yalnız okuyan anahtarla) açıp yedeğin alındığı anın özetiyle karşılaştıran ayrı sunucu. Ana
// sunucuya bağlanmaz; sonucu sahip panelinin ucuna gönderir (sahip-paneli/kapi/prova.ts).
//
// Sunucudaki yerleşim (/srv/altyapi/prova, hepsi kökün, 0700/0400):
//   ayar                  NODE_GORUNTUSU, SAHIP_ADRESI
//   anahtarlar/<ortam>/<kod adı>   sitenin age açma anahtarı (0400)
//   gizli/prova-anahtari  sahip panelinin prova anahtarı (0400)
//   siteler/<ortam>/<kod adı>.sh   sitenin prova betiği (provaSiteBetigi)
//   prova.sh, sonuc.mjs   çalıştırıcı ve sonucu karşılaştırıp gönderen paket
// Yedeğin ortak parçası (/srv/altyapi/yedek/ortak.sh, ayar, rclone ayarı) ana sunucununkiyle aynı dosyalardır; rclone
// ayarında yalnız ikinci depo vardır.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import type { Ortam } from "./gizli-bilgi.mts";
import { yedekAdiKalibi } from "./prova-sunucusu-sonucu.mts";
import { provaOlcumOneki as onek, provaSunucusuTanimi, sshKomutu } from "./sunucu.mts";
import { ayariOku, heredoc, provaGovdesi, yedekKlasoru, yedekKoku } from "./yedek.mts";

const kok = join(import.meta.dirname, "..");
export const provaKoku = "/srv/altyapi/prova";
export const provaKlasoru = join(kok, "sunucu", "prova");

const kodAdiGecerli = (kodAdi: string): boolean => /^[a-z0-9]+(-{1,2}[a-z0-9]+)*$/.test(kodAdi);

export const anahtarYolu = (ortam: Ortam, kodAdi: string): string =>
  `${provaKoku}/anahtarlar/${ortam}/${kodAdi}`;

// Bir sitenin prova betiği: ikinci kopyadaki en yeni yedeği bulur, açma anahtarını dosyadan okur ve provanın gövdesini
// canlısız çalıştırır (komutlar/yedek.mts, provaGovdesi). İlk satırlar: "ANAHTAR_YOK", "DEPO_OKUNAMADI", "YEDEK_YOK" ya
// da "YEDEK_DOSYASI <ad>".
export const provaSiteBetigi = (ortam: Ortam, kodAdi: string): string => {
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  const yol = anahtarYolu(ortam, kodAdi);
  return `set -euo pipefail
umask 077
DEPO_KAYNAGI=ikinci
. ${yedekKoku}/ortak.sh
[ -s "${yol}" ] || { echo "ANAHTAR_YOK"; exit 0; }
liste="$(rc ${ortam} lsf --files-only "$OKU/${ortam}/${kodAdi}")" || { echo "DEPO_OKUNAMADI"; exit 0; }
dosya="$(printf '%s\\n' "$liste" | grep -E '${yedekAdiKalibi}' | sort | tail -1 || true)"
[ -n "$dosya" ] || { echo "YEDEK_YOK"; exit 0; }
echo "YEDEK_DOSYASI $dosya"
${provaGovdesi(ortam, kodAdi, "$dosya", `anahtar="$(cat "${yol}")"\n[[ "$anahtar" =~ ^AGE-SECRET-KEY-1[0-9A-Z]{58}$ ]] || { echo "açma anahtarı geçersiz" >&2; exit 1; }`, false)}
`;
};

// --- Kurulum ---

export const provaDosyalari = ["prova.sh"] as const;
export const provaZamanlayicilari = ["altyapi-prova.service", "altyapi-prova.timer"] as const;

// Provası yapılan siteler: gece yedeği olan her site (sunucu/yedek/ayar.json; sahip panelinin yedeği de).
export const provaSiteleri = (): { ortam: Ortam; kodAdi: string }[] =>
  Object.entries(ayariOku().siteler).flatMap(([ortam, liste]) =>
    Object.keys(liste ?? {}).map((kodAdi) => ({ ortam: ortam as Ortam, kodAdi })),
  );

// Yalnız okuyan R2 anahtarı (.env, PROVA_DEPO_*): kova başına "Object Read only" (kart 0411).
export const provaDepoAnahtarlari = (): { erisim: string; gizli: string } => {
  const env = parseEnv(readFileSync(join(kok, ".env"), "utf8")) as Record<
    string,
    string | undefined
  >;
  const { PROVA_DEPO_ERISIM_ANAHTARI: erisim, PROVA_DEPO_GIZLI_ANAHTARI: gizli } = env;
  if (!erisim || !gizli) throw new Error(".env'de PROVA_DEPO_* değerleri yok (.env.example).");
  return { erisim, gizli };
};

export type ProvaKurulumu = {
  ortamlar: Ortam[];
  // ikinciDepoAyariMetni'nin yalnız okuyan anahtarla hâli.
  depoAyari: string;
  ikinciKova: string;
  ikinciHesap: string;
  rcloneGoruntusu: string;
  nodeGoruntusu: string;
  sahipAdresi: string;
  siteler: { ortam: Ortam; kodAdi: string }[];
  // komutlar/prova-sunucusu/sonuc.mts'in esbuild paketi.
  paket: string;
};

// Kurulumun bütünü kök kabuğunda, ssh'ın girdisinden; değerler komut satırına çıkmaz. Listede olmayan sitenin
// betiği silinir; anahtarlar bu betikle gitmez (anahtarGondermeBetigi).
export const provaKurmaBetigi = (k: ProvaKurulumu): string => {
  if (!/^[0-9a-f]{32}$/.test(k.ikinciHesap))
    throw new Error("İkinci deponun hesap kimliği geçersiz.");
  if (!/^https:\/\/[a-z0-9.-]+$/.test(k.sahipAdresi))
    throw new Error("Sahip panelinin adresi geçersiz.");
  for (const g of [k.rcloneGoruntusu, k.nodeGoruntusu])
    if (!/^[a-z0-9./_-]+:[a-z0-9._-]+$/.test(g)) throw new Error(`Görüntü adı geçersiz: ${g}`);
  const icerikler = [
    k.depoAyari,
    k.paket,
    ...k.siteler.map((s) => provaSiteBetigi(s.ortam, s.kodAdi)),
  ];
  if (icerikler.some((i) => i.split("\n").includes("KOK_SONU")))
    throw new Error("Kurulum ayrılmış satır içeriyor.");
  return `set -eu
sudo bash -s <<'KOK_SONU'
set -euo pipefail
umask 077
command -v age >/dev/null || { apt-get update -qq >/dev/null; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq age >/dev/null; }
install -d -m 0755 -o root -g root /srv/altyapi
install -d -m 0700 -o root -g root ${yedekKoku} ${yedekKoku}/gecici /srv/altyapi/gizli ${provaKoku} ${provaKoku}/anahtarlar ${provaKoku}/gizli ${provaKoku}/siteler ${provaKoku}/gecici
# Süren gece provasını bekler: betikler değişirken prova çalışmaz (prova.sh'ın kilidi).
exec 9>${provaKoku}/kilit
flock -w 3600 9
${k.ortamlar.map((o) => `install -d -m 0700 -o root -g root /srv/altyapi/gizli/${o} /srv/altyapi/gizli/${o}/altyapi--yedek-deposu ${provaKoku}/anahtarlar/${o} ${provaKoku}/siteler/${o}\n${heredoc(`/srv/altyapi/gizli/${o}/altyapi--yedek-deposu/rclone.conf`, k.depoAyari, "0400")}`).join("\n")}
${heredoc(`${yedekKoku}/ayar`, `KOVA=\nIKINCI_KOVA=${k.ikinciKova}\nIKINCI_HESAP=${k.ikinciHesap}\nRCLONE_GORUNTUSU=${k.rcloneGoruntusu}\n`, "0400")}
${heredoc(`${yedekKoku}/ortak.sh`, readFileSync(join(yedekKlasoru, "ortak.sh"), "utf8"), "0400")}
${heredoc(`${provaKoku}/ayar`, `NODE_GORUNTUSU=${k.nodeGoruntusu}\nSAHIP_ADRESI=${k.sahipAdresi}\n`, "0400")}
${heredoc(`${provaKoku}/prova.sh`, readFileSync(join(provaKlasoru, "prova.sh"), "utf8"), "0700")}
${heredoc(`${provaKoku}/sonuc.mjs`, k.paket, "0400", "PROVA_PAKET_SONU")}
find ${provaKoku}/siteler -mindepth 2 -maxdepth 2 -type f -delete
${k.siteler.map((s) => heredoc(`${provaKoku}/siteler/${s.ortam}/${s.kodAdi}.sh`, provaSiteBetigi(s.ortam, s.kodAdi), "0400", "PROVA_SITE_SONU")).join("\n")}
${provaZamanlayicilari.map((ad) => heredoc(`/etc/systemd/system/${ad}`, readFileSync(join(provaKlasoru, ad), "utf8"), "0644")).join("\n")}
systemctl daemon-reload
systemctl enable --now altyapi-prova.timer >/dev/null 2>&1
docker pull -q ${k.rcloneGoruntusu} >/dev/null
docker pull -q ${k.nodeGoruntusu} >/dev/null
echo prova=kuruldu
KOK_SONU
`;
};

// Bir sitenin açma anahtarını prova sunucusuna yazar. Anahtar betiğin içinde ssh'ın girdisinden gider, komut satırına ve
// günlüğe çıkmaz; yalnız kök okur.
export const anahtarGondermeBetigi = (ortam: Ortam, kodAdi: string, anahtar: string): string => {
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  if (!/^AGE-SECRET-KEY-1[0-9A-Z]{58}$/.test(anahtar)) throw new Error("Açma anahtarı geçersiz.");
  return `set -eu
sudo bash -s <<'KOK_SONU'
set -euo pipefail
umask 077
install -d -m 0700 -o root -g root ${provaKoku}/anahtarlar/${ortam}
${heredoc(anahtarYolu(ortam, kodAdi), anahtar, "0400")}
echo anahtar=yazildi
KOK_SONU
`;
};

// Sahip panelinin prova anahtarı (sahip-paneli/prova/sonuc.ts'teki provaAnahtari): 64 haneli onaltılık değer.
export const provaAnahtariGondermeBetigi = (anahtar: string): string => {
  if (!/^[0-9a-f]{64}$/.test(anahtar)) throw new Error("Prova anahtarı geçersiz.");
  return `set -eu
sudo bash -s <<'KOK_SONU'
set -euo pipefail
umask 077
install -d -m 0700 -o root -g root ${provaKoku}/gizli
${heredoc(`${provaKoku}/gizli/prova-anahtari`, anahtar, "0400")}
echo prova-anahtari=yazildi
KOK_SONU
`;
};

// Sahip panelinin prova anahtarını ana sunucuda türetir (sahip-paneli/prova/sonuc.ts'teki provaAnahtari ile aynı
// hesap): "PROVA_ANAHTARI <değer>" yazar. Komut değeri ekrana basmaz, yalnız prova sunucusuna götürür.
export const provaAnahtariOkumaBetigi = (anaAnahtarYolu: string): string => {
  if (!/^[a-z0-9/_.-]+$/.test(anaAnahtarYolu)) throw new Error("Ana anahtarın yolu geçersiz.");
  return `set -eu
sudo sh -s <<'PROVA_ANAHTARI_SONU'
set -eu
[ -s ${anaAnahtarYolu} ] || { echo "HATA sahip panelinin ana anahtarı yok" >&2; exit 1; }
k=$(cat ${anaAnahtarYolu})
d=$(printf '%s' 'prova-sunucusu' | openssl dgst -sha256 -mac HMAC -macopt "hexkey:$k" -r | cut -d' ' -f1)
printf 'PROVA_ANAHTARI %s\\n' "$d"
PROVA_ANAHTARI_SONU
`;
};

// --- Denetim (sunucu-denetle.mts) ---

export { provaOlcumOneki } from "./sunucu.mts";

// Prova sunucusunun denetimi yarıda kalırsa (Hetzner'de yok, ulaşılamıyor) yazılan satır: yayınları durdurmayan bir
// ölçümdür, denetim sonuna kadar çalışır. Ana sunucunun hatası için null (denetim düşer).
export const provaDenetimHatasiSatiri = (sunucuAdi: string, hata: unknown): string | null =>
  sunucuAdi === provaSunucusuTanimi.ad
    ? `HATA   ${onek}: denetim tamamlanamadı: ${String((hata as Error)?.message ?? hata).split("\n")[0]}`
    : null;

const dosyaOzeti = (yol: string): string =>
  createHash("sha256").update(readFileSync(yol)).digest("hex");
const metinOzeti = (metin: string): string => createHash("sha256").update(metin).digest("hex");

// Prova sunucusunun ölçüm komutu: zamanlayıcı, kurulu dosyaların özetleri (çalıştırıcı, ortak parça, birimler, sitelerin
// betikleri), anahtar ve gizli klasörlerinin izinleri, son çalışmanın sonucu (prova.sh'ın durum dosyası).
export const provaOzetKomutu = `set -u
echo "zamanlayici $(systemctl is-enabled altyapi-prova.timer 2>/dev/null) $(systemctl is-active altyapi-prova.timer 2>/dev/null)"
sudo sha256sum ${provaKoku}/prova.sh ${yedekKoku}/ortak.sh ${provaZamanlayicilari.map((ad) => `/etc/systemd/system/${ad}`).join(" ")} 2>/dev/null | sed 's/^/ozet /'
sudo find ${provaKoku}/siteler -mindepth 2 -maxdepth 2 -type f -name '*.sh' -exec sha256sum {} + 2>/dev/null | sed 's/^/ozet /'
sudo find ${provaKoku}/anahtarlar ${provaKoku}/gizli /srv/altyapi/gizli -printf 'izin %y %m %U %s %p\\n' 2>/dev/null
echo "son $(sudo cat ${provaKoku}/son-calisma 2>/dev/null)"
echo "simdi $(date -u +%s)"
`;

export const provaEnEskiSaniye = 26 * 3600;

export type ProvaBeklenen = {
  // Yol → özet: kurulumun yazdığı dosyalar.
  dosyalar: Map<string, string>;
  siteler: { ortam: Ortam; kodAdi: string }[];
};

// Projeden beklenen: çalıştırıcı, ortak parça, birimler ve listedeki her sitenin betiği.
export const provaBeklenen = (siteler: { ortam: Ortam; kodAdi: string }[]): ProvaBeklenen => ({
  siteler,
  dosyalar: new Map([
    [`${provaKoku}/prova.sh`, dosyaOzeti(join(provaKlasoru, "prova.sh"))],
    [`${yedekKoku}/ortak.sh`, dosyaOzeti(join(yedekKlasoru, "ortak.sh"))],
    ...provaZamanlayicilari.map(
      (ad) => [`/etc/systemd/system/${ad}`, dosyaOzeti(join(provaKlasoru, ad))] as const,
    ),
    ...siteler.map(
      (s) =>
        [
          `${provaKoku}/siteler/${s.ortam}/${s.kodAdi}.sh`,
          metinOzeti(provaSiteBetigi(s.ortam, s.kodAdi)),
        ] as const,
    ),
  ]),
});

// Prova sunucusunun denetim kuralı (saf işlev):
// - zamanlayıcı açık; kurulu her dosya projedekiyle aynı, listede olmayan site betiği yok;
// - listedeki her sitenin açma anahtarı ve prova anahtarı var, listede olmayan sitenin anahtarı yok; klasörler ve
//   dosyalar yalnız köke açık (0700, 0400);
// - son çalışma 26 saatten yeni, provası başarısız ya da sonucu gönderilemeyen site yok, en az bir site provadan geçti.
export const provaDenetimHatalari = (cikti: string, beklenen: ProvaBeklenen): string[] => {
  const hatalar: string[] = [];
  const satirlar = cikti.split("\n").map((s) => s.trim());
  const deger = (onek: string) =>
    satirlar.find((s) => s.startsWith(`${onek} `))?.slice(onek.length + 1);
  if (deger("zamanlayici") !== "enabled active") hatalar.push("prova zamanlayıcısı açık değil");
  const ozetler = new Map(
    satirlar
      .filter((s) => s.startsWith("ozet "))
      .map((s) => {
        const [, ozet = "", ...yol] = s.split(/\s+/);
        return [yol.join(" "), ozet] as const;
      }),
  );
  for (const [yol, ozet] of beklenen.dosyalar) {
    if (ozetler.get(yol) !== ozet) hatalar.push(`${yol} projedekiyle aynı değil`);
  }
  for (const yol of ozetler.keys()) {
    if (yol.startsWith(`${provaKoku}/siteler/`) && !beklenen.dosyalar.has(yol))
      hatalar.push(`${yol} listede olmayan sitenin betiği`);
  }
  const izinler = satirlar.filter((s) => s.startsWith("izin "));
  if (izinler.length === 0) hatalar.push("anahtar klasörleri okunamadı");
  const anahtarlar = new Set<string>();
  for (const satir of izinler) {
    const [, tur, mod, sahip, boyut, ...parca] = satir.split(" ");
    const yol = parca.join(" ");
    const beklenenMod = tur === "d" ? "700" : "400";
    if (sahip !== "0" || mod !== beklenenMod || (tur !== "d" && tur !== "f"))
      hatalar.push(`${yol}: ${tur} ${mod} ${sahip}, beklenen kök ve ${beklenenMod}`);
    if (tur === "f" && Number(boyut) > 0 && yol.startsWith(`${provaKoku}/anahtarlar/`))
      anahtarlar.add(yol.slice(`${provaKoku}/anahtarlar/`.length));
    if (tur === "f" && Number(boyut) > 0 && yol === `${provaKoku}/gizli/prova-anahtari`)
      anahtarlar.add("prova-anahtari");
  }
  if (izinler.length > 0) {
    const istenen = beklenen.siteler.map((s) => `${s.ortam}/${s.kodAdi}`);
    for (const site of istenen)
      if (!anahtarlar.has(site)) hatalar.push(`${site}: açma anahtarı yok`);
    for (const site of anahtarlar)
      if (site !== "prova-anahtari" && !istenen.includes(site))
        hatalar.push(`${site}: listede olmayan sitenin açma anahtarı duruyor`);
    if (!anahtarlar.has("prova-anahtari")) hatalar.push("prova anahtarı yok");
  }
  const [an, basarili, basarisiz, gonderilemedi] = (deger("son") ?? "").split(" ").map(Number);
  const simdi = Number(deger("simdi"));
  if (an === undefined || !Number.isFinite(an) || an === 0) hatalar.push("prova hiç çalışmamış");
  else {
    const yas = simdi - an;
    if (!(yas < provaEnEskiSaniye)) hatalar.push(`son prova ${Math.round(yas / 3600)} saat önce`);
    if (basarisiz !== 0) hatalar.push(`son çalışmada ${basarisiz} sitenin provası başarısız`);
    if (gonderilemedi !== 0)
      hatalar.push(`son çalışmada ${gonderilemedi} sitenin sonucu gönderilemedi`);
    if (!(Number(basarili) > 0)) hatalar.push("son çalışmada provadan geçen site yok");
  }
  return hatalar;
};

export const provaSunucusunuOlc = (
  ipv4: string,
  olcum: (tamam: boolean, metin: string, ayrinti?: string) => void,
  komut = (adres: string, betik: string) => sshKomutu(adres, betik),
  siteler = provaSiteleri(),
): void => {
  const sonuc = komut(ipv4, provaOzetKomutu);
  const hatalar =
    sonuc.status === 0
      ? provaDenetimHatalari(sonuc.stdout, provaBeklenen(siteler))
      : ["sunucuda ölçülemedi"];
  olcum(
    hatalar.length === 0,
    "prova zamanlayıcısı çalışıyor, kurulu dosyalar projedekiyle aynı, her sitenin anahtarı var ve yalnız köke açık, son gece bütün provalar başarılı ve sonuçları gönderildi",
    hatalar.join("; "),
  );
};
