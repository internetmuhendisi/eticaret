// Sunucudaki veritabanı (kart 0039, karar 0034). Komutlar (sunucu-veritabani-ac.mts,
// sunucu-veritabani-denemesi.mts, sunucu-gizli.mts, sunucu-denetle.mts) ve ileride yayın komutu
// (kart 0021) bu dosyayı kullanır.
//
// - Her ortamın kendi PostgreSQL kutusu vardır: veritabani-<ortam>. Görüntüsü ve bağlantı
//   kuralları yerel ortamla aynıdır (sunucu/compose.yaml, sunucu/veritabani/pg_hba.conf).
// - Kutu kök olmayan postgres kullanıcısıyla, salt okunur dosya sistemiyle ve yetkisiz çalışır.
//   Portu dışarıya açılmaz. Verisi /srv/altyapi/veritabani/<ortam>/veri klasöründedir.
// - Her site kendi ağındadır (site-<ortam>-<kod adı>). Veritabanı kutusu her sitenin ağına
//   "veritabani" adıyla bağlanır; bağlantılar elle değil bu tanımla yapılır.
// - Yönetici şifresi sunucuda üretilir ve gizli bilgi klasöründe durur. Sitelerin şifreleri
//   sitenin kendi gizli bilgi dosyasından okunur; değerler sunucudan çıkmaz, hiçbir komut
//   satırında görünmez.
// - Değişiklikleri çekirdeğin görüntüsündeki parça uygular (cekirdek/veritabani/sunucuda-guncelle.ts),
//   sitenin kutu kullanıcısıyla, sitenin ağında ve sitenin gizli bilgi dosyasıyla.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gizliBilgiler } from "../cekirdek/kayitlar/gizli-bilgiler.ts";
import { siteVeritabaniAdi } from "../cekirdek/veritabani/baglanti.ts";
import { tanimsizAglar } from "../sahip-paneli/bekci/sunucu-kurallari.ts";
import { goruntuAdi, goruntuyuDenetle, kayitEtiketi } from "./cekirdek-goruntusu-denetle.mts";
import { izBicimi } from "./cekirdek-izi.mts";
import {
  denemeSiteNumarasi,
  gizliKlasor,
  gizliKok,
  ikinciDenemeSiteNumarasi,
  kutuKullanicisi,
  type Ortam,
  sablonParcalari,
  uretmeBetigi,
  veritabaniKutusu,
  yoneticiGizliBilgisi,
} from "./gizli-bilgi.mts";
import { kaliciKutu } from "./kutu-kurali.mts";
import { kodAdiGecerli } from "./on-kapi.mts";
import { sahipAgi, sahipOrtami } from "./sahip-paneli-adlari.mts";
import { guvenliOturum } from "./site-ust-bilgi.mts";
import { veritabaniAcmaBetigi } from "./site-veritabani.mts";
import {
  girisAnahtari,
  kok,
  sshKomutu,
  sshSecenekleri,
  sunucuTanimi,
  sunucuyaBaglanabilir,
} from "./sunucu.mts";

// Veritabanı açılmış ortamlar. Canlı ortam alan adı bağlanınca eklenir (kullanıcı kararı).
export const veritabaniOrtamlari = ["deneme"] as const satisfies readonly Ortam[];

// --- Adlar ve yerleşim ---

// PostgreSQL görüntüsü yerel ortamla aynıdır; sürüm yalnız sunucu/compose.yaml'da yazar.
export const postgresGoruntusu = ((): string => {
  const eslesme = readFileSync(join(kok, "sunucu", "compose.yaml"), "utf8").match(
    /^\s+image:\s*(postgres:\S+)\s*$/m,
  );
  if (!eslesme?.[1]) throw new Error("sunucu/compose.yaml'da PostgreSQL görüntüsü bulunamadı.");
  return eslesme[1];
})();
// Görüntüdeki postgres kullanıcısının numarası (ölçüldü: id postgres); yönetici şifresinin
// sahibi de odur.
export const postgresKullanicisi = yoneticiGizliBilgisi.sahip;

// Tanımı gizli bilgi kurulumundadır (kurulu iki aşamalı girişi sayar, kart 0054); burada yeniden dışa aktarılır.
export { veritabaniKutusu };
export const veritabaniKlasoru = (ortam: Ortam): string => `/srv/altyapi/veritabani/${ortam}`;
export const siteAgi = (ortam: Ortam, kodAdi: string): string => {
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  return `site-${ortam}-${kodAdi}`;
};

