// Provanın karşılaştırma kuralları (kart 0024, 0093, 0363; kart 0411): yan etkisiz, dosya ve ağ okumaz. Ana
// sunucunun provası (komutlar/yedek.mts) ve prova sunucusunun sonuç betiği (komutlar/prova-sunucusu/sonuc.mts, pakete
// gömülür) aynı kuralları kullanır.

export type DosyaOzeti = { toplam: number; bulunan: number; tutan: number };
export type Ozet = {
  sema: string;
  tablolar: Map<string, { satir: number; icerik: string }>;
  dosya?: DosyaOzeti;
};

export const ozetiOku = (cikti: string, onek: string): Ozet => {
  const ozet: Ozet = { sema: "", tablolar: new Map() };
  for (const satir of cikti.split("\n")) {
    if (satir.startsWith(`${onek} sema `)) ozet.sema = satir.slice(`${onek} sema `.length).trim();
    if (satir.startsWith(`${onek} dosya `)) {
      const [toplam = Number.NaN, bulunan = Number.NaN, tutan = Number.NaN] = satir
        .slice(`${onek} dosya `.length)
        .trim()
        .split(" ")
        .map(Number);
      ozet.dosya = { toplam, bulunan, tutan };
    }
    if (satir.startsWith(`${onek} tablo `)) {
      const [ad = "", sayi = "", icerik = ""] = satir.slice(`${onek} tablo `.length).split("|");
      ozet.tablolar.set(ad, { satir: Number(sayi), icerik });
    }
  }
  return ozet;
};

// Provanın dosya farkları (kart 0093): yedekte depodaki kopyalar, canlıda disk. Sayılar okunamazsa da farktır.
// Canlı ile yedeğin kayıt sayısının farkı tablo özetinde görünür (dosyalar tablosu).
// Canlı verilmezse (prova sunucusu, kart 0411) yalnız yedeğin depodaki kopyaları ölçülür.
export const dosyaFarklari = (canli: Ozet | undefined, yedek: Ozet): string[] => {
  const farklar: string[] = [];
  const yerler = [
    ["yedek", yedek.dosya, "depoda kopyası yok", "kopyası açılınca kayıtla tutmuyor"],
    ...(canli === undefined
      ? []
      : [["canlı", canli.dosya, "diskte yok", "diskteki içeriği kayıtla tutmuyor"] as const]),
  ] as const;
  for (const [yer, ozet, bulunamadi, tutmadi] of yerler) {
    if (!ozet || ![ozet.toplam, ozet.bulunan, ozet.tutan].every(Number.isInteger)) {
      farklar.push(`dosyalar (${yer}): özet okunamadı`);
      continue;
    }
    if (ozet.bulunan < ozet.toplam)
      farklar.push(`dosyalar (${yer}): ${ozet.toplam - ozet.bulunan} dosyanın ${bulunamadi}`);
    if (ozet.tutan < ozet.bulunan)
      farklar.push(`dosyalar (${yer}): ${ozet.bulunan - ozet.tutan} dosyanın ${tutmadi}`);
  }
  return farklar;
};

// Fark yoksa boş liste. Boş özet (hiç tablo ya da düzen yok) eşit sayılmaz.
export const ozetFarklari = (kaynak: Ozet, yedek: Ozet): string[] => {
  const farklar: string[] = [];
  if (kaynak.tablolar.size === 0) farklar.push("kaynakta tablo yok");
  if (yedek.tablolar.size === 0) farklar.push("yedekte tablo yok");
  if (!kaynak.sema || kaynak.sema !== yedek.sema) farklar.push("tablo düzeni farklı");
  for (const [ad, deger] of kaynak.tablolar) {
    const oteki = yedek.tablolar.get(ad);
    if (!oteki) farklar.push(`${ad}: yedekte yok`);
    else if (oteki.satir !== deger.satir)
      farklar.push(`${ad}: ${deger.satir} satır, yedekte ${oteki.satir}`);
    else if (oteki.icerik !== deger.icerik) farklar.push(`${ad}: içerik farklı`);
  }
  for (const ad of yedek.tablolar.keys())
    if (!kaynak.tablolar.has(ad)) farklar.push(`${ad}: yalnız yedekte var`);
  return farklar;
};
