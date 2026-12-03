# 0411 · Prova sunucusu: düzenli geri yükleme provası

## Amaç

Yedeklerin açılabildiğini ve doğru olduğunu düzenli olarak, site site ölçmek. Açma anahtarları ana sunucuya konmaz: sunucu ele geçirilse bile eski yedekler okunamamalı (karar 0037). Bu yüzden provayı anahtarları tutan ayrı, küçük bir sunucu yapar (karar 0241, kullanıcı kararı).

Kart 0400'den ayrıldı (2026-12-03). Bekçiler bugün yalnız son başarılı provanın 8 günden yeni olup olmadığını ölçüyor. Bu kart provayı kendisi çalıştırır ve sonucunu bekçilere bağlar.

Bölüm: Tek yerden yönetim.

## Olmazsa olmazlar

- **Prova sunucusu.** Almanya'da, ayrı bir Hetzner sunucusu (karar 0009). Silme koruması açık, dıştaki duvar yalnız gereken kapıları açar; dışarıdan gelen istek kabul etmez. Ana sunucuya ve sitelere erişimi yoktur. Depoyu yalnız okur: anahtarı yazma ve silme yetkisi taşımaz.
- **Anahtarlar.** Sitelerin açma anahtarları yalnız prova sunucusunda ve altyapı sahibinin bilgisayarında durur. Yeni site kurulunca anahtar prova sunucusuna da gider (yeni site kurma komutunun adımı).
- **Prova.** Site site, sırayla, aynı anda tek prova. Her prova yedeği alındığı anın özetiyle karşılaştırır (karar 0240). Dosya kopyaları da ölçülür (karar 0207). Süre ve kaynak kullanımı sınırlıdır.
- **Sonuç.** Her provanın sonucu ana sunucunun kaydına (prova türüyle) ya da bekçilerin okuduğu yere ulaşır. Bekçinin prova kontrolü gerçek provanın sonucunu okur, kırmızı prova uyarı açar.
- **Kendi denetimi.** Sunucu denetimi prova sunucusunu da ölçer: ayakta mı, duvar, son prova ne zaman.
- **Maliyet.** Sunucu açılmadan önce kullanıcı onaylar (aylık ücret).

## Sınırlar

- Ana sunucudaki yedek alma ve geri yükleme akışı değişmez.
- Bekçilerin kendisi kart 0400'dedir.

## Bitti sayılır

- Prova sunucusu kurulu, sunucu denetiminde ölçülüyor.
- Provalar sırayla çalışıyor, iki sitede yeşil. Bilerek bozulan bir yedekte prova kırmızı ve bekçi uyarı açıyor (bir kez ölçüldü).
- Provanın ana sunucuya ve depoya yükü ölçüldü.
- Kural tablosunun ilgili satırları güncellendi.

## Durum

yapılacak
