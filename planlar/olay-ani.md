# Olay anı

Bir site düştüğünde, bir yedek bozulduğunda ya da hata izleme ani bir artış gösterdiğinde adım adım ne yapılacağı. Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm), kartlar 0439–0446.

Bu dosya tariftir, kod yazılmadan önce yazıldı (kart 0439). Kararları karar 0253'tedir.

## Neden

Bugün sorunlar görülüyor, ama sonrası yazılı değil:
- bekçiler (karar 0241) art arda iki kırmızıda altyapı sahibine e-posta atıyor, düzelince "düzeldi" atıyor;
- hata izleme (karar 0036) hataları topluyor, ama kimseye haber vermiyor;
- gece provası (karar 0248) her yedeği açıyor.

Uyarı geldikten sonra kimin neye bakacağı, ne zaman geri dönüleceği, mağaza sahibine ne söyleneceği ve olayın sonunda ne kalacağı tanımlı değil. Her olay baştan düşünülürse yavaş ve hataya açık olur.

## Kim

- **Altyapı sahibi** tek kişidir. Bütün kararları o verir: geri dönüş, yedekten dönüş, mağaza sahibine haber, olayın kapanması.
- **Claude** ölçer, adımları önerir, onaylanan komutları çalıştırır, olay notunun taslağını yazar. Geri alınamaz işleri (yedekten dönüş, mağaza sahibine haber, alan adı değişikliği, veri silme) onaysız yapmaz.
- **Mağaza sahibi** yalnız haber alır. Koda, sunucuya ve sahip paneline erişmez.

## Olay türleri ve önem

| Tür | Nereden gelir | Örnek |
|---|---|---|
| Site erişilemez ya da yavaş | Bekçi: `site-acik`, `kutular`, `sertifika` | Kutu düştü, veritabanı kapandı, sertifika süresi doldu |
| Yedek ya da prova bozuk | Bekçi: `yedek`, `prova` | Gece yedeği alınamadı, yedek açılamadı |
| Ani hata artışı | Hata izleme (kart 0440): son 1 saatte en az 20 olay ve önceki 7 günün saatlik ortalamasının en az 10 katı; satıştaki mağazada yeni sürümden sonra ilk kez görülen hata ayrıca (karar 0253) | Bir sürümden sonra hatalar on katına çıktı |
| Satış durdu | Bekçi: `kuyruk`, `hatali-isler`, `eposta`; hata izleme | Ödeme ya da sipariş e-postası gitmiyor |
| Sunucu kaynağı doldu | Bekçi: `disk`, `bellek`, `islemci` | Disk %85'i geçti |
| Gizli bilgi sızdı ya da kişisel veri açığa çıktı | Elle, denetim, hata izleme | Anahtar bir kayda girdi |
| Ana sunucu kayboldu | Bekçinin kendisi de susar; sunucu denetimi | Disk ya da veri merkezi kaybı (felaket tarifi) |

**Önem** üç basamaktır:
- **Kritik:** satıştaki bir mağaza satış yapamıyor, veri kaybı ya da kişisel veri açığa çıkması var.
- **Yüksek:** satıştaki mağaza çalışıyor ama bir koruma kaybolmuş (yedek yok, prova kırmızı, uyarı gitmiyor); ya da demo siteler erişilemiyor.
- **Düşük:** yalnız demo sitede, satışı ve veriyi etkilemeyen sorun.

Önem adımların hızını ve mağaza sahibine haberi belirler.

## Genel adımlar

Her olayda sıra aynıdır. Türlerin kendi adımları aşağıdadır.

1. **Fark et.** Bekçi uyarısı ya da hata izleme uyarısı gelir. Sahip panelinde olay kendiliğinden açılır (kart 0441), ya da altyapı sahibi elle açar.
2. **Kapsamı ölç.**
   - Hangi siteler? Satıştaki mağaza var mı?
   - Ne zamandan beri? Bekçi raporu ve hata izlemenin ilk olayı.
   - Veri kaybı ya da kişisel veri var mı?

   Önem buna göre işaretlenir.
