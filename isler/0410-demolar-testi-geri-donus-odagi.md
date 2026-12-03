# 0410 · Demolar tarayıcı testi: geri dönüşten sonra odak ara sıra kartın başlığında değil

## Amaç

Kontrol hattı 47018721406 (kayıt 8dabb269, 2026-12-03) yalnız bu testte kırmızı bitti: `cekirdek/testler/uctan-uca/demolar.test.ts:296`, "Önceki hâline dön"den sonra odağın geri alınan demonun kartının başlığında olması beklenirken değildi (`toBeFocused`, 59,6 sn). Aynı test bir önceki hatta (47007972965, d6fa6a9e) geçti, Demolar ekranının kodu iki kayıt arasında değişmedi. Sebep ölçülmedi; zamanlamaya bağlı görünüyor. Bu düşüş yayını durdurdu (sahip panelinin 0.88.0 yayını).

## Olmazsa olmazlar

- Sebebi hattın izinden (`test-results/`, 14 gün saklanır) ve sunucu günlüğünden ölç; tahminle düzeltme.
- Ekranın kendi hatasıysa (odak yeni veri gelmeden veriliyor) ekranı düzelt (`useCizimdenSonraOdak`, karar 0182); testin beklemesiyse testi.
- Yerelde hattın koşulunda (iki işlemci, iki işçi) sırayı kurarak kırmızıyı üret, düzeltmeyle yeşil göster.

## Sınırlar

- Demolar ekranının başka davranışına dokunma.

## Bitti sayılır

- Sebep ölçümle yazıldı.
- Düzeltme geri alınınca test kırmızı, düzeltmeyle art arda en az beş kez yeşil.

## Sonuç

- Sebep (hattın izinden ve yerelde sıra kurularak ölçüldü): "Önceki hâline dön" onaylanınca ekran odağı demonun kartının başlığına veriyordu, ama onay penceresi kapanırken odağı kendisini açan "Önceki hâline dön" düğmesine geri götürür. Sayfanın yenilemesi pencere kapandıktan sonra gelirse düğme kalkar, odak boşa düşer ("inactive"). Yenileme önce gelirse düğme zaten yoktur, test geçer: düşüş sıraya bağlıydı.
- Düzeltme ekranda (`cekirdek/yonetim-paneli/demolar/ekran.tsx`): odak, "Son içe aktarma" kutusu sayfadan kalkınca verilir (`useCizimdenSonraOdak`'ın `hazir` koşulu).
- Test sırayı her çalışmada kurar (`demolar.test.ts`): sayfanın yenilemesi onay penceresi kapanana kadar tutulur. Düzeltmesiz kodda 2/2 kırmızı (hattaki satırla aynı), düzeltmeyle art arda 5/5 yeşil (yerelde tek işçi).

## Durum

yapılacak
