// Sahip panelinin yayını (kart 0398, karar 0236, 0237). Sahip paneli çekirdeğin görüntüsündedir, ayrı kutuda açılır:
// kendi gizli bilgileri, veritabanı, ağı, kutusu, ön kapı satırı ve yayın kaydı vardır. Akış sitenin yayınıyla aynı
// kurallardadır (yayin.mts): yayın kilidiyle, sürüm çakışması ve görüntü denetiminden sonra; yeni kutu içeriden ve
// dışarıdan sağlıklı değilse ön kapı eski kutuya döner, yeni kutu silinir, eski kutu çalışmaya devam eder.
//
// Sunucuda: /srv/altyapi/sahip/{kayit.jsonl, etkin, <no>/compose.json}. Kutunun tanımı burada tek yerdedir.

import { hataIzlemeDegiskenleri } from "../cekirdek/izleme/hata-izleme-araci.ts";
import { epostaHizmetiDegiskeni } from "../cekirdek/kayitlar/eposta.ts";
import { dosyaEki, gizliBilgiler } from "../cekirdek/kayitlar/gizli-bilgiler.ts";
import { okumaKoku } from "../sahip-paneli/sunucu-kayitlari.ts";
import {
  bekciGonderenDegiskeni,
  kutudakiKayitlar,
  onKapiDegiskeni,
  sahipAdresiDegiskeni,
  yoklamaDegiskeni,
} from "../sahip-paneli/yoklama/kayit.ts";
import { goruntuyuDenetle } from "./cekirdek-goruntusu-denetle.mts";
import { cekirdekIzi, surumCakismasi } from "./cekirdek-izi.mts";
import type { Ortam } from "./gizli-bilgi.mts";
import {
  gizliKok,
  sahipAnaAnahtari,
  sahipUretmeBetigi,
  veritabaniParcalari,
} from "./gizli-bilgi.mts";
import { projeAdresiniHazirla } from "./hata-izleme.mts";
import {
  kaliciKutu,
  siteKutusuBellegi,
  siteKutusuBellekSiniri,
  siteSaglikYoklamasi,
} from "./kutu-kurali.mts";
import {
  onKapiKutusu,
  onKapiyiKur,
  postaAlanAdi,
  saglikYolu,
  sahipAdresi,
  sahipEtkiniOku,
  yayindakiSiteleriOku,
  yayinKilidiyle,
  yayinKoku,
} from "./on-kapi.mts";
import {
  sahipAdi,
  sahipAgi,
  sahipDenetimAnahtari,
  sahipEpostaAnahtari,
  sahipEpostaOlayAnahtari,
  sahipKlasoru,
  sahipKullanicisi,
  sahipKutusu,
  sahipOrtami,
  sahipVeritabani,
} from "./sahip-paneli-adlari.mts";
import { kok, sshKomutu } from "./sunucu.mts";
import {
  goruntuyuGonder,
  sunucudaCalistir,
  veritabaniAcmaKomutBetigi,
  veritabaniKutusunuKur,
} from "./sunucu-veritabani.mts";
import {
  butunKayitlariOku,
  disaridanAdresIste,
  kayitlariCoz,
  saglikCoz,
  saglikHatasi,
  type YayinKaydi,
} from "./yayin.mts";

const gizliKlasoru = (ortam: Ortam = sahipOrtami) => `${gizliKok}/${ortam}/${sahipAdi}`;

// Bekçilerin uyarı e-postası (kart 0400, karar 0241): sahip panelinin kendi e-posta hizmeti anahtarıyla, sitelerin
// gönderdiği alan adından. Anahtar dışarıdan gelen gizli bilgidir (bilgisayarda .env'deki SAHIP_EPOSTA_ANAHTARI),
// sunucuya pnpm sunucu-sahip-eposta-anahtari kurar. Dosya sunucuda yoksa kutu onu bağlamaz, uyarılar "gönderici
// yok" nedeniyle yazılır.
export const sahipEpostaHizmeti = "resend";
export { sahipEpostaAnahtari };
export const sahipEpostaAnahtariEnvAdi = "SAHIP_EPOSTA_ANAHTARI";
export const bekciGondereni = `bekci@${postaAlanAdi}`;
export const sahipEpostaAnahtariYolu = (): string =>
  `${gizliKlasoru()}/${sahipEpostaAnahtari.dosya}`;
