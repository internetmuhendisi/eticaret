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

## Sonuç (2026-11-30)

- Denemenin siteleri `denemeninSiteleri` ile kurulur (`komutlar/sunucu-veritabani.mts`): sürüm ve etiket bilgisayardaki çekirdeğinkidir (`cekirdek/surum.ts`), Örnek Mağaza'nın kimliğindeki değil; üç site (Örnek Mağaza, `vt-deneme`, `vt-deneme-2`) aynı sürüm ve etiketi taşır. Örnek Mağaza'ya dokunma kararı (kart 0058) bu sürümle verilir.
- Kural birim testinde (`komutlar/testler/sunucu-veritabani-denemesi.test.ts`): Örnek Mağaza 0.82.0, çekirdek 0.82.2 iken etiket `altyapi-cekirdek:0.82.2-vt-deneme`; betiğin işlevi çekirdeğin sürümüyle çağırması ve Örnek Mağaza'nın sürümünü hiç kullanmaması yazıyla. İki bozma kırmızıya düştü: betiğin eski kurala (Örnek Mağaza'nın sürümü) dönmesi ve geçici sitenin başka etiket taşıması.
- Sunucuda (kullanıcı onayıyla, 2026-11-30): önce ve sonra `pnpm sunucu-denetle --hizli` yeşil. Deneme yeşil, 10 ölçüm: Örnek Mağaza'ya dokunulmadı (yayında 0.82.0, 51bf68c7; denemenin sürümü 0.82.2), `vt-deneme-2` ile `vt-deneme` açıldı (76 değişiklik), ikinci çalışmada değişiklik yok, iki yönde ötekinin veritabanına girilemiyor, gizli bilgi yenilenince yeni şifre geçiyor eski geçmiyor, öteki site etkilenmiyor; iki geçici site silindi. Sonrasında Toprak Atölye ve Örnek Mağaza 200.
- Kesinti (kart 0355) bu çalışmada ölçülmedi.

## Durum

yapılacak
