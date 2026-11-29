// Yayın komutunun denemesi (kart 0021, karar 0035). Çalıştırma: pnpm yayin-denemesi
//
// İki geçici deneme sitesi (yayin-deneme-a, yayin-deneme-b) sunucuya yayın komutunun kendi
// işlevleriyle yayınlanır. Kilitler gerçek yayındakiyle aynıdır: kontrol hattı bu kayıt için
// yeşil olmalı. Ölçülenler:
// - Yayın: deneme adresi şifreli açılıyor, sağlık ucu kimlikteki sürümü söylüyor, vitrin sitenin adını.
// - İki sitenin kutusu birbirine ulaşamıyor (adla da, adresle de).
// - Bilerek bozulmuş bir görüntüyle yayın başarısız oluyor; site eski yayınıyla açık kalıyor.
// - İkinci bir yayından (başka bir logoyla) sonra geri dönüş siteyi önceki yayına döndürüyor. Yayınlar
//   sitenin ilk logosuyla ayırt edilir; mağaza adı veritabanında kaldığı için ayırt etmez (kart 0209).
// - Demolar ekranı yayının götürdüğü bütün paketleri görüyor; paketlerin sunucudaki boyutu yazılır (kart 0359).
// - Yayın kaydında bütün çalıştırmalar sırasıyla görünüyor.
// - Elle bakım yalnız o sitenin vitrinini kapatıyor; yayın bakım açıkken çalışıyor, bakımı kapatmıyor.
// - Gizli bilgi yenilenince yayındaki kutu yeni değerle yeniden başlıyor; kesinti ölçülür.
// Sonunda deneme sitelerinin kutuları, yayınları, ön kapı satırları, veritabanları, gizli
// bilgileri ve ağları silinir.

import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  markaKlasoru,
  type Site,
  siteKlasorunuDogrula,
} from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { siteVeritabaniAdi } from "../cekirdek/veritabani/baglanti.ts";
import {
  ekraninSunduklari,
  kutudakiDemolarBetigi,
  kutudakiDemolariCoz,
  kutudakiDemolarSatiri,
} from "./demo-olcumu.mts";
import { denemeSitesiAyarDosyasi } from "./deneme-sitesi-ayarlari.mts";
import {
  denemeSiteNumarasi,
  ikinciDenemeSiteNumarasi,
  type Ortam,
  silmeBetigi,
  uretmeBetigi,
} from "./gizli-bilgi.mts";
import { arkaPlanKutuAdi } from "./kutu-kurali.mts";
import {
  bakimDegistir,
  onKapiKlasoru,
  onKapiyiKur,
  siteAgiAdi,
  siteKutusuAdi,
  yayindakiSiteleriOku,
  yayinKilidiyle,
  yayinOrtami,
} from "./on-kapi.mts";
import { onKapiyiOlc } from "./on-kapi-olcumleri.mts";
import { kok, sshKomutu, kayitlariOku as sunuculariOku } from "./sunucu.mts";
import {
  sifreyiEsitle,
  surumEtiketi,
  veritabaniKutusu,
  veritabaniKutusunuKur,
} from "./sunucu-veritabani.mts";
import {
  disaridanIste,
  etkinKutuyuYenidenBaslat,
  geriDon,
  kayitlariOku,
  saglikCoz,
  saglikHatasi,
  sunucuDosyaKlasoru,
  yayinKlasoru,
  yayinla,
} from "./yayin.mts";
import { denemeLogolari, logoUcu, logoYayiniGosteriyor } from "./yayin-denemesi-logosu.mts";
import {
  kayittanDemolariCikar,
  yayinaGidenDemolar,
  yayinGoruntusunuHazirla,
  yayinKilitleri,
} from "./yayin-hazirligi.mts";
import { vitrinBasligi } from "./yerel-ortam.mts";

const ortam: Ortam = yayinOrtami;
const a = { kodAdi: "yayin-deneme-a", numara: denemeSiteNumarasi };
const b = { kodAdi: "yayin-deneme-b", numara: ikinciDenemeSiteNumarasi };
const klasorKoku = join(kok, "sunucu", "olusan", "yayin-denemesi");
const bozukEtiket = `altyapi-cekirdek-bozuk:${cekirdekSurumu}`;
const logolar = await denemeLogolari();