// Haftalık denetimin rapor anahtarı (kart 0425, karar 0249): bilgisayarda .env'deki DENETIM_RAPOR_ANAHTARI, GitHub'da
// aynı adlı gizli bilgi; sunucuya pnpm sunucu-sahip-denetim-anahtari kurar. Dosya yoksa kutu onu bağlamaz, rapor ucu
// her isteğe "oturum-yok" verir.
export { sahipDenetimAnahtari };
export const sahipDenetimAnahtariEnvAdi = "DENETIM_RAPOR_ANAHTARI";
export const sahipDenetimAnahtariYolu = (): string =>
  `${gizliKlasoru()}/${sahipDenetimAnahtari.dosya}`;
// E-posta hizmetinin olay bildiriminin imza anahtarı (kart 0430, karar 0254): Resend'de bildirim açılınca verilen
// "whsec_..." değeri, bilgisayarda .env'deki EPOSTA_OLAY_ANAHTARI; sunucuya pnpm sunucu-sahip-eposta-olay-anahtari
// kurar. Dosya yoksa kutu onu bağlamaz, olay ucu her isteğe "oturum-yok" verir, teslim durumu bilinmez.
export { sahipEpostaOlayAnahtari };
export const sahipEpostaOlayAnahtariEnvAdi = "EPOSTA_OLAY_ANAHTARI";
export const sahipEpostaOlayAnahtariYolu = (): string =>
  `${gizliKlasoru()}/${sahipEpostaOlayAnahtari.dosya}`;
export const sahipGoruntusu = (no: number): string =>
  `altyapi-sahip:${sahipKutusu(no).replace(`${sahipAdi}-`, "")}`;
const yayinKlasoru = (no: number) => `${sahipKlasoru}/${no}`;
// Geri dönüş için saklanan yayın sayısı (etkin olan dahil).
export const sahipSaklananYayin = 2;

// --- Kutunun tanımı ---

// Kutuya salt okunur bağlanan sunucu klasörleri (kart 0399): kaynağı ve kutudaki yeri.
export const sahipKutusununKlasorleri = [
  { kaynak: yayinKoku, hedef: kutudakiKayitlar.yayin },
  { kaynak: okumaKoku, hedef: kutudakiKayitlar.okuma },
] as const;

