# 0242 · Açılış kontrolünde şablonun yeni sürümü ve bildirim alıcıları

## Tarih

2026-12-03

## Karar

Açılış kontrolüne iki madde eklendi (kart 0383):

- **Yasal metinler çekirdeğin güncel şablonunda:** bir metnin son sürümü şablondan alınmışsa ve çekirdeğin şablonunun yeni sürümü varsa madde kırmızıdır. Son sürümü mağaza sahibi kendisi yazmışsa madde geçer, uyarı yazılır: altyapı sahibi mağaza sahibine söyler (kullanıcı kararı). "Yeni sürüm" panelin işaretiyle aynı kuraldır (`sablonDurumu`).
- **Yönetici bildirimlerinin alıcıları:** gönderimin kuralıyla bulunan alıcılar (ayardaki adresler, boşsa tam yetkili yöneticiler) kısaltılmış listelenir (`d***@alan.com`). E-posta almayan (MX ya da örtük MX yok, null MX) ya da denemeye ayrılmış alan adı kırmızıdır. Gerisi altyapı sahibinin onayını ister: `pnpm acilis-kontrolu <site> --alicilari-onayla` listenin özetini (küçük harfli, tekrarsız, sıralı adreslerin SHA-256'sı) kimliğe `bildirimAlicilariOnayi` olarak yazar. Bugünkü listenin özeti onaylananla aynı değilse madde kırmızıdır: alıcı değişince yeniden sorulur (kullanıcı kararı).

## Neden

Toprak Atölye teslim edilirken (kart 0375) kontrol yeşilken iki eksik elle bulundu: KVKK metninde şablonun yeni sürümü vardı ve bildirimler ekipteki uydurma bir adrese gidip geri döndü.

Geri dönen adres bilgisi bugünkü yapıyla alınamıyor: siteler e-postayı SMTP ile gönderir ve hizmetin ileti kimliğini saklamaz; geri dönme bilgisi hizmetin bildirimiyle (webhook, sitede yeni bir herkese açık uç) ya da tam yetkili anahtarla ileti ileti sorulur. Bu yüzden kart 0383'ün öngördüğü gibi liste onaya gösterilir. Alan adının e-posta alıp almadığı ise dışarıdan ölçülebilir ve uydurma alan adını yakalar.

Kimliğe adres değil özet yazılır: site klasörü GitHub'a gider, yönetici e-postaları kişisel veridir. Açılış ölçümü de tam adresi taşımaz.

## Düşünülen diğer yollar

- **Mağaza sahibinin metninde de kırmızı:** yeşile dönmek için mağaza sahibinin kendi değişikliklerini bırakıp şablonu yeniden yayınlaması gerekirdi. Seçilmedi.
- **Mağaza sahibinin metninde altyapı sahibinin onayı:** kimlikte metin başına "gözden geçirildi" beyanı. Seçilmedi: kendi metni mağaza sahibinin sorumluluğu, uyarı yeter.
- **Alıcılarda bir kez onay:** liste sonradan değişse de yeşil kalırdı; teslimden sonra eklenen yanlış adres görünmezdi.
- **Alıcılarda onay yok, yalnız bilgi:** uydurma ama e-posta alan bir alan adındaki adres (ör. gmail) yakalanmazdı.
- **Geri dönen adresleri hizmetin bildirimiyle almak:** sitede yeni bir herkese açık uç, imza denetimi ve kayıt ister; açılış kontrolünün bir maddesi için büyük. İleride bekçilerin e-posta kontrolüyle birlikte düşünülebilir.

## Sonuçları

- Alıcı listesi değişen her gerçek mağazada açılış kontrolü yeniden onay ister; onay bir site klasörü değişikliğidir (kayıt ve yayın).
- Adres kısaltılmış gösterildiği için ilk harfi ve alan adı doğru ama ortası yanlış bir adres yakalanmaz; altyapı sahibi listeyi panelin sipariş ayarlarıyla karşılaştırabilir.
- İki madde 0.91.0 ve sonraki çekirdekte ölçülür; eski çekirdekteki sitede nedeniyle kırmızıdır.
