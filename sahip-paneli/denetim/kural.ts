// Haftalık denetimin beklenen raporu (kart 0425): yan etkisiz, içe aktarmasız. Bekçinin "rapor gelmedi" kuralı
// (bekci/kurallar.ts, sunucu denetimiyle ortak dosya) ve ekranın gelmeyen haftaları bunu okur.

export const denetimAyari = {
  // Raporların saklama süresi (planlar/duzenli-denetim.md).
  saklamaHafta: 52,
  // Zamanlanmış çalışma pazar 00.00 UTC'dedir (.github/workflows/haftalik-denetim.yml). GitHub zamanlanmış işi
  // saatlerce geciktirebilir (2026-12-06: 6 sa 23 dk); rapor bu kadar saat sonra gelmediyse "gelmedi"dir.
  gecikmeSaat: 12,
  // Gönderilemeyen e-postanın en çok kaç kez yeniden deneneceği (her bekçi çalışmasında bir; bekçilerinkiyle aynı).
  epostaEnCokDeneme: 288,
} as const;

const gunMs = 86_400_000;

// Raporu beklenen son zamanlanmış çalışma: gecikme payı geçmiş en yakın pazar 00.00 UTC.
export const beklenenCalisma = (simdi: Date): Date => {
  const pay = denetimAyari.gecikmeSaat * 3_600_000;
  const t = new Date(simdi.getTime() - pay);
  const pazar = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - t.getUTCDay());
  return new Date(pazar);
};

// "Rapor gelmedi" kuralı: beklenen çalışmanın anından sonra biten rapor yoksa gelmedi. Hiç rapor yoksa karar
// verilemez (panel kurulunca ilk rapordan önce uyarı açılmaz).
export const raporGeldiMi = (sonAn: Date | null, simdi: Date): boolean | null =>
  sonAn === null ? null : sonAn.getTime() >= beklenenCalisma(simdi).getTime();

// Listede gelmeyen haftalar: ilk rapordan sonra beklenen her pazar için, o pazarla bir sonraki arasında biten rapor
// yoksa. En yeni önce.
export const gelmeyenCalismalar = (raporAnlari: readonly Date[], simdi: Date): Date[] => {
  if (raporAnlari.length === 0) return [];
  const ilk = Math.min(...raporAnlari.map((a) => a.getTime()));
  const sonuc: Date[] = [];
  for (let pazar = beklenenCalisma(simdi).getTime(); pazar > ilk; pazar -= 7 * gunMs) {
    const geldi = raporAnlari.some((a) => a.getTime() >= pazar && a.getTime() < pazar + 7 * gunMs);
    if (!geldi) sonuc.push(new Date(pazar));
  }
  return sonuc;
};