export const sahipKutuTanimi = (
  no: number,
  hataIzlemeAdresi?: string,
  {
    epostaAnahtari = false,
    denetimAnahtari = false,
    olayAnahtari = false,
  }: { epostaAnahtari?: boolean; denetimAnahtari?: boolean; olayAnahtari?: boolean } = {},
) => {
  // Ana anahtar (kart 0399): sitelerin durum ucunun anahtarları bundan türetilir.
  const dosyalar = [
    ...Object.entries(gizliBilgiler).map(([ad, { dosya }]) => ({ ad, dosya })),
    { ad: sahipAnaAnahtari.ad, dosya: sahipAnaAnahtari.dosya },
    ...(epostaAnahtari ? [{ ad: "EPOSTA_ANAHTARI", dosya: sahipEpostaAnahtari.dosya }] : []),
    ...(denetimAnahtari
      ? [{ ad: "DENETIM_RAPOR_ANAHTARI", dosya: sahipDenetimAnahtari.dosya }]
      : []),
    ...(olayAnahtari ? [{ ad: "EPOSTA_OLAY_ANAHTARI", dosya: sahipEpostaOlayAnahtari.dosya }] : []),
  ];
  const gizliAdi = (dosya: string) => `${sahipOrtami}-${sahipAdi}-${dosya}`;
  const uygulama = {
    image: sahipGoruntusu(no),
    container_name: sahipKutusu(no),
    ...kaliciKutu,
    ...siteKutusuBellekSiniri,
    user: `${sahipKullanicisi}:${sahipKullanicisi}`,
    command: ["node", "sahip-paneli/server.js"],
    secrets: dosyalar.map(({ dosya }) => ({ source: gizliAdi(dosya), target: dosya })),
    environment: {
      ...Object.fromEntries(
        dosyalar.map(({ ad, dosya }) => [`${ad}${dosyaEki}`, `/run/secrets/${dosya}`]),
      ),
      // Yoklama (kart 0399): döngü yalnız kutuda açılır; sitelerin adları ön kapının kutusuna çözülür (aynı ağ).
      [yoklamaDegiskeni]: "acik",
      [onKapiDegiskeni]: onKapiKutusu,
      // Bekçiler (kart 0400): uyarı e-postasının göndereni ve içindeki panel bağlantısının kökü.
      [bekciGonderenDegiskeni]: bekciGondereni,
      [sahipAdresiDegiskeni]: `https://${sahipAdresi}`,
      ...(epostaAnahtari ? { [epostaHizmetiDegiskeni]: sahipEpostaHizmeti } : {}),
      ...(hataIzlemeAdresi === undefined
        ? {}
        : {
            [hataIzlemeDegiskenleri.adres]: hataIzlemeAdresi,
            [hataIzlemeDegiskenleri.ortam]: sahipOrtami,
          }),
    },
    cap_drop: ["ALL"],
    cap_add: [] as string[],
    security_opt: ["no-new-privileges:true"],
    read_only: true,
    tmpfs: ["/tmp"],
    // Yoklamanın okuduğu sunucu kayıtları (kart 0399, karar 0239): yayın klasörü ve okuma klasörü, salt okunur.
    volumes: sahipKutusununKlasorleri.map(
      ({ kaynak, hedef }) => `${kaynak}:${kutudakiKayitlar.kok}/${hedef}:ro`,
    ),
    networks: [sahipAgi],
    healthcheck: siteSaglikYoklamasi,
  };
  return {
    name: `yayin-${sahipKutusu(no)}`,
    services: { uygulama },
    secrets: Object.fromEntries(
      dosyalar.map(({ dosya }) => [gizliAdi(dosya), { file: `${gizliKlasoru()}/${dosya}` }]),
    ),
    networks: { [sahipAgi]: { name: sahipAgi, external: true } },
  };
};

// --- Sunucudaki betikler ---

// Veritabanı ve kullanıcısı, sitelerinkiyle aynı betikle (gizli bilgi dosyasındaki adresle) açılır.
export const sahipVeritabaniAcmaBetigi = (): string =>
  veritabaniAcmaKomutBetigi({
    ortam: sahipOrtami,
    baslik: `${sahipOrtami}/${sahipAdi}`,
    ad: sahipVeritabani,
    dosya: `${gizliKlasoru()}/${gizliBilgiler.VERITABANI_ADRESI.dosya}`,
    parcalar: veritabaniParcalari("VERITABANI_ADRESI", sahipVeritabani),
  });

// Sahip panelinin sunucu aracını geçici kutuda çalıştırır (sahip-paneli/sunucuda.ts): sahip panelinin kullanıcısıyla,
// ağında ve yalnız veritabanı adresinin dosyasıyla. Günlük tutulmaz: hesap açmanın ve şifre yenilemenin çıktısı şifreyi
// taşır.
export const sahipAraciBetigi = (
  goruntu: string,
  islem:
    | "guncelle"
    | "hesap-sayisi"
    | { hesapAc: string }
    | { sifreYenile: { ikiAsamaSifirla: boolean } },
): string => {
  if (!/^[a-z0-9.:_@-]+$/.test(goruntu)) throw new Error(`Geçersiz görüntü: ${goruntu}`);
  if (
    typeof islem !== "string" &&
    "hesapAc" in islem &&
    !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}$/.test(islem.hesapAc)
  ) {
    throw new Error(`Geçersiz e-posta: ${islem.hesapAc}`);
  }
  const argumanlar =
    typeof islem === "string"
      ? islem
      : "hesapAc" in islem
        ? `hesap-ac ${islem.hesapAc}`
        : islem.sifreYenile.ikiAsamaSifirla
          ? "sifre-yenile iki-asama-sifirla"
          : "sifre-yenile";
  const dosya = `${gizliKlasoru()}/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  const ic = `/run/secrets/${gizliBilgiler.VERITABANI_ADRESI.dosya}`;
  return `set -eu