// Ctrl-C: o anki ssh adımı yarıda kalır; deneme sonraki adıma geçmez, temizlik yine çalışır.
let kesildi = false;
for (const sinyal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(sinyal, () => {
    kesildi = true;
  });
}
const sunucuda = (ipv4: string, betik: string) => {
  const sonuc = sshKomutu(ipv4, "bash -s", { girdi: betik, sure: 300_000 });
  if (sonuc.signal || sonuc.status === 255) kesildi = true;
  return { durum: sonuc.status ?? 1, cikti: sonuc.stdout, hata: sonuc.stderr };
};

const sonuclar: { ad: string; gecti: boolean }[] = [];
const olc = (ad: string, gecti: boolean, ayrinti = "") => {
  if (kesildi) throw new Error("Deneme kesildi.");
  sonuclar.push({ ad, gecti });
  console.log(`${gecti ? "tamam " : "HATA  "} ${ad}${ayrinti ? `  (${ayrinti})` : ""}`);
};

// Deneme sitesinin klasörü bilgisayarda üretilir ve şemadan geçer. Klasör deponun düzenindedir
// (<kök>/siteler/<kod adı>): yayına giden demo paketleri yayın komutundaki gibi kayıttan <kök>/cekirdek/demolar altına
// çıkarılır (kart 0359).
const siteKlasoru = (
  kayit: string,
  kodAdi: string,
  gorunenAd: string,
  logo: Buffer,
): { klasor: string; site: Site } => {
  const siteKoku = join(klasorKoku, kodAdi);
  rmSync(siteKoku, { recursive: true, force: true });
  const klasor = join(siteKoku, "siteler", kodAdi);
  mkdirSync(klasor, { recursive: true });
  const kimlik = {
    kodAdi,
    gorunenAd,
    tur: "demo",
    adresler: {},
    cekirdekSurumu,
    teslimDurumu: { magazaSahibiHesabi: "gerekmez", yurtDisiAktarimBelgeleri: "gerekmez" },
  };
  writeFileSync(join(klasor, "kimlik.json"), `${JSON.stringify(kimlik, null, 2)}\n`);
  writeFileSync(join(klasor, "ayarlar.json"), denemeSitesiAyarDosyasi());
  mkdirSync(join(klasor, markaKlasoru));
  writeFileSync(join(klasor, markaKlasoru, "logo.webp"), logo);
  kayittanDemolariCikar(kayit, klasor);
  const sonuc = siteKlasorunuDogrula(klasor);
  if (!sonuc.gecerli) throw new Error(`Deneme sitesi geçersiz: ${sonuc.hatalar.join("; ")}`);
  return { klasor, site: sonuc.site };
};

const vitrin = async (ipv4: string, kodAdi: string) => {
  const yanit = await disaridanIste(ipv4, kodAdi, "/");
  // Adı yerel ortam denemesiyle aynı işlev okur: bölümlü ana sayfada başlık sınıf taşır (kart 0208).
  return { durum: yanit.durum, ad: vitrinBasligi(yanit.govde) };
};

// Yayının işareti: logo ucunun dışarıdan verdiği dosya (kart 0209).
const logo = async (ipv4: string, kodAdi: string) => {
  const yanit = await disaridanIste(ipv4, kodAdi, logoUcu);
  return yanit.durum === 200 ? yanit.ham : Buffer.alloc(0);
};
const hangiLogo = (gelen: Buffer) =>
  gelen.equals(logolar.birinci)
    ? "birinci logo"
    : gelen.equals(logolar.ikinci)
      ? "ikinci logo"
      : `başka (${gelen.length} bayt)`;

const saglik = async (ipv4: string, kodAdi: string) => {
  const yanit = await disaridanIste(ipv4, kodAdi, "/kapi/herkese-acik/saglik");
  return yanit.durum === 200
    ? saglikHatasi(saglikCoz(yanit.govde), cekirdekSurumu)
    : `${yanit.durum}`;
};

