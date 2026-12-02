# 0382 · Kimlikte teslim edildi bilgisi ve tarihi

## Amaç

Teslim tarifi kimliğe "teslim edildi" ve tarihi yazmayı istiyor (`planlar/komutlar.md`, 8. adım), kimlik şemasında bu alan yok. İlk elle teslimde (kart 0375) tarih yalnız kartta ve tarifte kaldı. Teslim komutu ve yeni site kurmanın "teslim edilmedi" listesi bu bilgiye dayanacak.
Bölüm: Tek yerden yönetim (2026-12-02'de bu bölüme alındı). Sahip panelinin siteler ekranı teslim durumunu ve tarihini kimlikten okur (kart 0399, 0401). 0397'den sonra, 0398'den önce yapılır.

## Olmazsa olmazlar

- Kimlik şemasında teslim edildi bilgisi ve tarihi (yalnız gerçek mağazada).
- Toprak Atölye'nin kimliğine 2026-12-01 yazılır.
- `site-kaldir`'ın teslim edilmiş siteyi reddetmesi bu alanı okuyorsa ona bağlanır.

## Sınırlar

- Teslim komutu yazılmaz.

## Bitti sayılır

- Şema ve bozuk örnekleri testte, site doğrulaması geçiyor.

## Sonuç (2026-12-02)

- **Şema.** Kimlikte `teslimTarihi` (`cekirdek/ayar-semasi/kimlik.ts`): takvim günü, YYYY-AA-GG. Yazılmışsa site teslim edilmiştir, ayrı bir "teslim edildi" alanı yok (tek bilgi iki yerde ayrışmasın). Yalnız gerçek mağazada ve mağaza sahibinin hesabı `tamam`ken yazılır.
- **Toprak Atölye.** Kimliğine `2026-12-01` yazıldı, site doğrulaması üç sitede geçiyor.
- **Site kaldırma.** `pnpm site-kaldir` teslim tarihi olan siteyi tarihiyle reddeder. Eski kural (bir teslim adımı `tamam`) yedek olarak kaldı: tarihi yazılmamış eski bir teslimi de korur.
- **Testler.** Geçerli örnek tarihle okunur. Dört bozuk örnek eklendi: demoda tarih, takvimde olmayan gün (2026-02-30), başka biçim (01.12.2026), hesap tamam değilken tarih. Kaldırma testi tarihi `bekliyor` hesapla dener, yalnız tarihin yettiğini ölçer. Tür kuralı, hesap kuralı, takvim kuralı ve kaldırmadaki tarih ayrı ayrı bozuldu, dördü de kırmızıya düştü.
- **Belge.** Teslim tarifinin 8. adımı (`planlar/komutlar.md`) ve kurallar tablosu güncellendi.

## Durum

yapılacak