3. **Haber ver.** Önem ve karar tablosuna göre (aşağıda, "Mağaza sahibine haber"). Haber olay kaydına yazılır.
4. **Durdur.** Kanamayı durduran en küçük adım, örneğin son yayına geri dönüş ya da bakım sayfası. Kalıcı düzeltme değildir.
5. **Düzelt.** Gerçek neden bulunur ve giderilir. Düzeltme kod ise kartla, testle ve hatla gider.
6. **Doğrula.** Bekçi kontrolü yeşile döner, uyarı kapanır. Hata izlemenin olay sayısı eski düzeyine iner.
7. **Kapat.** Olay notu yazılır (aşağıda). Bir daha olmaması için kart açılır. Mağaza sahibine kapanış haberi gider.

## Türlere göre adımlar

### Site erişilemez ya da yavaş

1. Sahip panelinde sitenin satırına bakılır: son yayın, sağlık, hatalı işler.
2. `pnpm sunucu-denetle --hizli`: kutular, veritabanı ortamı, ön kapı, disk.
3. Sorun son yayından sonra başladıysa son yayına geri dönülür: `pnpm geri-don siteler/<kod adı> <ortam>`.
   - Geri dönüş "yedekten" notlu değişiklikte durur (karar 0244). Orada ileri düzeltme yapılır.
