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

## Notlar

- Okunur bilgi `cekirdek/surum-notlari/surumler.json`, kuralları `bilgi.ts`, notun ve geri dönüş notunun okunması `notlar.ts` (karar 0243). Güvenlik iki düzeydir (kullanıcı kararı). 110 notun hepsi geriye dönük okundu: güvenlik sürümleri 0.5.1, 0.8.1, 0.78.0; 0.7.0 bir koruma ekler, açık kapatmaz; yedekten dönüş yalnız `0004_iki-asamali-giris`.
- Tutarlılık testi `cekirdek/testler/surum-notlari.test.ts`; 20 denetim bilerek bozuldu, her biri kırmızı. İsteklerin ve görünen değişikliğin doğruluğu yalnız disiplindir.
- Bekleyen güncellemeler (test, 0.91.1'e kadar): 0.76.0'daki site 0.78.0 güvenlik sürümünü, 50 veritabanı değişikliğini (hepsi geri alınabilir), üç ayar ve iki gizli bilgi isteğini bekler; 0.85.0'daki site güvenlik sürümü beklemez, sekiz Trendyol değişikliği ve sahip panelinin anahtarı.
- Sahip paneli notları ve değişiklikleri çalışırken okur: görüntü ikisini `cekirdek/` altına kopyalar (`sunucu/cekirdek/Dockerfile`). Geri dönüş notunun kuralı `cekirdek/veritabani/geri-donus-notu.ts`'e alındı: `guncelle.ts` yüklenirken klasör hesabı panelin derlemesini düşürüyordu (ilk tarayıcı çalışması).
- Tarayıcı testi `sahip-paneli/testler/uctan-uca/giris.test.ts` "Sürümler": menüden, süzgeç, not ve aradaki notlar klavyeyle; üç sayfa iki renkte ve üç genişlikte taranır, yana kaymaz, konsol temiz. 13/13.
- Taslakla karşılaştırma (bilgisayar ve telefon, liste, not, aralık) bir kez görüntüyle yapıldı: notun alt başlığı yalnız tarih oldu, demo sitenin aralığına "mağaza sahibi yok" eklendi. Bilerek ayrı: güvenliksiz sürümde "—" yerine "Yok", sitelerin sayısı yerine adları, rozette kilit yerine kalkan ikonu (sözlükte kilit yok), notun yanında "Okunur bilgi" kartı ve Değişenler bölümü. Testte yok.
- Sahip panelinin kod sınırı 315 KB'ı aştı (metinler); kullanıcı kararıyla 320, metinlerin bölünmesi kart 0413.
- Çekirdek 0.92.0.

## Durum

yapılacak
