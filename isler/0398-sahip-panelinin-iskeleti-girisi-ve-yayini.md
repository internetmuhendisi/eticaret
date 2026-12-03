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

## Sonuç (2026-12-03)

- **Uygulama.** `sahip-paneli/` ayrı Next.js uygulaması, çekirdek 0.87.0 (karar 0237). Kendi veritabanı yalnız hesap ve oturum tablolarıdır, kimliği iki tirelidir (`sahip--paneli`, hiçbir sitenin kod adı olamaz). Giriş, kurulum ve kod ekranları çekirdeğin formlarını ve oturum kodunu kullanır. Çerezler `__Host-sahip-*` adlarıyla sitelerinkinden ayrıdır. Hesap yalnız sunucudaki komutla açılır, ikinci hesap açılmaz.
- **Testler.** Gerçek veritabanıyla giriş testleri (`sahip-paneli/kapi/testler/giris.test.ts`): kodsuz giriş, mağaza yöneticisinin hesabı, sitenin oturum anahtarı ve girişsiz istek reddedilir. Tarayıcı testleri `pnpm sahip-tarayici-testleri` ile canlıdaki gibi derlenmiş panelde 10/10. Hız ölçümü: ana içerik 1452 ms, kod 311 KB (sınır 315 KB). Ayrıntılar ve 15 bozmanın listesi `.claude/rules/kurallari-koruyan-kontroller.md`'de. Yerelde birim takımı 5649/5649.
- **Taslak.** Giriş ekranı taslakla iki temada ve üç genişlikte görüntüyle karşılaştırıldı. Kart, yüzey zemin, işaret ve başlık taslağa göre düzeldi. Girdilerin köşesi ve düğmenin yazısı ortak parçalardan gelir, değişmedi.
- **Hat.** İlk gönderimin iki kırmızısı iki ayrı sebepten geldi, ikisi de düzeldi:
  - Rastgele anahtar testi: kart 0406.
  - Hız ölçümünün sahip panelinin testlerini vitrin sunucusunda açması: `testIgnore` ile düzeldi.

  Birim testlerinin süre aşımı kart 0133 ile kapandı. Yayından önceki son hat 46951122104 yeşil.
- **Yayın (2026-12-02).** Adımlar:
  - `pnpm alan-adi --onayli`: `sahip.eticaretmagazasi.com` için A ve AAAA kaydı açıldı.
  - `pnpm yedek-kur`: sahip panelinin açma anahtarı üretildi, kullanıcı şifre yöneticisine koyacak.
  - `pnpm sahip-paneli-yayinla`: yayın 1, sürüm 0.87.0.

  İlk deneme durdu: sunucu denetimi, henüz olamayacak sahip yedeğini sitelerin yedek ölçümünde sayıyordu. Sahip panelinin yedeği "sahip paneli" önekli ayrı ölçüme alındı (722e5be8). Yayından sonra `yedek-kur` ilk yedeği aldı. Kullanıcı hesabı `pnpm sunucu-sahip-hesabi-ac` ile açtı, iki aşamalı girişi kurdu ve panele girdi.
- **Denetim (2026-12-03, 00:11 UTC).** `pnpm sunucu-denetle --hizli` yeşil:
  - sahip paneli yayında, kutusu tanımıyla aynı;
  - adres şifreli açılıyor, sağlık ucu sürümü ve veritabanını söylüyor, arama motorlarına kapalı;
  - gece yedeği ve ikinci kopyası 26 saatten yeni;
  - Örnek Mağaza ve Toprak Atölye sağlıklı.

  Önceki gün tek kırmızı ikinci kopyaydı: elle çalıştırılan betik sahip panelinin adını kabul etmiyordu, gece işi aldı.
- **Açılan kart.** İlk hesap açılırken şifre sohbete düştü. Karar 0237'ye göre çıktı sohbete girmemeliydi. Panelde şifre değiştirmenin yolu kart 0408'de.

## Durum

yapılacak
