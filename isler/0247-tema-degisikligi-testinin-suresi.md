# 0247 · Tema değişikliği yarış testinin süre sınırı

## Amaç

`cekirdek/moduller/tema/testler/tema-degisikligi.test.ts` içindeki "tema değişikliği ile bölüm ekleme birbirini ezmez" testi bütün birim takımında iki kez üst üste (kart 0235 ve 0236'nın çalışmalarında) Vitest'in 5 saniyelik varsayılan sınırına takıldı; tek başına 16/16 geçiyor. Test üç kez yeni site açıp yarış kuruyor, yük altında 5 saniyeyi aşıyor. Kart 0236'nın son takımında (yük ortalaması 24–26) aynı sınıra beş test daha takıldı: menü servisinin silinen hedef testi, tema servisinin iki testi, ilgili ürünlerin kategori testi, varyantın aynı anda birleşim testi; dördü tek başına 75/75 geçti. Süre sınırı bu testlerde de birlikte ele alınır.

## Olmazsa olmazlar

- Testin süresi ölçülür (tek başına ve takımla); sınırı ölçüme göre verilir ya da test hızlandırılır.
- Testin yakaladığı yarış bozulunca yine kırmızıya düşer.

## Sınırlar

- Tema servisinin kendisi değişmez.

## Bitti sayılır

- Bütün birim takımı art arda üç kez çalıştırıldığında bu test düşmüyor.

## Ölçüm ve sonuç (2026-12-02, kart 0133 ile)

- Süre: tema testi tek başına yüksüz 2,7 sn, hattın olağan çalışmalarında 2,6–2,9 sn, hattın yavaş çalışmalarında (bütün takım iki kat yavaş) 5 sn'yi aşıp düştü. Kartın saydığı öteki beş test (menü servisinin silinen hedef testi, tema servisinin testleri, ilgili ürünlerin kategori testi, varyantın aynı anda birleşim testi) olağanda 0,9–2,4 sn.
- Sınır ölçüme göre verildi (kart 0133): birim testinin sınırı `vitest.config.ts`'te 15 sn, ölçümü orada. Testler değişmedi.
- Bütün birim takımı (iki işlemcide sekiz işçiyle) yeni sınırla art arda beş kez çalıştı: kartın testleri ve aynı dosyalardaki 31 testin hiçbiri düşmedi; tema testi 2,9–3,2 sn, en uzun öteki 2,4 sn.
- Kilidin korunması: düzen kilidi (`duzenKilidiAl`) etkisiz bırakılınca aynı dosyadaki sırayı kuran "tema değişikliği açık duran düzen işlemini bekler, onun yazdığı düzene uygulanır" testi üç denemenin üçünde kırmızı; bu kartın testi yarışı kendiliğinden kurduğu için yalnız ikinci ağdır (bozuk kilitle tek başına üç denemenin birinde kırmızı). Kilit geri konunca dosya yeşil.

## Durum

yapılacak
