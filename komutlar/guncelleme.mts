// Bir siteyi güncellemenin tarifi ve kuralları (kart 0403, karar 0236, 0246). Adımlar tek tanımdadır
// (guncellemeAdimlari): komut (site-guncelle.mts), planın tablosu (planlar/komutlar.md, "2. Bir siteyi güncellemek")
// ve testler buradan okur. Buradaki işlevler saftır: sunucuya ve git'e dokunmaz, ölçümleri girdi olarak alır.
import { z } from "zod";
import {
  type GuncellemeSitesi,
  guncellenebilirMi,
} from "../cekirdek/ayar-semasi/guncelleme-saati.ts";
import { type AradakiSurumler, surumKarsilastir } from "../cekirdek/surum-notlari/bilgi.ts";
import { bekciAyari } from "../sahip-paneli/bekci/kontroller.ts";
import { etkinYigini, type YayinKaydi } from "../sahip-paneli/sunucu-kayitlari.ts";

// --- Süreler (karar 0236) ---

export const guncellemeSureleri = {
  // Deneme sitesinde sorunsuz bekleme: olağan sürümde 24 saat, güvenlik sürümünde 1 saat.
  denemeBeklemesiMs: 24 * 3_600_000,
  guvenlikBeklemesiMs: 3_600_000,
  // Yayından sonra gözlem ve yoklama aralığı (bekçiler beş dakikada bir çalışır).
  gozlemMs: 30 * 60_000,
  yoklamaMs: 5 * 60_000,
  // Hata izlemede "yeni hata": yayından önceki bu süre içinde görülmemiş olay.
  olayGecmisiMs: 7 * 24 * 3_600_000,
} as const;

// Deneme sitesi (karar 0007): her sürüm önce onda yayınlanır ve beklenir; kendisi güncellenirken bu koşul yoktur.
export const denemeSitesiKodu = "ornek-magaza";

// --- Adımlar ---

export type GuncellemeAdimKodu =
  | "onkosullar"
  | "istekler"
  | "kimlik"
  | "hat"
  | "yedek"
  | "yayin"
  | "gozlem"
  | "bildirim"
  | "kayit";

export type GuncellemeAdimi = {
  kod: GuncellemeAdimKodu;
  ad: string;
  yer: "bilgisayar" | "sunucu" | "github";
  // Onaysız çalışmayan adım: dışarıya giden ya da geri alınamaz iş (planlar/komutlar.md, ortak kurallar).
  onay: "her-zaman" | "yedektense" | "yok";
  oncekiler: GuncellemeAdimKodu[];
  denetim: string;
  geriAlis: string;
};

