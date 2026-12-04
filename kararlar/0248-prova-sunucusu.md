# 0248 · Prova sunucusu: ikinci kopyadan, yalnız okuyan anahtarla, sonucu sahip paneline gönderir

## Tarih

2026-12-04

## Karar

Düzenli geri yükleme provası ayrı bir sunucuda çalışır (kart 0411, karar 0241'in kullanıcı kararı).

- **Sunucu:** Hetzner cx23 (2 çekirdek, 4 GB), Nürnberg (nbg1), aylık 6,49 € (kullanıcı onayı, 2026-12-04). Ana sunucu Falkenstein'dadır. İlk açılış ana sunucununkiyle aynıdır, tek farkı açık kapılar: dıştaki duvar ve içerideki duvar yalnız 22'ye (ssh) açıktır (`provaSunucusuTanimi`). Giriş anahtarı bilgisayardaki aynı anahtardır. Kaydı ayrı dosyadadır (`sunucu/prova-sunucusu.json`): komutlar `sunucu/sunucular.json`'ın ilk satırını ana sunucu sayar.
- **Depo:** Prova ikinci kopyadan (Cloudflare R2, `altyapi-yedek-ikinci`) okur. Anahtar R2'nin kova başına yalnız okuyan anahtarıdır (`PROVA_DEPO_*`). Hetzner'de ayrı projede yalnız okuyan anahtar yolu denendi, olmadı (kullanıcı). Asıl deponun provası elle kalır (`pnpm yedek-prova`).
- **Anahtarlar:** Sitelerin açma anahtarları yalnız prova sunucusunda (kök, 0400) ve bilgisayarda durur; bilgisayardan ssh'ın girdisiyle gider (`pnpm prova-sunucusu-kur --anahtarlar`). Ana sunucuya hiç gitmez. Yeni site kurma tarifinde ayrı adımdır (`prova-sunucusu`).
- **Prova:** Her gece 05.00 UTC'de (gece yedeği ve ikinci kopyadan sonra) bütün siteler sırayla provadan geçer, aynı anda tek prova (`flock`). Prova ana sunucununkiyle aynı gövdedir (`provaGovdesi`): yedek ağsız, sınırlı geçici PostgreSQL kutusunda, sitenin adındaki yetkisiz kullanıcıyla açılır; yedeğin alındığı anın özetiyle (karar 0240) ve dosyaların depodaki kopyalarıyla (karar 0207) karşılaştırılır. Canlı ölçülmez: prova sunucusu canlıyı görmez. Özeti olmayan yedek farktır.
- **Sonuç:** Karşılaştırmanın kuralları yan etkisizdir (`komutlar/prova-karsilastirma.mts`, `prova-sunucusu-sonucu.mts`); prova sunucusunda tek dosyalık bir pakette, çekirdek görüntüsünün Node sürümüyle çalışır. Sonuç sahip panelinin ucuna (`POST /kapi/herkese-acik/prova-sonucu`) prova anahtarıyla gider. Anahtar sahip panelinin ana anahtarından türer (HMAC, "prova-sunucusu"); sahip panelinde ayrı gizli bilgi yoktur. Ana sunucu anahtarı türetir, bilgisayar onu prova sunucusuna götürür.
- **Bekçi:** Bekçinin prova kontrolü ana sunucunun yedek kaydındaki elle provayı ve prova sunucusunun sonuçlarını birlikte okur (`provalariKat`). Her kaynağın (elle asıl depo, elle ikinci kopya, prova sunucusu) son provası ayrı okunur: son 8 gündeki provası kırmızı olan kaynak uyarı açar, başka kaynağın sonraki başarısı onu örtmez (asıl depoyu sınayan elle prova ikinci kopyanın bozukluğunu düzeltmez). En yeni başarılı prova 8 günden eskiyse de uyarı açılır.
- **Denetim:** `pnpm sunucu-denetle` prova sunucusunu da ölçer. Ortak ölçümler: Almanya, silme koruması, duvar, giriş, Docker, güncellemeler, içerideki duvar, kapılar. Ayrıca: zamanlayıcı; kurulu her dosyanın (çalıştırıcı, ortak parça, birimler, her sitenin betiği) projedekiyle aynılığı; yedeği olan her sitenin açma anahtarının ve prova anahtarının varlığı, listede olmayan sitenin anahtarının kalmaması, izinler; son gecenin 26 saatten yeni olması, provası başarısız ya da sonucu gönderilemeyen site olmaması. Son gecenin sonucu çalıştırıcının yazdığı dosyadan okunur (sunucu yeniden başlasa da kalır). Ölçümleri "prova sunucusu" öneklidir ve sitelerin ve sahip panelinin yayınını durdurmaz; denetim yarıda kalırsa (sunucu yok, ulaşılamıyor) tek bir kırmızı satır yazılır, denetim sürer.

## Neden

Açma anahtarı ana sunucuda dursaydı sunucuyu ele geçiren eski yedekleri okuyabilirdi (karar 0037). Prova sunucusu dışarıdan istek kabul etmez ve ana sunucuya bağlanmaz. Ana sunucu ele geçirilse bile prova sunucusuna ulaşılamaz, anahtarlar okunamaz. Prova sunucusu ele geçirilirse anahtarlar gider, ama depoya yazamaz ve silemez. Yedekler ayrıca nesne kilidi altındadır.

Sonucu ana sunucunun yedek kaydına yazmak, prova sunucusuna ana sunucuya yazma yolu açmak demekti. Sahip panelinin dar, yalnız prova anahtarını kabul eden ucu bu yolu açmaz. Sahte sonuç yazabilen tek kişi ana anahtarı bilendir, o da sahip panelinin kendisidir.

Prova yayını durdurmaz: prova sunucusunun bir sorunu bir sitenin acil düzeltmesini bekletmemeli. Sorun bekçinin uyarısıyla ve denetimle görülür.

## Düşünülen diğer yollar

- **Hetzner deposundan yalnız okuyan anahtarla okumak:** Ayrı proje ve kova kuralı gerekiyordu, kullanıcının denemesinde olmadı. İkinci kopya her gece asıldan kopyalanıp `check --one-way` ile ölçüldüğü için aynı yedekleri taşır.
- **Provayı bilgisayardan çalıştırmak:** Bilgisayar her gece açık değildir. Kullanıcı ayrı sunucuyu seçti (karar 0241).
- **Sonucu prova sunucusunda tutup sahip panelinin sorması:** Prova sunucusunun dışarıya kapı açması gerekirdi.
- **Karşılaştırmayı bash ile yazmak:** Kurallar ana sunucunun provasıyla iki ayrı yerde yazılırdı. Paket aynı TypeScript kurallarını kullanır.
- **Gecede bir site:** 30 sitede bir site ayda bir provadan geçerdi, 8 günlük sınır tutmazdı. Bütün siteler sırayla geçer; bir prova bir iki dakikadır.

## Sonuçları

- Aylık 6,49 € ek maliyet.
- Asıl deponun (Hetzner) yedeği düzenli provadan geçmez; ikinci kopya geçer. İkinci kopyanın her gece asılla aynı olduğu ölçülür, ama asıl deponun bozulması gece provasında görünmez.
- Canlının diskindeki dosyalar provada ölçülmez; diskteki eksik dosyayı sitenin gece temizliği bildirir (karar 0207, 0247).
- Yeni site kurulunca prova anahtarı ve betik ayrı adımla gider; adım atlanırsa o sitenin provası yapılmaz ve bekçi 8 gün sonra uyarır.
- Prova sunucusu kendi güncellemelerini alır, gece yeniden başlayabilir; o gece provası olmayan site bir gün geç ölçülür.
- R2 erişimi ve gerçek şifreleme yalnız prova sunucusunda ölçülür; yerel test sahte depoyla ve şifresizdir.
