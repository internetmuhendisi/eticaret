# 0413 · Sahip panelinin tarayıcısına yalnız gereken metinler gitsin

## Amaç

Sahip panelinin tarayıcı kodu metin dosyasının tamamını (`cekirdek/metinler/tr.json`: vitrin, mağaza paneli, e-posta) taşıyor. Giriş sayfası 2026-12-03'te (kart 0402, Sürümler ekranı) 315 KB kod sınırını aştı; sınır kullanıcı kararıyla 320 KB'a çıktı (`sahipPaneliKodu`, `cekirdek/testler/hiz/hedefler.ts`). Her yeni ekran metin ekledikçe sınır yine aşılır.

## Olmazsa olmazlar

- Sahip panelinin tarayıcı koduna yalnız kullandığı metin bölümleri gider (vitrinin `vitrinMetinBolumleri` yolu gibi, karar 0152).
- Yanlış bölümden metin okuyan tarayıcı dosyası tür kontrolünde ya da testte yakalanır.
- Kod sınırı ölçülen yeni değere göre yeniden konur, 320'den aşağı.

## Sınırlar

- Mağaza panelinin metin yolu değişmez.

## Bitti sayılır

- Sahip panelinin giriş sayfasının kodu ölçüldü, yeni sınır testte.
- Bozuk örnek (sahip panelinin tarayıcı dosyasında başka bölümün anahtarı) kırmızı.

## Durum

yapılacak
