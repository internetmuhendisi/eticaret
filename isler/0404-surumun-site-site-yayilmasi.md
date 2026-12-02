# 0404 · Yeni sürümün site site yayılması ve güvenlik güncellemesi

## Amaç

Elli sitede bir sürümü elle site site geçirmek hem uzun hem hataya açık. Bu kart güncelleme komutunu (0403) sıraya koyar:

- yeni sürüm önce deneme sitesine gider;
- 24 saatlik bekleme dolunca uygun siteler birer birer, 30 dakika arayla güncellenir: öteki demolar, teslim edilmemiş mağazalar, en son satıştaki mağazalar kendi güncelleme saatinde (karar 0236);
- her siteden önce yedek alınır, sonra sağlık kontrolü yapılır;
- bir site bozulursa yalnız o site geri döner ve sıra durur.

Güvenlik güncellemesi aynı sırayı kısaltır ama atlamaz. Sahip paneli sıranın ilerleyişini gösterir.

Bölüm: Tek yerden yönetim. Önce 0403 bitmiş olmalı.

## Olmazsa olmazlar

- **Sıra planı.** Hangi sitelerin hedef sürüme uygun olduğu ve sırası çıkarılır: hedef sürüm, sitenin kimliği, sürüm notlarının gerekleri, güncelleme saati. Uygun olmayan site nedeniyle yazılır. Örneğin büyük sürümde site klasörü değişikliği gerekir, son bekçi raporu kırmızıdır ya da site bakımdadır. Plan önce gösterilir, onayla başlar.
- **Birer birer.** Aynı anda tek site güncellenir: sunucu paylaşılıyor, yayın kilidi tek. Her site 0403'ün bütün adımlarından geçer.
- **Bozulma.** Bozulan site geri döner, sıra durur (karar 0236). Altyapı sahibi nedene bakıp komutla kaldığı yerden sürdürür.
- **Güvenlik güncellemesi.** Kısalan tek şey bekleme süreleridir: deneme sitesindeki bekleme 24 saatten 1 saate, siteler arası aralık 30 dakikadan 10 dakikaya iner (karar 0236). Deneme sitesi, yedek, sağlık kontrolü ve gözlem atlanmaz. Bunu test ve kod yapısı korur: kısaltma seçeneği bir adımı kaldıramaz.
- **Sahip panelinde.** Güncelleme sırası ekranı (taslak `planlar/tasarim-yonu/sahip-paneli.html`) planı, her sitenin aşamasını, sonucunu, geri dönüşünü ve sıranın dışında kalanları nedeniyle gösterir. Panel yalnız gösterir. Başlatma, durdurma ve sürdürme bilgisayardaki komuttadır (karar 0236), ekran komutu yazar.
- **Yarıda kalma.** Sıranın durumu sunucuda tek yerde durur. Bilgisayar kapanırsa ya da bağlantı koparsa sıra güvenle durur ve kaldığı yerden sürer. Yarım yayın kalmaz.

## Sınırlar

- Siteler arasında aynı anda paralel güncelleme yapılmaz.
- Sitenin kendi kodu ve klasörü bu kartta değişmez.

## Bitti sayılır

- Sahte sunucuyla test edildi: bozulan sitede sıranın durması ya da sürmesi, güvenlik kısaltmasının adım atlamaması, yarıda kalıp sürmesi, uygun olmayan sitenin atlanıp nedeninin yazılması. Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Güncelleme sırası ekranının görüntüsü taslakla yan yana kondu, farklar düzeldi. Klavye, iki tema, üç genişlik, tarama temiz.
- Testler ve tarayıcı aynı anda tek tek çalıştırıldı.

## Durum

yapılacak
