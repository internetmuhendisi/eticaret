# 0440 · Hata izlemede ani artış bekçi uyarısı olsun

## Amaç

Hata izleme aracı (Bugsink, karar 0036) hataları topluyor ama kimseye haber vermiyor. Bekçilerin kontrollerinde (`sahip-paneli/bekci/kontroller.ts`) hata izleme yalnız "kutu çalışıyor mu" diye ölçülüyor. Bir sürümden sonra hatalar on katına çıksa da altyapı sahibi ancak araca kendisi bakınca görür. Ani artış bir bekçi kontrolü olmalı ve olay anı tarifine (kart 0439) bağlanmalı.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm).

Eşik karar 0253'tedir: son 1 saatte en az 20 olay ve önceki 7 günün saatlik ortalamasının en az 10 katı; satıştaki mağazada yeni sürümden sonra ilk kez görülen hata ayrıca bildirilir.

Önce 0439 ve 0050 bitmiş olmalı: kesinti sırasında her yoklamanın olay göndermesi (0050) düzelmeden artış ölçümü her kesintide kendiliğinden uyarı açar.

## Olmazsa olmazlar

- Toplayıcı (`sunucu/bekci/topla.sh`) ya da sahip paneli, site ve ortam başına son dönemin olay sayısını hata izleme aracından okur. Okuyan anahtar yalnız okur, kişisel veri taşıyan alan okunmaz (yalnız sayı ve sorunun kimliği).
- Kontrol "hata-artisi": kararın eşiğine göre "tamam", "sorun", ölçülemedi. Ölçülemeyen kontrol uyarıya dokunmaz (karar 0241'in kuralı).
- Uyarının metni siteyi, artışın büyüklüğünü ve en çok artan sorunun aracın içindeki adresini söyler.
- Kurallar bozuk örnekleriyle testte (eşikte, eşiğin altında, hiç olay yokken, araç okunamazken, yeni site).
- Kontrol tablosu ve bekçi kontrolleri listesi güncellenir.

## Sınırlar

- Hata izleme aracı değişmez, yerine başka araç gelmez.
- Olay notu ve mağaza sahibine haber bu kartta değil (0441, 0442).

## Bitti sayılır

- [x] Kontrol çalışıyor, kuralları bozuk örnekleriyle testte.
- [x] Deneme sitesinde bilerek çıkarılan hata yağmuru uyarı açıyor, durunca kapanıyor (bir kez ölçüldü).
- [x] Okuyan anahtarın yazamadığı ölçüldü.
- [x] Kontrol tablosu güncellendi.

## Ölçümler

- **2026-12-07, yerelde (Bugsink 2.6.2, sunucudakiyle aynı görüntü):** `okumaAnahtariPython` ile üretilen anahtar 40 haneli; toplayıcının okuyucusu 12 olaylık projede `hata deneme ornek 12` ve iki sorunu (9 ve 3) yazdı. Okuma anahtarıyla projeler ve sorunlar 200; olaylar ve takımlar 403; takım ve proje açma, proje değiştirme, sorun silme, sürüm açma 403; proje silme ve sorun değiştirme 405. Denemeden sonra proje ve takım sayısı değişmedi.
- Kural, toplayıcı ve çalışma testleri: 16 bozma kırmızı (kontrol tablosunda).
- Karar 0253'ün "yeni sürümden sonra ilk kez görülen hata" maddesi kart 0450'ye ayrıldı.
- Sunucuda okuma anahtarı, toplayıcı ve sahip paneli (yayın 14, 0.100.0) kuruldu.
- **2026-12-07, sunucuda hata yağmuru (Örnek Mağaza):** 17:31:46–17:47:52 UTC arası 60 hatalı istek; araçtaki sayım 317'den 437'ye çıktı (120 olay, tek sorun). İlk kırmızı tur 17:36:15 (34 olay, yağmurdan 4 dk 29 sn sonra), uyarı ikinci kırmızı turda 17:41:15 (9 dk 29 sn); neden satırı "son bir saatte 72 olay (önceki 1 saatte saatte ortalama 1'den az); en çok artan sorun 72 olayla" ve sorunun araçtaki adresi. Açılış e-postası 17:41:16,6'da gönderildi, Resend'in bildirimiyle 17:41:18,0'da teslim edildi (`sahip_epostalari`, kart 0430). Olay "Örnek Mağaza: Hata artışı" açıldı (önem düşük). Yağmur durunca sayı bir saat boyunca 120'de kaldı; pencere dolunca 18:41:15'te tur yeşil oldu, uyarı "düzeldi" ile kapandı (yağmurun bitişinden 53 dk sonra); kapanış e-postası 18:41:16,6'da gönderildi, 18:41:18,0'da teslim edildi. Olay açık kaldı, notu kart 0443'te sunucu aracıyla yazılır.
- Kapanmanın bir saati beklemesi kuralın kendisidir (son bir saatin sayısı); daha erken kapanma istenirse ayrı karardır, kart açılmadı.

## Durum

çalışılıyor
