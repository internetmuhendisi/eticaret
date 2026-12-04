# 0378 · Birim takımı bu makinede veritabanının kilitlerini tüketiyor

## Amaç

Kart 0289'da bulundu (2026-11-30). `pnpm birim-testleri` bu makinede iki kez yüzlerce testte düştü: 493 ve 564 test, 61–75 dosya. Hepsinin altında yerel veritabanının aynı hatası vardı: `out of shared memory`. Postgres'in ipucu: `You might need to increase "max_locks_per_transaction"`. Düşen dosyalar tek başına geçti.

Ölçülenler:

- Hata, deneme veritabanları kurulurken veritabanı değişikliklerinin uygulandığı sorgularda çıkıyor (`CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE`). Her deneme veritabanı bütün değişiklikleri tek işlemde uygular ve tablo başına kilit tutar.
- Bu makinede 32 işlemci var. Vitest'in varsayılan işçi sayısı buna göre yüksek, işçilerin hepsi aynı anda veritabanı kurunca sunucunun kilit tablosu doluyor. Kilit tablosunun boyu `max_locks_per_transaction` (64) × `max_connections` (100) kadar.
- Aynı takım `--maxWorkers=8` ile 351/351 dosya, 5231/5231 test geçti, kilit hatası çıkmadı.
- Kontrol hattının makinesinde iki işlemci var; hat 46397221865 yeşildi.
- Değişiklik sayısı arttıkça (en son 0076–0078) her kurulumun tuttuğu kilit artıyor. Hatta da ileride aynı sınıra yaklaşılabilir; ölçülmedi.

## Birleşen kartlar

Kart 0254 (2026-11-20) ve 0305 (2026-11-24) aynı sorunu anlatıyordu. Kullanıcının kararıyla 2026-12-04'te bu kartta birleşti. Ölçümleri kendi dosyalarında duruyor:
- 0254: ana dalda 24–31 dosya düştü. Temiz ayrı kutuda `--maxWorkers=4` ile 218/218 dosya yeşildi.
- 0305: 38 dosya ve 155–205 test düştü. Site veritabanında 267 tablo, indeks ve dizi vardı.

İki kartın şu maddeleri buraya alındı:
- değişiklikten önce hatanın ölçülmesi;
- düzeltme geri alınınca hatanın yeniden görülmesi;
- seçilen yolun kontrol hattını yavaşlatmaması;
- kutu tanımı değişirse kutu kuralı testinin (`komutlar/testler/kutu-kurali.test.ts`) güncellenmesi;
- deneme veritabanını şablondan kopyalama seçeneği.

## Olmazsa olmazlar

- Değişiklikten önce hatanın düştüğü ölçülür. Düzeltme geri alınınca aynı hata yeniden görülür.
- Seçilen yol kontrol hattını yavaşlatmaz. Kutu tanımı değişirse kutu kuralı testi (`komutlar/testler/kutu-kurali.test.ts`) ve kural dosyaları aynı değişiklikte güncellenir.
- Önce ölçülür: bir deneme veritabanı kurulumunun en çok kaç kilit tuttuğu ve kaç eşzamanlı kurulumda kilit tablosunun dolduğu.
- Yol seçilir ve nedeni yazılır. Seçenekler:
  - yerel ve hattaki veritabanı kutusunda `max_locks_per_transaction`'ı yükseltmek (`sunucu/compose.yaml`, hattın veritabanı);
  - Vitest'in işçi sayısını sınırlamak;
  - aynı anda yapılan deneme veritabanı kurulumlarını sınırlamak;
  - deneme veritabanını şablondan kopyalamak.
- Sunucudaki veritabanı kutusunun ayarı değişmeyecekse bunun nedeni yazılır.

## Sınırlar

- Testlerin kendisi değişmez.

## Bitti sayılır

- `pnpm birim-testleri` bu makinede varsayılan ayarla iki kez art arda yeşil.
- Seçilen yol ve ölçüm kartta ya da karar kaydında yazılı.

## Durum

yapılacak
