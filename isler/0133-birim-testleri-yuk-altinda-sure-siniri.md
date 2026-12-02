# 0133 · Birim testleri çok yüklü makinede 5 saniyelik sınırı aşıyor

## Amaç

Kart 0092 sırasında (2026-11-11) bütün birim takımı makine çok yüklüyken (yük ortalaması 40–47, 32 çekirdek) beş kez çalıştı. Kart 0092'nin testleri geçti, ama dört başka test Vitest'in 5 saniyelik varsayılan sınırını aşıp düştü. Hiçbirinde yanlış sonuç yoktu, hepsi "Test timed out in 5000ms":

- `cekirdek/moduller/tema/testler/tema-degisikligi.test.ts` "tema değişikliği ile bölüm ekleme birbirini ezmez": beş çalışmanın beşinde. Daha önce yük 15–35'te iki çalışmanın ikisinde. Tek başına yük 23–32'de 1,3 saniye sürüyor.
- `cekirdek/moduller/menu/testler/servis.test.ts` "öğe ve menü sayısının sınırı tutar": bir kez.
- `cekirdek/moduller/fiyat/testler/gosterim.test.ts` "mağaza sahibinin metni, boş metin ve vergi adı olmayan site": bir kez.
- `cekirdek/moduller/urun/testler/varyant.test.ts` "en çok yüz birleşim": bir kez.

Kontrol hattında bu testler üç çalışmada da geçti.

Kart 0135 sırasında (2026-11-11, yük ortalaması 32–50) bütün birim takımı üç kez çalıştı. Yine yalnız "Test timed out in 5000ms" hatası görüldü: tema testi üçünde, varyant testi ikisinde, fiyat testi birinde. Listeye bir test eklendi: `cekirdek/moduller/kategori/testler/servis.test.ts` "alt kategorisiyle birlikte bağlı ürün değişirken silme kilitlenmez" iki çalışmada sınırı aştı (7,7 saniye). Aynı test tek başına yük 38'de beş kez geçti. Kart 0135 kategoriye silmede çalışan bir tetikleyici ekledi (değişiklik 0032, eski adı saklar); düşüşün bununla ilgisi ölçülmedi. Hata iletisi yalnız süre sınırıdır; veritabanının kilitlenme hatası (40P01) görülmedi. Hattın makinesi yavaşlarsa düşebilirler.

Kart 0214 sırasında (2026-11-17) bütün birim takımı iki kez çalıştı; ikincisinde `cekirdek/moduller/duzen/testler/servis.test.ts` "olmayan, silinmiş ya da başka sitenin kaydına başvuran değer kaydedilmez, var olan kaydedilir" 5 saniyeyi aştı (iki deneme sitesi açar). Aynı test tek başına üç kez geçti, 1,8 saniye sürdü. Kart 0214 her deneme sitesine bir veritabanı değişikliği daha (0038, sipariş tabloları) ekledi; açılışın bununla ne kadar uzadığı ölçülmedi. Aynı gün son doğrulamada (yerel hat koşulu, temiz veritabanı) `cekirdek/moduller/tema/testler/tema-degisikligi.test.ts` "tema değişikliği ile bölüm ekleme birbirini ezmez" ve `cekirdek/moduller/fiyat/testler/gosterim.test.ts` "yüzde 1'in altındaki indirimin ve eski fiyatı gösterilmeyen indirimin oranı yoktur" 5 saniyeyi aştı; ikisi de tek başına geçti.

Kart 0388'in kontrol hattında (46748571920, b1d658ff, 2026-12-01) `cekirdek/moduller/urun/testler/kayit-arama.test.ts` "iki site birbirinin kayıtlarını bulmaz" 5 saniyeyi aştı (iki deneme sitesi açar). Aynı hatta tema testi de süre aşımıyla düştü. Ertesi hatlarda (0389, 0390) ikisi de geçti. Testin süresi ölçülmedi.

## Olmazsa olmazlar

