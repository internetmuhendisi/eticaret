# 0361 · Veritabanı kesintisinde hata izleme olay kaybı

## Amaç

Veritabanı durunca site süreci havuzdaki her boş bağlantı için ayrı bir hata gönderiyor. Bu yığın hata izleme aracını birkaç saniye meşgul ediyor ve hemen ardından gelen gerçek uç hataları 5 saniyelik gönderim süresini aşıp kayboluyor. Kesinti, hataların en çok gerektiği andır; o anda hata kaybolmamalı.

Kart 0350'nin sunucu denemesinde iki kez ölçüldü. 2026-11-29'da deneme-kurulum sitesinde (0.82.1) `pnpm hata-izleme-denemesi` iki çalışmada da yalnız "uçtaki hata (giriş ucu) araçta" ölçümüyle kırmızıydı. Ölçülenler:

- Veritabanı durunca site sürecinden aynı milisaniyelerde yaklaşık 21 olay gitti. Hepsi `kaynak: veritabani-havuzu` kaynaklı 57P01 ("terminating connection due to administrator command") hatasıydı (`cekirdek/veritabani/baglanti.ts:39`).
- Giriş ucunun hatası günlüğe yazıldı ve gönderildi, ama tam 5 saniye sonra "hata izleme aracı hatayı alamadı (TimeoutError)" kaydı düştü. İlk çalışmada 13:10:32.580'de yazıldı, 13:10:37.584'te kayboldu. İkinci çalışmada da aynı kalıp görüldü.
- Sağlık ucu ve panel kapısı olayları ulaştı.
- Olaylar küçük (1–8 KB), yani sorun boyutta değil sayıda.
- Aynı denemede kutuların işlemci kullanımı boştaydı.

Örnek Mağaza'da bu ölçüm daha önce yeşildi. Fark havuzdaki boş bağlantı sayısında olabilir; yeni sitede demo içe aktarma havuzu doldurmuştu. Bu ölçülmedi.

## Olmazsa olmazlar

- Sebep ölçülür: bir kesintide havuz kaç olay üretiyor, araç bir olayı ne kadar sürede alıyor, kayıp hangi koşulda başlıyor.
- Kesintide aynı türden havuz hatası sınırlı sayıda gider. Örneğin bağlantı başına değil, kesinti başına bir kez ya da kısa süreli toplama ile. Günlükte kalması serbesttir.
- Kesinti sırasındaki gerçek uç ve sayfa hataları araca ulaşır.
- Bilerek bozulduğunda kırmızıya düşen bir test eklenir. Örneğin gerçek veritabanıyla havuz dolu iken kesintide gönderilen olay sayısı ölçülür.
- `pnpm hata-izleme-denemesi` deneme-kurulum ya da benzer dolu havuzlu bir sitede yeşil geçer.

## Sınırlar

- Hata izleme denemesinin ölçümü gevşetilmez. Bekleme ya da zaman aşımı kayıp gizlenecek biçimde uzatılmaz.
- Bugsink'in kendi ayarına (işçi sayısı) dokunmak ancak ölçümle gerekçelendirilirse ayrı bir karar kaydıyla yapılır.
- Kart 0350'nin işine karıştırılmaz.

## Bitti sayılır

- Kaybın sebebi ölçümle kartın notlarına yazıldı.
- Kesintide havuz hatalarının sınırlandığını gösteren test var ve sınır kaldırılınca kırmızı.
- `pnpm hata-izleme-denemesi` dolu havuzlu sitede yeşil.
- Kurallar tablosunun (`.claude/rules/kurallari-koruyan-kontroller.md`) hata izleme satırı güncel.

## Durum

yapılacak
