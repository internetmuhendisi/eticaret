# 0428 · Kural dosyalarının bayat yolları

## Amaç

Kart 0423'ün mekanik belge denetimi (`pnpm belge-denetimi`) 2026-12-04'te 12 bayat yol buldu. Kural dosyasının `paths` satırı hiçbir dosyayı göstermeyince o kural hiçbir dosyada kendiliğinden okunmaz. Klasör ağacı da olmayan bir modülü anlatıyor.

- `.claude/rules/klasor-duzeni.md` satır 17: modül listesindeki `iade` için `cekirdek/moduller/iade/` yok (iade `cekirdek/moduller/siparis/`'tedir).
- `paths` satırları hiçbir dosyayı göstermiyor:
  - `.claude/rules/ayarlar.md` satır 5: `cekirdek/yonetim-paneli/ayarlar/**`
  - `.claude/rules/bilesenler.md` satır 9, `.claude/rules/erisilebilirlik.md` satır 7, `.claude/rules/performans.md` satır 6, `.claude/rules/telefon-gorunumu.md` satır 7: `siteler/*/vitrin/**`
  - `.claude/rules/tasarim-sistemi.md` satır 6: `siteler/*/tema/**`
  - `.claude/rules/e-ticaret-is-kurallari.md` satır 14: `cekirdek/moduller/iade/**`
  - `.claude/rules/guvenlik.md` satır 9 ve `.claude/rules/yetki.md` satır 7: `**/middleware.ts` (Next.js 16'da ara katman `proxy.ts`'tir)
  - `.claude/rules/vitrin.md` satır 11 ve 12: `**/sitemap*`, `**/robots*` (site haritası ve robots.txt kapının uçlarıdır, karar 0222)

Bölüm: Düzenli denetim (yirminci bölüm), denetimin bulgusu.

## Olmazsa olmazlar

- Her bayat yol ya bugünkü karşılığıyla değişir ya da kaldırılır. Siteye özel vitrin ve tema klasörü (`siteler/*/vitrin/`, `siteler/*/tema/`) henüz yoksa ama klasör düzeninde yazılıysa yolun kalıp kalmayacağı kartta söylenir.
- `pnpm belge-denetimi` bu 12 bulguyu artık vermez.

## Sınırlar

- Kuralların içeriği değişmez; yalnız yollar.

## Bitti sayılır

- `pnpm belge-denetimi`'nin raporunda `kural-yolu` ve `klasor-agaci` bulgusu yok ya da kalan bulgunun gerekçesi kartta yazılı.

## Durum

yapılacak