// Yönetici şifresinin yeri gizli bilgi kurallarındadır (gizli-bilgi.mts, yoneticiGizliBilgisi).
export const yoneticiKlasoruAdi = yoneticiGizliBilgisi.klasor;
export const yoneticiDosyasiAdi = yoneticiGizliBilgisi.dosya;
export const yoneticiDosyasi = (ortam: Ortam): string =>
  `${gizliKok}/${ortam}/${yoneticiKlasoruAdi}/${yoneticiDosyasiAdi}`;

const pgHba = (): string => readFileSync(join(kok, "sunucu", "veritabani", "pg_hba.conf"), "utf8");

// --- Kutu tanımı ---

// Kutunun bağlı olması gereken ağlar: sitelerin ağları ve (kart 0398) sahip panelinin ortamında onun ağı.
export const veritabaniAglari = (ortam: Ortam, siteler: string[]): string[] => [
  ...[...new Set(siteler)].sort().map((kodAdi) => siteAgi(ortam, kodAdi)),
  ...(ortam === sahipOrtami ? [sahipAgi] : []),
];

// Kutunun ağlar dışındaki tanımının özeti, kutunun etiketinde durur (kart 0355). Compose tanımı değişince kutuyu baştan
// kurar ve bütün siteler birkaç saniye veritabanına bağlanamaz; yalnız ağ değiştiyse (yeni ya da kalkan site) kutu
// yeniden kurulmaz, ağ canlı bağlanır ya da ayrılır (kurmaBetigi). Etiket tutmazsa (görüntü, ayar değişti) yeniden kurulur.
export const tanimEtiketi = "altyapi.veritabani-tanimi";

const agsizTanim = (ortam: Ortam, aglar: string[]) => {
  const klasor = veritabaniKlasoru(ortam);
  return {
    name: `altyapi-veritabani-${ortam}`,
    services: {
      veritabani: {
        image: postgresGoruntusu,
        container_name: veritabaniKutusu(ortam),
        ...kaliciKutu,
        user: `${postgresKullanicisi}:${postgresKullanicisi}`,
        command: ["postgres", "-c", "hba_file=/etc/postgresql/pg_hba.conf"],
        environment: { POSTGRES_PASSWORD_FILE: `/run/secrets/${yoneticiDosyasiAdi}` },
        secrets: [{ source: "yonetici", target: yoneticiDosyasiAdi }],
        cap_drop: ["ALL"],
        cap_add: [] as string[],
        security_opt: ["no-new-privileges:true"],
        read_only: true,
        tmpfs: ["/var/run/postgresql", "/tmp"],
        volumes: [`${klasor}/veri:/var/lib/postgresql`, `${klasor}/ayar:/etc/postgresql:ro`],
        healthcheck: {
          test: ["CMD", "pg_isready", "-U", "postgres"],
          interval: "10s",
          timeout: "5s",
          retries: 5,
          start_period: "60s",
          start_interval: "1s",
        },
        // Site yoksa Docker'ın kendi ağı kullanılır; site varsa yalnız sitelerin ağları.
        ...(aglar.length > 0
          ? { networks: Object.fromEntries(aglar.map((ag) => [ag, { aliases: ["veritabani"] }])) }
          : {}),
      },
    },
    secrets: { yonetici: { file: yoneticiDosyasi(ortam) } },
    ...(aglar.length > 0
      ? { networks: Object.fromEntries(aglar.map((ag) => [ag, { name: ag }])) }
      : {}),
  };
};

export const tanimOzeti = (ortam: Ortam): string =>
  createHash("sha256")
    .update(JSON.stringify(agsizTanim(ortam, [])))
    .digest("hex");

export const veritabaniTanimi = (ortam: Ortam, siteler: string[]) => {
  const tanim = agsizTanim(ortam, veritabaniAglari(ortam, siteler));
  return {
    ...tanim,
    services: {
      veritabani: { ...tanim.services.veritabani, labels: { [tanimEtiketi]: tanimOzeti(ortam) } },
    },
  };
};

// --- Sunucuda çalışan betikler (değer taşımaz) ---

