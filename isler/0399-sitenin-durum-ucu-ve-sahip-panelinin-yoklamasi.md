# 0399 · Sitenin durum ucu ve sahip panelinin yoklaması

## Amaç

Sahip paneli her siteye kapının sahip girişinden sorar (karar 0012). Bugün sahip girişinin izni yok, oraya uç yazılamıyor (`cekirdek/kapi/uclar.md`). Bu kart sahip girişinin ilk ucunu, yani sitenin durum ucunu yazar. Sahip panelinin siteleri birkaç dakikada bir sorup son cevapları saklayan yoklamasını da kurar. Öteki kaynaklar da aynı yerde toplanır: kimlik, yayın kaydı, yedek kaydı, açılış kontrolü.

Bölüm: Tek yerden yönetim. Önce 0397 ve 0398 bitmiş olmalı.

## Olmazsa olmazlar

- **Sahip girişi.** Her sitenin kendi anahtarı vardır. Anahtar sitenin ve sahip panelinin gizli bilgi dosyasındadır, kayda girmez. Yeni site kurulurken tarif kurar (`komutlar/kurulus-tarifi.mts`). Anahtarı olmayan, yanlış anahtarlı ve başka sitenin anahtarıyla gelen istek reddedilir. Rol erişim testi sahip girişini de kapsar.
- **Durum ucu.** Yalnız sayı ve tutar döndürür, kişisel veri döndürmez (test).
  - Çalışan sürüm ve parmak izi, açık eklentiler.
  - Hatalı iş sayısı ve türleri (kart 0059).
  - Bekleyen kuyruk ve en eski bekleyen işin yaşı.
  - Satış ve sipariş özeti: bugün ve son yedi gün ciro ile sipariş sayısı, ödeme bekleyen, bakılması gereken, iade. Tutarlar sitenin para biriminde gelir, toplanmaz.
  - Açılış ölçümünün sitedeki maddeleri (kart 0374).
  - Satışa açık mı, bakımda mı.
- **Biçim.** Eski sürümdeki sitelerle de çalışır. Alan eklenebilir, kaldırılamaz (karar 0012). Cevabın şeması sürümlü ve testlidir. Durum ucu olmayan eski sürümlü site "durum ucu yok" görünür, hata vermez.
- **Yoklama.** Sahip paneli birkaç dakikada bir her siteye sorar, istenince hemen yeniler. Bir sitenin yavaşlığı ya da kapalılığı ötekileri bekletmez. Her istek zaman aşımı taşır, siteler aynı anda sınırlı sayıda sorulur. Elli sitede yoklamanın süresi ölçülür. Son cevap ve anı saklanır, kapalı sitenin son bilinen durumu görünür.
- **Öteki kaynaklar.** Okunma yolları sunucu denetimiyle ortaktır, yeniden yazılmaz:
  - kimlik: kayıtlı sürüm, tür, adresler, teslim durumu (kart 0382);
  - yayın kaydı: son yayın, sonuç, geri dönüş;
  - yedek kaydı: gece yedeği, ikinci kopya, son prova;
  - açılış kontrolünün son tam sonucu: `pnpm acilis-kontrolu` her çalışmada sonucu sunucuya yazar.
- **Sunucuya yük.** Yoklama sitenin veritabanına ağır sorgu göndermez. Durum ucunun sorgu sayısı ve süresi büyük mağazada ölçülür.

## Sınırlar

- Ekran 0401'dedir; bu kart veriyi toplar ve saklar.
- Bekçilerin raporu 0400'dedir.

## Bitti sayılır

- Gerçek veritabanıyla: durum ucunun her alanı servisle aynı. Kişisel veri yok. Anahtarsız, yanlış ve başka sitenin anahtarı reddediliyor. Eski biçimdeki cevap okunuyor.
- Yoklama: kapalı ve yavaş site ötekileri bekletmiyor (sahte sitelerle test). Son cevap saklanıyor.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Uç belgesi, rol erişim testi ve tarif güncel. Sunucuda üç sitenin durumu panelin verisinde görünüyor; eski sürümdeki site "durum ucu yok" diyor.
- Testler aynı anda tek tek çalıştırıldı.

## Durum

yapılacak
