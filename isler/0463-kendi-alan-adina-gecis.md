# 0463 · Teslim edilmiş mağazanın kendi alan adına geçişi

## Amaç

Toprak Atölye altyapının alt adresinde teslim edildi (karar 0202). Mağaza sahibi sonradan kendi alan adına geçmek isterse ne olacağı yazılı değil. Kurulumda kendi alan adı bir kez ölçüldü (kart 0344, `pnpm alan-adi-denemesi`), ama satıştaki bir mağazanın adresinin değişmesi hiç denenmedi. Değişen adres arama motorlarını, gönderilmiş e-postalardaki bağlantıları, yasal metinleri ve e-posta göndericisini etkiler.

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: adımlar ve kim ne yapar kararlardan gelir.

## Olmazsa olmazlar

- **Adımlar.** Tarifte sırasıyla: mağaza sahibinin yaptıkları (alan adını kendi adına almak ve kayıtları kendisi açmak; anahtarı bizde durmaz, karar 0261) ve bizim yaptıklarımız (kimlikte asıl adres, ön kapı, sertifika, eski adresin yeni adrese kalıcı yönlenmesi, site haritası ve arama motorları, e-postanın altyapının gönderen alan adından gitmeye devam etmesi (karar 0225), yasal metinlerdeki adres), her adımın kesintisi ve geri dönüşü.
- **Eski bağlantılar.** Eski adresteki her yol (vitrin, panel, sipariş takibi, şifre sıfırlama ve davet bağlantıları, görseller) yeni adrese yolu ve sorgusu korunarak gider; panel oturumu ve sepet kaybolmuyorsa bunun nasıl sağlandığı, kayboluyorsa mağaza sahibine söylenecek olan.
- **Ölçüm.** Geçici bir deneme sitesi önce alt adreste satışa açık hâlde kurulur, sonra altyapının ayrı bir deneme alan adına (ya da karar 0202'nin kendi alan adı yoluyla) geçirilir; geçişten önce ve sonra sipariş, giriş, e-posta bağlantıları ve yönlenme ölçülür. Ücret doğuran bir alan adı gerekiyorsa kullanıcıya sorulur.
- Komut gerekiyorsa adımlar `pnpm alan-adi-denemesi` ve kurulum tarifinin parçalarıyla kurulur; testleri ve bozmaları kırmızı.
- `planlar/komutlar.md` ve kontrol tablosu güncellenir.

## Sınırlar

- Toprak Atölye'nin adresine, alan adı kayıtlarına ve müşterilerine dokunulmaz.
- Alan adı satın alınmaz (gerekirse kullanıcı karar verir).

## Bitti sayılır

- [ ] Tarifte kendi alan adına geçişin adımları ve geri dönüşü yazılı.
- [ ] Geçici deneme sitesinde geçiş baştan sona ölçüldü, eski adres yönleniyor, site kaldırıldı ve kayıtlarının kalmadığı ölçüldü.
- [ ] Kontrol tablosu ve `planlar/komutlar.md` güncellendi.

## Durum

yapılacak
