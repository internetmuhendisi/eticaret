# 0429 · Sahip panelinin ekranları sınıf taramasında

## Amaç

Tailwind sınıf testi (`bilesenler/tasarim-degerleri/testler/tailwind.test.ts`) yazım hatalı ya da tanımsız sınıfın sessizce hiçbir şey çizmemesini yakalar. Sahip panelinin ekranları (Siteler, Sürümler, Uyarılar, Hesabım, giriş) bu taramada yok. Kart 0425 yalnız kendi ekranını (`sahip-paneli/denetim/`) ekledi. Bulan: kart 0425, 2026-12-06.

## Olmazsa olmazlar

- `sahip-paneli/` altındaki ekran dosyaları (`.next`, testler ve sunucu dosyaları dışında) taramada olsun.
- Taramanın bulduğu çizilmeyen sınıflar düzeltilsin.
- Taramaya bir yazım hatası konunca test kırmızıya düşsün.

## Sınırlar

- Ekranların görünüşü değişmez; yalnız çizilmeyen sınıf düzeltilir.

## Bitti sayılır

- Tarama sahip panelinin ekranlarını kapsıyor, test yeşil.
- Bilerek yazılan hatalı sınıf testi kırmızıya düşürdü.
- Kontrol tablosu güncellendi.

## Durum

yapılacak