const kabukKodAdi = (kodAdi: string): string => {
  if (!kodAdiGecerli(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
  return kodAdi;
};

// Ortamdaki sitelerin listesi: gizli bilgi klasörü olan siteler. Çıktı her satırda bir kod adı.
// Klasör yoksa liste boştur; okunamazsa komut hata verir (boş liste veritabanını bütün
// sitelerin ağlarından koparırdı).
export const siteListesiKomutu = (ortam: Ortam): string =>
  `sudo sh -c 'if [ -d ${gizliKok}/${ortam} ]; then find ${gizliKok}/${ortam} -mindepth 1 -maxdepth 1 -type d -printf "%f\\\\n"; fi'`;

export const siteListesiniOku = (ipv4: string, ortam: Ortam): string[] => {
  const sonuc = sshKomutu(ipv4, siteListesiKomutu(ortam));
  if (sonuc.status !== 0) throw new Error(`Site listesi okunamadı: ${sonuc.stderr.trim()}`);
  return sonuc.stdout
    .split("\n")
    .map((satir) => satir.trim())
    .filter((ad) => ad && ad !== yoneticiKlasoruAdi && !ad.startsWith("."))
    .filter(kodAdiGecerli);
};

// Kutuyu tanıma göre açar (kart 0355). Kutu varsa ve ağlar dışındaki tanımı aynıysa (etiket) yeniden kurulmaz: Compose
// yalnız eksik ağları kurar (--no-recreate), ağlar canlı kutuya bağlanır ve tanımda olmayan ağdan ayrılır; siteler
// kesinti görmez. Hiç ağ yoksa (site ve sahip paneli yok) ağlara dokunulmaz, kutu Compose'un kendi ağında kalır.
// Kutu yoksa ya da etiketi tutmuyorsa Compose kutuyu baştan kurar; kutu varsa bu
// bütün sitelerin birkaç saniye bağlanamaması demektir, betik bunu "yeniden kuruldu" satırıyla söyler.
export const kutuyuAcmaBetigi = (ortam: Ortam, siteler: string[], compose: string): string => {
  const kutu = veritabaniKutusu(ortam);
  const aglar = veritabaniAglari(ortam, siteler);
  for (const ag of aglar) if (!/^[a-z0-9-]+$/.test(ag)) throw new Error(`Geçersiz ağ adı: ${ag}`);
  const acma = (secenek: string) =>
    `docker compose -f "${compose}" up -d ${secenek}--wait --remove-orphans --quiet-pull </dev/null >/dev/null 2>"$h" || { echo "HATA veritabanı kutusu açılamadı:" >&2; tail -5 "$h" >&2; docker logs --tail 5 ${kutu} >&2 || true; exit 1; }`;
  return `h=$(mktemp)
trap 'rm -f "$h"' EXIT
var=$(docker ps -aq --filter 'name=^${kutu}$')
etiket=""
[ -z "$var" ] || etiket=$(docker inspect -f '{{index .Config.Labels "${tanimEtiketi}"}}' ${kutu})
if [ -n "$var" ] && [ "$etiket" = "${tanimOzeti(ortam)}" ]; then
  ${acma("--no-recreate ")}${
    aglar.length === 0
      ? ""
      : `
  bagli=" $(docker inspect -f '{{range $ag, $_ := .NetworkSettings.Networks}}{{$ag}} {{end}}' ${kutu}) "
  for ag in ${aglar.join(" ")}; do
    case "$bagli" in *" $ag "*) ;; *) docker network connect --alias veritabani "$ag" ${kutu}; echo "bağlandı    ${kutu} $ag" ;; esac
  done
  for ag in $bagli; do
    case " ${aglar.join(" ")} " in *" $ag "*) ;; *) docker network disconnect "$ag" ${kutu}; echo "ayrıldı     ${kutu} $ag" ;; esac
  done`
  }
else
  ${acma("")}
  [ -z "$var" ] || echo "yeniden kuruldu ${kutu}: ağlar dışındaki tanımı değişti, siteler birkaç saniye veritabanına bağlanamadı"
fi
`;
};

