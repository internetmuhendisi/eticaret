# 0406 · Rastgele anahtarı bozan testler ara sıra aynı anahtarı üretiyor

## Amaç

İki test, rastgele bir anahtarın son harfini sabit bir harfle değiştirip "bozuk anahtar okunmaz" bekliyor. Anahtarın son harfi zaten o harfse (32 baytlık anahtarda 16'da 1) anahtar değişmez, test kırmızıya düşer. Hat 46860219340 (kart 0398'in gönderimi) bu yüzden düştü: `cekirdek/eklentiler/trendyol-baglantisi/testler/siparisler.test.tsx:1325` ("expected { …(5) } to be undefined").

## Olmazsa olmazlar

- `siparisler.test.tsx:1325` (`${belirtec.slice(0, 42)}A`) ve `cekirdek/moduller/siparis/testler/servis.test.ts:892` (`${erisimAnahtari.slice(0, -1)}x`) son harfi her zaman başka bir harfe çevirsin.
- Bozulan anahtarın asıl anahtardan farklı olduğu testte ayrıca denetlensin.
- Aynı kalıbın başka yerde olmadığı aransın (kart 0238'de aynı hata bir kez bulunup düzeltilmişti).

## Sınırlar

- Anahtarın üretimi ve okuma kuralı değişmez.

## Bitti sayılır

- İki test son harfi "A" ve "x" olan anahtarla da geçiyor (geçici olarak sabit anahtarla ölçülerek).
- Kalıp aramasının sonucu kartta yazılı.

## Sonuç

- Ortak yardımcı `sonHarfiDegistir` (`cekirdek/testler/anahtari-boz.ts`) son harfi "A" ise "B", değilse "A" yapar ve bozulan anahtar asıl anahtara eşitse hata verir. İki test onu kullanır.
- Yardımcının testi "A" ve "x" ile biten anahtarları da bozar (`anahtari-boz.test.ts`); yardımcı eski kalıba (her zaman "A") döndürülünce kırmızıya düştü. Asıl anahtarı sabit son harfle üretmek uygulama koduna dokunmayı gerektirdiği için iki test o yolla ayrıca ölçülmedi; düzeltilen iki test ve yardımcının testi yerelde 73/73 geçti.
- Sabit son harfle ölçüldü (anahtarı üreten satır geçici olarak değiştirildi, sonra geri alındı): Trendyol testi belirteç "A" ve "x" ile, sipariş testi erişim anahtarı "x" ve "A" ile biterken yeni kalıpla geçti (51/51, 18/18); aynı anahtarlarla eski kalıp ikisinde de düştü (Trendyol "A", sipariş "x").
- Ölçümde bulunan: 32 baytın base64url yazılışında (43 harf) son harf yalnız 16 değerden biridir (A, E, I, M, …). Trendyol testinin düşme ihtimali 64'te 1 değil 16'da 1'di; sipariş testinin "x"i hiç çıkmaz, o test düşmüyordu (yine yardımcıya geçti).
- Kalıp araması: `slice(...)` ile kesilip sabit harf eklenen başka anahtar yok (`cekirdek`, `komutlar`, `sahip-paneli`, `bilesenler`; `rapor/donem.ts`'teki eşleşmeler tarih yazılışıdır). Kart 0238'deki aynı hata başka biçimde düzeltilmişti.

## Durum

bitti
