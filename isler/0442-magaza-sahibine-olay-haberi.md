# 0442 · Mağaza sahibine olay haberi

## Amaç

Bir olay bir mağazayı etkilediğinde mağaza sahibi bunu bugün ancak sitesine bakınca anlar. Olay anı tarifinin (kart 0439) kararına göre, sahip panelinden etkilenen mağazanın sahibine haber gidebilmeli: ne oldu, ne zaman düzeleceği, düzelince ne değişti. Haber sitenin yönetim panelinde (bildirim, karar 0198) ve e-postayla görünmeli.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Önce 0439 ve 0441 bitmiş olmalı.

Kural karar 0253'tedir: yalnız satıştaki mağazada; kritikte 30 dakika içinde, 2 saatte bir güncelleme, kapanışta kısa bilgi; yüksekte yalnız 2 saati geçerse ya da mağaza sahibinin bir şey yapması gerekiyorsa. Haberi Claude hazırlar, altyapı sahibi onaylayınca gider; kendiliğinden giden haber yoktur.

## Olmazsa olmazlar

- Sahip panelinden siteye haber yolu: sitenin yeni bir ucu, yalnız sahip panelinin site başına anahtarıyla (kart 0399'un durum ucu gibi) yazar. Haber sitenin kendi veritabanına yazılır, yönetim panelinin zilinde ve e-postayla mağaza sahibine (tam yetkili yöneticilere) gider.
- Haber metni olay notundan kopyalanmaz: mağaza sahibine yazılan ayrı metindir, kişisel veri ve iç ayrıntı taşımaz. Şablonlar tarifin kararından (açılış, güncelleme, kapanış).
- Site kapalıyken (olayın kendisi bu olabilir) haber e-postayla sahip panelinin göndericisinden gider; site açılınca panele de yazılır, iki kez gitmez.
- Gönderilen her haber olay kaydına yazılır (0441).
- Gerçek veritabanıyla: anahtarsız, yanlış ve başka sitenin anahtarıyla istek reddedilir; aynı haber iki kez yazılmaz; demo sitelerde kararın kuralı. Tarayıcıda zilde görünmesi.
- Uç yeni çekirdek sürümü ister: sürüm notu, sitelere site site gider (karar 0236). Eski sürümdeki site için yalnız e-posta yolu.

## Sınırlar

- Müşterilere (vitrin ziyaretçilerine) duyuru bu kartta değil; bakım sayfası (karar 0043) olduğu gibi kalır.
- Sahip panelinin göndericisi ve teslim ölçümü değişmez (kart 0430).

## Bitti sayılır

- [x] Uç, ekran ve e-posta var; testleri yeşil, anahtar ve tekrar kuralları bozularak kırmızı.
- [x] Deneme sitesinde gerçek bir haber zile ve e-postaya ulaştı, teslim ölçüldü (bir kez).
- [x] Rol erişim testi, uç belgesi, kontrol tablosu güncellendi.

## Ölçümler

- 2026-12-07, yerelde: sahip panelinin tarayıcı testleri 15/15 (haber penceresi klavyeyle, şablon, şablon yerinin hatası, alıcısız kapalı site, son okunan alıcılar, iki renk ve üç genişlik); mağaza panelinin zil testi 1/1 (haberin konusu ve maddesi); ilgili birim testleri 123/123 ve sırayı kuran test dahil 8/8; belge testleri 240/240; tür kontrolü ve denetim temiz.
- Kullanıcı kararıyla (2026-12-07) haber yalnız satıştaki mağazaya: sahip paneli yoklamanın son cevabındaki satış durumuyla, site kendi ayarıyla (`satistaMi`) reddeder (`satista-degil`); satış durumu bilinmeyen site de reddedilir. Olay sayfası satıştaki mağaza yoksa düğme yerine nedeni yazar. Üç bozma kırmızı (site, sahip paneli, sitenin reddinin okunması); sahip panelinin tarayıcı testleri yeniden 15/15.
- On bozma kırmızıya düştü: sahip anahtarı, tekrarın sayımı, e-posta istenmedi, şablon yeri, demo site, bekleyen haberin e-postasızlığı, göndericisi yok yolu, kişisel veri, alıcıların saklanması, tekrar kilidi (sırayı kuran testle üç kez; ilk yarış testi kilitsiz üçte bir kırmızıydı). Anahtar denetiminin bozması `denetim/korumalar.json`'daki `sahip-anahtari` korumasıyla aynı satırdır, yeni kayıt yazılmadı.
- Taslaktaki yanıt adresi (e-postaya yanıtın altyapı sahibine gitmesi) yapılmadı: sahip panelinin e-postası "Bu e-postayı yanıtlayın" der, yanıt gönderen adresine gider.
- Bekleyen: deneme sitesinde gerçek haberin zile ve e-postaya ulaşması. Demo sitelere haber verilmez (karar 0253), tek gerçek site Toprak Atölye. Kullanıcı kararıyla (2026-12-07) sunucuda kısa süreli, satıştaki gerçek türde bir deneme sitesiyle ölçülür; müşteriye bir şey gitmez. Yeni çekirdek (0.101.0) ve sahip panelinin yayınını bekler. Ölçüm `pnpm olay-haberi-denemesi` ile: geçici site yayınlanır, sahip panelinin hesabının e-postasıyla tam yetkili yöneticisi açılır, yoklama siteyi satışta görünce sahip panelinin kutusundaki araç (`sahip/sunucuda.mjs olay-haberi-denemesi`) olayı açar, haberi gönderir, olayı deneme notuyla kapatır; site bekçinin ikinci kırmızı turundan önce kaldırılır. Kullanıcı kararıyla e-postayı sahip panelinin göndericisi gönderir (deneme sitesine anahtar konmaz), teslimi kullanıcı Resend'de kontrol eder.
- **2026-12-08, sunucuda (sahip paneli 0.101.1, yayın 15; site çekirdeği 0.101.1):** `pnpm olay-haberi-denemesi` yeşil. Geçici site `haber-deneme` yayınlandı, yoklama onu 274 sn sonra satışta gördü; haber (b83d4334) sitenin zilinde bir panel satırı olarak yazıldı, e-posta sahip panelinin göndericisinden bir alıcıya 01:32:46,8 UTC'de gönderildi ve Resend'in bildirimiyle 01:32:48,0'da teslim edildi (`sahip_epostalari`, `teslim-edildi`). Deneme olayı (a8efb768) notuyla kapandı, site kaldırıldı ve kayıtlarının kalmadığı ölçüldü. Kullanıcı teslimi Resend'de ayrıca kontrol eder.
- Aynı gün gerçek bir olayda (373a0f46, Toprak Atölye, 0.85.0) haber gidemedi: satış durumu durum ucundan okunamayan mağaza kuralla reddediliyor; yedek yol kart 0457'de.

## Durum

çalışılıyor
