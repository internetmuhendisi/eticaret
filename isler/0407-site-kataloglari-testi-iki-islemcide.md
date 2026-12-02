# 0407 · Site kataloğu testi iki işlemcide 120 saniyeyi aşıyor

## Amaç

Kart 0133'ün ölçümünde (2026-12-02) birim takımı `taskset -c 0,1 --maxWorkers=8` ile altı kez çalıştı. Altısında da `cekirdek/moduller/urun/testler/site-kataloglari.test.ts` "ornek-magaza boş veritabanına kurulur" kendi 120 saniyelik sınırında düştü. Aynı test dört işlemcide 70 sn, kontrol hattında olağan çalışmada 47 sn, hattın yavaş çalışmasında (46874847408) yine 47 sn sürdü. Hattın makinesi bugün sınırın altında; yavaşlarsa ya da katalog büyürse hattı da durdurabilir. Sürenin nereye gittiği (görsellerin küçültülmesi, yazım) ölçülmedi.

Bölüm: Altyapı (testler). Benzer kartlar: 0133, 0378.

## Olmazsa olmazlar

- Önce ölçülür: kurulumun süresi parça parça (görseller, katalog, menü, düzen), bir, iki ve dört işlemcide.
- Sınır büyütülecekse ölçümün dayanağı testte yazılır; testin denediği şey zayıflamaz.

## Sınırlar

- Katalog kurulumunun davranışı değişmez; hızlandırma gerekirse ayrı karar olur.

## Bitti sayılır

- Sebep ölçüldü ve yazıldı.
- Takım iki işlemcide (`taskset -c 0,1 --maxWorkers=8`) art arda üç kez bu testte düşmüyor.

## Durum

yapılacak
