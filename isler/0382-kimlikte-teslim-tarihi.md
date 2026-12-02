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

## Durum

yapılacak
