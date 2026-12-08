# 0464 · Ayrılan mağazaya verisinin verilmesi ve mağazanın kapatılması

## Amaç

Ayrılmak isteyen mağaza verisini götürebilmeli, verisi bize kilitli kalmamalı. Site ve yazılım devredilmez: ayrılan mağazaya verisi paket olarak verilir, mağazası kapatılır (karar 0261, 0014'ün devir yolunun yerine). Bugün ne verinin paketi ne mağazanın kapatılması var; teslim edilmiş site `pnpm site-kaldir` ile kaldırılmaz (kart 0382).

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: paketin içeriği, verilme yolu ve kapatmada silinenler kararlardan gelir (karar 0261).

## Olmazsa olmazlar

- **Paket (karar 0261).** Ürünler ve görselleri, kategoriler, müşteriler, siparişler ve faturalar, yasal metinler ve onaylar, mağaza ayarları; okunur dosyalar ve veritabanının dökümü. Gizli bilgi ve altyapıya ait veri (oturumlar, anahtarlar, iki aşama gizlileri) girmez. Paketin tutarlılığı sitenin o anki verisiyle karşılaştırılarak ölçülür.
- **Verilmesi.** Mağaza sahibi bize yazar, paketi altyapı sahibi komutla hazırlar; paket yalnız mağaza sahibine, kimliği doğrulanarak ve süreli bir bağlantıyla gider, kayda girer.
- **Kapatma.** Sırasıyla ve her biri ayrı onayla: vitrinin ve panelin kapanması (kapanış sayfası), son yedek, kutular, veritabanı, dosyalar, gizli bilgiler, ön kapı, hata izleme projesi, bekçiler ve sahip panelindeki kaydı, alan adı kayıtları. Canlı veri hemen silinir, yedekler silme kilidi dolunca silinir (karar 0261); o güne kadar nerede durdukları ve sonra silindikleri ölçülür. Kod adı ve numarası yedekler silinene kadar başka siteye verilmez.
- **Ölçüm.** Geçici bir deneme sitesi satıştaki gerçek türde kurulur, siparişler ve müşterilerle doldurulur, paketi alınır ve açılıp karşılaştırılır, sonra kapatılır; sunucuda, depoda ve sahip panelinde ne kaldığı tarifin listesiyle ölçülür. Öteki sitelerin etkilenmediği ölçülür.
- Komut(lar), testleri ve bozmaları; `planlar/komutlar.md`, kontrol tablosu ve karar 0014'e not.

## Sınırlar

- Toprak Atölye'ye ve öteki sitelere dokunulmaz.
- Site ve yazılım devredilmez (karar 0261); pakette çekirdeğin kodu yoktur.
- Hukuki doğruluk (saklama süreleri, KVKK) `planlar/yasal-sorular.md`'ye yazılır, hukukçunun işidir.

## Bitti sayılır

- [ ] Paket ve kapatma komutları var; testleri yeşil, başlıca kuralları bozularak kırmızı.
- [ ] Geçici deneme sitesinde paket alındı ve doğrulandı, site kapatıldı, kalanlar tarifin listesiyle ölçüldü, öteki siteler etkilenmedi.
- [ ] Tarif ve kontrol tablosu güncellendi.

## Durum

yapılacak