export const guncellemeAdimlari: readonly GuncellemeAdimi[] = [
  {
    kod: "onkosullar",
    ad: "Önkoşullar: sürüm, deneme sitesi, sitenin hâli",
    yer: "bilgisayar",
    onay: "yok",
    oncekiler: [],
    denetim:
      "Hedef sürüm (çekirdeğin sürümü ya da --surum) kimliktekinden yeni, çekirdekten yeni değil, büyük sürüm aynı; site açık, çalışan sürüm kimliktekiyle aynı, son bekçi raporlarında sorun ve açık uyarı yok; hedef sürüm deneme sitesinde bekleme süresi boyunca kesintisiz yayında kalmış, o dönemde uyarı açılmamış",
    geriAlis: "Hiçbir şey yazılmaz",
  },
  {
    kod: "istekler",
    ad: "Aradaki sürümlerin siteden istedikleri yapıldı",
    yer: "bilgisayar",
    onay: "her-zaman",
    oncekiler: ["onkosullar"],
    denetim: "Altyapı sahibi istekleri (site klasörü, ayar, gizli bilgi) yaptığını onayla bildirir",
    geriAlis: "İsteğin kendi geri alışı",
  },
  {
    kod: "kimlik",
    ad: "Kimlikte yeni sürüm: kayıt ve gönderme",
    yer: "github",
    onay: "her-zaman",
    oncekiler: ["onkosullar", "istekler"],
    denetim: "Kayıt öncesi kontroller; kayıt ana dala alınıp gönderilir",
    geriAlis: "Yeni kayıtla eski sürüm yazılır (gönderilmiş kayıt değiştirilmez)",
  },
  {
    kod: "hat",
    ad: "Kontrol hattı yeşil: site klasörü hedef şemadan ve sitenin testlerinden geçer",
    yer: "github",
    onay: "yok",
    oncekiler: ["kimlik"],
    denetim: "Gönderilen kaydın (ya da onu içeren ana dalın) hattı yeşil",
    geriAlis: "Gerekmez",
  },
  {
    kod: "yedek",
    ad: "Güncelleme saati, önkoşulların yeniden ölçümü ve yayından hemen önce yedek",
    yer: "sunucu",
    onay: "yok",
    oncekiler: ["hat"],
    denetim:
      'Satıştaki mağazada güncelleme saati; önkoşullar yeniden tutar; gece yedeğinin betiği "guncelleme-oncesi" türünde başarıyla biter',
    geriAlis: "Yedek saklama süresinde silinir",
  },
  {
    kod: "yayin",
    ad: "Yayın ve sağlık kontrolü",
    yer: "sunucu",
    onay: "yedektense",
    oncekiler: ["yedek"],
    denetim:
      "Yayın komutunun kilitleri, sağlık kontrolü içeriden ve dışarıdan; yarıda kalan yayın yeniden yapılmaz, etkin yayından okunur",
    geriAlis: 'pnpm geri-don ("yedekten" değişiklikte dönülmez, ileri düzeltilir)',
  },
  {
    kod: "gozlem",
    ad: "30 dakika gözlem: sağlık, bekçiler, hata izleme",
    yer: "sunucu",
    onay: "yok",
    oncekiler: ["yayin"],
    denetim:
      "Sağlık ucu art arda iki kez düşmez, yayından sonra sitede bekçi uyarısı açılmaz, sunucuda yayından önceki yedi günde görülmemiş hata gelmez; bozulursa yalnız bu site önceki yayına döner ve döndüğü ölçülür",
    geriAlis: "Gerekmez",
  },
  {
    kod: "bildirim",
    ad: "Mağaza sahibine panel bildirimi (görünür yenilik varsa)",
    yer: "sunucu",
    onay: "yok",
    oncekiler: ["gozlem"],
    denetim: "Bildirim aradaki sürümlerin mağaza sahibi notlarıyla bir kez yazılır",
    geriAlis: "Bildirim okunup silinir",
  },
  {
    kod: "kayit",
    ad: "Güncelleme kaydı ve tarihçe satırı",
    yer: "sunucu",
    onay: "yok",
    oncekiler: ["gozlem"],
    denetim: "Sahip panelinin okuduğu güncelleme kaydına bir satır eklenir",
    geriAlis: "Gerekmez",
  },
];

// Tarifin iç tutarlılığı: tekil kodlar, her önceki kendisinden önce.
export const guncellemeTarifiHatalari = (
  adimlar: readonly GuncellemeAdimi[] = guncellemeAdimlari,
): string[] => {
  const hatalar: string[] = [];
  const gorulen = new Set<string>();
  for (const adim of adimlar) {
    if (gorulen.has(adim.kod)) hatalar.push(`${adim.kod} iki kez`);
    for (const onceki of adim.oncekiler) {
      if (!gorulen.has(onceki)) hatalar.push(`${adim.kod}: ${onceki} kendisinden önce değil`);
    }
    gorulen.add(adim.kod);
  }
  return hatalar;
};

// --- Durum ---

export const guncellemeSonuclari = [
  "tamam",
  "yayin-basarisiz",
  "geri-donuldu",
  "ileri-duzeltilecek",
] as const;
export type GuncellemeSonucu = (typeof guncellemeSonuclari)[number];