docker run --rm --log-driver none --network ${sahipAgi} --user ${sahipKullanicisi}:${sahipKullanicisi} --read-only --cap-drop ALL --security-opt no-new-privileges:true -v ${dosya}:${ic}:ro -e VERITABANI_ADRESI${dosyaEki}=${ic} ${goruntu} node sahip/sunucuda.mjs ${argumanlar}
`;
};

// Yayının kutusunu açar, sağlık ucunu kutunun içinden okur. Son satır: saglik=<yanıt>.
export const sahipKutusunuAcmaBetigi = (
  no: number,
  tanim: ReturnType<typeof sahipKutuTanimi>,
  goruntuKimligi: string,
): string => {
  if (!/^sha256:[0-9a-f]{64}$/.test(goruntuKimligi)) {
    throw new Error(`Geçersiz görüntü kimliği: ${goruntuKimligi}`);
  }
  const icerik = `${JSON.stringify(tanim, null, 2)}\n`;
  if (icerik.includes("SAHIP_DOSYA_SONU")) throw new Error("Kutu tanımı ayrılmış satır içeriyor.");
  const d = yayinKlasoru(no);
  return `set -eu
d=${d}
sudo install -d -m 0755 -o root -g root /srv/altyapi ${sahipKlasoru} ${sahipKutusununKlasorleri.map(({ kaynak }) => kaynak).join(" ")}
sudo rm -rf "$d"
sudo install -d -m 0755 -o root -g root "$d"
sudo tee "$d/compose.json" >/dev/null <<'SAHIP_DOSYA_SONU'
${icerik}SAHIP_DOSYA_SONU
sudo chmod 0644 "$d/compose.json"
docker tag ${goruntuKimligi} ${sahipGoruntusu(no)}
h=$(mktemp)
trap 'rm -f "$h"' EXIT
if ! docker compose -f "$d/compose.json" up -d --wait --wait-timeout 150 --quiet-pull </dev/null >/dev/null 2>"$h"; then
  echo "HATA sahip panelinin yeni kutusu sağlıklı açılmadı:" >&2
  tail -3 "$h" >&2
  docker logs --tail 5 ${sahipKutusu(no)} >&2 2>&1 || true
  exit 1
