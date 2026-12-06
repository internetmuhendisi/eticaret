# 0433 · İki birim testi süre sınırının dibinde

## Amaç

İlk haftalık denetimin raporu (hafta 49, kart 0426) iki birim testinin hattaki süresinin 15 saniyelik sınıra dayandığını buldu:

- `cekirdek/eklentiler/trendyol-baglantisi/testler/urunler.test.ts` › "1000 kalemden fazlası ayrı isteklere bölünür": son 4 haftanın ortancası 14,3 sn;
- `cekirdek/veritabani/testler/kesinti.test.ts` › "ortak işçi havuzu doluyken veritabanına beklemeden bağlanır": ortanca 14,5 sn.

Henüz düşmediler; yük biraz artınca düşerler.

## Olmazsa olmazlar

- Her testin süresinin nereye gittiği ölçülür (kurulum, gerçek bekleme, sahte sunucu).
- Süre, testin denetlediğini zayıflatmadan kısaltılır; kısaltılamıyorsa sınır ölçümle ve gerekçesiyle ayarlanır.

## Sınırlar

- Trendyol'a gönderimin ve veritabanı soketinin kuralı değişmez.

## Bitti sayılır

- İki testin hattın koşulundaki süresi ölçüldü ve sınırın yarısının altında, ya da yeni sınır gerekçesiyle yazıldı.
- Testlerin kendi bozmaları hâlâ kırmızıya düşüyor.

## Durum

yapılacak