export const guncellemeDurumuSemasi = z.strictObject({
  eski: z.string(),
  hedef: z.string(),
  yapilan: z.array(z.string()),
  kayit: z.string().optional(),
  // Yayın komutundan önceki an (ISO) ve yayının numarası.
  yayinBasi: z.string().optional(),
  yayinNo: z.number().optional(),
  gozlemBasi: z.string().optional(),
  sonuc: z.enum(guncellemeSonuclari).optional(),
  neden: z.string().optional(),
  // Sonucun sunucudaki güncelleme kaydına yazılıp yazılmadığı: yazılamadıysa sonraki çalışma yeniden dener.
  kayitYazildi: z.boolean().optional(),
});
export type GuncellemeDurumu = z.infer<typeof guncellemeDurumuSemasi>;

// Yeni güncellemenin başlangıcı. Biten ya da durmuş güncelleme sürmez. Geri dönülmüş ya da yayını düşmüş
// güncellemeden sonra kimlik o güncellemenin sürümündedir, site eski sürümde çalışır: yeni güncelleme çalışan
// sürümden başlar (karar 0246). Yarım güncelleme (ya da kaydı yazılamamış sonuç) başka bir hedefe sürülmez.
export const baslangicDurumu = (
  onceki: GuncellemeDurumu | undefined,
  kimlikSurumu: string,
  hedef: string,
): GuncellemeDurumu | { hata: string } => {
  if (onceki !== undefined && (onceki.sonuc === undefined || onceki.kayitYazildi === false)) {
    if (onceki.hedef !== hedef) {
      return {
        hata: `${onceki.hedef} güncellemesi yarım; istenen hedef ${hedef}: önce o güncelleme bitirilir.`,
      };
    }
    return onceki;
  }
  const calisan =
    onceki !== undefined &&
    onceki.hedef === kimlikSurumu &&
    (onceki.sonuc === "geri-donuldu" || onceki.sonuc === "yayin-basarisiz")
      ? onceki.eski
      : kimlikSurumu;
  return { eski: calisan, hedef, yapilan: [] };
};

export const adimGerekliMi = (adim: GuncellemeAdimi, aradaki: AradakiSurumler): boolean => {
  if (adim.kod === "istekler") return aradaki.istekler.length > 0;
  if (adim.kod === "bildirim") return aradaki.magazaSahibineGorunur.length > 0;
  return true;
};

export const onayGerekirMi = (adim: GuncellemeAdimi, aradaki: AradakiSurumler): boolean =>
  adim.onay === "her-zaman" || (adim.onay === "yedektense" && aradaki.yedektenDonus);

export type SiradakiGuncelleme =
  | { tur: "bitti" }
  | { tur: "durdu"; sonuc: GuncellemeSonucu }
  | { tur: "onay-gerekli"; adim: GuncellemeAdimi }
  | { tur: "calistir"; adim: GuncellemeAdimi };

// Sıradaki adım. Sonucu yazılmış güncelleme sürmez (tamam da durmuş sayılır): yeni güncelleme yeni durumla
// başlar. Gönderilmiş kaydın adımı (kimlik) yeniden onay istemez.
export const siradakiGuncellemeAdimi = (
  durum: GuncellemeDurumu,
  aradaki: AradakiSurumler,
  onaylar: readonly string[],
  adimlar: readonly GuncellemeAdimi[] = guncellemeAdimlari,
): SiradakiGuncelleme => {
  if (durum.sonuc !== undefined) return { tur: "durdu", sonuc: durum.sonuc };
  const yapilan = new Set(durum.yapilan);
  const adim = adimlar.find((a) => adimGerekliMi(a, aradaki) && !yapilan.has(a.kod));
  if (adim === undefined) return { tur: "bitti" };
  const gonderilmis = adim.kod === "kimlik" && durum.kayit !== undefined;
  if (onayGerekirMi(adim, aradaki) && !gonderilmis && !onaylar.includes(adim.kod)) {
    return { tur: "onay-gerekli", adim };
  }
  return { tur: "calistir", adim };
};

export const adimYapildi = (
  durum: GuncellemeDurumu,
  kod: GuncellemeAdimKodu,
): GuncellemeDurumu => ({
  ...durum,
  yapilan: durum.yapilan.includes(kod) ? durum.yapilan : [...durum.yapilan, kod],
});

// --- Önkoşullar ---