// Veritabanı kutusunu kurar ya da tanıma göre günceller; yönetici şifresi yoksa üretir.
// Yalnız ağ değişirse kutu yeniden kurulmaz (kutuyuAcmaBetigi, kart 0355).
export const kurmaBetigi = (ortam: Ortam, siteler: string[]): string => {
  const klasor = veritabaniKlasoru(ortam);
  const yonetici = yoneticiDosyasi(ortam);
  const yoneticiKlasoru = `${gizliKok}/${ortam}/${yoneticiKlasoruAdi}`;
  const u = postgresKullanicisi;
  const dosyalar = {
    "compose.json": `${JSON.stringify(veritabaniTanimi(ortam, siteler), null, 2)}\n`,
    "ayar/pg_hba.conf": pgHba(),
  };
  const yazma = Object.entries(dosyalar).map(([yol, icerik]) => {
    if (icerik.includes("VERITABANI_DOSYA_SONU"))
      throw new Error(`${yol} ayrılmış satır içeriyor.`);
    return `sudo tee "$k/${yol}.yeni" >/dev/null <<'VERITABANI_DOSYA_SONU'\n${icerik}VERITABANI_DOSYA_SONU\nsudo chmod 0644 "$k/${yol}.yeni"\nsudo mv -f "$k/${yol}.yeni" "$k/${yol}"`;
  });
  return `set -eu
k=${klasor}
sudo install -d -m 0755 -o root -g root /srv/altyapi /srv/altyapi/veritabani "$k" "$k/ayar"
sudo install -d -m 0700 -o ${u} -g ${u} "$k/veri"
sudo install -d -m 0700 -o root -g root ${gizliKok} ${gizliKok}/${ortam} ${yoneticiKlasoru}
# Yönetici şifresi yalnız yoksa üretilir; değer kök kabuğunda kalır, ekrana basılmaz.
if ! sudo test -s ${yonetici}; then
  sudo sh -c 'umask 077 && openssl rand -hex 32 > ${yonetici}.yeni && chown ${u}:${u} ${yonetici}.yeni && chmod 0400 ${yonetici}.yeni && mv -f ${yonetici}.yeni ${yonetici}'
  echo "üretildi    yönetici şifresi (${ortam})"
fi
sudo chown ${u}:${u} ${yonetici}
sudo chmod 0400 ${yonetici}
${yazma.join("\n")}
${kutuyuAcmaBetigi(ortam, siteler, "$k/compose.json")}# Tanım değişmediyse kutu yeniden kurulmaz: yeni bağlantı kuralı dosyası ancak yeniden okutulunca
# geçerli olur (kart 0068). Okunamayan dosyada PostgreSQL eski kuralları tutar, hata kayda düşer.
docker exec ${veritabaniKutusu(ortam)} psql -U postgres -d postgres -Atqc 'SELECT pg_reload_conf()' </dev/null >/dev/null
echo veritabani=hazir
`;
};

// Sitenin veritabanını ve kullanıcısını açar ya da şifresini sitenin gizli bilgi dosyasındaki
// değere eşitler. Şifre kök kabuğunun değişkeninde kalır; psql'e girdiden gider.
export const siteAcmaBetigi = (ortam: Ortam, kodAdi: string): string =>
  veritabaniAcmaKomutBetigi({
    ortam,
    baslik: `${ortam}/${kodAdi}`,
    ad: siteVeritabaniAdi(kabukKodAdi(kodAdi)),
    dosya: `${gizliKlasor(ortam, kodAdi)}/${gizliBilgiler.VERITABANI_ADRESI.dosya}`,
    parcalar: sablonParcalari("VERITABANI_ADRESI", kodAdi),
  });

// Bir veritabanını ve kullanıcısını gizli bilgi dosyasındaki adresle açar. Sitenin ve sahip panelinin (kart 0398)
// ortak betiği: başlık iletilerde görünür, ad veritabanının ve kullanıcının adıdır, parçalar adresin şifre dışındaki
// ön ve son kısmıdır.
export const veritabaniAcmaKomutBetigi = ({
  ortam,
  baslik,
  ad,
  dosya,
  parcalar: [on, son],
}: {
  ortam: Ortam;
  baslik: string;
  ad: string;
  dosya: string;
  parcalar: readonly [string, string];
}): string => {
  for (const [deger, kalip] of [
    [baslik, /^[a-z0-9/-]+$/],
    [ad, /^[a-z0-9_]+$/],
    [dosya, /^[a-z0-9/_-]+$/],
    [on, /^[A-Za-z0-9:/@._-]*$/],
    [son, /^[A-Za-z0-9:/@._-]*$/],
  ] as const) {
    if (!kalip.test(deger)) throw new Error(`Veritabanı açma betiğinde izinsiz değer: ${deger}`);
  }
  const sql = veritabaniAcmaBetigi();
  if (sql.includes("VERITABANI_SQL_SONU")) throw new Error("SQL betiği ayrılmış satır içeriyor.");
  return `set -eu
sudo bash -s <<'KOK_SONU'
set -eu
f=${dosya}
[ -s "$f" ] || { echo "HATA ${baslik} gizli bilgisi yok. Önce: pnpm sunucu-gizli" >&2; exit 1; }
d=$(cat "$f")
# Değer şablona uymalı: ${on}<64 hane>${son}
case "$d" in '${on}'*'${son}') ;; *) echo "HATA ${baslik} gizli bilgisi beklenen biçimde değil" >&2; exit 1 ;; esac
s=\${d#'${on}'}; s=\${s%'${son}'}
# Değerin bütünü 64 küçük onaltılık hane olmalı (satır sonu da kabul edilmez): psql'e giden
# satıra başka bir şey karışamaz.
[[ "$s" =~ ^[0-9a-f]{64}$ ]] || { echo "HATA ${baslik} şifresi beklenen biçimde değil" >&2; exit 1; }
# psql'in hata çıktısından yalnız ERROR: iletisi gösterilir; komutun metnini ve bağlamını taşıyan
# satırlar (LINE, imleç) hiç gösterilmez. Süzme bash'in kendi komutlarıyla yapılır, değer hiçbir
# sürecin komut satırına çıkmaz.
e=$(mktemp)
trap 'rm -f "$e"' EXIT
if ! { printf '\\\\set sifre %s\\n' "'$s'"; cat <<'VERITABANI_SQL_SONU'
${sql}
VERITABANI_SQL_SONU
} | docker exec -i ${guvenliOturum} ${veritabaniKutusu(ortam)} psql -U postgres -d postgres -q -v ad=${ad} -f - >/dev/null 2>"$e"; then
  echo "HATA ${ortam}/${ad} veritabanı açılamadı:" >&2
  while IFS= read -r l; do
    case "$l" in *"$s"*) continue ;; *ERROR:*) printf '%s\\n' "ERROR:\${l#*ERROR:}" >&2 ;; esac
  done < "$e"
  exit 1
fi
echo "açıldı      ${ortam}/${ad}"
KOK_SONU
`;
};

