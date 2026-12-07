// Bekçilerin toplayıcısının yazdığı ham ölçümler (kart 0400, karar 0241). Toplayıcı sunucuda kökle çalışır
// (sunucu/bekci/topla.sh) ve okuma klasörüne yazar; sahip panelinin kutusu o klasörü salt okunur bağlar. Satırların
// biçimi toplayıcının başındadır. Bilinmeyen satır yok sayılır, bozuk satır o bölümü "eksik" yapar.
import type { Kutu } from "./sunucu-kurallari";

export const olcumlerDosyasi = "bekci/olcumler.txt";

export type Olcumler = {
  // Ölçümün başladığı an (Unix saniyesi) ve toplamanın süresi (ms).
  an: number | null;
  sureMs: number | null;
  kutular: Kutu[];
  aglar: string[];
  disk: number | null;
  bellek: { toplamKb: number; kullanilabilirKb: number } | null;
  yuk: { bir: number; bes: number; onBes: number; cekirdek: number } | null;
  zamanlayicilar: Record<string, { etkin: string; calisiyor: string }>;
  // Sahip panelinin etkin yayınının numarası.
  sahipEtkin: number | null;
  // Hata izleme aracının sayıları (kart 0440): her projenin bugüne kadar işlenmiş olay sayısı ve son 70 dakikada
  // görülen sorunlarının sayıları. Yalnız sayı ve sorunun kimliği; hatanın metni okunmaz.
  hata: HataSayimi[];
  // Okunamayan bölümler (toplayıcının "eksik" satırları ve bozuk satırların bölümleri).
  eksik: string[];
};

export type HataSayimi = {
  ortam: string;
  proje: string;
  toplam: number;
  sorunlar: { kimlik: string; sayi: number }[];
};

const adKalibi = /^[a-z0-9][a-z0-9-]*$/;
const kimlikKalibi = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const tamSayi = (metin: string | undefined): number | null =>
  metin !== undefined && /^\d+$/.test(metin) ? Number(metin) : null;
const ondalik = (metin: string | undefined): number | null =>
  metin !== undefined && /^\d+(\.\d+)?$/.test(metin) ? Number(metin) : null;

export const olcumleriCoz = (metin: string): Olcumler => {
  const sonuc: Olcumler = {
    an: null,
    sureMs: null,
    kutular: [],
    aglar: [],
    disk: null,
    bellek: null,
    yuk: null,
    zamanlayicilar: {},
    sahipEtkin: null,
    hata: [],
    eksik: [],
  };
  const projesi = (ortam: string, proje: string): HataSayimi | undefined =>
    sonuc.hata.find((h) => h.ortam === ortam && h.proje === proje);
  const eksik = new Set<string>();
  for (const satir of metin.split("\n")) {
    const [tur, ...p] = satir.trim().split(/\s+/);
    switch (tur) {
      case "an":
        sonuc.an = tamSayi(p[0]);
        break;
      case "sure":
        sonuc.sureMs = tamSayi(p[0]);
        break;
      case "kutu":
        if (p.length === 3 && p.every(Boolean))
          sonuc.kutular.push({ ad: p[0] as string, durum: p[1] as string, saglik: p[2] as string });
        else eksik.add("kutular");
        break;
      case "ag":
        if (p.length === 1 && p[0]) sonuc.aglar.push(p[0]);
        else eksik.add("aglar");
        break;
      case "disk": {
        const yuzde = tamSayi(p[0]);
        if (yuzde === null || yuzde > 100) eksik.add("disk");
        else sonuc.disk = yuzde;
        break;
      }
      case "bellek": {
        const [toplamKb, kullanilabilirKb] = [tamSayi(p[0]), tamSayi(p[1])];
        if (toplamKb === null || kullanilabilirKb === null || toplamKb === 0) eksik.add("bellek");
        else sonuc.bellek = { toplamKb, kullanilabilirKb };
        break;
      }
      case "yuk": {
        const [bir, bes, onBes] = [ondalik(p[0]), ondalik(p[1]), ondalik(p[2])];
        const cekirdek = tamSayi(p[3]);
        if (bir === null || bes === null || onBes === null || cekirdek === null || cekirdek === 0)
          eksik.add("yuk");
        else sonuc.yuk = { bir, bes, onBes, cekirdek };
        break;
      }
      case "zamanlayici":
        if (p[0]) sonuc.zamanlayicilar[p[0]] = { etkin: p[1] ?? "", calisiyor: p[2] ?? "" };
        break;
      case "sahip": {
        const no = tamSayi(p[0]);
        if (no === null || no === 0) eksik.add("sahip");
        else sonuc.sahipEtkin = no;
        break;
      }
      case "hata": {
        const [ortam = "", proje = ""] = p;
        const toplam = tamSayi(p[2]);
        if (p.length !== 3 || !adKalibi.test(ortam) || !adKalibi.test(proje) || toplam === null)
          eksik.add("hata");
        else if (projesi(ortam, proje) === undefined)
          sonuc.hata.push({ ortam, proje, toplam, sorunlar: [] });
        break;
      }
      case "hata-sorun": {
        const [ortam = "", proje = "", kimlik = ""] = p;
        const sayi = tamSayi(p[3]);
        const sahibi = projesi(ortam, proje);
        if (p.length !== 4 || !kimlikKalibi.test(kimlik) || sayi === null || sahibi === undefined)
          eksik.add("hata");
        else sahibi.sorunlar.push({ kimlik, sayi });
        break;
      }
      case "eksik":
        if (p[0]) eksik.add(p[0]);
        break;
      default:
        break;
    }
  }
  if (sonuc.an === null) eksik.add("an");
  sonuc.eksik = [...eksik].sort();
  return sonuc;
};