// Sitenin bekçideki hâli: her kontrolün son raporu ve uyarıları (sahip panelinin veritabanından, bekciDurumuBetigi).
export const bekciDurumuSemasi = z.object({
  // Bekçinin herhangi bir yerdeki son raporu: bekçi durmuşsa eski yeşil raporlar geçmesin.
  sonRapor: z.string().nullable(),
  raporlar: z.array(
    z.object({ kontrol: z.string(), sonuc: z.string(), neden: z.string().nullable() }),
  ),
  uyarilar: z.array(
    z.object({
      kontrol: z.string(),
      ilk_neden: z.string(),
      acilma: z.string(),
      kapanma: z.string().nullable(),
      // Uyarının bağlı olduğu, bilerek yapılan deneme diye işaretlenmiş olay (kart 0467, karar 0263); yoksa null.
      deneme_olayi: z.string().nullable().optional(),
    }),
  ),
});
export type BekciDurumu = z.infer<typeof bekciDurumuSemasi>;

// Bekçiler beş dakikada bir çalışır: üç tur kaçarsa bekçinin raporları bayattır.
export const bekciBayatlikMs = 15 * 60_000;
// Uyarı art arda iki kırmızı turda açılır: sorunun başlangıcından en geç bu kadar sonra (iki tur ve bir tur payı).
export const bekciUyariPayiMs = 15 * 60_000;
// Bekçilerin sunucuda ilk çalıştığı gün (kart 0400, tarihçe 2026-12-03). Bundan önceki dönemlerin uyarısı yoktur.
export const bekcilerinKurulusu = "2026-12-03T00:00:00Z";

export type OnkosulGirdisi = {
  kodAdi: string;
  eski: string;
  hedef: string;
  aradaki: AradakiSurumler;
  // Sitenin etkin yayınının sürümü ve sağlık ucunun söylediği (undefined: cevap yok).
  etkinSurum: string | undefined;
  saglikSurumu: string | undefined;
  saglikHatasi: string | undefined;
  bekci: BekciDurumu;
  // Hedef sürümün deneme sitesindeki son dönemi (surumunDonemi) ve deneme sitesinin bekçideki hâli (site deneme
  // sitesinin kendisiyse yok).
  deneme?: { donem: SurumDonemi | undefined; bekci: BekciDurumu };
  // Hedef çekirdekten eskiyse yayının kuralları (yayin-hazirligi.mts, eskiSurumHatalari): kimlik gönderilmeden ölçülür.
  eskiSurum?: string[];
  simdi: Date;
};

const buyuk = (surum: string) => surum.split(".")[0];

// Bir sürümün bir sitedeki son kesintisiz dönemi (kart 0436): başarılı kayıtlar sırayla yığını kurar, etkin yayının
// sürümü o yayının kaydındaki sürümdür. Dönem, etkin sürümün bu sürüm olduğu son ardışık kayıtların ilkinin anında
// başlar, sürüm değiştiren ilk kaydın anında biter (sürüyorsa bitiş yok). yayin, dönemin son etkin yayınının kaydıdır:
// çekirdeğin hangi git kaydından kurulduğu ondadır. ilkBaslangic, sürümün o sitede ilk etkin olduğu andır: aynı
// çekirdeğin önceki dönemlerinde açılan uyarı da sayılır (karar 0205). Sürüm o sitede hiç etkin olmadıysa undefined.
export type SurumDonemi = {
  baslangic: string;
  bitis?: string;
  yayin: YayinKaydi;
  ilkBaslangic: string;
};
export const surumunDonemi = (kayitlar: YayinKaydi[], surum: string): SurumDonemi | undefined => {
  // Başarısız kayıt ayrıca süzülmez: yığın yalnız başarılı kayıtlarla kurulur, her kaydın numarası ayrıdır
  // (yeniNumara), başarısız yayının numarası etkin olmaz.
  let donem: SurumDonemi | undefined;
  let surerken = false;
  for (const [sira, kayit] of kayitlar.entries()) {
    const etkin = etkinYigini(kayitlar.slice(0, sira + 1)).at(-1);
    const yayin =
      etkin === undefined ? undefined : kayitlar.find((k) => k.tur === "yayin" && k.no === etkin);
    if (yayin !== undefined && yayin.surum === surum) {
      donem = surerken
        ? { ...(donem as SurumDonemi), yayin }
        : { baslangic: kayit.zaman, yayin, ilkBaslangic: donem?.ilkBaslangic ?? kayit.zaman };
      surerken = true;
    } else if (surerken) {
      donem = { ...(donem as SurumDonemi), bitis: kayit.zaman };
      surerken = false;
    }
  }
  return donem;
};

