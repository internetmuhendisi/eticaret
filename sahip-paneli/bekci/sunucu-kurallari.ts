// Sunucu denetimiyle bekçilerin ortak kuralları (kart 0400, karar 0241). Sunucu denetimi (komutlar/) ve sahip
// panelinin bekçileri aynı işlevleri kullanır: bir kural ikinci kez yazılmaz. Bu dosya komut dosyalarını içe aktarmaz
// (sahip panelinin derlemesine girer); adlar burada tek yerde durur, komutlar onları buradan alır.

// --- Adlar ---

// Ön kapının ortak ağı ve kutuları (komutlar/on-kapi.mts).
export const onKapiAgi = "altyapi";
export const onKapiKutusu = "on-kapi";
export const onKapiYoklamaKutusu = "on-kapi-yoklama";
// Hata izleme aracı tek ortamda çalışır (karar 0036).
export const hataIzlemeOrtami = "deneme";
export const hataIzlemeAgi = `altyapi-hata-izleme-${hataIzlemeOrtami}`;
export const hataIzlemeKutusu = `hata-izleme-${hataIzlemeOrtami}`;
// Sahip panelinin ağı ve kutusu (komutlar/sahip-paneli-adlari.mts, karar 0237).
export const sahipOrtami = "deneme" as const;
export const sahipAgi = `altyapi-sahip-${sahipOrtami}`;
export const sahipKutusuOneki = "altyapi--sahip";
export const veritabaniKutusuAdi = (ortam: string): string => `veritabani-${ortam}`;
// Sitenin ağı ve kutuları; kod adının denetimi çağıranın işidir (komutlar/on-kapi.mts siteAgiAdi).
export const siteninAgi = (ortam: string, kodAdi: string): string => `site-${ortam}-${kodAdi}`;
export const siteninKutusu = (ortam: string, kodAdi: string, no: number): string =>
  `${siteninAgi(ortam, kodAdi)}-${no}`;
export const arkaPlanKutusu = (kutu: string): string => `${kutu}-arka-plan`;

// --- Disk ---

// Diskin doluluk sınırı (yüzde). Dosyalar sunucunun diskinde durur; dolarsa nesne deposuna geçilir
// (karar 0058). df -P çıktısının son satırı okunur.
export const diskDolulukSiniri = 85;
export const diskDolulugu = (dfCiktisi: string): number | undefined => {
  const yuzde = dfCiktisi.trim().split("\n").at(-1)?.split(/\s+/)[4];
  return yuzde !== undefined && /^[0-9]+%$/.test(yuzde) ? Number.parseInt(yuzde, 10) : undefined;
};

// --- Sertifika ---

// Sertifikanın kalan günü. Caddy sertifikayı süresinin son üçte birinde yeniler; 14 günden az
// kaldıysa yenileme çalışmıyor demektir.
export const sertifikaSiniri = 14;
export const kalanGun = (bitis: string, simdi = new Date()): number =>
  Math.floor((new Date(bitis).getTime() - simdi.getTime()) / 86_400_000);

// --- Sağlık ucu ---

export type Saglik = { cekirdekSurumu?: string; veritabani?: string; ikiAsamaAnahtari?: string };

export const saglikCoz = (metin: string): Saglik => {
  try {
    const yanit = JSON.parse(metin) as { veri?: Saglik };
    return yanit.veri ?? {};
  } catch {
    return {};
  }
};

export const saglikHatasi = (saglik: Saglik, surum: string): string | undefined => {
  if (saglik.cekirdekSurumu !== surum) {
    return `sağlık ucu sürümü ${saglik.cekirdekSurumu ?? "söylemiyor"}, beklenen ${surum}`;
  }
  if (saglik.veritabani !== "ayakta") {
    return `sağlık ucu veritabanını ${saglik.veritabani ?? "bilmiyor"} gösteriyor`;
  }
  // Kart 0054: anahtar kurulu iki aşamalı girişleri açmıyorsa yöneticiler giremez. Alanı söylemeyen eski çekirdek
  // ölçmez.
  if (saglik.ikiAsamaAnahtari === "kapali") {
    return "iki aşamalı giriş anahtarı kurulu girişleri açmıyor (anahtar kayıp ya da yanlış; karar 0259'un gizli kopyasından geri konur)";
  }
  return undefined;
};

