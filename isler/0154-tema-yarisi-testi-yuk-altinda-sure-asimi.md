# 0154 · Tema değişikliği yarış testi yük altında 5 saniyelik sınırı aştı

## Amaç

Kart 0137'nin kapanış kontrolünde (2026-11-12), bütün birim takımında `cekirdek/moduller/tema/testler/tema-degisikligi.test.ts` içindeki "tema değişikliği ile bölüm ekleme birbirini ezmez: eklenen bölüm her sırada düzende kalır" testi (satır 603) kırmızı oldu: `Test timed out in 5000ms`. Takımın 2632 testinden yalnız bu düştü. Yük ortalaması ölçümden hemen sonra 1 dakikalık 44, 5 dakikalık 33 idi.

Aynı kodla dosya tek başına çalıştırılınca 16 testin hepsi geçti. Test döngüde üç deneme yapar ve dosyanın kendi süre ayarı yoktur (Vitest'in varsayılanı 5 saniye); öteki veritabanı testlerinin çoğu `vi.setConfig({ testTimeout: 60_000 })` kullanır. Sebebin yük olduğu tahmindir, ölçülmedi. Kart 0137 tema modülüne dokunmadı.

Bölüm: Altyapı (testler). Benzer kartlar: 0152, 0149, 0088.

## Olmazsa olmazlar

- Önce yeniden üretilir: test yük altında tekrar tekrar çalıştırılır, kaçta kaç düştüğü ve bir denemenin ne kadar sürdüğü yazılır.
- Sebebi ölçülmeden süre sınırı büyütülmez. Süre sınırı büyütülecekse ölçülen sürenin dayanağı test dosyasında yazılır.
- Testin yakaladığı yarış (kilit) bozulunca test yine kırmızıya düşmelidir.

## Sınırlar

- Tema ve düzen servisinin davranışı değişmez; gerçek bir ürün hatası çıkarsa ayrı kart.

## Bitti sayılır

- Sebep ölçüldü ve yazıldı.
- Test yük altında art arda en az beş çalışmada geçiyor.

## Ölçüm ve sonuç (2026-12-02, kart 0133 ile)

- Sebep: kontrol hattının bazı çalışmalarında bütün takım iki kat yavaş (on bir hattın üçünde: takım 815 yerine 1377–1510 sn, 1242 testin ortancası 2,1–2,2 kat). Tema testi bu üç hatta düştü (5,3–5,9 sn'de kesildi), olağan hatlarda 2,6–2,9 sn. Kilit beklemesi uzamıyor, iş uzuyor: test öteki testlerle aynı oranda yavaşlıyor. Bir deneme ~1 sn (her denemede bir deneme sitesi açılır, ~0,5 sn); test tek başına yüksüz 2,7 sn.
- Düzeltme kart 0133'te: birim testinin sınırı `vitest.config.ts`'te 15 sn, ölçümü orada. Test gövdesi değişmedi.
- Yük altında (iki işlemcide sekiz işçiyle bütün takım, yük ortalaması 10–11; yavaş hattın iki katı yerelde kurulamıyor, 1,2 kat): yeni sınırla art arda beş çalışmada test geçti (2,9–3,2 sn); eski sınırla bir çalışmada da geçti (3,3 sn). Yerelde düşüş üretilemedi; yeniden üretim hattın üç düşen çalışmasıdır.
- Kilidin korunması: düzen kilidi (`duzenKilidiAl`) etkisiz bırakılınca aynı dosyadaki sırayı kuran "tema değişikliği açık duran düzen işlemini bekler, onun yazdığı düzene uygulanır" testi üç denemenin üçünde kırmızı; bu kartın testi yarışı kendiliğinden kurduğu için yalnız ikinci ağdır (bozuk kilitle tek başına üç denemenin birinde kırmızı). Kilit geri konunca dosya yeşil.

## Durum

yapılacak
