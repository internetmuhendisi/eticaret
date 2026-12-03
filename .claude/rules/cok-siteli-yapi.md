# Çok siteli yapı ve sürümler

Çekirdek bütün sitelerin ortak motorudur. Site, markası, tasarımı ve ayarları olan mağazadır.

- Siteye özel kodu çekirdeğe yazma. Siteye özel davranışı çekirdeğe ayar olarak ekle.
- Her sitenin hangi çekirdek sürümünde çalıştığını kaydet.
- Çekirdek güncellemesini hiçbir siteye kendiliğinden uygulama. Güncellemeyi site site yap.
- Bir siteyi güncellemeden önce o sitenin kendi testlerini ve kontrollerini çalıştır.
- Güvenlik açığı kapatan güncellemeleri ayrıca işaretle ve sahip panelinde göster: işaret sürümün okunur bilgisindedir (`guvenlik`, aşağıda), Siteler ekranı bekleyen güvenlik sürümünü söyler.
- Her çekirdek sürümünde neyin değiştiğini ve sitelere etkisini yaz (`cekirdek/surum-notlari/`, biçimi oradaki README'de).
- Her sürümün okunur bilgisi notun yanında `cekirdek/surum-notlari/surumler.json`'dadır (kart 0402, karar 0243): güvenlik, mağaza sahibine görünen değişiklik, veritabanı değişiklikleri, siteden istenenler. Yeni not yazılınca bilgisi de yazılır; sürüm notu testi notla tutarlılığını denetler. İki sürüm arasının özeti yalnız `aradakiSurumler` ile çıkar (`cekirdek/surum-notlari/bilgi.ts`); ekran ve güncelleme komutu yeniden hesaplamaz.
- Sahip paneli her sitenin canlı olup olmadığını, son yayınını, hatalarını, satış ve sipariş özetini ve sürümünü göstersin.
- Yeni siteyi soru sorarak kur, ayarlarını şemadan doğrula ve ilk yayınını yap.
- Her sitenin verisini ayrı yedekle. Her site tek başına geri yüklenebilsin.
