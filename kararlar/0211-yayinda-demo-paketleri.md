# 0211 · Yayında Demolar ekranının paketleri

## Tarih

2026-11-29

## Karar

Yayın komutu sunucuya sitenin başlangıç demosuyla birlikte Demolar ekranının sunduğu paketleri götürür (kart 0359). Hangi paketlerin sunulduğu ürün kararı olarak karar 0204'tedir: `kullanilabilirDemolar` ayarı yoksa bütün paketler, varsa yalnız listedekiler (Örnek Mağaza bütün paketler). Bu kayıt o kuralın sunucuya nasıl taşındığıdır (teknik karar).

- **Kural tek yerde (`cekirdek/moduller/demo/sunulan.ts`).** Ekranın açıklığı (`demolarAcikMi`), listeye göre sunulanlar (`sunulanDemoKodlari`), paketin siteye uygunluğu (dil, para birimi, saat dilimi; `demoSiteyeUygunMu`), ekranın sunduğu (`ekraninSunduklari`) ve yayına giden paketler (`yayinaGidenDemoKodlari`) buradadır. Demolar ekranının servisi, panel menüsü, site doğrulaması, yayın komutu ve iki denemenin ölçümü bunu okur.
- **Yayına giden:** başlangıç demosu ve
  - liste yazılmışsa listedekiler, ekran kapalıyken de (site doğrulaması listedeki her paketi arar);
  - liste yoksa ekran açıkken siteye uyan bütün paketler, ekran kapalıyken (ayar kapalı ya da tema demosu) hiçbiri.

  Siteye uymayan paket götürülmez: ekran onu sunmaz, her yayın klasöründe boşuna yer kaplardı. Başlangıç demosunun uyumunu site doğrulaması denetler.
- **Aynı kayıttan.** Paketler site klasörüyle aynı kayıttan çıkarılır (`kayittanDemolariCikar`): kayıttaki `cekirdek/demolar` klasörleri ve tanımları (`paket.json`), sitenin ayarları şemadan geçerek (varsayılanlarıyla) okunur. Ayarlar şemadan geçmezse yalnız başlangıç demosu çıkar; hatayı site doğrulaması söyler, yayın durur. Okunamayan ya da nesne olmayan ayar dosyası anlaşılır bir hatayla durur.
- **Doğrulama:** `kullanilabilirDemolar` listesindeki her kodun paketi olmalı, tanımı geçerli olmalı ve siteye uymalıdır. Yanlış yazılmış ya da sitenin kullanamayacağı kod eskiden sessizce düşüyordu.
- **Ölçüm.** Yayın denemesinin sitesi ve yerel ortam denemesinin iki sitesi listesiz ve ekranı açıktır. Denemeler kutunun içindeki paket klasörünü okur, ekranın kuralıyla sunulanları hesaplar ve kayıttan (yerelde depodan) beklenenle karşılaştırır (`komutlar/demo-olcumu.mts`). Yayın denemesi paketlerin sunucudaki boyutunu yazar. Yayın denemesi sitesini artık deponun düzeninde kurar (`<kök>/siteler/<kod>`), paketleri yayın komutunun işleviyle çıkarır.

## Neden

- Ekran kutudaki `/cekirdek/demolar` klasörünü listeler. Yayın yalnız başlangıç demosunu götürdüğü için canlıda Örnek Mağaza yalnız demo1'i görüyordu, demosuz mağaza hiçbir paketi göremiyordu (kart 0349'da kod okunarak bulundu).
- Kuralın tek yerde durması, ekranın sunduğu ile yayının götürdüğünün ayrışmasını önler. Ayrışınca ya ekran boş görünür ya da açılışta doğrulama durur.
- Paketlerin aynı kayıttan çıkması, yayının çekirdeği ve paketi aynı kayıttan götürmesi kuralını (karar 0203) korur. Paketler çekirdeğin parmak izindedir (karar 0205).

## Düşünülen diğer yollar

- **Her siteye bütün paketler:** en az koddur, ama listesi olan sitede, ekranı kapalı sitede ve başka para birimindeki sitede kullanılmayan paketler her yayın klasöründe onlarca MB yer kaplardı.
- **Paketlerin görüntüye girmesi** (karar 0203'te reddedilen yol): görüntü her demoyla büyürdü, görüntünün site adı denetimi paketleri her üretimde tarardı. Sitenin listesi de yine ayrıca uygulanacaktı.
- **Paketlerin sunucuda yayınlardan ayrı, ortak bir klasörde durması:** yer kazandırır, ama yayın klasörü kendi çekirdeğinin paketini taşımaz olur. Geri dönüşte eski yayın yeni paketi görürdü.
- **Listedeki uymayan paketin doğrulamada değil yayında süzülmesi:** kutunun açılışındaki doğrulama listedeki paketi bulamazdı; ya doğrulama gevşerdi ya da ekran listede yazılı paketi sessizce göstermezdi.
- **Ekranın kendi ölçümünün panele girilerek yapılması:** gerçeğe en yakın ölçümdür, ama iki denemeye tarayıcı ve yönetici girişi eklerdi. Ekranın servisi ile ölçüm aynı kuralı okur; servisin kendisi birim testindedir.

## Sonuçları

- Her yayın klasörü kendi paket kopyasını taşır. Sunucu site başına son üç yayını saklar. Bugün demo1 37 MB, demo2 5,0 MB'tır: listesiz bir site sunucuda yaklaşık 130 MB paket taşır. Her yeni demo bu sayıyı büyütür, ölçümü yayın denemesinin satırındadır.
- Ayarlar dosyasının şemasını yayın komutu da okur. Ayarın şeması değişince yayın aynı kayıttaki şemayla okur, ayrıca bir şey gerekmez.
- Ölçüm kutudaki paketin yalnız tanımının kodunu, dilini, para birimini ve saat dilimini okur. Tanımın bütün şeması ve görselleri ölçülmez: onları site doğrulaması ve paketin kendi testleri ölçer.
- Kutudaki ekranın bir paketi sunup sunmadığı denemelerde ekran açılarak ölçülmez, aynı kuralla hesaplanır. Servisin bu kuralı kullanması servis testinde bozularak denendi.
