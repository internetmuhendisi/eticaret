// Sahip panelinin sunucu denetimindeki ölçümleri (kart 0398, karar 0237). Her ölçümün metni "sahip paneli" ile
// başlar: yayın komutu yalnız bunlar kırmızıyken sürer (sahip-paneli-yayinla.mts). Karar kuralları saf işlevdir,
// testleri komutlar/testler/sahip-paneli-yayini.test.ts.
import {
  kutuKisitHatalari,
  kutuOlcumBicimi,
  sahipAdresi,
  sahipEtkiniCoz,
  sahipEtkinKomutu,
} from "./on-kapi.mts";
import { sahipAgi, sahipKlasoru, sahipKutusu, sahipOlcumOneki } from "./sahip-paneli-adlari.mts";
import { sahipKutuTanimi } from "./sahip-paneli-yayini.mts";
import { sshKomutu } from "./sunucu.mts";
import { portuKapali } from "./sunucu-veritabani.mts";
import { disaridanAdresIste, kayitlariCoz, saglikCoz, saglikHatasi } from "./yayin.mts";

type Olcum = (tamam: boolean, metin: string, ayrinti?: string) => void;

// Kutunun bağlantıları (kart 0399): gizli bilgiler dışında yalnız tanımdaki iki klasör, ikisi de salt okunur.
// Biçim: "<kaynak>><kutudaki yer>><yazılabilir mi>" boşlukla ayrılır.
export const sahipBaglantiBicimi = "{{range .Mounts}}{{.Source}}>{{.Destination}}>{{.RW}} {{end}}";
export const sahipBaglantiHatalari = (satir: string, no: number): string[] => {
  const beklenen = new Set(
    sahipKutuTanimi(no).services.uygulama.volumes.map((v) => v.replace(/:ro$/, "")),
  );
  const hatalar: string[] = [];
  const gorulen = new Set<string>();
  for (const parca of satir.trim().split(" ").filter(Boolean)) {
    const [kaynak = "", hedef = "", yazilabilir = ""] = parca.split(">");
    if (hedef.startsWith("/run/secrets/")) continue;
    const ad = `${kaynak}:${hedef}`;
    if (!beklenen.has(ad)) hatalar.push(`beklenmeyen bağlantı ${ad}`);
    else if (yazilabilir !== "false") hatalar.push(`${ad} yazılabilir`);
    gorulen.add(ad);
  }
  for (const ad of beklenen) if (!gorulen.has(ad)) hatalar.push(`bağlantı yok: ${ad}`);
  return hatalar;
};

// Kutunun gerçek ayarı: kutuOlcumBicimi|sağlık|portlar|ağlar|bağlantılar.
export const sahipKutusuHatalari = (satir: string, no: number): string[] => {
  const alanlar = satir.split("|");
  const [saglik = "", portlar = "", aglar = "", baglantilar = ""] = alanlar.slice(-4);
  return [
    ...kutuKisitHatalari(alanlar.slice(0, -4).join("|"), sahipKutuTanimi(no).services.uygulama),
    ...sahipBaglantiHatalari(baglantilar, no),
    ...(saglik === "healthy" ? [] : [`sağlık ${saglik || "yok"}`]),
    ...(portuKapali(portlar) ? [] : [`açık port ${portlar}`]),
    ...(aglar.trim() === sahipAgi
      ? []
      : [`ağlar ${aglar.trim() || "yok"}, beklenen yalnız ${sahipAgi}`]),
  ];
};

// Dışarıdan görünüş: sağlık ucu etkin yayının sürümünü ve ayakta veritabanını söyler, sayfalar arama motorlarına
// kapalıdır (başlık ve robots.txt), giriş sayfası açılır.
export const sahipDisaridanHatalari = (olcum: {
  saglik: { durum: number; govde: string };
  giris: { durum: number; robots: string | undefined };
  robotsTxt: { durum: number; govde: string };
  surum: string | undefined;
}): string[] => {
  const hatalar: string[] = [];
  if (olcum.surum === undefined) hatalar.push("etkin yayının kaydı yok");
  else if (olcum.saglik.durum !== 200)
    hatalar.push(`sağlık ucu ${olcum.saglik.durum || "yanıt vermedi"}`);
  else {
    const hata = saglikHatasi(saglikCoz(olcum.saglik.govde), olcum.surum);
    if (hata) hatalar.push(hata);
  }
  if (olcum.giris.durum !== 200)
    hatalar.push(`giriş sayfası ${olcum.giris.durum || "yanıt vermedi"}`);
  if (!/noindex/.test(olcum.giris.robots ?? ""))
    hatalar.push("giriş sayfası arama motorlarına açık");
  if (olcum.robotsTxt.durum !== 200 || !/Disallow: \/\s*$/m.test(olcum.robotsTxt.govde)) {
    hatalar.push("robots.txt siteyi kapatmıyor");
  }
  return hatalar;
};

export const sahipPaneliniOlc = async (kayit: { ipv4: string }, olcum: Olcum): Promise<void> => {
  const etkin = sshKomutu(kayit.ipv4, sahipEtkinKomutu);
  let no: number | undefined;
  try {
    no = etkin.status === 0 ? sahipEtkiniCoz(etkin.stdout) : undefined;
  } catch {
    no = undefined;
  }
  olcum(no !== undefined, `${sahipOlcumOneki} yayında`, etkin.stderr.trim() || etkin.stdout.trim());
  if (no === undefined) return;
  const kutu = sshKomutu(
    kayit.ipv4,
    `docker inspect ${sahipKutusu(no)} --format '${kutuOlcumBicimi}|{{.State.Health.Status}}|{{json .HostConfig.PortBindings}}|{{range $ag, $_ := .NetworkSettings.Networks}}{{$ag}} {{end}}|${sahipBaglantiBicimi}'`,
  );
  const kutuHatalari =
    kutu.status === 0
      ? sahipKutusuHatalari(kutu.stdout.trim(), no)
      : [kutu.stderr.trim() || "kutu yok"];
  olcum(
    kutuHatalari.length === 0,
    `${sahipOlcumOneki} kutusu sağlıklı: kök olmayan kullanıcı, salt okunur, yetkisiz, yeniden başlayınca açılır, portu kapalı, yalnız kendi ağında, yalnız sunucu kayıtları salt okunur bağlı`,
    kutuHatalari.join("; "),
  );
  const kayitlar = sshKomutu(
    kayit.ipv4,
    `sudo sh -c 'cat ${sahipKlasoru}/kayit.jsonl 2>/dev/null || true'`,
  );
  const surum = kayitlariCoz(kayitlar.stdout)
    .filter((k) => k.no === no && k.sonuc === "basarili")
    .at(-1)?.surum;
  const [saglik, giris, robotsTxt] = await Promise.all([
    disaridanAdresIste(kayit.ipv4, sahipAdresi, "/kapi/herkese-acik/saglik"),
    disaridanAdresIste(kayit.ipv4, sahipAdresi, "/giris"),
    disaridanAdresIste(kayit.ipv4, sahipAdresi, "/robots.txt"),
  ]);
  const disHatalar = sahipDisaridanHatalari({
    saglik,
    giris: { durum: giris.durum, robots: [giris.basliklar["x-robots-tag"]].flat().join(",") },
    robotsTxt,
    surum,
  });
  olcum(
    disHatalar.length === 0,
    `${sahipOlcumOneki} ${sahipAdresi} şifreli açılıyor, sağlık ucu sürümü ve veritabanını söylüyor, arama motorlarına kapalı`,
    disHatalar.join("; "),
  );
};
