# 0435 · Denetçinin bulguyu var olan kartla eşleştirmesi

## Amaç

İlk haftalık denetimin raporunda (hafta 49, kart 0426) var olan kartı olan bulgular yeni kart önerisi aldı:

- Kritik "koruma kayıp: gizli bilgi dosyası yalnız sahibine okunur" kart 0427'nin konusu; rapor yeni kart (0473) önerdi.
- `yorum-onayi.test.ts`'in ara sıra düşüşü açık kart 0332'nin konusu; eşleşmedi.

Ayrıca düzeltmesi testin kendi dosyasında olmayan düşüşler "düzeltilmeden geçti" sayıldı: hız ölçümünün kod sınırı düşüşleri (kartlar 0218, 0248, 0295, 0329, 0392 düzeltti), `kullanimlar.json`'un düşüşü (kart 0408 veriyi güncelledi). Karar 0250 bunu bilinen sınır olarak yazar; ilk rapor sınırın ne kadar gürültü ürettiğini gösterdi.

## Olmazsa olmazlar

- Eşleştirme kartın adı dışında da arar: kartın metnindeki test dosyası, koruma kodu ve bozulan dosya. Yanlış eşleşme yeni karttan kötüdür: eşleşme belirsizse "olası" yazar (karar 0250).
- "Düzeltilmeden geçti" kuralı, düşüşle geçiş arasındaki kayıtlardan birinin testin dosyası dışında ama hatanın iletisinde ya da testin okuduğu dosyada (veri, ayar) değişiklik yapmasını hesaba katar; katamıyorsa kural gürültüyü raporda ayrı sayar.
- İlk raporun bu bulguları elle kurulmuş örneklere girer.

## Sınırlar

- Denetimin öteki parçaları ve raporun biçimi değişmez (alan eklenmesi gerekirse karar 0249'a uygun).

## Bitti sayılır

- İlk raporun örneklerinde kritik bulgu 0427'ye, yorum onayı düşüşü 0332'ye eşleşiyor; hız ölçümü ve `kullanimlar.json` düşüşleri "düzeltilmeden geçti" sayılmıyor ya da ayrı sayılıyor.
- Yeni kuralların bozmaları kırmızıya düştü.

## Notlar

- 2026-12-07 haftalık denetim (hafta 50): denetçi yine eşleştiremedi. Okumanın iki bulgusu (odak taramasının ve kullanıldığı yerler taramasının kapsamı) kart 0434'ün ilk iki maddesi; 27 Kasım'daki iki tarayıcı düşüşü kartlar 0332 ve 0341–0342'nin; hız ölçümünün düşüşleri kartlar 0218, 0295, 0392'nin; koruma kaybı (gizli bilgi dosyasının izni) kart 0427'nin. Kart 0251'den önceki (hat 45699117254 öncesi) tarayıcı düşüşleri yeniden 21 ayrı kart önerisi oldu: tek tek eşleştirmek yerine bu çizgiden önceki düşüşü saymamak ölçülerek düşünülür.

## Durum

yapılacak
