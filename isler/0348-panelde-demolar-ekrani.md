# 0348 · Panelde Demolar ekranı

## Amaç

Mağaza sahibi panelden sektör demolarını görür, birini örnek verilerle ya da onlarsız içe aktarır, sonucu ve ilerlemeyi görür, başka demoya ya da önceki hâline geçer. Ekran kart 0346'nın onaylı taslağına göre yazılır; servis kart 0347'dedir.

Bölüm: Yeni mağaza. Önce 0346 ve 0347 bitmiş olmalı.

## Olmazsa olmazlar

- Panelin ortak liste, form ve pencere yapısıyla (kart 0258, 0259); menüde kararın seçtiği grupta, izne bağlı (`sayfa-agaci.test.ts`, `panel-yetkisi.test.tsx`).
- Demolar listesi, içe aktarma penceresi (aktarılacak ve korunacak parçalar, "örnek verileri de aktar"), ilerleme, sonuç ve hata hâlleri, önceki hâline dönüş onayı, "Demoyu gez".
- Klavyeyle baştan sona; pencerede odak, kapanınca odağın açan düğmeye dönmesi; ilerleme ve sonuç ekran okuyucuya duyurulur.
- Tarayıcıda: ekran, pencere, ilerleme ve sonuç iki renkte ve üç genişlikte taramadan geçer, yana kaymaz, konsolda hata yok; içe aktarmadan sonra vitrinde "(örnek)" ekli ürün ve demonun düzeni görünür, mağazanın adı ve logosu değişmez; dönüşten sonra eski hâl.
- Kendi ekran görüntüsü taslakla yan yana konur, farklar düzeltilir ya da bilerek kalanlar karar kaydına yazılır (bölümün kuralı).
- Yardım içeriği varsa aynı değişiklikte güncellenir.

## Kart 0347'den notlar

- Uçlar ve servis hazır: `GET /kapi/yonetici/demolar`, `POST /kapi/yonetici/demo-ice-aktar`, `POST /kapi/yonetici/demo-geri-al` (`cekirdek/kapi/uclar.md`, karar 0208). İş arka plandadır; ekran ilerlemeyi durum ucunu yoklayarak gösterir (`suren`, `son`, `sonHata`).
- `demo.gor` bugün yalnız mağaza sahibindedir. Karar 0204'e göre öteki roller ekranı görür, düğmeleri görmez: sınırlı rollere `demo.gor` vermek bu kartın işidir (değişiklik dosyası ve `baslangic-rolleri.ts`, `cekirdek/moduller/ekip/testler/servis.test.ts`).
- Panelin Ürünler ekranındaki "Örnek ürünler" süzgeci (karar 0204'ün sonuçları) yazılmadı.

## Sınırlar

- Servisin davranışı değişmez (değişmesi gerekirse kart 0347'ye not düşülür).
- Tarayıcı testleri paylaşılan veritabanında başka testlerin düzenini bozmayacak biçimde düzen kilidini alır (kart 0293).

## Bitti sayılır

- Ekran taslakla karşılaştırıldı, farklar kartta.
- Tarayıcı testleri ve jsdom testleri yeşil, her denetim bilerek bozularak kırmızı.
- Menü ve izin testleri güncel.

## Taslakla karşılaştırma (2026-11-29)

Liste, içe aktarma penceresi, ilerleme, sonuç ve geri dönüş onayı bilgisayar (1280) ve telefon (390) genişliğinde taslakla yan yana görüntüyle karşılaştırıldı. Düzeltilenler: sayıların kalınlığı, "İçe aktar", "Önceki hâline dön" ve "Örnek ürünleri gör" ikonları, pencerede küçük başlıklar ve ikonlu maddeler, gelen örnek ürünün sayısı, sonuçta "örnek ürün", görünür ikinci "Demolar" başlığı kaldırıldı (ekran okuyucuda kaldı).

Bilerek kalan farklar:
- Tarih sitenin kısa tarih-saat biçimindedir ("29.11.2026 02:18"); taslakta uzun yazılış.
- Sonuç, kalan (sipariş almış ya da düzenlenmiş) örneklerin sayısını söylemez: özet yalnız yazılan ve kaldırılan sayıları taşır; metin kuralı söyler.
- Pencerenin alt çubuğundaki "İçe aktar"da ikon yoktur: ortak kaydet çubuğu yalnız etiket alır.
- Gelecekler listesinde sayfaların adları yoktur: paketten paketin adları değişir.
- Hata hâlinin metni hatanın koduna göredir; taslaktaki "Altyapı sahibine bildirildi" yerine "Sorun kaydedildi" (beklenmeyen hata hata izleme aracına gider, kişiye bildirim gitmez).
- Uyarı kutuları ortak `Uyari` parçasının görünüşündedir (kenarlı).

## Durum

yapılacak
