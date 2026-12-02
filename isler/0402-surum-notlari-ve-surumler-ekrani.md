# 0402 · Sürüm notlarının sitelere etkisi ve sürümler ekranı

## Amaç

Her çekirdek sürümünün notu var (`cekirdek/surum-notlari/`). Güvenlik işareti, sitelere etkisi ve veritabanı değişikliklerinin geri dönüş notları da notta yazılı. Ama hepsi düz metin: bir makine "bu sitenin bekleyen güvenlik güncellemesi var mı" ya da "0.76'dan 0.86'ya geçmek yedekten dönüşü gerektirir mi" sorusunu cevaplayamıyor.

Bu kart notların bu bilgilerini okunur yapar. Sahip panelinde sürümler ekranını ve sitelerin bekleyen güncellemesini gösterir. Güncelleme komutu (0403) aynı bilgiyi okur.

Bölüm: Tek yerden yönetim. Önce 0397 ve 0401 bitmiş olmalı.

## Olmazsa olmazlar

- **Okunur bilgi.** Her sürüm için tek kaynaktan şunlar okunur:
  - güvenlik açığı kapatıyor mu, ne kadar acil (güvenlik sürümü bekleme sürelerini kısaltır, karar 0236);
  - sitelerden istenenler: site klasöründe değişiklik, yeni ayar, yeni gizli bilgi;
  - veritabanı değişiklikleri ve "yedekten" notu olanlar;
  - mağaza sahibinin göreceği değişiklik var mı.
  Bilgi notun kendisinde ya da notun yanında tek yerde durur. Aynı bilgi iki yerde yazılmaz. Var olan notlar geriye dönük okunur, yayınlanmış notun metni değişmez (yalnız disiplin kuralı korunur).
- **Denetim.** Sürüm notu testi yeni bilginin de dolu ve tutarlı olduğunu denetler. Örneğin "yedekten" notlu değişiklik notta yazıyorsa okunur bilgide de vardır (bozuk örnekleriyle).
- **Aradaki sürümler.** İki sürüm arasındaki bütün notların özeti çıkarılır: güvenlik, sitenin yapması gerekenler, yedekten dönüş, mağaza sahibine görünenler. Bunu hem ekran hem güncelleme komutu kullanır.
- **Sürümler ekranı.** Sürümler, tarihleri, güvenlik işareti, her sürümde hangi sitelerin olduğu, notun kendisi. Siteler ekranındaki bekleyen güncelleme ve güvenlik işareti buradan gelir.
- **Kural.** `.claude/rules/cok-siteli-yapi.md` ve sürüm notları README'si güncellenir.

## Sınırlar

- Güncellemenin kendisi 0403 ve 0404'tedir.
- Eski notların metni yeniden yazılmaz.

## Bitti sayılır

- Bütün var olan notlar okunuyor. Tema Galerisi'nin (0.76.0) ve Toprak Atölye'nin (0.85.0) bekleyen güncellemesi ve aradaki notların özeti doğru (test).
- Sürüm notu testi yeni bilgiyi denetliyor, bozuk örnekler kırmızı.
- Ekranın görüntüsü taslakla yan yana kondu, farklar düzeldi. Klavye, iki tema, üç genişlik, tarama temiz.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor. Testler aynı anda tek tek çalıştırıldı.

## Durum

yapılacak