// --surum ile verilen hedef (kart 0436): güncellemenin başladığı sürümden yeni, çekirdeğin sürümünden yeni değil, okunur
// bilgisi var. Yarım güncellemede başlangıç durum dosyasındaki eski sürümdür, kimlikteki değil (kimlik hedefe geçmiştir).
export const hedefSurumHatalari = (
  hedef: string,
  g: { eski: string; cekirdek: string; bilinenler: readonly string[] },
): string[] => {
  if (!/^\d+\.\d+\.\d+$/.test(hedef)) return [`hedef sürüm biçimi geçersiz: ${hedef}`];
  const hatalar: string[] = [];
  if (surumKarsilastir(hedef, g.cekirdek) > 0) {
    hatalar.push(`hedef ${hedef} bu çekirdekten (${g.cekirdek}) yeni`);
  }
  if (!g.bilinenler.includes(hedef)) hatalar.push(`${hedef} sürümünün notu yok`);
  if (surumKarsilastir(hedef, g.eski) <= 0) {
    hatalar.push(`hedef ${hedef}, sitenin sürümünden (${g.eski}) yeni değil`);
  }
  return hatalar;
};

// Durduran önkoşullar; boşsa güncelleme başlar.
export const onkosulHatalari = (g: OnkosulGirdisi): string[] => {
  const hatalar: string[] = [];
  if (surumKarsilastir(g.eski, g.hedef) >= 0) {
    return [`kimlikteki sürüm ${g.eski}, hedef ${g.hedef}: güncellenecek bir şey yok`];
  }
  if (buyuk(g.eski) !== buyuk(g.hedef)) {
    hatalar.push(
      `büyük sürüm değişiyor (${g.eski} → ${g.hedef}): komut büyük sürümü yapmaz, notları elle okunur`,
    );
  }
  if (g.etkinSurum !== g.eski) {
    hatalar.push(
      `sitenin etkin yayını ${g.etkinSurum ?? "yok"}, kimlikteki ${g.eski}: önce farkın nedeni`,
    );
  }
  if (g.saglikHatasi !== undefined) {
    hatalar.push(`site cevap vermiyor: ${g.saglikHatasi}`);
  } else if (g.saglikSurumu !== g.eski) {
    hatalar.push(`çalışan sürüm ${g.saglikSurumu ?? "bilinmiyor"}, kimlikteki ${g.eski}`);
  }
  const son = g.bekci.sonRapor === null ? Number.NaN : Date.parse(g.bekci.sonRapor);
  if (!(g.simdi.getTime() - son <= bekciBayatlikMs)) {
    hatalar.push(`bekçi ${g.bekci.sonRapor ?? "hiç"} anından beri rapor yazmıyor`);
  }
  for (const r of g.bekci.raporlar.filter((r) => r.sonuc === "sorun")) {
    hatalar.push(`bekçi ${r.kontrol}: ${r.neden ?? "sorun"}`);
  }
  for (const u of g.bekci.uyarilar.filter((u) => u.kapanma === null)) {
    hatalar.push(`açık bekçi uyarısı ${u.kontrol}: ${u.ilk_neden}`);
  }
  if (g.deneme !== undefined) {
    const { donem } = g.deneme;
    if (donem === undefined) {
      hatalar.push(`${g.hedef} deneme sitesinde (${denemeSitesiKodu}) hiç yayında olmadı`);
    } else {
      const guvenlik = g.aradaki.guvenlik.length > 0;
      const bekleme = guvenlik
        ? guncellemeSureleri.guvenlikBeklemesiMs
        : guncellemeSureleri.denemeBeklemesiMs;
      const baslangic = Date.parse(donem.baslangic);
      const bitis = donem.bitis === undefined ? undefined : Date.parse(donem.bitis);
      const sureAdi = guvenlik ? "güvenlik sürümü, 1 saat" : "24 saat";
      if (bitis !== undefined && bitis - baslangic < bekleme) {
        hatalar.push(
          `${g.hedef} deneme sitesinde yalnız ${Math.floor((bitis - baslangic) / 60_000)} dakika yayında kaldı (${sureAdi} gerekir)`,
        );
      } else {
        const sure = denemeBeklemesi(g);
        if (sure !== undefined) hatalar.push(sure);
      }
      const pencereBasi = Date.parse(donem.ilkBaslangic);
      // Pencere bekçi kayıtlarının dışındaysa uyarısızlık ölçülemez: bekçiler kurulmadan önce ya da kapanmış
      // uyarıların saklama süresinden eski.
      const kayitBasi = Math.max(
        Date.parse(bekcilerinKurulusu),
        g.simdi.getTime() - bekciAyari.uyariSaklamaGun * 86_400_000,
      );
      if (pencereBasi < kayitBasi) {
        hatalar.push(
          `${g.hedef} deneme sitesinde ${donem.ilkBaslangic} anında yayına girmiş: bekçi uyarı kayıtları o anı kapsamıyor`,
        );
      }
      for (const u of denemeUyarilari(g).sayilan) {
        hatalar.push(`deneme sitesinde bekçi uyarısı ${u.kontrol}: ${u.ilk_neden}`);
      }
    }
  }
  for (const hata of g.eskiSurum ?? []) hatalar.push(`eski sürümün yayını: ${hata}`);
  return hatalar;
};

