# 0392 · Havale bildirimi sayfasının kodu sınırı aştı

## Amaç

Kart 0387'nin hattında (46686736237, 51be58d7) hız ölçümü kırmızı: havale bildirimi sayfasının tarayıcıya giden sıkıştırılmış kodu 305 KB ile sınırı (305 KB, `cekirdek/testler/hiz/hedefler.ts`) aştı. Öteki ölçüler sınırın altında (ana içerik 2128 ms, kayma 0,033, tepki 56 ms). Kart 0059'un yeşil hattında (46658465033, 601c4989) aynı sayfa 304 KB'tı. Ürün sayfası ve sipariş takibi de 304'ten 305'e çıktı, sınırın altında kaldı. Büyüme kart 0386 ile 0387 arasındaki değişikliklerdedir (0386'nın hattı hız ölçümüne varmadı). Hangi dosyanın vitrine girdiği ölçülmedi.

Bölüm: Trendyol.

## Olmazsa olmazlar

- Büyümenin kaynağı derlemenin kaynak haritasıyla dosya dosya ölçülür (kart 0295 ve 0329'daki gibi), kartın notuna yazılır.
- Vitrine gereksiz giren kod (panel ya da eklenti kodu, kayıt dosyası) vitrinin zincirinden çıkarılır; sınır yükseltilmez.
- Aynı yoldan yeniden girmesini durduran bir kontrol eklenir (`cekirdek/testler/vitrin-kodu.test.ts` ya da benzeri); düzeltme geri alınınca kırmızıya düşer.

## Sınırlar

- Hız hedefleri ve bilinen aşım listesi değiştirilmez.
- Rol erişim testinin süresi (aşağıdaki not) bu kartın düzeltmesine karıştırılmaz; yalnız ölçülür, gerekiyorsa ayrı kart açılır.

## Bitti sayılır

- Hattın koşulunda (yerelde temiz deneme veritabanı) bütün vitrin sayfalarının kodu sınırın altında, hız ölçümü yeşil.
- Kaynağın ölçümü kartın notunda.
- Yeni kontrol bozularak kırmızıya düşüyor; kontrol tablosu güncel.

## Not: rol erişim testinde süre aşımı

Kart 0386'nın hattında (46671212006, 1ca0dc17) birim testlerinde `cekirdek/kapi/testler/rol-uc-erisimi.test.ts` › "müşteri girişindeki her ucun başka müşteri senaryosu var" 5015 ms ile 5 saniyelik sınırı aştı. Aynı hatta `tema-degisikligi.test.ts`'in yarış testi de süre aşımıyla düştü (bilinen aile, kart 0247). Ertesi hatta (0387) ikisi de geçti. Bu test için kart yok; kart 0325 yalnız "her kişi her uçta" adımının süresini düzeltmişti. Trendyol uçlarının eklenmesiyle uzamış olabilir, ölçülmedi. Bu kartta testin yerelde hattın koşulunda süresi ölçülür; sınıra yakınsa ayrı kart açılır.

## Durum

yapılacak