// A'nın kutusundan B'nin kutusuna adla ve adresle istek; ikisi de ulaşamamalı.
const ulasabilirMi = (ipv4: string, kaynak: string, hedef: string) => {
  const istek = (adres: string) =>
    `docker exec ${kaynak} node -e "fetch('http://${adres}:3000/kapi/herkese-acik/saglik',{signal:AbortSignal.timeout(5000)}).then((y)=>process.stdout.write('ulasti '+y.status),(h)=>process.stdout.write('ulasamadi '+(h.cause?.code||h.name)))"`;
  const { cikti } = sunucuda(
    ipv4,
    `set -u
ip=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}} {{end}}' ${hedef} | cut -d" " -f1)
printf 'cozum=%s\\n' "$(docker exec ${kaynak} node -e "require('node:dns').lookup('${hedef}',(h,a)=>process.stdout.write(h?'cozulmedi '+h.code:'cozuldu '+a))")"
printf 'ad=%s\\n' "$(${istek(hedef)})"
printf 'adres=%s %s\\n' "$ip" "$(${istek("$ip")})"
`,
  );
  return {
    cozum: cikti.match(/^cozum=(.*)$/m)?.[1] ?? "",
    ad: cikti.match(/^ad=(.*)$/m)?.[1] ?? "",
    adres: cikti.match(/^adres=(.*)$/m)?.[1] ?? "",
  };
};

const bozukGoruntuUret = (iyi: string): void => {
  const sonuc = spawnSync("docker", ["build", "-q", "-t", bozukEtiket, "-"], {
    input: `FROM ${iyi}\nCMD ["node", "-e", "process.exit(1)"]\n`,
    encoding: "utf8",
  });
  if (sonuc.status !== 0) throw new Error(`Bozuk görüntü üretilemedi: ${sonuc.stderr.trim()}`);
};

const temizle = async (ipv4: string): Promise<void> => {
  const denemeler = [a, b].map((site) => site.kodAdi);
  try {
    const siteler = yayindakiSiteleriOku(ipv4);
    for (const kodAdi of denemeler) delete siteler[kodAdi];
    await yayinKilidiyle(ipv4, () => onKapiyiKur(ipv4, siteler));
  } catch (hata) {
    console.error(`temizlik: ön kapı: ${(hata as Error).message}`);
  }
  for (const kodAdi of denemeler) {
    const ad = siteVeritabaniAdi(kodAdi);
    const sonuc = sunucudaTemizle(ipv4, kodAdi, ad);
    if (sonuc.status !== 0) console.error(`temizlik: ${kodAdi}: ${sonuc.stderr.trim()}`);
  }
  try {
    veritabaniKutusunuKur(ipv4, ortam);
  } catch (hata) {
    console.error(`temizlik: veritabanı kutusu: ${(hata as Error).message}`);
  }
  sunucudaAglariSil(ipv4, denemeler);
  // Bozuk görüntü veritabanı adımında sunucuya da aktarılır; iki yerden de silinir.
  sshKomutu(ipv4, `docker image rm ${bozukEtiket} >/dev/null 2>&1; true`);
  spawnSync("docker", ["image", "rm", bozukEtiket], { stdio: "ignore" });
  rmSync(klasorKoku, { recursive: true, force: true });
  console.log(`silindi     deneme siteleri ${denemeler.join(", ")}`);
};

const sunucudaTemizle = (ipv4: string, kodAdi: string, ad: string) =>
  sshKomutu(ipv4, "bash -s", {
    sure: 300_000,
    girdi: `set +e
for c in $(docker ps -aq --filter 'name=^${siteAgiAdi(ortam, kodAdi)}-[0-9]+(-arka-plan)?$'); do docker rm -f "$c" >/dev/null; done
# Görüntüler etiket adıyla ve zorlamadan silinir: bütün yayın etiketleri aynı görüntüyü gösterebilir,
# kimlikle silmek başka sitelerin etiketlerini de götürürdü.
for g in $(docker images --format '{{.Repository}}:{{.Tag}}' 'altyapi-yayin' | grep -E '^altyapi-yayin:${ortam}-${kodAdi}-[0-9]+$'); do docker image rm "$g" >/dev/null 2>&1; done
sudo rm -rf ${yayinKlasoru(ortam, kodAdi)}
# Deneme sitesinin dosya klasörü (kart 0072): yalnız bu geçici sitenin.
sudo rm -rf ${sunucuDosyaKlasoru(ortam, kodAdi)}
sudo rm -f ${onKapiKlasoru}/bakim-acik/${kodAdi}
printf '%s\\n' 'DROP DATABASE IF EXISTS "${ad}" WITH (FORCE);' 'DROP ROLE IF EXISTS "${ad}";' | docker exec -i ${veritabaniKutusu(ortam)} psql -U postgres -d postgres -q >/dev/null
${silmeBetigi(ortam, kodAdi).replace("set -eu", "true")}
`,
  });