// Deneme sitesinde hedef sürümün süren döneminin dolmamış beklemesi (24 saat, güvenlik sürümünde 1 saat); dolmuşsa,
// dönem bitmişse ya da yoksa undefined. Önkoşulların yalnız zamanla geçen tek hatasıdır: ilk adımda kimliği ve hattı
// durdurmaz, yedek adımı (yayından hemen önce) durdurur (kart 0468, karar 0264).
export const denemeBeklemesi = (g: OnkosulGirdisi): string | undefined => {
  const donem = g.deneme?.donem;
  if (donem === undefined || donem.bitis !== undefined) return undefined;
  const guvenlik = g.aradaki.guvenlik.length > 0;
  const bekleme = guvenlik
    ? guncellemeSureleri.guvenlikBeklemesiMs
    : guncellemeSureleri.denemeBeklemesiMs;
  const kalan = Date.parse(donem.baslangic) + bekleme - g.simdi.getTime();
  if (kalan <= 0) return undefined;
  const sureAdi = guvenlik ? "güvenlik sürümü, 1 saat" : "24 saat";
  return `deneme sitesinde bekleme sürüyor (${sureAdi}): ${Math.ceil(kalan / 60_000)} dakika kaldı`;
};

type BekciUyarisi = BekciDurumu["uyarilar"][number];

// Deneme sitesinde hedef sürümün penceresindeki uyarılar (onkosulHatalari). Açık uyarı her zaman pencerededir.
// Kapanmış uyarı, sürümün ilk etkin olduğu andan dönemin bitişinden bekçinin uyarı payı kadar sonrasına kadar
// açıldıysa pencerededir: uyarı art arda iki kırmızı turda açılır, dönemin son dakikalarındaki sorun deneme sitesi
// sonraki sürüme geçtikten sonra görünür.
// Pencerenin kapanmış uyarısı, bağlı olduğu olay bilerek yapılan deneme diye işaretliyse sayılmaz (kart 0467, karar
// 0263): sürümün değil denemenin sonucudur. Açık uyarı işaretli olayda da sayılır (site şu an sorunlu); işaretsiz
// olayın ve olaya bağlı olmayan uyarı sayılır. İşaret yalnız o olayın uyarılarını kapsar.
export const denemeUyarilari = (
  g: OnkosulGirdisi,
): { sayilan: BekciUyarisi[]; sayilmayan: BekciUyarisi[] } => {
  const sonuc = { sayilan: [] as BekciUyarisi[], sayilmayan: [] as BekciUyarisi[] };
  const donem = g.deneme?.donem;
  if (g.deneme === undefined || donem === undefined) return sonuc;
  const pencereBasi = Date.parse(donem.ilkBaslangic);
  const pencereSonu =
    donem.bitis === undefined ? undefined : Date.parse(donem.bitis) + bekciUyariPayiMs;
  for (const u of g.deneme.bekci.uyarilar) {
    const acilma = Date.parse(u.acilma);
    const pencerede =
      u.kapanma === null ||
      (acilma >= pencereBasi && (pencereSonu === undefined || acilma < pencereSonu));
    if (!pencerede) continue;
    if (u.kapanma !== null && (u.deneme_olayi ?? null) !== null) sonuc.sayilmayan.push(u);
    else sonuc.sayilan.push(u);
  }
  return sonuc;
};

