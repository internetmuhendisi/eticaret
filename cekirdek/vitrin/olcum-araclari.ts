// Ölçüm aracının tarayıcıda yüklenmesi (kart 0370, karar 0219). Yalnız çerez bandı, ziyaretçi aracın grubuna izin
// verince çağırır: izin yoksa betik hiç istenmez. Aracın kodu burada tek yerdedir; mağaza sahibi yalnız kimliği
// girer (betik yapıştırılmaz). Bir araç sayfa başına bir kez yüklenir. İzin geri alınınca yüklenmiş betik o sayfada
// kalır, sonraki sayfada istenmez.
import { type OlcumAraci, olcumAraclari } from "../kayitlar/cerezler";
import { olcumOlayiOlayi, satisOlcumAraci } from "../kayitlar/olcum-olaylari";
import { olcumKuyrugunuBosalt } from "./olcum-olayi";
import { gaOlayi, type OlcumParasi } from "./olcum-olayi-ga";

type OlcumPenceresi = Window & {
  dataLayer?: unknown[];
  gtag?: (...degerler: unknown[]) => void;
  fbq?: ((...degerler: unknown[]) => void) & {
    queue?: unknown[];
    loaded?: boolean;
    version?: string;
  };
  _fbq?: unknown;
};

const betikEkle = (adres: string) => {
  const betik = document.createElement("script");
  betik.async = true;
  betik.src = adres;
  document.head.appendChild(betik);
};

// Satış olayları (kart 0474, karar 0272): sayfanın kuyruğundaki ve sonra gelen olaylar araca gider. Yalnız satış ölçüm
// aracı yüklenince bağlanır; izin yoksa bu kod hiç yüklenmez.
const satisOlaylariniBagla = (gonder: (...degerler: unknown[]) => void, para: OlcumParasi) => {
  const bosalt = () => {
    for (const olay of olcumKuyrugunuBosalt()) gonder("event", ...gaOlayi(olay, para));
  };
  bosalt();
  window.addEventListener(olcumOlayiOlayi, bosalt);
};

export const olcumAraciniYukle = (arac: OlcumAraci, kimlik: string, para: OlcumParasi): void => {
  const adres = olcumAraclari[arac].betik(kimlik);
  // Sayfada betiği olan araç yeniden kurulmaz.
  if ([...document.scripts].some((betik) => betik.src === adres)) return;
  const p = window as OlcumPenceresi;
  if (arac === "google-analytics") {
    p.dataLayer = p.dataLayer ?? [];
    // Google'ın gtag kalıbı: arguments nesnesi kuyruğa girer.
    p.gtag = function gtag() {
      // biome-ignore lint/complexity/noArguments: gtag kuyruğu arguments nesnesini bekler.
      p.dataLayer?.push(arguments);
    };
    p.gtag("js", new Date());
    p.gtag("config", kimlik);
    if (arac === satisOlcumAraci) satisOlaylariniBagla(p.gtag, para);
  } else {
    const kuyruk: unknown[] = [];
    const fbq = Object.assign(
      (...degerler: unknown[]) => {
        kuyruk.push(degerler);
      },
      { queue: kuyruk, loaded: true, version: "2.0" },
    );
    p.fbq = fbq;
    p._fbq = fbq;
    fbq("init", kimlik);
    fbq("track", "PageView");
  }
  betikEkle(adres);
};

// İzin geri alınınca aracın sitenin alanına yazdığı çerezler silinir (alt alan adındaki ve üst alandaki yazılışlar da).
export const olcumAracininCerezleriniSil = (arac: OlcumAraci): void => {
  const onekler = olcumAraclari[arac].cerezOnekleri;
  const parcalar = window.location.hostname.split(".");
  const alanlar = [
    "",
    ...parcalar.slice(0, -1).map((_, sira) => `; Domain=.${parcalar.slice(sira).join(".")}`),
  ];
  for (const parca of document.cookie.split("; ")) {
    const ad = parca.split("=")[0] ?? "";
    if (!onekler.some((onek) => ad.startsWith(onek))) continue;
    for (const alan of alanlar) {
      // biome-ignore lint/suspicious/noDocumentCookie: aracın çerezi izin geri alınınca silinir.
      document.cookie = `${ad}=; Max-Age=0; Path=/${alan}`;
    }
  }
};