fi
printf 'saglik=%s\\n' "$(docker exec ${sahipKutusu(no)} node -e "fetch('http://127.0.0.1:3000${saglikYolu}').then((y)=>y.text()).then((t)=>process.stdout.write(t),()=>process.stdout.write('{}'))")"
`;
};

export const sahipYayiniSilmeBetigi = (no: number): string => `set -u
d=${yayinKlasoru(no)}
if [ -f "$d/compose.json" ]; then docker compose -f "$d/compose.json" down --timeout 10 </dev/null >/dev/null 2>&1 || true; fi
docker rm -f ${sahipKutusu(no)} >/dev/null 2>&1 || true
docker image rm ${sahipGoruntusu(no)} >/dev/null 2>&1 || true
sudo rm -rf "$d"
`;

export const sahipKutusunuDurdurmaBetigi = (no: number): string => `set -u
d=${yayinKlasoru(no)}
if [ -f "$d/compose.json" ]; then docker compose -f "$d/compose.json" down --timeout 10 </dev/null >/dev/null 2>&1 || true; fi
docker rm -f ${sahipKutusu(no)} >/dev/null 2>&1 || true
`;

// --- Kayıt ---

const kayitlariOku = (ipv4: string): YayinKaydi[] => {
  const sonuc = sshKomutu(ipv4, `sudo sh -c 'cat ${sahipKlasoru}/kayit.jsonl 2>/dev/null || true'`);
  if (sonuc.status !== 0)
    throw new Error(`Sahip panelinin kaydı okunamadı: ${sonuc.stderr.trim()}`);
  return kayitlariCoz(sonuc.stdout);
};

const kayitEkle = (ipv4: string, kayit: YayinKaydi): void => {
  const sonuc = sshKomutu(
    ipv4,
    `sudo install -d -m 0755 -o root -g root ${sahipKlasoru} && sudo sh -c 'cat >> ${sahipKlasoru}/kayit.jsonl'`,
    { girdi: `${JSON.stringify(kayit)}\n` },
  );
  if (sonuc.status !== 0)
    throw new Error(`Sahip panelinin kaydı yazılamadı: ${sonuc.stderr.trim()}`);
};

const sunucudakiYayinlar = (ipv4: string): number[] => {
  const sonuc = sshKomutu(
    ipv4,
    `sudo sh -c 'if [ -d ${sahipKlasoru} ]; then for d in ${sahipKlasoru}/*/; do [ -d "$d" ] && basename "$d"; done; fi; true'`,
  );
  if (sonuc.status !== 0) throw new Error(`Yayın klasörleri okunamadı: ${sonuc.stderr.trim()}`);
  return sonuc.stdout
    .split("\n")
    .map((satir) => satir.trim())
    .filter((ad) => /^[1-9]\d*$/.test(ad))
    .map(Number);
};

// Yeni numara kayıttan, klasörlerden ve etkin yayından büyüktür.
export const sahipYeniNumara = (
  kayitlar: YayinKaydi[],
  klasorler: number[],
  etkin?: number,
): number => Math.max(0, ...kayitlar.map((k) => k.no), ...klasorler, etkin ?? 0) + 1;

// Saklananlar: etkin yayın ve ondan önceki son başarılı yayın.
export const sahipSaklanacaklar = (kayitlar: YayinKaydi[], etkin: number): number[] => [
  ...new Set([
    etkin,
    ...kayitlar
      .filter((k) => k.sonuc === "basarili" && k.no !== etkin)
      .map((k) => k.no)
      .sort((a, b) => b - a)
      .slice(0, sahipSaklananYayin - 1),
  ]),
];

const etkinYaz = (ipv4: string, no: number): void => {
  const sonuc = sshKomutu(
    ipv4,
    `sudo sh -c 'printf "%s\\n" ${no} > ${sahipKlasoru}/.etkin.yeni && mv -f ${sahipKlasoru}/.etkin.yeni ${sahipKlasoru}/etkin'`,
  );
  if (sonuc.status !== 0 && sahipEtkiniOku(ipv4) !== no) {
    throw new Error(`etkin yazılamadı: ${sonuc.stderr.trim()}`);
  }
};

const disaridanSaglik = async (ipv4: string, surum: string): Promise<string | undefined> => {
  let hata: string | undefined = "yanıt yok";
  for (let deneme = 0; deneme < 45 && hata; deneme++) {
    const yanit = await disaridanAdresIste(ipv4, sahipAdresi, saglikYolu);
    hata =
      yanit.durum === 200
        ? saglikHatasi(saglikCoz(yanit.govde), surum)
        : `${sahipAdresi} ${yanit.durum || "yanıt vermedi"}`;
    if (hata) await new Promise((bekle) => setTimeout(bekle, 2000));
  }
  return hata;
};

const tekSatir = (metin: string): string => metin.replace(/\s+/g, " ").trim().slice(0, 400);

// --- Yayın ---

export const sahipPaneliniYayinla = (girdi: {
  ipv4: string;
  etiket: string;
  kayit: string;
  surum: string;
  yaz?: (satir: string) => void;
}): Promise<YayinKaydi> => yayinKilidiyle(girdi.ipv4, () => yayinlaKilitli(girdi));

const yayinlaKilitli = async ({
  ipv4,
  etiket,
  kayit: kayitKimligi,
  surum,
  yaz = () => {},
}: {
  ipv4: string;
  etiket: string;
  kayit: string;
  surum: string;
  yaz?: (satir: string) => void;
}): Promise<YayinKaydi> => {
  const kayitlar = kayitlariOku(ipv4);
  const onceki = sahipEtkiniOku(ipv4);
  const no = sahipYeniNumara(kayitlar, sunucudakiYayinlar(ipv4), onceki);
  const kayit: YayinKaydi = {
    no,
    tur: "yayin",
    etkin: no,
    kayit: kayitKimligi,
    surum,
    goruntu: "",
    zaman: new Date().toISOString(),
    sonuc: "basarisiz",
    degisiklikToplami: null,
    degisiklikNotlari: [],
    bellekSiniri: siteKutusuBellegi,
  };
  let kutuAcildi = false;
  let onKapiDegisti = false;
  let trafikGecti = false;
  const siteler = yayindakiSiteleriOku(ipv4);
  try {
    yaz(`yayın       sahip paneli ${no} (sürüm ${surum}, kayıt ${kayitKimligi.slice(0, 12)})`);
    kayit.cekirdekIzi = cekirdekIzi(kok, kayitKimligi);
    const cakisma = surumCakismasi(surum, kayit.cekirdekIzi, butunKayitlariOku(ipv4), (k) =>
      cekirdekIzi(kok, k),
    );
    if (cakisma) throw new Error(cakisma);
    // Görüntü yayınlanan sürümle denetlenir: yedeklerden kurulumda (kart 0445) eski sürüm yayınlanır.
    const hatalar = goruntuyuDenetle(etiket, [], surum);
    if (hatalar.length > 0) throw new Error(`Görüntü denetimden geçmedi: ${hatalar.join("; ")}`);
    const hataIzlemeAdresi = projeAdresiniHazirla(ipv4, sahipOrtami, sahipAdi);
    yaz("hazır       sahip paneli hata izleme projesi");
    for (const satir of sunucudaCalistir(ipv4, sahipUretmeBetigi(sahipOrtami)).split("\n")) {
      if (satir.trim()) yaz(satir);
    }
    // Veritabanı kutusu sahip panelinin ağına bağlı değilse ağ canlı bağlanır, kutu yeniden kurulmaz (kart 0355).
    veritabaniKutusunuKur(ipv4, sahipOrtami, yaz);
    yaz(sunucudaCalistir(ipv4, sahipVeritabaniAcmaBetigi()).trim());
    const { kimlik: goruntu, etiket: sunucudakiEtiket } = goruntuyuGonder(ipv4, etiket, surum);
    kayit.goruntu = goruntu;
    const guncelleme = sunucudaCalistir(ipv4, sahipAraciBetigi(sunucudakiEtiket, "guncelle"));
    const sayilar = guncelleme.match(/guncellendi \S+ yeni=(\d+) toplam=(\d+)/);
    if (!sayilar) throw new Error(`Değişiklikler uygulanamadı: ${guncelleme.trim()}`);
    kayit.degisiklikToplami = Number(sayilar[2]);
    yaz(`güncellendi ${sahipVeritabani} yeni=${sayilar[1]} toplam=${sayilar[2]}`);

    const epostaAnahtari =
      sshKomutu(ipv4, `sudo test -s ${sahipEpostaAnahtariYolu()}`).status === 0;
    yaz(
      epostaAnahtari
        ? "bağlı       bekçilerin e-posta anahtarı"
        : `bilgi       bekçilerin e-posta anahtarı sunucuda yok, uyarılar e-postasız (pnpm sunucu-sahip-eposta-anahtari)`,
    );
    const denetimAnahtari =
      sshKomutu(ipv4, `sudo test -s ${sahipDenetimAnahtariYolu()}`).status === 0;
    yaz(
      denetimAnahtari
        ? "bağlı       denetimin rapor anahtarı"
        : "bilgi       denetimin rapor anahtarı sunucuda yok, rapor gelmez (pnpm sunucu-sahip-denetim-anahtari)",
    );
    const olayAnahtari =
      sshKomutu(ipv4, `sudo test -s ${sahipEpostaOlayAnahtariYolu()}`).status === 0;
    yaz(
      olayAnahtari
        ? "bağlı       e-posta olaylarının imza anahtarı"
        : "bilgi       e-posta olaylarının imza anahtarı sunucuda yok, teslim durumu bilinmez (pnpm sunucu-sahip-eposta-olay-anahtari)",
    );
    kutuAcildi = true;
    const cikti = sunucudaCalistir(
      ipv4,
      sahipKutusunuAcmaBetigi(
        no,
        sahipKutuTanimi(no, hataIzlemeAdresi, { epostaAnahtari, denetimAnahtari, olayAnahtari }),
        goruntu,
      ),
    );
    const icHata = saglikHatasi(saglikCoz(cikti.match(/^saglik=(.*)$/m)?.[1] ?? ""), surum);
    if (icHata) throw new Error(`yeni kutu: ${icHata}`);
    yaz(`sağlıklı    ${sahipKutusu(no)}`);
    onKapiDegisti = true;
    onKapiyiKur(ipv4, siteler, {}, { sahip: no });
    const disHata = await disaridanSaglik(ipv4, surum);
    if (disHata) throw new Error(`dışarıdan: ${disHata}`);
    etkinYaz(ipv4, no);
    trafikGecti = true;
    kayit.sonuc = "basarili";
    yaz(`trafik      ${sahipAdresi} → ${no}`);
  } catch (hata) {
    kayit.neden = tekSatir((hata as Error).message);
    if (onKapiDegisti) {
      try {
        onKapiyiKur(ipv4, siteler, {}, { sahip: onceki });
      } catch (geri) {
        kayit.neden += ` | ön kapı eski hâline döndürülemedi (kurtarma: pnpm sunucu-kur --onayli): ${tekSatir((geri as Error).message)}`;
      }
    }
    if (kutuAcildi) sshKomutu(ipv4, "bash -s", { girdi: sahipYayiniSilmeBetigi(no) });
  }
  if (trafikGecti) {
    try {
      if (onceki !== undefined) sunucudaCalistir(ipv4, sahipKutusunuDurdurmaBetigi(onceki));
      const saklanan = sahipSaklanacaklar([...kayitlar, kayit], no);
      for (const eski of sunucudakiYayinlar(ipv4)) {
        if (!saklanan.includes(eski)) sunucudaCalistir(ipv4, sahipYayiniSilmeBetigi(eski));
      }
    } catch (hata) {
      kayit.neden = `uyarı: eski yayınlar temizlenemedi: ${tekSatir((hata as Error).message)}`;
    }
  }
  kayit.zaman = new Date().toISOString();
  kayitEkle(ipv4, kayit);
  return kayit;
};

// Altyapı sahibinin hesabını açar (yalnız bir kez). Çıktı şifreyi taşır: yalnız kullanıcının terminaline yazılır.
export const sahipHesabiAcBetigi = (ipv4: string, eposta: string): string => {
  const no = sahipEtkiniOku(ipv4);
  if (no === undefined)
    throw new Error("Sahip paneli yayında değil. Önce: pnpm sahip-paneli-yayinla");
  return sahipAraciBetigi(sahipGoruntusu(no), { hesapAc: eposta });
};

// Kart 0408: sunucuda şifreyi yeniden üretir (isteğe bağlı iki aşamalı girişi de sıfırlar).
export const sahipSifreYenileBetigi = (ipv4: string, ikiAsamaSifirla: boolean): string => {
  const no = sahipEtkiniOku(ipv4);
  if (no === undefined)
    throw new Error("Sahip paneli yayında değil. Önce: pnpm sahip-paneli-yayinla");
  return sahipAraciBetigi(sahipGoruntusu(no), { sifreYenile: { ikiAsamaSifirla } });
};
