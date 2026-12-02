# 0408 · Sahip panelinde şifre değiştirme ve sunucudan yeniden şifre

## Amaç

Sahip panelinin hesabı yalnız bir kez açılır (`pnpm sunucu-sahip-hesabi-ac`, kart 0398), panelde şifre değiştirme ve şifremi unuttum yoktur. Şifre bir yerde görünürse ya da unutulursa değiştirmenin yolu yok. 2026-12-02'de ilk hesap açılırken komut Claude'un önerisiyle `!` önekiyle çalıştırıldı ve şifre sohbete düştü (karar 0237'ye göre çıktı sohbete girmemeliydi). Bu kart o şifreyi değiştirmenin yolunu açar.

## Olmazsa olmazlar

- Altyapı sahibi panelde girişliyken eski şifresi ve iki aşamalı kodla şifresini değiştirir; çekirdeğin yönetici şifre değiştirme kuralı ortak kullanılır (eski oturumlar kapanır, deneme sınırı).
- Sunucudaki bir komut şifreyi yeniden üretir (iki aşamalı giriş isteğe bağlı sıfırlanır, oturumlar kapanır). Çıktı yalnız kullanıcının kendi terminalinde görünür.
- Hesap açma ve yeniden şifre komutlarının belgesi ve Claude'un yönergesi, komutun `!` önekiyle değil ayrı bir terminalde çalıştırılacağını söyler (çıktı sohbete girmesin).
- Gerçek veritabanıyla testler: eski şifre geçmez, yenisi geçer, eski oturum düşer; bozmalar kırmızıya düşer.

## Sınırlar

- Şifremi unuttum (e-postayla bağlantı) yok, karar 0236 değişmez.
- Mağaza yöneticilerinin şifre akışına dokunulmaz.

## Bitti sayılır

- Panelde şifre değiştirme çalışır, tarayıcı testinde klavyeyle ve iki temada taranarak.
- Sunucu komutu yayındaki sahip panelinde çalışır, eski şifre geçmez.
- 2026-12-02'de sohbete düşen şifre değiştirildi.

## Durum

yapılacak
