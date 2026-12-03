# 0238 · Sahip panelinde şifre değiştirme ve sunucudan yeniden şifre

## Tarih

2026-12-03

## Karar

Altyapı sahibi şifresini sahip panelinin "Hesabım" ekranında değiştirir (kart 0408). Şu anki şifreyle birlikte telefondaki zamanlı kodu da girer. Değişince bütün oturumlar ve yarım girişler kapanır, bu cihazda yeni oturum açılır.

- Kural çekirdektedir: `yoneticiSifreDegistir` (`cekirdek/moduller/oturum/iki-asamali-giris.ts`). Yönetici oturumunu açan tek dosya odur (karar 0044). Şifre girişin, kod kod girişinin deneme sınırına sayılır. Kod doğrulaması yedek kod yenilemesiyle ortaktır (`kodlaOnayla`). Mağaza panelinde bugün bu ekran yoktur; eklenirse aynı işlevi `ekIs` ile açık şifre bağlantılarını silerek kullanır.
- Sahip panelinin uçları izin kaydı taşımaz: sahip veritabanında rol yoktur. Uç (`/kapi/herkese-acik/sifre-degistir`) herkese açık girişte tanımlıdır, oturumu kendisi sorar, oturumsuz istekte servis çağrılmaz.
- Şifre unutulunca ya da bir yerde görününce sunucudaki komut şifreyi yeniden üretir: `pnpm sunucu-sahip-sifre-yenile`. Telefon da kaybolduysa `--iki-asama-sifirla` iki aşamalı girişi ve yedek kodları siler. Şifremi unuttum yine yoktur (karar 0236).
- Şifre basan komutlar (hesap açma, yeniden şifre) kullanıcının ayrı bir terminalinde çalışır. Claude onları `!` önekiyle önermez: önekle çalışan komutun çıktısı sohbete girer.
- Panelin istek yardımcısı (`panelIstegi`) `/kapi/` ile başlayan tam yolu olduğu gibi kullanır. Sahip panelinin ekranı çekirdeğin form ve işlem parçalarını bu yolla kullanır.

## Neden

2026-12-02'de ilk hesap açılırken şifre sohbete düştü ve değiştirmenin yolu yoktu. Kod istemek, açık kalmış bir oturumu ele geçirenin ya da şifreyi görenin tek başına şifreyi değiştirememesi içindir; yedek kod yenilemesi de aynı gerekçeyle kod ister (karar 0178). Sunucu komutu, panele hiç girilemeyen durumda tek çıkış yoludur.

## Düşünülen diğer yollar

- **Yalnız şu anki şifreyle değiştirmek (müşterinin şifre değiştirmesi gibi).** Daha kısa, ama sahip paneli bütün sitelerin durumunu gösterir; açık bir oturum yetmemeli.
- **Kodu bulunmadığında yedek kodu kabul etmek.** Yedek kod girişte kullanılır; telefon yoksa sunucu komutu vardır. Yedek kodu harcatmak gereksiz.
- **Sahip paneline izin kaydı eklemek.** Tek hesap ve tek rol için tablo ve kayıt eklemek; oturum denetimi uçta tek satırdır.
- **Şifreyi sunucu komutunun yerine panelde e-postayla sıfırlamak.** Karar 0236 şifremi unuttum'u bilerek kapattı.

## Sonuçları

- Sahip panelinin yeni bir oturumlu ucu da oturumu kendisi sormalıdır; unutulursa uç herkese açık kalır. Uç belgesi bunu yazar, testi yalnız bu uçtadır.
- Sunucu komutunun başarılı yolu testte yoktur (araç yalnız gerçek `sahip_paneli` veritabanına bağlanır): yayından sonra sunucuda ölçülür. Kural testte gerçek veritabanıyla ölçülür.
