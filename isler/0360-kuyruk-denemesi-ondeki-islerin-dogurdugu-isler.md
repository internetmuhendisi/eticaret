# 0360 · Kuyruk denemesi öndeki işlerin doğurduğu işleri beklemiyor

## Amaç

Hat 46247055606 (37a9ff33) yalnız yerel ortam denemesinin bir ölçümüyle kırmızı: Örnek Mağaza'da hatalı deneme işinin ikinci denemesi 60 saniyelik pencereye sığmadı (`onde=3868 64 sn, basarili=bitti 1, hatali=bekliyor 1, kuyruk=deneme-hatali:bekliyor:1`). Öteki bütün adımlar yeşil.

Kart 0328'in beklemesi yalnız ölçümün başında sırası gelmiş işleri sayar (`ondekiler(sinir)`, `cekirdek/arka-plan-isleri/deneme-olcumu.ts`). Öndeki yönetici bildirimi işleri çalışırken yeni e-posta işleri koyar; bunların çalışma zamanı sınırdan sonradır, sayılmaz, ama deneme işlerinden önce kuyruğa girdikleri için kuyruk (`order by calisma_zamani`) onları önce alır. Arka plan kutusunun günlüğünde `yonetici-yorum` e-postaları 10:37:45.999'a kadar gidiyor, deneme işi ancak 10:37:46'da, pencerenin bitmesinden üç saniye önce çalışıyor. Önceki yeşil hatta (46238493616) aynı ölçüm `onde=3998 47 sn` ile geçti: sonuç makinenin hızına bağlı.

## Olmazsa olmazlar

- Deneme, öndeki işlerin çalışırken koyduğu işler de bitene kadar bekler (örneğin kuyrukta deneme işlerinden önce sırası gelecek iş kalmayana kadar), üst sınır yine 5 dakika.
- Önde iş doğuran iş varken beklemeyen deneme kırmızı, bekleyen yeşil olan bir test (`cekirdek/arka-plan-isleri/testler/deneme-olcumu.test.ts`); düzeltme geri alınınca kırmızı.
- Çıktı satırı doğan işlerin sayısını da söyler (`dogan`).

## Sınırlar

- Hattın Örnek Mağaza'sında biriken bildirim işlerinin sayısını azaltmak bu işe karışmaz.
- Pencerenin süresi değişmez.

## Bitti sayılır

- Test eski kodda kırmızı, yeni kodda yeşil.
- `.claude/rules/kurallari-koruyan-kontroller.md` tablosunda yerel ortam denemesinin satırına yazıldı.
- Hat yerel ortam denemesinden yeşil geçti.

## Notlar

- Bekleme her yoklamada veritabanının o anki saatiyle sayar (`cekirdek/arka-plan-isleri/deneme-olcumu.ts`); çıktı `onde=<ilk sayı> <sn> sn dogan <sayı>`. Doğan sayısı sürecin kendi zamanlı işlerini de içerebilir, bilgi içindir.
- Test (`deneme-olcumu.test.ts`, üçüncü test): altı öndeki iş çalışırken 100'er kısa (5 ms) iş koyar, pencere 3 sn. Eski kuralla beş çalışmanın dördü kırmızı (`basarili=bekliyor 0`), yeni kuralla beşi yeşil. Eski kural çalışan işi de saydığı için kırmızı, yoklamanın iki iş arasındaki boşluğa denk gelmesine bağlıdır; önce denenen 700 ms'lik doğan işlerle eski kural da yeşil kaldı, test bu yüzden kısa ve çok işle kuruldu.
- Hattın yerel ortam denemesi bu kartta çalıştırılmadı (ortak yerel kutuları kapatır), ilk sonucu hatta görülür.

## Durum

yapılacak