// sunucu-gizli --yenile ile aynı adımlar: değeri yenile, veritabanı şifresini eşitle, kutuyu başlat.
// Kesinti kutunun yeniden başlatılmasıyla başlar; dönen değer o anın zamanıdır (başarısızsa -1).
const gizliBilgiyiYenile = (ip: string): Promise<number> =>
  yayinKilidiyle(ip, () => {
    const { durum } = sunucuda(ip, uretmeBetigi(ortam, a.kodAdi, a.numara, { yenile: true }));
    if (durum !== 0 || !sifreyiEsitle(ip, ortam, a.kodAdi)) return -1;
    const baslangic = Date.now();
    return etkinKutuyuYenidenBaslat(ip, ortam, a.kodAdi) ? baslangic : -1;
  });

const sunucudaAglariSil = (ipv4: string, kodAdlari: string[]) =>
  sshKomutu(
    ipv4,
    kodAdlari.map((k) => `docker network rm ${siteAgiAdi(ortam, k)} >/dev/null 2>&1`).join("; ") +
      "; true",
  );

const [sunucu] = sunuculariOku();
if (!sunucu) {
  console.error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  process.exit(1);
}
const { ipv4 } = sunucu;
let temizlikGerekli = false;
try {
  const kayit = yayinKilitleri();
  console.log(`kilitler    geçti (kayıt ${kayit.slice(0, 12)})`);
  const etiket = yayinGoruntusunuHazirla(cekirdekSurumu, kayit);
  bozukGoruntuUret(etiket);
  temizlikGerekli = true;
  let sonGirdi: { klasor: string; site: Site } | undefined;
  const yayinGirdisi = (
    site: typeof a,
    gorunenAd: string,
    kullanilacakLogo: Buffer,
    kullanilacak = etiket,
  ) => {
    const { klasor, site: okunan } = siteKlasoru(kayit, site.kodAdi, gorunenAd, kullanilacakLogo);
    sonGirdi = { klasor, site: okunan };
    return {
      ipv4,
      ortam,
      kimlik: okunan.kimlik,
      siteNumarasi: site.numara,
      klasor,
      etiket: kullanilacak,
      kayit,
    };
  };

  const ilk = await yayinla(yayinGirdisi(a, "Yayın Denemesi A", logolar.birinci));
  const ilkVitrin = await vitrin(ipv4, a.kodAdi);
  const ilkSaglik = await saglik(ipv4, a.kodAdi);
  const ilkLogo = await logo(ipv4, a.kodAdi);
  olc(
    "yayın: deneme adresi şifreli açılıyor, sağlık ucu sürümü söylüyor, vitrin adını ve logosunu",
    ilk.sonuc === "basarili" &&
      !ilkSaglik &&
      ilkVitrin.ad === "Yayın Denemesi A" &&
      logoYayiniGosteriyor(ilkLogo, logolar.birinci, logolar.ikinci),
    ilk.neden ?? ilkSaglik ?? `vitrin "${ilkVitrin.ad}", ${hangiLogo(ilkLogo)}`,
  );
  // Demolar ekranının paketleri (kart 0359, karar 0211): kutudaki paketlerden ekranın kuralıyla sunulanlar, kayıttan
  // yayına giden ve siteye uyan paketlerle aynı; deneme sitesinin ekranı açık ve listesiz, bütün paketler gider.
  // Sunucudaki boyut yazılır.
  if (sonGirdi && ilk.sonuc === "basarili") {
    const { klasor, site: okunan } = sonGirdi;
    const kutuIlk = siteKutusuAdi(ortam, a.kodAdi, ilk.etkin);
    const kutudaki = sunucuda(ipv4, kutudakiDemolarSatiri(kutuIlk));
    const yerel = spawnSync(
      "node",
      ["-e", kutudakiDemolarBetigi(join(klasor, "..", "..", "cekirdek", "demolar"))],
      { encoding: "utf8" },
    );
    const giden = yayinaGidenDemolar(kayit, klasor);
    const beklenen = ekraninSunduklari(okunan.ayarlar, kutudakiDemolariCoz(yerel.stdout));
    const gorulen =
      kutudaki.durum === 0
        ? ekraninSunduklari(okunan.ayarlar, kutudakiDemolariCoz(kutudaki.cikti))
        : [];
    const boyut = sunucuda(
      ipv4,
      `sudo du -sm ${yayinKlasoru(ortam, a.kodAdi)}/${ilk.etkin}/demolar | cut -f1`,
    );
    olc(
      "Demolar ekranı yayına giden bütün paketleri görüyor",
      gorulen.length > 1 &&
        gorulen.join(",") === beklenen.join(",") &&
        beklenen.join(",") === giden.join(","),
      `kutuda ${gorulen.join(", ") || kutudaki.hata.trim()}; giden ${giden.join(", ")}; sunucuda ${boyut.cikti.trim()} MB`,
    );
  } else {
    olc("Demolar ekranı yayına giden bütün paketleri görüyor", false, "ilk yayın başarısız");
  }
  const ikinciSite = await yayinla(yayinGirdisi(b, "Yayın Denemesi B", logolar.birinci));
  olc("ikinci deneme sitesi yayınlandı", ikinciSite.sonuc === "basarili", ikinciSite.neden ?? "");

  // Ön kapı iki sitenin ağına bağlıyken ön kapının bütün ölçümleri (sunucu denetimindekiyle aynı):
  // ziyaretçinin gerçek adresi IPv4 ve IPv6'da, sertifika, yönlendirme, kısıtlı kutu.
  const onKapiHatalari: string[] = [];
  await onKapiyiOlc(sunucu, (tamam, metin, ayrinti = "") => {
    if (!tamam) onKapiHatalari.push(`${metin}${ayrinti ? `: ${ayrinti}` : ""}`);
  });
  olc(
    "site ağlarına bağlı ön kapının ölçümleri geçiyor (ziyaretçinin gerçek adresi dahil)",
    onKapiHatalari.length === 0,
    onKapiHatalari.slice(0, 3).join("; "),
  );

  const kutuA = siteKutusuAdi(ortam, a.kodAdi, ilk.etkin);
  const kutuB = siteKutusuAdi(ortam, b.kodAdi, ikinciSite.etkin);
  // Yayın iki süreci birlikte açar (kart 0031, karar 0049).
  for (const kutu of [kutuA, kutuB]) {
    const durum = sunucuda(
      ipv4,
      `docker inspect -f '{{.State.Health.Status}}' ${arkaPlanKutuAdi(kutu)}`,
    ).cikti.trim();
    olc(`${arkaPlanKutuAdi(kutu)} yayınla birlikte açıldı, sağlıklı`, durum === "healthy", durum);
  }
  for (const [kaynak, hedef] of [
    [kutuA, kutuB],
    [kutuB, kutuA],
  ] as const) {
    const sonuc = ulasabilirMi(ipv4, kaynak, hedef);
    olc(
      `${kaynak} ${hedef} kutusunun adını çözemiyor, adına da adresine de ulaşamıyor`,
      sonuc.cozum.startsWith("cozulmedi") &&
        sonuc.ad.startsWith("ulasamadi") &&
        /^\S+ ulasamadi/.test(sonuc.adres),
      `çözüm: ${sonuc.cozum}; ad: ${sonuc.ad}; adres: ${sonuc.adres}`,
    );
  }

  const bozuk = await yayinla(yayinGirdisi(a, "Yayın Denemesi A", logolar.ikinci, bozukEtiket));
  const bozuktanSonra = await vitrin(ipv4, a.kodAdi);
  const bozuktanSonraLogo = await logo(ipv4, a.kodAdi);
  olc(
    "bozuk sürüm yayınlanınca yayın başarısız, site eski yayınıyla açık",
    bozuk.sonuc === "basarisiz" &&
      bozuktanSonra.durum === 200 &&
      logoYayiniGosteriyor(bozuktanSonraLogo, logolar.birinci, logolar.ikinci) &&
      !(await saglik(ipv4, a.kodAdi)),
    `${bozuk.neden ?? "başarılı oldu"}; vitrin ${bozuktanSonra.durum}, ${hangiLogo(bozuktanSonraLogo)}`,
  );

  // Elle bakım (kart 0043): yalnız o sitenin vitrini kapanır, ikinci yayın bakım açıkken çalışır ve
  // bakımı kapatmaz.
  await bakimDegistir(ipv4, a.kodAdi, true);
  const bakimdaA = await vitrin(ipv4, a.kodAdi);
  const bakimdaB = await vitrin(ipv4, b.kodAdi);
  olc(
    "elle bakım yalnız o siteyi kapatıyor",
    bakimdaA.durum === 503 && bakimdaB.durum === 200,
    `${a.kodAdi} ${bakimdaA.durum}, ${b.kodAdi} ${bakimdaB.durum}`,
  );
  const ikinci = await yayinla(yayinGirdisi(a, "Yayın Denemesi A", logolar.ikinci));
  const yayindanSonraBakim = await vitrin(ipv4, a.kodAdi);
  olc(
    "yayın bakım açıkken çalışıyor, bakım yayından sonra sürüyor",
    ikinci.sonuc === "basarili" && yayindanSonraBakim.durum === 503,
    ikinci.neden ?? String(yayindanSonraBakim.durum),
  );
  await bakimDegistir(ipv4, a.kodAdi, false);
  const ikinciVitrin = await vitrin(ipv4, a.kodAdi);
  const ikinciLogo = await logo(ipv4, a.kodAdi);
  olc(
    "ikinci yayın: site yeni yayının logosunu veriyor",
    ikinci.sonuc === "basarili" &&
      ikinciVitrin.durum === 200 &&
      logoYayiniGosteriyor(ikinciLogo, logolar.ikinci, logolar.birinci),
    ikinci.neden ?? `vitrin ${ikinciVitrin.durum}, ${hangiLogo(ikinciLogo)}`,
  );

  const donus = await geriDon({ ipv4, ortam, kodAdi: a.kodAdi });
  const donusVitrin = await vitrin(ipv4, a.kodAdi);
  const donusSaglik = await saglik(ipv4, a.kodAdi);
  const donusLogo = await logo(ipv4, a.kodAdi);
  olc(
    "geri dönüş: site önceki yayına döndü",
    donus.sonuc === "basarili" &&
      donus.etkin === ilk.etkin &&
      donusVitrin.durum === 200 &&
      logoYayiniGosteriyor(donusLogo, logolar.birinci, logolar.ikinci) &&
      !donusSaglik,
    donus.neden ??
      donusSaglik ??
      `vitrin ${donusVitrin.durum}, ${hangiLogo(donusLogo)}, etkin ${donus.etkin}`,
  );

  // Geri dönüşte iki süreç birlikte döner: eski kutu ayakta, ikinci yayının kutusu kapalı.
  const arkaPlanDurumu = (no: number) =>
    sunucuda(
      ipv4,
      `docker inspect -f '{{.State.Health.Status}}' ${arkaPlanKutuAdi(siteKutusuAdi(ortam, a.kodAdi, no))} 2>/dev/null || echo yok`,
    ).cikti.trim();
  olc(
    "geri dönüş: arka plan süreci de önceki yayına döndü",
    arkaPlanDurumu(ilk.etkin) === "healthy" && arkaPlanDurumu(ikinci.etkin) !== "healthy",
    `önceki ${arkaPlanDurumu(ilk.etkin)}, sonraki ${arkaPlanDurumu(ikinci.etkin)}`,
  );

  const kayitlar = kayitlariOku(ipv4, ortam, a.kodAdi);
  const ozet = kayitlar.map((k) => `${k.tur}:${k.sonuc}`).join(" ");
  olc(
    "yayın kaydında bütün çalıştırmalar sırasıyla görünüyor",
    ozet === "yayin:basarili yayin:basarisiz yayin:basarili geri-donus:basarili",
    ozet,
  );

  // Veritabanı kutusu yeniden başlayınca (ör. Docker sırasız açılınca) yayındaki site kendiliğinden
  // yeniden bağlanmalı: bağlantı havuzu kopan bağlantıyı atar, sonraki istek yeniden bağlanır.
  const vtBaslangic = Date.now();
  // Deneme ortamının bütün siteleri (Örnek Mağaza dahil) bu sırada birkaç saniye veritabanına
  // ulaşamaz; yeniden başlatma yayın kilidiyle yapılır.
  const vtYeniden = await yayinKilidiyle(ipv4, () =>
    sunucuda(ipv4, `set -eu\ndocker restart --timeout 10 ${veritabaniKutusu(ortam)} >/dev/null\n`),
  );
  let vtSure = -1;
  for (let deneme = 0; deneme < 90 && vtYeniden.durum === 0; deneme++) {
    if (!(await saglik(ipv4, a.kodAdi))) {
      vtSure = Math.round((Date.now() - vtBaslangic) / 1000);
      break;
    }
    await new Promise((bekle) => setTimeout(bekle, 1000));
  }
  olc(
    "veritabanı yeniden başlayınca yayındaki site kendiliğinden yeniden bağlanıyor",
    vtSure >= 0,
    vtSure >= 0
      ? `${vtSure} sn sonra sağlık ucu yeniden ayakta`
      : vtYeniden.hata.trim() || "bağlanmadı",
  );

  // Gizli bilgi yenileme: sunucu-gizli --yenile ile aynı adımlar; kesinti dışarıdan ölçülür.
  const baslangic = await gizliBilgiyiYenile(ipv4);
  const yenileme = baslangic > 0;
  let kesinti = -1;
  if (yenileme) {
    for (let deneme = 0; deneme < 90; deneme++) {
      if (!(await saglik(ipv4, a.kodAdi))) {
        kesinti = Math.round((Date.now() - baslangic) / 1000);
        break;
      }
      await new Promise((bekle) => setTimeout(bekle, 1000));
    }
  }
  olc(
    "gizli bilgi yenilenince yayındaki kutu yeni şifreyle veritabanına bağlanıyor",
    yenileme && kesinti >= 0,
    yenileme
      ? `yeniden başlatmanın başından ${kesinti} sn sonra sağlık ucu dışarıdan yeniden ayakta`
      : "yenileme yapılamadı",
  );
} catch (hata) {
  sonuclar.push({ ad: "deneme çalıştı", gecti: false });
  console.log(`HATA   deneme çalıştı  (${(hata as Error).message})`);
} finally {
  if (temizlikGerekli) await temizle(ipv4);
}
// Temizlik yalnız denemenin kendi etiketlerini siler; çekirdeğin görüntüsü sunucuda kalmalı.
if (temizlikGerekli) {
  const kalan = sshKomutu(
    ipv4,
    `docker image inspect -f '{{.Id}}' ${surumEtiketi(cekirdekSurumu)}`,
  );
  const gecti = kalan.status === 0 && kalan.stdout.trim() !== "";
  sonuclar.push({ ad: "temizlik çekirdeğin görüntüsüne dokunmadı", gecti });
  console.log(`${gecti ? "tamam " : "HATA  "} temizlik çekirdeğin görüntüsüne dokunmadı`);
}

const kalanlar = sonuclar.filter((sonuc) => !sonuc.gecti);
console.log(
  kalanlar.length === 0
    ? `Deneme yeşil: ${sonuclar.length} ölçüm geçti.`
    : `Deneme kırmızı: ${kalanlar.length} ölçüm kaldı.`,
);
process.exitCode = kalanlar.length === 0 ? 0 : 1;