// Sitenin veritabanına değişiklikleri uygulayan geçici kutu. Çıktı: "guncellendi <ad> yeni=N toplam=M".
export const guncellemeBetigi = (
  ortam: Ortam,
  kodAdi: string,
  siteNumarasi: number,
  etiket: string,
): string => {
  const kullanici = kutuKullanicisi(ortam, siteNumarasi);
  const dosya = `${gizliKlasor(ortam, kabukKodAdi(kodAdi))}/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  const ic = `/run/secrets/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  return `set -eu
docker run --rm --network ${siteAgi(ortam, kodAdi)} --user ${kullanici}:${kullanici} --read-only --cap-drop ALL --security-opt no-new-privileges:true -v ${dosya}:${ic}:ro -e VERITABANI_ADRESI_DOSYASI=${ic} ${etiket} node veritabani/guncelle.mjs ${kodAdi}
`;
};

// --- Görüntünün sunucuya aktarılması ---

const goruntuKimligi = (cikti: string): string => cikti.trim().split("\n")[0]?.trim() ?? "";

// Çekirdeğin görüntüsü bilgisayarda denetlenir ve sunucuda aynı görüntü yoksa aktarılır.
// Ayrı bir görüntü deposu kullanılmaz (karar 0034). Dönen kimlik, görüntünün Docker kimliğidir.
export const surumEtiketi = (surum: string): string => `${goruntuAdi}:${surum}`;

// Sunucu veritabanı denemesinin siteleri (kart 0366): sürüm bilgisayardaki çekirdeğin sürümüdür, Örnek Mağaza'nın
// kimliğindeki sürüm değil. Karar 0205'ten beri siteler farklı çekirdeklerde kalabilir; görüntü bilgisayardaki
// çekirdekten üretilir, etiketi de onun sürümünü taşımalıdır (görüntü denetimi başka sürümü durdurur). Görüntü
// sunucuya denemenin kendi etiketiyle gider: sürümün etiketi (altyapi-cekirdek:<sürüm>) sunucuda yayındaki görüntüyü
// gösterir, bilgisayardaki aynı adlı görüntü onu kaydırırdı (kart 0058). Üç site aynı sürüm ve etiketi taşır. Geçici
// sitelerin numarası kayda yazılmaz, gerçek sitelere verilmeyen ayrılmış numaralardır; ikincisi yalnız Örnek Mağaza
// kullanılamayınca açılır.
export const denemeninSiteleri = (
  cekirdekSurumu: string,
  ornek: { kodAdi: string; numara: number },
) => {
  const surumunEtiketi = surumEtiketi(cekirdekSurumu);
  const etiket = `${surumunEtiketi}-vt-deneme`;
  const site = (kodAdi: string, numara: number) => ({
    kodAdi,
    numara,
    surum: cekirdekSurumu,
    etiket,
  });
  return {
    surum: cekirdekSurumu,
    surumunEtiketi,
    etiket,
    ornek: site(ornek.kodAdi, ornek.numara),
    gecici: site("vt-deneme", denemeSiteNumarasi),
    yedek: site("vt-deneme-2", ikinciDenemeSiteNumarasi),
  };
};
// Komutun ya da denemenin kendi etiketi (kart 0355): bilgisayardaki sürüm görüntüsü bu adla da etiketlenir, sunucuya bu
// adla gider, iş bitince sunucudan kaldırılır (kendiEtiketiniKaldir). Sunucudaki altyapi-cekirdek:<sürüm> etiketi yayındaki
// görüntüyü gösterir; bilgisayardaki aynı adlı başka bir görüntü onu kaydırırdı.
export const kendiEtiketi = (surum: string, ek: string): string => {
  if (!/^[a-z0-9-]+$/.test(ek)) throw new Error(`Geçersiz etiket eki: ${ek}`);
  const etiket = `${surumEtiketi(surum)}-${ek}`;
  const sonuc = spawnSync("docker", ["image", "tag", surumEtiketi(surum), etiket], {
    encoding: "utf8",
  });
  if (sonuc.status !== 0) {
    throw new Error(`${surumEtiketi(surum)} bu bilgisayarda yok. Önce: pnpm cekirdek-goruntusu`);
  }
  return etiket;
};
export const kendiEtiketiniKaldir = (ipv4: string, etiket: string): void => {
  sshKomutu(ipv4, `docker image rm ${etiket} >/dev/null 2>&1 || true`);
  spawnSync("docker", ["image", "rm", etiket], { stdio: "ignore" });
};