// --- Ağlar ---

export type YayindakiSite = { ortam: string; kodAdi: string };

// Sunucuda olması gereken ağlar (kart 0353): Docker'ın kendi üç ağı, ön kapının ortak ağı, hata izlemenin ve sahip
// panelinin ağı ve her veritabanı ortamındaki sitelerin ağları. Başka her ağ sahipsizdir.
export const dockerinAglari = ["bridge", "host", "none"] as const;
export const beklenenAglar = (siteler: YayindakiSite[]): Set<string> =>
  new Set<string>([
    ...dockerinAglari,
    onKapiAgi,
    hataIzlemeAgi,
    sahipAgi,
    ...siteler.map(({ ortam, kodAdi }) => siteninAgi(ortam, kodAdi)),
  ]);
export const tanimsizAglar = (aglar: string[], siteler: YayindakiSite[]): string[] => {
  const beklenen = beklenenAglar(siteler);
  return aglar
    .map((ag) => ag.trim())
    .filter((ag) => ag && !beklenen.has(ag))
    .map((ag) => `tanımsız ağ ${ag}`);
};

// --- Kutular ---

export type Kutu = { ad: string; durum: string; saglik: string };
export type EtkinSite = YayindakiSite & { etkin: number };

// Sunucuda çalışması gereken kutular: ön kapı ve yoklaması, hata izleme, her ortamın veritabanı, her yayındaki
// sitenin etkin yayınının iki kutusu (uygulama, arka plan) ve sahip panelinin etkin yayını.
export const beklenenKutular = (siteler: EtkinSite[], sahipEtkin: number | null): string[] => {
  const ortamlar = new Set<string>([sahipOrtami, ...siteler.map((s) => s.ortam)]);
  return [
    onKapiKutusu,
    onKapiYoklamaKutusu,
    hataIzlemeKutusu,
    ...[...ortamlar].sort().map(veritabaniKutusuAdi),
    ...siteler.flatMap(({ ortam, kodAdi, etkin }) => {
      const kutu = siteninKutusu(ortam, kodAdi, etkin);
      return [kutu, arkaPlanKutusu(kutu)];
    }),
    ...(sahipEtkin === null ? [] : [`${sahipKutusuOneki}-${sahipEtkin}`]),
  ];
};

// Kısa ömürlü kutular sahipsiz sayılmaz: Docker'ın kendi verdiği adlar (yedeğin "docker run --rm" kutuları) ve
// provanın geçici kutusu. Bir yayın sırasında yeni yayının kutusu da kısa süre beklenenin dışındadır; uyarı art arda
// iki çalışma ister (karar 0241).
const geciciKutu = (ad: string): boolean =>
  /^[a-z]+_[a-z]+$/.test(ad) || /^yedek-prova-\d+$/.test(ad);

// Kutuların sorunları: eksik, çalışmayan, sağlıksız ve sahipsiz kutu. Sağlık denetimi "başlıyor" iken sorun değildir.
export const kutuHatalari = (kutular: Kutu[], beklenen: string[]): string[] => {
  const adlar = new Map(kutular.map((k) => [k.ad, k]));
  const hatalar: string[] = [];
  for (const ad of beklenen) {
    const kutu = adlar.get(ad);
    if (kutu === undefined) hatalar.push(`${ad} yok`);
    else if (kutu.durum !== "running") hatalar.push(`${ad} ${kutu.durum}`);
    else if (kutu.saglik === "unhealthy") hatalar.push(`${ad} sağlıksız`);
  }
  const beklenenler = new Set(beklenen);
  for (const { ad } of kutular) {
    if (!beklenenler.has(ad) && !geciciKutu(ad)) hatalar.push(`tanımsız kutu ${ad}`);
  }
  return hatalar;
};
