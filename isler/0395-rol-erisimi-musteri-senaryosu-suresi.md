# 0395 · Rol erişim testinde müşteri senaryosu adımının süresi

## Amaç

Kart 0386'nın hattında (46671212006, 1ca0dc17) `cekirdek/kapi/testler/rol-uc-erisimi.test.ts` › "müşteri girişindeki her ucun başka müşteri senaryosu var" 5015 ms ile Vitest'in 5 saniyelik sınırını aştı; ertesi hatlarda geçti. Kart 0392 aynı adımı yerelde hattın koşulunda (temiz veritabanı, dört işlemci, bütün birim takımı içinde, 2026-12-02) 1652 ms ölçtü; "her kişi her uçta" adımı 1051 ms (o adımın sınırı kart 0325'ten beri 20 saniye). Hattın makinesi bu makineden yaklaşık iki üç kat yavaş olduğu için adım hatta sınıra yakındır ve her yeni müşteri ucuyla uzar.

Bölüm: yok (kontrol hattının bakımı).

## Olmazsa olmazlar

- Süre neye gidiyor ölçülür (uç sayısı, her senaryonun gerçek istekleri, veritabanı hazırlığı); kart 0325'in yolu: adım uç başına kişileri aynı anda dener ya da ölçüme dayalı bir sınırla çalışır.
- Sınır yükseltilecekse ölçümü ve nedeni testte yazılır (kart 0088, 0325 ile aynı yol). Testin denediği şey zayıflamaz: bir müşteri ucunun senaryosu silinince ya da başka müşterinin kaydını dönünce yine kırmızıdır.

## Sınırlar

- Uçların ve senaryoların davranışı değişmez.
- Öteki süre aşımı testleri (kart 0133, 0247) bu karta karışmaz.

## Bitti sayılır

- Adımın yerelde hattın koşulunda süresi ve sınırı kartın notunda; sınır ölçümün en az iki katı.
- Senaryo silinince ve sızan uçta test kırmızı (bozularak denendi).
- Kontrol tablosu güncel.

## Durum

yapılacak