export const goruntuyuGonder = (
  ipv4: string,
  etiket: string,
  // Görüntü yayınlanan sürümle denetlenir: eski sürümün yayınında (karar 0252) ve yedeklerden kurulumda (kart 0445)
  // bu bilgisayardaki çekirdeğin sürümünden farklıdır.
  beklenenSurum?: string,
): { etiket: string; kimlik: string } => {
  const yerel = spawnSync("docker", ["image", "inspect", "-f", "{{.Id}}", etiket], {
    encoding: "utf8",
  });
  if (yerel.status !== 0) {
    throw new Error(`${etiket} görüntüsü bu bilgisayarda yok. Önce: pnpm cekirdek-goruntusu`);
  }
  const hatalar =
    beklenenSurum === undefined
      ? goruntuyuDenetle(etiket)
      : goruntuyuDenetle(etiket, [], beklenenSurum);
  if (hatalar.length > 0)
    throw new Error(`${etiket} denetimden geçmedi:\n  ${hatalar.join("\n  ")}`);
  const yerelKimlik = goruntuKimligi(yerel.stdout);
  const uzak = sshKomutu(ipv4, `docker image inspect -f '{{.Id}}' ${etiket} 2>/dev/null || true`);
  if (goruntuKimligi(uzak.stdout) === yerelKimlik) return { etiket, kimlik: yerelKimlik };
  sunucuyaBaglanabilir();
  const ssh = [
    "ssh",
    ...sshSecenekleri,
    "-i",
    girisAnahtari,
    "-o",
    "IdentitiesOnly=yes",
    `${sunucuTanimi.kullanici}@${ipv4}`,
    "docker load -q",
  ];
  const aktarim = spawnSync("sh", ["-c", 'docker save "$0" | "$@"', etiket, ...ssh], {
    encoding: "utf8",
    timeout: 900_000,
  });
  if (aktarim.status !== 0)
    throw new Error(`Görüntü sunucuya aktarılamadı: ${aktarim.stderr.trim()}`);
  const sonra = sshKomutu(ipv4, `docker image inspect -f '{{.Id}}' ${etiket}`);
  if (goruntuKimligi(sonra.stdout) !== yerelKimlik) {
    throw new Error(`Sunucudaki ${etiket} bilgisayardakiyle aynı değil (kimlik farklı).`);
  }
  return { etiket, kimlik: yerelKimlik };
};

// --- Bütün adımlar ---

export const sunucudaCalistir = (ipv4: string, betik: string, sure = 300_000): string => {
  const sonuc = sshKomutu(ipv4, "bash -s", { girdi: betik, sure });
  if (sonuc.status !== 0) throw new Error(sonuc.stderr.trim() || "sunucudaki betik hatayla bitti");
  return sonuc.stdout;
};

// Sitenin bir ortamdaki veritabanını hazırlar; her adım tekrar çalıştırılabilir:
// gizli bilgi (yoksa üretilir), görüntü, veritabanı kutusu, sitenin veritabanı ve kullanıcısı,
// değişiklikler. Dönen değer: uygulanan yeni değişiklik sayısı ve toplam.
export const siteVeritabaniniHazirla = (
  ipv4: string,
  ortam: Ortam,
  // Etiket her çağıranın kendisinindir (kart 0355): sürümün etiketini (altyapi-cekirdek:<sürüm>) yalnız yayın verir;
  // komut ve denemeler kendi etiketiyle (kendiEtiketi) gönderir, sunucudaki sürüm etiketi kaymaz.
  site: { kodAdi: string; numara: number; surum: string; etiket: string },
  yaz: (satir: string) => void = () => {},
): { yeni: number; toplam: number } => {
  for (const satir of sunucudaCalistir(ipv4, uretmeBetigi(ortam, site.kodAdi, site.numara)).split(
    "\n",
  )) {
    if (satir.trim()) yaz(satir);
  }
  const { etiket } = goruntuyuGonder(ipv4, site.etiket, site.surum);
  yaz(`hazır       ${etiket} sunucuda`);
  veritabaniKutusunuKur(ipv4, ortam, yaz);
  yaz(sunucudaCalistir(ipv4, siteAcmaBetigi(ortam, site.kodAdi)).trim());
  const cikti = sunucudaCalistir(ipv4, guncellemeBetigi(ortam, site.kodAdi, site.numara, etiket));
  const sayilar = cikti.match(/guncellendi \S+ yeni=(\d+) toplam=(\d+)/);
  if (!sayilar) throw new Error(`Değişiklikler uygulanamadı: ${cikti.trim()}`);
  return { yeni: Number(sayilar[1]), toplam: Number(sayilar[2]) };
};