// Önkoşulların çıktısına yazılan, sayılmayan uyarılar: kayıtta görünmeye devam eder, nedeniyle söylenir.
export const sayilmayanUyariSatirlari = (g: OnkosulGirdisi): string[] =>
  denemeUyarilari(g).sayilmayan.map(
    (u) =>
      `sayılmadı: deneme sitesinde bekçi uyarısı ${u.kontrol}: ${u.ilk_neden} (bilerek yapılan deneme, olay ${u.deneme_olayi})`,
  );

// Yayından hemen önce: satıştaki mağaza yalnız güncelleme saatinde (karar 0236). Değilse bekleme nedeni.
export const yayinSaatiBekletir = (site: GuncellemeSitesi, simdi: Date): string | undefined => {
  const sonuc = guncellenebilirMi(site, simdi);
  return sonuc.evet ? undefined : sonuc.neden;
};

// --- Gözlem ---

// Hata izleme olayının tanınması: kaynak, hatanın türü ve iletinin başı (değerler maskelenmiştir).
export type OlayOzu = { an: number; imza: string; tarayici: boolean };
export const olayOzu = (olay: {
  timestamp?: unknown;
  tags?: { kaynak?: unknown };
  exception?: { values?: { type?: unknown; value?: unknown }[] };
}): OlayOzu => {
  const t = olay.timestamp;
  const an = typeof t === "number" ? t * 1000 : typeof t === "string" ? Date.parse(t) : Number.NaN;
  const hata = olay.exception?.values?.[0];
  // Sayılar (numara, süre, sayaç) silinir: aynı hatanın her tekrarı ayrı imza almasın.
  const ileti = String(hata?.value ?? "")
    .replace(/\d+/g, "#")
    .slice(0, 80);
  const kaynak = String(olay.tags?.kaynak ?? "");
  return {
    an,
    imza: `${kaynak}|${String(hata?.type ?? "")}|${ileti}`,
    tarayici: kaynak === "tarayici",
  };
};

export type GozlemGirdisi = {
  yayinBasi: Date;
  // Yoklamalardaki sağlık hataları, sırayla (undefined: sağlıklı).
  saglik: (string | undefined)[];
  bekci: BekciDurumu;
  olaylar: OlayOzu[];
};

// Bozuldu mu: art arda iki sağlık hatası, yayından sonra açılan bekçi uyarısı ya da yayından önceki yedi günde
// görülmemiş sunucu hatası. Yayından önce de gelen olay bilinen olaydır (kart 0403'ün elle gözlemi: gece dosya
// temizliği). Tarayıcının hatası geri dönüş sebebi değildir (eski sekmenin yükleyemediği kod parçası, ziyaretçinin
// eklentisi), yalnız söylenir (gozlemUyarilari).
export const gozlemNedenleri = (g: GozlemGirdisi): string[] => {
  const nedenler: string[] = [];
  const bas = g.yayinBasi.getTime();
  for (let i = 1; i < g.saglik.length; i++) {
    if (g.saglik[i] !== undefined && g.saglik[i - 1] !== undefined) {
      nedenler.push(`sağlık art arda iki yoklamada düştü: ${g.saglik[i]}`);
      break;
    }
  }
  for (const u of g.bekci.uyarilar.filter((u) => Date.parse(u.acilma) >= bas)) {
    nedenler.push(`bekçi uyarısı ${u.kontrol}: ${u.ilk_neden}`);
  }
  const bilinen = new Set(
    g.olaylar
      .filter((o) => o.an < bas && o.an >= bas - guncellemeSureleri.olayGecmisiMs)
      .map((o) => o.imza),
  );
  const yeniler = new Set(
    g.olaylar.filter((o) => o.an >= bas && !o.tarayici && !bilinen.has(o.imza)).map((o) => o.imza),
  );
  for (const imza of yeniler) nedenler.push(`yeni hata: ${imza}`);
  return nedenler;
};

