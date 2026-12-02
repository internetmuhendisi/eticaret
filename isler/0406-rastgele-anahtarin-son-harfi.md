# 0406 · Rastgele anahtarı bozan testler ara sıra aynı anahtarı üretiyor

## Amaç

İki test, rastgele bir anahtarın son harfini sabit bir harfle değiştirip "bozuk anahtar okunmaz" bekliyor. Anahtarın son harfi zaten o harfse (64'te 1) anahtar değişmez, test kırmızıya düşer. Hat 46860219340 (kart 0398'in gönderimi) bu yüzden düştü: `cekirdek/eklentiler/trendyol-baglantisi/testler/siparisler.test.tsx:1325` ("expected { …(5) } to be undefined").

## Olmazsa olmazlar

- `siparisler.test.tsx:1325` (`${belirtec.slice(0, 42)}A`) ve `cekirdek/moduller/siparis/testler/servis.test.ts:892` (`${erisimAnahtari.slice(0, -1)}x`) son harfi her zaman başka bir harfe çevirsin.
- Bozulan anahtarın asıl anahtardan farklı olduğu testte ayrıca denetlensin.
- Aynı kalıbın başka yerde olmadığı aransın (kart 0238'de aynı hata bir kez bulunup düzeltilmişti).

## Sınırlar

- Anahtarın üretimi ve okuma kuralı değişmez.

## Bitti sayılır

- İki test son harfi "A" ve "x" olan anahtarla da geçiyor (geçici olarak sabit anahtarla ölçülerek).
- Kalıp aramasının sonucu kartta yazılı.

## Durum

yapılacak
