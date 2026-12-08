# 0464 · Ayrılan mağazaya verisinin verilmesi ve mağazanın kapatılması

## Amaç

Ayrılmak isteyen mağaza verisini götürebilmeli, verisi bize kilitli kalmamalı (karar 0014). Bugün ne verinin paketi ne mağazanın kapatılması var. Teslim edilmiş site `pnpm site-kaldir` ile kaldırılmaz (kart 0382). Karar 0014 bütün sitenin devrini öngörür ve tarifini "ilk devir istendiğinde" yazmayı bırakmıştır; kullanıcı bu bölümde verinin paket olarak verilmesini ve mağazanın kapatılmasını istedi.

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: paketin biçimi, devirle ilişkisi ve saklama süreleri kararlardan gelir.

## Olmazsa olmazlar

- **Paket.** İçeriği kararda: ürünler ve görselleri, kategoriler, müşteriler, siparişler ve faturalar, yasal metinler ve onaylar, ayarlar; makinece okunur biçimde (ve kararda seçildiyse veritabanının kendisi). Gizli bilgi ve altyapıya ait veri (oturumlar, anahtarlar, iki aşama gizlileri) girmez. Paketin tutarlılığı sitenin o anki verisiyle karşılaştırılarak ölçülür.
- **Verilmesi.** Paket yalnız mağaza sahibine, kimliği doğrulanarak ve süreli bir bağlantıyla gider; kayda girer.
- **Kapatma.** Sırasıyla ve her biri ayrı onayla: vitrinin ve panelin kapanması (kapanış sayfası), son yedek, kutular, veritabanı, dosyalar, gizli bilgiler, ön kapı, hata izleme projesi, bekçiler ve sahip panelindeki kaydı, alan adı kayıtları. Yedeklerin ve kopyaların ne zaman silineceği yasal saklama süresine göre kararda; o güne kadar nerede durdukları ve sonra silindikleri ölçülür.
- **Ölçüm.** Geçici bir deneme sitesi satıştaki gerçek türde kurulur, siparişler ve müşterilerle doldurulur, paketi alınır ve açılıp karşılaştırılır, sonra kapatılır; sunucuda, depoda ve sahip panelinde ne kaldığı tarifin listesiyle ölçülür. Öteki sitelerin etkilenmediği ölçülür.
- Komut(lar), testleri ve bozmaları; `planlar/komutlar.md`, kontrol tablosu ve karar 0014'e not.

## Sınırlar

- Toprak Atölye'ye ve öteki sitelere dokunulmaz.
- Kod ve çekirdeğin başka yerde kullanılması (karar 0014'ün açık konusu) bu kartta çözülmez; kararda seçilirse ayrı kart açılır.
- Hukuki doğruluk (saklama süreleri, KVKK) `planlar/yasal-sorular.md`'ye yazılır, hukukçunun işidir.

## Bitti sayılır

- [ ] Paket ve kapatma komutları var; testleri yeşil, başlıca kuralları bozularak kırmızı.
- [ ] Geçici deneme sitesinde paket alındı ve doğrulandı, site kapatıldı, kalanlar tarifin listesiyle ölçüldü, öteki siteler etkilenmedi.
- [ ] Tarif, kontrol tablosu ve karar kaydı güncellendi.

## Durum

yapılacak