// --- Kayıt ---

export type GuncellemeKaydi = {
  zaman: string;
  eski: string;
  yeni: string;
  sonuc: GuncellemeSonucu;
  yayinNo?: number;
  neden?: string;
};

// Sahip panelinin okuma klasöründeki güncelleme kaydı (sahip-paneli/sunucu-kayitlari.ts'in okuma kökü).
export const guncellemeKaydiYolu = (okumaKoku: string, ortam: string, kodAdi: string): string =>
  `${okumaKoku}/guncelleme/${ortam}/${kodAdi}.jsonl`;

// Kayda bir satır ekleyen betik; satır base64 ile gider (kabuğa yalnız güvenli karakterler).
export const kayitEklemeBetigi = (yol: string, kayit: GuncellemeKaydi): string => {
  const satir = Buffer.from(`${JSON.stringify(kayit)}\n`, "utf8").toString("base64");
  const klasor = yol.slice(0, yol.lastIndexOf("/"));
  return `set -eu\nsudo install -d -m 0755 ${klasor}\necho ${satir} | base64 -d | sudo tee -a ${yol} >/dev/null\nsudo chmod 0644 ${yol}\n`;
};

// Sahip panelinin veritabanından sitenin bekçi hâli: her kontrolün son raporu, son 30 günün uyarıları. Yer
// "<ortam>/<kod adı>"; ikisi de çağıranda denetlenmiştir (kod adı kuralı, ortam listesi).
export const bekciDurumuSorgusu = (yer: string): string => {
  if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(yer)) throw new Error(`Geçersiz yer: ${yer}`);
  return `select json_build_object(
  'raporlar', (select coalesce(json_agg(r), '[]') from (select distinct on (kontrol) kontrol, sonuc, neden from bekci_raporlari where yer = '${yer}' order by kontrol, an desc) r),
  'sonRapor', (select max(an) from bekci_raporlari),
  'uyarilar', (select coalesce(json_agg(u), '[]') from (select b.kontrol, b.ilk_neden, b.acilma, b.kapanma, (select o.kimlik from olay_uyarilari ou join olaylar o on o.kimlik = ou.olay where ou.uyari = b.kimlik and coalesce((to_jsonb(o) ->> 'bilerek_deneme')::boolean, false) limit 1) as deneme_olayi from bekci_uyarilari b where b.yer = '${yer}' and (b.kapanma is null or b.kapanma > now() - interval '${bekciAyari.uyariSaklamaGun} days')) u)
);`;
};

export const tarihceSatiri = (kodAdi: string, k: GuncellemeKaydi): string =>
  `${kodAdi}: ${k.eski} → ${k.yeni}, ${k.sonuc === "tamam" ? `yayın ${k.yayinNo ?? "?"}, 30 dakika gözlem temiz` : `${k.sonuc}${k.neden ? `: ${k.neden}` : ""}`}`;

// Geri dönüş sebebi olmayan ama söylenen: tarayıcıda yayından önce görülmemiş hata.
export const gozlemUyarilari = (g: GozlemGirdisi): string[] => {
  const bas = g.yayinBasi.getTime();
  const bilinen = new Set(g.olaylar.filter((o) => o.an < bas).map((o) => o.imza));
  const yeniler = g.olaylar.filter((o) => o.an >= bas && o.tarayici && !bilinen.has(o.imza));
  return [...new Set(yeniler.map((o) => o.imza))].map((imza) => `tarayıcıda yeni hata: ${imza}`);
};
