# 0400 · Bekçiler: sunucuda zamanlı kontroller ve raporları

## Amaç

Bugün sunucuyu ve siteleri yalnız elle çalıştırılan komutlar ölçüyor: sunucu denetimi, yedek provası, açılış kontrolü. Kural tablosunda "Zamanlanmış kontroller" satırı "Kurulmadı" (`.claude/rules/kurallari-koruyan-kontroller.md`). Elli sitede bunları kimse elle çalıştıramaz.

Bekçiler sunucuda düzenli aralıklarla çalışan kontrollerdir. Her çalışmada bir rapor yazarlar. Sahip paneli son raporu gösterir, kırmızıya düşen kontrol altyapı sahibine bildirilir.

Bölüm: Tek yerden yönetim. Önce 0397, 0399, 0353 ve 0363 bitmiş olmalı.

## Olmazsa olmazlar

- **Kontroller.** Her biri adı, aralığı ve ölçtüğü şeyle tek kayıtta durur. En az şunlar olur:
  - Site açık mı: deneme ve asıl adres dışarıdan, sağlık ucu ve sürüm.
  - Sertifikanın kalan günü.
  - Gece yedeği ve ikinci kopya 26 saatten yeni mi.
  - Düzenli geri yükleme provası: son başarılı prova 8 günden yeni mi. Provanın kendisi ayrı prova sunucusunda, kart 0411'de (karar 0241, kullanıcı kararıyla 2026-12-03'te ayrıldı).
  - Kuyruk akıyor mu, hatalı iş arttı mı.
  - E-posta gönderimi.
  - Kutuların sağlığı.
  - Disk, bellek ve işlemci.
  - Sunucunun tarifle aynı olması: sunucu denetiminin hızlı hâli, sahipsiz kaynak dahil (kart 0353).
- **Ortak ölçüm.** Ölçüm kuralları sunucu denetimi ve açılış kontrolüyle ortaktır, ikinci kez yazılmaz.
- **Sunucuyu yormaz.** Sunucu başka projelerle paylaşılıyor. Ağır kontrol (prova) aynı anda tek çalışır, yoğun saatte çalışmaz. Bir kontrolün süresi ve kaynak kullanımı sınırlıdır. Takılan kontrol ötekileri durdurmaz.
- **Rapor.** Her çalışma bir rapor satırı yazar: kontrol, site, sonuç, neden, an, süre. Raporda gizli bilgi ve kişisel veri yoktur. Sahip paneli raporu okur (kart 0399'un kaynağı). Eski raporlar belirli süre sonra silinir.
- **Uyarı.** Kırmızıya düşen kontrol altyapı sahibine e-postayla bildirilir (karar 0236). Aynı sorun bir kez bildirilir, düzelince "düzeldi" gider. Uyarı panelde elle kapatılmaz, kontrol yeşile dönünce kapanır. Bildirim gidemezse bu da kayda geçer.
- **Bekçiyi kim bekler.** Bekçilerin kendisi durursa (zamanlayıcı kapalı, rapor eskidi) bu fark edilir: sahip paneli raporun yaşını gösterir, sunucu denetimi zamanlayıcıyı ölçer.

## Sınırlar

- Ödemelerin karşılaştırması eklentinin kendi işidir (kartla ödeme, Trendyol), burada yeniden yazılmaz. Bekçi yalnız onun hatalı işini görür.
- Gecelik kod taraması (kural tablosundaki "Gecelik tarama") bu kartta değildir.
- Provanın kendisi ve prova sunucusu kart 0411'dedir (karar 0241).

## Bitti sayılır

- Her kontrolün karar kuralı bozuk örnekleriyle test edildi. Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Sunucuda zamanlayıcı açık. Üç sitenin raporları yazılıyor. Bilerek kapatılan bir sitede (deneme sitesi) uyarı bir kez gidiyor, düzelince "düzeldi" gidiyor (bir kez ölçüldü).
- Bekçilerin toplayıcısının sunucudaki yükü ölçüldü. (Provaların sırayla çalışması ve yükü kart 0411'e taşındı.)
- Kural tablosunun "Zamanlanmış kontroller" satırı güncellendi.

## Notlar

- 2026-12-03: e-posta anahtarı sunucuya kurulunca hızlı sunucu denetimi "beklenmeyen dosya" ile kırmızıya düştü ve bütün yayınları durdurdu: yerleşim kuralı sahip panelinin klasöründe yalnız sitelerin dosyalarını ve ana anahtarı tanıyordu. Anahtarın tanımı `sahip-paneli-adlari.mts`'e alındı, kurulum ve denetim onu okur; yanlış sahipli anahtar ve klasördeki yabancı dosya bozuk örnekleriyle testte (`komutlar/testler/gizli-bilgi.test.ts`), düzeltme geri alınınca iki test kırmızı. Anahtar düzeltme yayınlanana kadar sunucudan kaldırıldı.

## Sonuç

- Kurallar: kontroller, uyarının ömrü, toplayıcı ve sunucu denetiminin kuralı bozuk örnekleriyle testte (`sahip-paneli/bekci/testler/`, `komutlar/testler/bekci.test.ts`; 35/35 yeşil); bozmalar ve sayıları kural tablosunun "Zamanlanmış kontroller" satırında.
- Sunucu: toplayıcının zamanlayıcısı açık (beş dakikada bir). Raporlar Örnek Mağaza, Toprak Atölye, sahip paneli ve sunucu için yazılıyor. Tema Galerisi sunucuda yok, raporu iki sitede ölçüldü (kullanıcı kararı).
- Uyarı: Örnek Mağaza bilerek bakıma alındı (2026-12-03 17:34–17:44 UTC). İki kırmızı turdan sonra 17:39'da bir uyarı açıldı ("site-acik", bakımda 503), e-postası gitti; 17:44'te "düzeldi" ile kapandı, e-postası gitti. İkisi de Resend'de "Delivered" (kullanıcı baktı). Uyarı tablosunda başka kayıt yok.
- Yük: toplayıcı çalışma başına yaklaşık 0,22 sn işlemci kullanıyor. Provanın sırası ve yükü kart 0411'de.
- Sertifika kontrolünün çoğu turda ölçülememesi bu ölçümde bulundu, kart 0412'de düzeldi.

## Durum

bitti
