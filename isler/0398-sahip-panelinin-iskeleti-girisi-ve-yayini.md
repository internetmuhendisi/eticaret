# 0398 · Sahip panelinin iskeleti, girişi ve yayını

## Amaç

Sahip paneli ayrı bir Next.js uygulamasıdır (`sahip-paneli/`, karar 0013, 0015). Bugün içinde yalnız ayar dosyaları var. Bu kart uygulamayı kurar, yalnız altyapı sahibinin girebileceği girişi yazar ve paneli sunucuda kendi kutusunda yayınlar. Ekranların içi sonraki kartlardadır.

Bölüm: Tek yerden yönetim. Önce 0397 bitmiş olmalı.

## Olmazsa olmazlar

- **Hiçbir sitenin parçası değil (karar 0012).** Ayrı yayınlanır, en yeni hâliyle çalışır, hiçbir sitenin veritabanına bağlanmaz. Kendi küçük veritabanı vardır: son cevaplar, oturumlar, altyapı sahibinin hesabı. Bu veritabanı sitelerin veritabanlarından ve kullanıcılarından ayrıdır.
- **Giriş.** Yalnız altyapı sahibinin hesabı vardır. Şifre ve iki aşamalı giriş zorunludur. Mağaza sahiplerinin ve yöneticilerin hesabı burada geçmez (test). Hesap sunucudaki bir komutla açılır, panelden kayıt olunmaz. Panel her yerden, telefondan da açılır; şifremi unuttum yoktur, oturum 12 saattir, deneme sınırı vardır (karar 0236).
- **Ortak parçalar.** Çekirdeğin oturum, iki aşamalı giriş, günlük, hata katmanı ve bileşen kütüphanesi yeniden yazılmaz, ortak kullanılır. Çekirdekte site adı geçmez, sahip panelinde de mağaza teması ve adı geçmez.
- **Yayın.** Kendi kutusu, kendi ön kapı satırı ve adresi, sağlık ucu, yedeği ve hata izleme projesi olur. Kutu tanımı tek yerdedir. Sağlık geçmezse eski kutu çalışmaya devam eder (karar 0035'in yolu). Yayın kilidine ve sunucu denetimine girer.
- **Güvenlik.** Arama motorlarına kapalıdır, oturum çerezi sitelerinkinden ayrıdır. İstek sınırı ve sahte istek koruması vardır. Ön kapı ve kutu ayarı sunucu denetiminde ölçülür.
- **Kontroller.** Tür kontrolü, denetim, birim ve tarayıcı testleri kontrol hattında sahip panelini de kapsar. Bugün yalnız derlenir (kart 0102 notu). Hız ve ekran ölçümü panelin sayfalarını da kapsar.

## Sınırlar

- Siteler ekranı, durum ucu, bekçiler ve sürümler kendi kartlarındadır (0399–0402).
- Sahip paneli sitelere yazmaz, sunucuda komut çalıştırmaz, yayın yetkisi taşımaz (karar 0236).

## Bitti sayılır

- Panel sunucuda yayında, sağlık ucu ve sunucu denetimi yeşil.
- Altyapı sahibi şifre ve kodla giriyor. Kodsuz giriş, mağaza yöneticisinin hesabı ve girişsiz istek reddediliyor (gerçek veritabanıyla test). Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Giriş ekranının görüntüsü taslakla yan yana kondu, farklar düzeldi. İki temada ve üç genişlikte tarama, yana kayma ve konsol temiz.
- `.claude/rules/kurallari-koruyan-kontroller.md` ve klasör düzeni güncellendi.
- Testler ve tarayıcı aynı anda tek tek çalıştırıldı.

## Durum

yapılacak