// Gizli bilgi yenilenince veritabanı kullanıcısının şifresi aynı değere eşitlenir
// (sunucu-gizli.mts). Ortamda veritabanı kutusu hiç yoksa eşitlenecek şifre yoktur. Kutu var ama
// çalışmıyorsa ya da durumu okunamıyorsa hatadır: sonra açılan kutuda eski şifre geçerli kalırdı.
export const sifreyiEsitle = (ipv4: string, ortam: Ortam, kodAdi: string): boolean => {
  const kutu = veritabaniKutusu(ortam);
  // Kutunun varlığı Docker'ın listesinden okunur (iletinin diline ve harfine bağlı kalmaz);
  // Docker yanıt vermiyorsa komut hatayla biter.
  const durum = sshKomutu(
    ipv4,
    `set -e; v=$(docker ps -aq --filter 'name=^${kutu}$'); if [ -z "$v" ]; then echo yok; else docker inspect -f '{{.State.Running}}' ${kutu}; fi`,
  );
  const deger = durum.stdout.trim();
  if (durum.status === 0 && deger === "yok") return false;
  if (durum.status !== 0 || deger !== "true") {
    throw new Error(
      `${kutu} çalışmıyor (${deger || durum.stderr.trim()}), şifre eşitlenmedi. Kutu açılınca bu komutu yeniden çalıştırın (şifre yalnız eşitlenir, değişiklik uygulanmaz).`,
    );
  }
  sunucudaCalistir(ipv4, siteAcmaBetigi(ortam, kodAdi));
  return true;
};

// Veritabanı kutusunu sunucudaki site listesine göre kurar.
export const veritabaniKutusunuKur = (
  ipv4: string,
  ortam: Ortam,
  yaz: (satir: string) => void = () => {},
): void => {
  const siteler = siteListesiniOku(ipv4, ortam);
  // İkinci koruma: liste boş ama kutu sitelerin ağlarına bağlıysa liste yanlış okunmuş olabilir;
  // kutu sitelerden koparılmaz.
  if (siteler.length === 0) {
    const aglar = sshKomutu(
      ipv4,
      `docker inspect -f '{{range $ag, $_ := .NetworkSettings.Networks}}{{$ag}} {{end}}' ${veritabaniKutusu(ortam)} 2>/dev/null || true`,
    ).stdout;
    if (aglar.split(" ").some((ag) => ag.startsWith(`site-${ortam}-`))) {
      throw new Error(
        `${ortam} ortamında site listesi boş okundu ama ${veritabaniKutusu(ortam)} sitelerin ağlarına bağlı; kutuya dokunulmadı.`,
      );
    }
  }
  const cikti = sunucudaCalistir(ipv4, kurmaBetigi(ortam, siteler));
  if (!cikti.includes("veritabani=hazir"))
    throw new Error(`Veritabanı kutusu kurulamadı: ${cikti}`);
  for (const satir of cikti.split("\n"))
    if (satir.trim() && satir !== "veritabani=hazir") yaz(satir);
  yaz(`hazır       ${veritabaniKutusu(ortam)}`);
};

// --- Denetim ---

// Sunucudaki bağlantı kuralı dosyası projedekiyle aynı olmalı: sha256sum çıktısının ilk alanı.
export const pgHbaOzeti = (): string => createHash("sha256").update(pgHba()).digest("hex");

// Veritabanı kutusu yalnız o ortamdaki sitelerin ağlarına bağlı olmalı (ortak ya da başka ortamın
// ağına bağlıysa siteler arasında yol açılırdı). Girdi: kutunun ağ adları ve ortamın siteleri.
// Listedeki bir sitenin ağı eksik olabilir: gizli bilgisi üretilmiş ama veritabanı henüz açılmamış
// site (pnpm sunucu-veritabani o siteyle çalışınca ağ eklenir).
export const agHatalari = (aglar: string[], ortam: Ortam, siteler: string[]): string[] => {
  const beklenen = new Set([
    ...siteler.filter(kodAdiGecerli).map((kodAdi) => siteAgi(ortam, kodAdi)),
    ...(ortam === sahipOrtami ? [sahipAgi] : []),
  ]);
  return aglar.filter((ag) => ag && !beklenen.has(ag)).map((ag) => `beklenmeyen ağ ${ag}`);
};