- Önce ölçülür: her testin yüksüz, yüklü ve hattaki süresi; süre neye gidiyor (veritabanı kilidi beklemesi, çok sayıda yazım, şifre özetleme).
- Sınır yükseltilecekse nedeni ve ölçümü testte yazılır (kart 0088 ile aynı yol). Testin denediği şey zayıflamaz.
- Tema testindeki yarış gerçekten sıra kuruyorsa beklemenin süresi ölçülür: yük altında kilit beklemesi mi uzuyor, yoksa iş mi.

## Sınırlar

- Uygulamanın kodu bu iş için değişmez; değişecekse ayrı karar olur.

## Bitti sayılır

- Bütün birim takımı yük ortalaması 40'ın üstündeyken art arda beş kez bu dört testte düşmeden geçiyor; ölçüm kartın kapanışında yazılı.

## Ölçüm ve sonuç (2026-12-02)

- Hat 46874847408 (b0d30eff) aynı iki testle düştü: tema testi ve kayıt araması (`Test timed out in 5000ms`).
- Bir deneme sitesinin açılışı yüksüz makinede beş ölçümde 0,48–0,56 sn: veritabanı ve kullanıcı 118–170 ms, değişikliklerin uygulanması 345–408 ms. Kartın yedi testi tek başına 1,2–2,7 sn (tema testi 2,7 sn: üç kez site açar).
- On bir hattın birim günlüğü test test karşılaştırıldı. Olağan hatlarda (takım ~815 sn) süre ayarı olmayan dosyalardaki en uzun test 2,59–2,85 sn. Düşen üç hatta (46671212006, 46748571920, 46874847408; takım 1377–1510 sn) bütün takım yavaş: 1242 testin ortancası 2,13 kat (öteki yavaş hatta 2,20), tek testte en çok 4,27 kat. Kilit beklemesi değil: tema testi de ötekiler gibi ~2 kat uzar. Yavaş hatlarda ayarsız dosyalarda 23–24 test 3–5,4 sn'ye çıkar, en uzunları 5 sn'yi aşar; düşenler her seferinde bunların en uzunlarıdır.
- Düzeltme: birim testinin süre sınırı `vitest.config.ts`'te tek yerde 15 sn (2,85 × 4,27 ≈ 12,2 sn), ölçüm ayar dosyasında, kural `.claude/rules/test.md`'de. Kendi sınırını veren dosyalar değişmedi. Test gövdelerine dokunulmadı.
- Yük altında yerelde: bu makinede varsayılan işçi sayısı veritabanının kilit tablosunu tükettiği için (kart 0378, 573 test `Failed query` ile düştü) takım `--maxWorkers=8` ile çalıştı. Yük ortalaması 40 ancak öteki projelerin yüküyle olur, kurulmadı (makine paylaşılıyor). Hattın yavaşlığına yaklaşmak için takım `taskset -c 0,1` ile iki işlemciye sıkıştırıldı: yük ortalaması 10–11, olağan hatta göre ortanca 1,20–1,25 kat; veritabanı kutusu sıkıştırılmadığı için 2 kat kurulamadı (dört işlemcide 1,00).
  - Eski 5 sn sınırla bir çalışma: `rol-uc-erisimi.test.ts` "müşteri girişindeki her ucun başka müşteri senaryosu var" 5 sn'de düştü (kart 0395'in testi).
  - Yeni sınırla art arda beş çalışma: kartın testlerinin hepsi ve öteki bütün testler geçti; her çalışmada yalnız `site-kataloglari.test.ts` "ornek-magaza boş veritabanına kurulur" kendi 120 sn sınırında düştü (iki işlemcide; dört işlemcide 70 sn, hatta 47 sn). Bu ayrı iştir, kart 0407.
- Hattın yavaş çalışmasında yeni sınırın tuttuğu bu kartta ölçülmedi: yavaş hat yerelde üretilemiyor, ilk kanıtı sonraki gönderimlerin hatlarıdır.
- Kullanıcı kararıyla (2026-12-02) "Bitti sayılır" maddesi bu koşulda karşılanmış sayıldı: yük ortalaması 40 yerine 10–11'de, iki işlemcide beş çalışma. Asıl kanıt sonraki hatlardır.
- Kart 0154 ve 0247 aynı tema testinin süre aşımıdır; bu değişiklik onları da karşılar, kapatılmaları kullanıcının kararıdır.

## Durum

bitti
