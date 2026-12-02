# 0401 · Sahip panelinin siteler ekranı ve site ayrıntısı

## Amaç

Bölümün ilk istediği ekran: bütün siteler tek ekranda. Her sitenin canlı olup olmadığı, son yedeği, çekirdek sürümü, açılış kontrolünün durumu, hatalı işleri ve bekçilerin son raporu. Yalnız altyapı sahibi görür. Veri 0399 ve 0400'ün topladığıdır.

Bölüm: Tek yerden yönetim. Önce 0398, 0399, 0400, 0382 ve 0383 bitmiş olmalı.

## Olmazsa olmazlar

- **Siteler ekranı (taslak 0397).** Her site bir satırdır. Satırda canlı mı, son yedek, kimlikteki ve çalışan sürüm, güncelleme ve güvenlik işareti, açılış kontrolü, hatalı işler, bekçi raporu, son yayın, satış özeti ve teslim durumu görünür.
  - İki sürüm farklıysa uyarı çıkar.
  - Sorunlu satır öne alınır. Süzgeç ve arama vardır.
  - Elli sitede ekran hızlıdır, sayfalanır ya da süzülür.
  - Panelin ortak liste yapısı kullanılır, yeniden yazılmaz.
- **Site ayrıntısı.** Bekçilerin her kontrolünün son sonucu ve geçmişi, yayın ve yedek geçmişi, açılış kontrolünün maddeleri, hatalı işler, hata izleme aracına bağlantı. Son cevabın anı her bilginin yanında yazar. Kapalı sitenin son bilinen durumu "son bilinen" diye işaretlenir.
- **Tutarlar.** Para birimi farklı sitelerin tutarları toplanmaz (karar 0012).
- **Erişilebilirlik ve görünüş.** Klavye, ekran okuyucu ve iki tema çalışır, durumlar yalnız renkle söylenmez.

## Sınırlar

- Sürümler ve güncelleme ekranı 0402 ve 0404'tedir.
- Panelden siteye yazılmaz, hiçbir şey başlatılmaz (karar 0397 aksini söylemezse).

## Bitti sayılır

- Gerçek veritabanıyla ve sahte sitelerle test edildi: her sütun kaynağıyla aynı. Kapalı, eski sürümlü ve sürümü uyuşmayan site doğru işaretli.
- Tarayıcıda klavyeyle gezinti, süzgeç, ayrıntıya gidiş. İki temada ve üç genişlikte tarama, yana kayma ve konsol temiz. Elli sahte siteyle de açıldı.
- Kendi ekran görüntüm taslakla yan yana kondu (telefon ve bilgisayar, iki tema), farklar düzeldi ya da gerekçesiyle karta yazıldı.
- Sunucuda üç gerçek site doğru görünüyor.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor. Testler ve tarayıcı aynı anda tek tek çalıştırıldı.

## Durum

yapılacak