4. Yalnız veritabanı ya da tek bir kutu düştüyse kutu yeniden başlatılır. Neden kutunun günlüğünden okunur (sunucuda `docker logs`, yalnız okuma; bunun için bugün proje komutu yok, kart 0441'de değerlendirilir).
5. Sertifika ise ön kapının günlüğü okunur, alan adı kaydı denetlenir (`pnpm alan-adi`, değiştirmez).
6. Düzeltme uzun sürecekse elle bakım açılır (`pnpm bakim <site klasörü> <ortam> ac`, karar 0038). Ziyaretçi bakım sayfasını görür, sağlık ucu açık kalır.

### Yedek ya da prova bozuk

1. Hangi gecenin yedeği, hangi site? Yedek kaydı ve prova sonucu (`prova_sonuclari`).
2. Yedek alınamadıysa `pnpm yedek-al siteler/<kod adı> <ortam>` elle denenir. Neden disk, depo ya da anahtar mı?
3. Yedek açılamadıysa bir önceki gecenin yedeğiyle prova yapılır (`pnpm yedek-prova siteler/<kod adı> <ortam> --dosya=<yedek>`, ikinci kopya için `--ikinci`). Sağlam en yeni yedeğin anı yazılır. Veri kaybı penceresi budur.
4. Satıştaki mağazada sağlam en yeni yedek 24 saatten eskiyse önem kritik olur, gün içinde yeni yedek alınır.
5. Asıl depo ile ikinci kopya (R2) ayrı ayrı denetlenir.

### Ani hata artışı

1. Hata izlemede en çok artan sorun açılır: hangi sürümden beri, hangi uç ya da sayfa?
2. Artış son yayınla başladıysa geri dönüş değerlendirilir (yukarıdaki gibi).
3. Saldırı ya da tarama gibiyse (tek adres, anlamsız yollar) istek sınırları ve ön kapının günlüğü okunur. Hata kod hatası değilse olay kapanır, kart açılır.
4. Site kesintisinin yan etkisiyse (kart 0050) asıl olay site kesintisidir.

### Satış durdu

1. Kuyruk ve hatalı işler okunur. Ödeme kuruluşunun ve e-posta hizmetinin kendi durum sayfası okunur.
2. Dış hizmet kaynaklıysa beklenir. Mağaza sahibine bilgi verilir. Hatalı işler hizmet dönünce yeniden denenir (kart 0059).
3. Kaynak kodsa geri dönüş ya da düzeltme yapılır.

### Sunucu kaynağı doldu

1. Neyin büyüdüğü ölçülür: dosyalar, günlük, Docker görüntüleri, veritabanı.
2. Geri alınabilir temizlik yapılır, örneğin eski görüntüler. Veri silinmez.
3. Kalıcı çözüm (büyük sunucu, ek disk) ücretlidir, onayla yapılır.

### Gizli bilgi sızdı ya da kişisel veri açığa çıktı

1. Sızan değer hemen yenilenir: `pnpm sunucu-gizli siteler/<kod adı> <ortam> --yenile`, dış hizmetin anahtarı o hizmette.
2. Sızıntının kapsamı ölçülür: hangi kayıt, kim görebilirdi, ne zamandan beri?
3. Kişisel veri varsa mağaza sahibine kritik önemle ve gecikmeden haber verilir.
   - KVKK'ya göre veri sorumlusu mağaza sahibidir, altyapı veri işleyendir. Kurula ve ilgili kişilere bildirim mağaza sahibinin yükümlülüğüdür (72 saat).
   - Altyapının görevi mağaza sahibine hemen ve bildirime yetecek bilgiyle haber vermektir.
   - Hukuki doğruluk hukukçunun işidir (`planlar/yasal-sorular.md`'ye soru olarak eklenir).
4. Kayıt geçmişinden temizleme ayrı bir onaylı iştir: depo herkese açıktır, değer yenilenmeden temizlemek yetmez.

### Ana sunucu kayboldu

`planlar/felaket-provasi.md`'deki adımlar.

## Mağaza sahibine haber

Karar 0253 (kullanıcı kararı):

| Önem | Satıştaki mağaza | Demo site |
|---|---|---|
| Kritik | 30 dakika içinde haber; 2 saatte bir güncelleme; kapanınca kısa bilgi | Haber yok |
| Yüksek | Yalnız 2 saatten uzun sürerse ya da mağaza sahibinin bir şey yapması gerekiyorsa | Haber yok |
| Düşük | Haber yok | Haber yok |

- **Kanal.** Sitenin yönetim panelinde bildirim ve tam yetkili yöneticilere e-posta (kart 0442). Site kapalıysa yalnız e-posta, sahip panelinin göndericisinden gider.
- **Kim gönderir.** Haberi Claude şablondan hazırlar, altyapı sahibi onaylayınca gider. Kendiliğinden giden haber yoktur, çünkü yanlış alarm mağaza sahibini boşuna korkutur.
- **Metin.** Kısa ve sade. Ne etkileniyor (vitrin, ödeme, panel)? Müşteri ne görüyor? Mağaza sahibinin yapması gereken bir şey var mı? Bir sonraki haber ne zaman gelecek? İç ayrıntı, başka mağazanın adı ve kişisel veri yazılmaz.

## Olay notu

Olay kapanınca yazılır, sahip panelinde durur (kart 0441). Alanlar:
- **Tür ve önem.**
- **Etkilenen siteler.**
- **Zamanlar.** Başladığı an, fark edildiği an, kanamanın durduğu an, kapandığı an. Süreler bunlardan hesaplanır.
- **Ne oldu.** Bir iki cümle.
- **Neden.** Ölçülerek bulunduysa öyle yazılır, bulunamadıysa "bulunamadı" yazılır.
- **Ne yapıldı.** Adımlar ve çalışan komutlar.
- **Etkisi.** Kesinti süresi, veri kaybı, etkilenen sipariş sayısı. Kişisel veri yazılmaz.
- **Mağaza sahibine giden haberler.**
- **Açılan kartlar.**

Olay notu kişisel veri taşımaz: müşteri adı, e-posta, adres, sipariş içeriği yazılmaz. Olay notları silinmez.

## Bağlantılar

- **Bekçi uyarısı açılınca** aynı site ve tür için açık olay yoksa olay açılır, varsa ona bağlanır. Önem kontrolden ve sitenin satış durumundan önerilir, altyapı sahibi değiştirebilir.
- **Hata izleme uyarısı** (kart 0440) bir bekçi kontrolüdür; yolu aynıdır. Olaydan hata izlemedeki soruna bağlantı verilir.
- **Uyarının kapanması olayı kapatmaz.** Olay notu yazılmadan olay kapanmaz.
- **Elle açılan olay** gizli bilgi ve kişisel veri olayları içindir. Bekçinin görmediği her şey için de kullanılır.

## Provası

Kart 0443: Örnek Mağaza'da üç olay bilerek çıkarılır, tarif baştan sona uygulanır, süreler ölçülür. Bilerek çıkarılan olay açıkken "bilerek yapılan deneme" diye işaretlenir; işaretlenmezse uyarıları sürümün güncellemesini durdurur (kart 0467, karar 0263).
