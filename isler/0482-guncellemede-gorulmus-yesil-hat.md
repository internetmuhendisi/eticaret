# 0482 · Güncelleme, gece penceresinden önce yeşili görülmüş hatta güvenebilsin

## Amaç

10 Aralık gecesi Toprak Atölye'nin güncellemesi hat adımında durdu. Kimlik kaydının (a60d00ec) hattı gündüz yeşildi
(48233779248). Akşam gönderilen 0460 kaydı (3b4f0f02) yalnız kart ve tarihçe taşıyordu, parmak izine girmiyordu, ama
ana dalın ucu oldu. Güncelleme komutu yayın kilidi yüzünden ucun hattını ister (`site-guncelle.mts` hat aracı, yayın
`hatSonucunuOku("HEAD")`, `yayin-hazirligi.mts`). O hat (48422421088) saate bağlı bir test yüzünden kırmızı düştü:
indirim bitişi sabit 2026-12-10 00.00 (TR) yazılmıştı. Düzeltme hattı gece penceresine sarktı.

Seçilen kural: **komut ve yayın, yayınlanacak içerikle aynı içeriğin yeşil hattına bakar.** "Güncelleme gecesinden önce
ana dala gönderim yok" kuralı seçilmedi. Sebepleri:
- O kural yalnız disiplin olur, kontrole bağlanamaz.
- Bütün işi geceye bağlar; kayıtlar birikir, güncelleme gecesi her hafta varken bu iş görmeyi durdurur.
- Bu gece gördüğümüz gibi, hiçbir gönderim olmasa da yeniden çalışan bir hat aynı saatli testle düşebilir; sorun
  gönderimde değil, aynı kodun ikinci kez sınanmasında.

## Olmazsa olmazlar

- Yeşil hat, HEAD'in atası olan ve HEAD'le arasındaki fark yayına giren hiçbir şeye dokunmayan bir kayıtta da kabul
  edilir. Yayına giren: çekirdeğin parmak izi (görüntünün izin listesi ve demo paketleri, kart 0040), sitenin klasörü,
  hat dosyası ve kart 0021'in karşılaştırdığı betik ve test ayarları (hat koruması). Kural tek yerde, yayın kilidi ve
  güncelleme komutu aynısını kullanır.
- Kabul edilen kayıt ve ondan sonraki kayıtlar çıktıda yazılır ("yeşil: a60d00ec; sonrası yayına girmiyor: 3b4f0f02").
- Yayın kaydına yeşili veren kayıt da yazılır.
- Farkın test dosyası olması kendi başına yayına girmez; ama o testlerin bir sonraki hattı kırmızıysa bu yalnız
  yayını durdurmaz, haftalık denetimin ve kartın işidir (sebepsiz düşen test, karar 0249).
- Saatli test ailesi ayrı kartta (Toprak gecesinden sonra yazılacak).

## Sınırlar

- Yeşil hattın kendisinin kuralı (`hatSonucunuYorumla`) değişmez.
- Hat koruması (kart 0021) gevşemez: hat dosyası ya da test ayarı değişmişse eski yeşil kabul edilmez.
- Güncelleme saati, önkoşullar ve gözlem değişmez.

## Bitti sayılır

- Kuralın birim testi: yalnız `isler/`, `tarihce/`, `kararlar/` ve test dosyası değişen sonraki kayıtta eski yeşil
  kabul edilir; çekirdek dosyası, demo paketi, site klasörü, hat dosyası, test ayarı ya da paket betiği değişen kayıtta
  kabul edilmez; ata olmayan kayıt kabul edilmez. Her biri bozularak kırmızı.
- Yayın kilidi ve güncelleme komutu kuralı aynı işlevden alır (sahte araçlarla ölçülür).
- Karar kaydı yazılır; `kurallari-koruyan-kontroller.md` tablosunda kontrol hattı ve yayın komutu satırı güncellenir.
- Bu gecenin durumu (yeşil kimlik kaydı + parmak izine girmeyen 0460) testte örnek olarak yeşil sonuç verir.

## Durum

yapılacak
