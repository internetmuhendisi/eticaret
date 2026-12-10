# 0267 · Sabit sayfanın açıklaması değişiklik kaydına değeriyle girer

## Tarih

2026-12-09

## Karar

Sabit sayfanın açıklaması (`aciklama`) kart 0470'ten beri sayfanın arama açıklamasıdır (karar 0266). Öteki beş türün arama başlığı ve açıklaması gibi değişiklik kaydına değeriyle girer. Karar 0177'nin "kayda açıklama girmez" satırı yalnız bu alan için böyle değişir; içerik yine girmez. Kayıt, sayfanın arama başlığı gibi, alan boşken alanı yazmaz.

## Neden

- Tarif (`planlar/gorunurluk.md`, bölüm 1) arama alanlarının değişiklik kaydına girmesini ister. Beş türde açıklama değeriyle giriyor, sabit sayfada yalnız "kim, ne zaman" görünüyordu (bağımsız kontrolün bulgusu).
- Alan en çok 320 harftir, gizli bilgiye benzeyen ve denetim karakterli değer zaten reddedilir. Karar 0177'nin içeriği kayda yazmama nedeni (uzun biçimli metin) bu alana uymaz.

## Düşünülen diğer yollar

- Karar 0177'yi aynen korumak: sabit sayfa, arama alanları içinde değeri izlenemeyen tek tür kalırdı.
- Alanı boşken de `null` olarak yazmak: sayfanın var olan kayıtlarının biçimi değişirdi. Sayfanın arama başlığıyla aynı kural seçildi.

## Sonuçları

- Var olan değişiklik kayıtları değişmez. Bu sürümden sonra eklenen ya da açıklaması değişen sayfanın kaydında açıklama görünür.
- Boşaltılan açıklama kaydın yeni değerinde yer almaz, yalnız eski değerde görünür.
