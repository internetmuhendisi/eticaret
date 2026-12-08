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

- [x] Sahip panelinin giriş sayfasının kodu ölçüldü, yeni sınır testte. (2026-12-08: 321 KB'tan 237 KB'a; `sahipPaneliKodu` 250. Kart 0461 içinde yapıldı, kullanıcı kararıyla.)
- [x] Bozuk örnek (sahip panelinin tarayıcı dosyasında başka bölümün anahtarı) kırmızı. (`cekirdek/metinler/testler/sahip-metinleri.test.ts`: yeni anahtar üretilen dosyayı ayırır; sözlükten anahtar silmek, sahip düzeninden sağlayıcıyı kaldırmak ve sahip istemcisinden `metin.ts`'i içe aktarmak ayrı ayrı kırmızı.)

## Sonuç

Next.js 16.4'te Turbopack'in `resolveAlias`'ı `#` adlı içe aktarmayı, göreli isteği ve mutlak dosya yolunu çevirmedi (dört derlemede ölçüldü); yol düzenden verilen sözlüğe çevrildi. `usePanelMetni` sözlüğü `PanelSozluguSaglayici`'dan okur: mağaza panelinin dış düzeni ve kataloğun düzeni `TamPanelSozlugu` (bütün dosya), sahip panelinin kök düzeni `SahipPanelSozlugu` (`sahip-metinleri.json`, `pnpm vitrin-metinleri` üretir: sahip panelinin tarayıcı zincirinde yazılı anahtarlar ve şablonların sabit başları). Birim testleri sözlüğü hazırlıktan alır. Değişkenden kurulan anahtar üreticiden kaçar; sahip panelinin tarayıcı testlerinde "Metin bulunamadı" olarak görünür (yalnız disiplin). Mağaza panelinin metin yolu (bütün dosya) değişmedi.

## Durum

yapılacak