// Sunucudaki bütün Docker ağları (kart 0353): yalnız tanımlı olanlar bulunur. Docker'ın kendi ağları, ön kapının
// ortak ağı, hata izlemenin ve sahip panelinin ağı ve her veritabanı ortamındaki sitelerin ağları; başka her ağ
// sahipsizdir (2026-11-05'te elle çalıştırılan bir compose denemesinin bıraktığı tmpgqfqqg9czh_default gibi).
// Girdi: `docker network ls` adları ve her ortamın site listesi (siteListesiniOku; geçersiz kod adını o ayıklar). Denemelerin geçici ağı
// (gizli-denemesi_default, yayın denemesinin sitesi) deneme sürerken kırmızıdır: denetim denemeyle aynı anda
// çalışmaz.
export { dockerinAglari } from "../sahip-paneli/bekci/sunucu-kurallari.ts";
export const tanimsizAgHatalari = (
  aglar: string[],
  sitelerinListesi: Partial<Record<Ortam, string[]>>,
): string[] =>
  tanimsizAglar(
    aglar,
    Object.entries(sitelerinListesi).flatMap(([ortam, siteler]) =>
      (siteler ?? []).map((kodAdi) => {
        siteAgi(ortam as Ortam, kodAdi);
        return { ortam, kodAdi };
      }),
    ),
  );

// docker inspect çıktısı: {{json .HostConfig.PortBindings}}. Port açılmamış olmalı.
export const portuKapali = (cikti: string): boolean => ["{}", "null"].includes(cikti.trim());

// Sunucu veritabanı denemesinin Örnek Mağaza'yı kullanıp kullanamayacağı (kart 0058). Deneme sitenin gerçek
// veritabanına kullanılacak görüntünün değişikliklerini uygular. Yayındaki çekirdekten başka bir görüntü, yayın
// yapılmadan çalışan sitenin veritabanını değiştirirdi. Site yalnız hiç yayınlanmamışsa ya da görüntü yayındakiyle
// aynı çekirdekse (aynı sürüm ve aynı parmak izi, karar 0205) kullanılır. Görüntünün kaydı bilinmiyorsa, kaydedilmemiş
// değişiklikten üretildiyse ya da iz hesaplanamıyorsa kullanılmaz.
export const yayindakiCekirdekMi = (
  girdi: {
    surum: string;
    goruntuKaydi: string;
    yayin?: { surum: string; kayit: string; cekirdekIzi?: string } | undefined;
  },
  kayittanIz: (kayit: string) => string,
): { kullanilir: true } | { kullanilir: false; neden: string } => {
  const { surum, goruntuKaydi, yayin } = girdi;
  if (yayin === undefined) return { kullanilir: true };
  const yayinda = `yayında ${yayin.surum} (${yayin.kayit.slice(0, 12)})`;
  if (yayin.surum !== surum) {
    return { kullanilir: false, neden: `${yayinda}, denemenin sürümü ${surum}` };
  }
  if (!/^[0-9a-f]{7,40}$/.test(goruntuKaydi)) {
    return {
      kullanilir: false,
      neden: `${yayinda}, görüntünün kaydı ${goruntuKaydi ? `"${goruntuKaydi.slice(0, 18)}"` : "yok"} (kaydedilmemiş değişiklik ya da bilinmiyor)`,
    };
  }
  try {
    const yayinIzi = yayin.cekirdekIzi?.startsWith(`${izBicimi}:`)
      ? yayin.cekirdekIzi
      : kayittanIz(yayin.kayit);
    if (kayittanIz(goruntuKaydi) === yayinIzi) return { kullanilir: true };
    return {
      kullanilir: false,
      neden: `${yayinda}, görüntü (${goruntuKaydi.slice(0, 12)}) başka bir çekirdek`,
    };
  } catch (hata) {
    return { kullanilir: false, neden: `${yayinda}, iz hesaplanamadı: ${(hata as Error).message}` };
  }
};

// Bilgisayardaki görüntünün üretildiği git kaydı (görüntünün etiketi, kart 0021). Görüntü yoksa boş.
export const goruntununKaydi = (etiket: string): string =>
  spawnSync(
    "docker",
    ["image", "inspect", "-f", `{{index .Config.Labels "${kayitEtiketi}"}}`, etiket],
    {
      encoding: "utf8",
    },
  ).stdout?.trim() ?? "";
