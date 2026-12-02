// Rastgele anahtarın son harfini her zaman başka bir harfe çevirir (kart 0406). Sabit bir harf yazmak, anahtarın son
// harfi zaten o harfken (32 baytın base64url yazılışında son harf 16 değerden biridir: 16'da 1) anahtarı değiştirmez ve "bozuk anahtar okunmaz" testi ara sıra düşer.
export const sonHarfiDegistir = (anahtar: string): string => {
  const bozuk = `${anahtar.slice(0, -1)}${anahtar.endsWith("A") ? "B" : "A"}`;
  if (bozuk === anahtar) throw new Error("Anahtar bozulamadı.");
  return bozuk;
};
