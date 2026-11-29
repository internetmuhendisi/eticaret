# 0366 · Sunucu veritabanı denemesi çekirdek Örnek Mağaza'dan ilerideyken çalışmıyor

## Amaç

Kart 0352'de (2026-11-29) `pnpm sunucu-veritabani-denemesi` çalıştırıldı: Örnek Mağaza 0.82.0'da, çekirdek 0.82.2'deydi. Deneme Örnek Mağaza'ya doğru olarak dokunmadı, ama görüntünün sürümünü yine Örnek Mağaza'nın kimliğinden aldı (`altyapi-cekirdek:0.82.0-vt-deneme`); görüntü denetimi "sürüm etiketi 0.82.0, çekirdeğin sürümü 0.82.2" diyerek durdurdu. Deneme hiçbir ölçüm yapmadan kırmızı bitti, geçici siteler silindi. Karar 0205'ten beri siteler farklı çekirdeklerde kalabildiği için bu durum sık olacak.

## Olmazsa olmazlar

- Örnek Mağaza'ya dokunulmayan durumda deneme bilgisayardaki çekirdeğin sürümüyle (görüntüsü ve etiketiyle) iki geçici siteyi kurar.
- Kural birim testinde (`komutlar/testler/sunucu-veritabani-denemesi.test.ts`), eski hâliyle kırmızı.
- Sunucuda bir kez yeşil.

## Sınırlar

- Kart 0355'in konuları (kutunun yeniden kurulmasıyla kesinti, izinlerin yeniden yazılması) karıştırılmaz.

## Bitti sayılır

- Test yeşil, bozulunca kırmızı.
- Sunucuda deneme yeşil (kart 0352'nin veri ayrımı maddesi o zaman ölçülür).

## Durum

yapılacak
