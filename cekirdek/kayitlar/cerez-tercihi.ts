// Ziyaretçinin çerez seçiminin zorunlu çerezi (kart 0370, karar 0219): adı, yolu, süresi (12 ay) ve değerinin biçimi.
// Ayrı dosyadadır: çerez bandının tarayıcı parçası yalnız bunu taşır, ölçüm araçlarının kaydını (cerezler.ts) taşımaz.
// Ziyaretçinin seçimi: zorunlu çerez, bütün yollara gider, 12 ay. Değer "<biçim>.<politika sürümü>.<ölçüm><pazarlama>"
// ("1.3.10": biçim 1, çerez politikasının 3. sürümü, ölçüme izin var, pazarlamaya yok). Politikanın sürümü değişince
// seçim geçersizdir, bant yeniden sorar.
export const cerezTercihi = {
  ad: "cerez-tercihi",
  yol: "/",
  saniye: 365 * 24 * 60 * 60,
  bicim: 1,
} as const;
