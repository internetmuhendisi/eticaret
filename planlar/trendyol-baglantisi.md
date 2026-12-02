# Trendyol bağlantısı: plan

Tarif: `eklentiler/trendyol-baglantisi.md`. Kararlar: karar 0228. Taslak: `planlar/tasarim-yonu/trendyol.html`. Kartlar: 0385 (bu plan, istemci ve sahte Trendyol), 0059 (hatalı işler), 0386 (eşleştirme), 0387 (ürün gönderme), 0388 (stok ve fiyat), 0389 (siparişler), 0390 (sipariş işleme), 0391 (Örnek Mağaza).

Belgeler 2026-12-01'de okundu. Kaynak: developers.trendyol.com; aşağıda `ref/` = `https://developers.trendyol.com/reference/`, `docs/` = `https://developers.trendyol.com/docs/`.

## Genel kurallar (belgeden)

| Konu | Belgedeki kural | Kaynak |
|---|---|---|
| Adres | Gerçek: `https://apigw.trendyol.com/integration`. Deneme: `https://stageapigw.trendyol.com/integration` | `docs/3-canlı-test-ortam-bilgileri.md` |
| Kimlik | HTTP Basic. Satıcı panelinde Hesap Bilgilerim › Entegrasyon Bilgileri: satıcı numarası, API anahtarı, API gizli anahtarı (yalnız ana kullanıcı görür). Yanlış bilgi: 401, `ClientApiAuthenticationException` | `docs/2-authorization.md` |
| User-Agent | Her istekte `"<Satıcı ID> - SelfIntegration"` (ad en çok 30 harf). Yoksa 403 | `docs/2-authorization.md` |
| İstek sınırı | Uç başına 10 saniyede 50 istek, aşılırsa 429 (`too.many.requests`). Ayrıca dakikalık grup sınırları (ürün yazma, stok-fiyat yazma, okuma), barkod başına dakikada 30 fiyat isteği, sipariş paketleri dakikada 30 | `docs/2-authorization.md`, `docs/1-servis-limitleri.md` |
| Deneme ortamı | Ayrı hesap bilgileri; sunucunun IP'si çağrı merkezinden (0850 258 58 00) izin listesine eklenir, izinsiz istek 503 | `docs/3-canlı-test-ortam-bilgileri.md` |
| Hata gövdesi | 400'de `{"errors":[{"key","message","errorCode"}]}`; öteki kodların gövdesi yazılı değil | ref sayfaları, `docs/hata-kodları.md` |
| Zaman | Sipariş tarihleri Unix milisaniye; saat dilimi yazılı değil | `ref/getshipmentpackages.md` |

## Uçlar

Yollar adresin sonuna eklenir. `{s}` satıcı numarasıdır.

| İş | Yöntem ve yol | Önemli alanlar ve sınırlar | Kart | Kaynak |
|---|---|---|---|---|
| Kategori ağacı | `GET /product/product-categories` | `[{id, name, parentId, subCategories[]}]`; en alt kategorinin `id`'si kullanılır; haftalık tazeleme önerilir | 0386 | `ref/getcategorytree.md` |
| Kategori özellikleri | `GET /product/categories/{id}/attributes` | `categoryAttributes[]: {attribute{id,name}, required, allowCustom, varianter, slicer, allowMultipleAttributeValues}` | 0386 | `ref/getcategoryattributes.md` |
| Özellik değerleri | `GET /product/categories/{id}/attributes/{özellik}/values?page&size` | `content[]{attributeValueId, attributeValueName}`, `totalPages`; sayfa en çok 1000. Kategori özelliklerinin yanıtında değer yoktur (2026-12-01'de okundu, karar 0231) | 0386 | `ref/getcategoryattributevalues.md` |
| Markalar | `GET /product/brands?page&size`, `GET /product/brands/by-name?name=` | `{brands:[{id,name}]}`; adla arama harf büyüklüğüne duyarlı | 0386 | `ref/getbrands.md`, `ref/getbrandsbyname.md` |
| Ürün oluşturma | `POST /product/sellers/{s}/v2/products` | `items[]` en çok 1000: barcode (≤40), title (≤100), productMainId (≤40, varyantlarda ortak), brandId, categoryId, quantity, stockCode, dimensionalWeight (desi), description (≤30000, HTML), listPrice ≥ salePrice, images (≤8, https), vatRate, attributes. Yanıt `{batchRequestId}`; ürün onaya girer | 0387 | `ref/createproducts.md`, `docs/ürün-yaratma-v2.md` |
| Onaysız ürün güncelleme | `POST /product/sellers/{s}/products/unapproved-bulk-update` | `items[]` ≤1000, `barcode` zorunlu; fiyat ve stok yok | 0387 | `ref/updateunapprovedproducts.md` |
| Onaylı ürün içeriği | `POST /product/sellers/{s}/products/content-bulk-update` | `contentId` zorunlu; özellik değişince bütün özellikler gönderilir | 0387 | `ref/updatecontentbulk.md` |
| Toplu isteğin sonucu | `GET /product/sellers/{s}/products/batch-requests/{no}` | `status: COMPLETED|IN_PROGRESS`, `items[]{requestItem, status: SUCCESS|FAILED, failureReasons[]}`; 4 saat görülür | 0387, 0388 | `ref/getbatchrequestresult.md` |
| Onaysız ürünler (ret) | `GET /product/sellers/{s}/products/unapproved?status=rejected|pendingApproval` | `rejectReasonDetails[]{rejectReason, rejectReasonDetail}` | 0387 | `ref/filterunapprovedproducts.md` |
| Onaylı ürünler | `GET /product/sellers/{s}/products/approved` | `content[].variants[]{barcode, onSale, locked, archived, blacklisted, stock, price}`, sayfa en çok 100 | 0387 | `ref/filterapprovedproducts.md` |
| Arşiv | `PUT /product/sellers/{s}/products/archive-state` | `items[]{barcode, archived}` ≤1000 | 0387 | `ref/archiveproducts.md` |
| Stok ve fiyat | `POST /inventory/sellers/{s}/products/price-and-inventory` | `items[]{barcode, quantity, salePrice, listPrice}` ≤1000; stok en çok 20.000; aynı istek 15 dakika içinde tekrarlanamaz; yanıt `{batchRequestId}` | 0388 | `ref/updatepriceandinventory.md` |
| Sipariş paketleri | `GET /order/sellers/{s}/orders` | `startDate, endDate` (ms), `size` ≤200, `status`, `orderByField`; paket: `id, orderNumber, status, lines[]{id, barcode, quantity, price, amount}, shipmentAddress, cargoTrackingNumber, cargoProviderName, totalPrice, customerTckn, customerEmail` | 0389 | `ref/getshipmentpackages.md` |
| Paket durumu | `PUT /order/sellers/{s}/shipment-packages/{paket}` | `status: Picking|Invoiced`, `params.invoiceNumber` | 0390 | `ref/updatepackagestatus.md` |
| Tedarik edilemedi | `PUT /order/sellers/{s}/shipment-packages/{paket}/items/unsupplied` | `lines[]{lineId, quantity}`, `reasonId` (500–506; anlamları yazılı değil); kısmi iptal yeni paket açar | 0389, 0390 | `ref/cancelorderpackageitem.md` |
| Fatura bağlantısı | `POST /sellers/{s}/seller-invoice-links` | `invoiceLink` (10 yıl açık kalmalı), `shipmentPackageId`, `invoiceNumber` (16 harf); 409 zaten var | 0390 | `ref/sendinvoicelink.md` |
| İadeler | `GET /order/sellers/{s}/claims` | `claimId, orderNumber, items[].orderLine, claimItems[].claimItemStatus` | 0390 | `ref/getclaims.md` |
| Sipariş bildirimi | `POST /webhook/sellers/{s}/webhooks` | `url` ("Trendyol", "Dolap", "Localhost" geçemez), `authenticationType: BASIC_AUTHENTICATION|API_KEY` (`x-api-key`); imzasız, en az bir kez, 5 dakikada bir yeniden | 0389 | `docs/webhook-model.md`, `ref/createwebhook.md` |

## Belgede olmayanlar ya da çelişenler: gerçek hesapla ölçülecek

Bunlar uydurulmaz. Kod aşağıdaki varsayımla yazılır, varsayım tek yerde durur ve karar kaydına girer.

1. Basic'te hangi bilginin kullanıcı adı, hangisinin şifre olduğu yazılı değil. Varsayım: kullanıcı adı API anahtarı, şifre API gizli anahtarı.
2. 429'un başlıkları ve gövdesi yazılı değil. `Retry-After` gelirse ona uyulur, gelmezse kuyruğun artan aralığı.
3. 401, 403, 404, 500 gövdeleri yazılı değil. Gövde okunamazsa hata durum koduyla yazılır.
4. Ürün özelliğinin biçimi çelişkili: şemada `attributeValueIds[]`, kılavuzda `attributeValueId` ve `customAttributeValue`. 0387'de ikisi de sahte Trendyol'da kabul edilir, gerçek hesapta ölçülür.
5. `vatRate`'in izin verilen değerleri yalnız örnekle yazılı (0, 1, 10, 20).
6. Güncellemenin yeniden onaya girip girmediği yazılı değil.
7. Toplu isteğin sonucundaki `requestItem`'ın biçimi yazılı değil. Kalem sonuçla barkodundan eşlenir.
8. Sipariş paketinde satırın kimliği belgede `lines[].id`, bildirim örneğinde `lines[].lineId`. Bildirimin gövdesine güvenilmediği için yalnız paketin uçtan okunan biçimi kullanılır.
9. Sipariş tarihlerinin saat dilimi yazılı değil. Unix milisaniye olduğu için zaman dilimsiz an olarak okunur.
10. `reasonId` değerlerinin anlamları yazılı değil.
11. Deneme ortamının sahte veriyle mi gerçek Trendyol kataloguyla mı çalıştığı yazılı değil.

## Kart 0385'in işi

### Çekirdek

- **Dış servis isteği:** `disServiseIstek` (`cekirdek/dis-servis/istek.ts`) bugün yalnız GET ve POST gönderir. Trendyol PUT ve DELETE ister. Yöntem listesine PUT ve DELETE eklenir; testi ve kartla ödeme değişmez.
- **Gizli bilgiler:** kayda (`cekirdek/kayitlar/disaridan-gizli-bilgiler.ts`) üç ad: `TRENDYOL_SATICI_NUMARASI`, `TRENDYOL_API_ANAHTARI`, `TRENDYOL_API_GIZLI_ANAHTARI`. Kurulumu var olan `pnpm sunucu-disaridan-gizli` yapar.
- **Kayıt:** `cekirdek/kayitlar/eklentiler.ts`: kod `trendyol-baglantisi`, ortamlar (`deneme`, `canli`), ayar (zaman aşımı 15 sn, en çok 9 deneme: ilk bekleme 60 sn, iki katına çıkarak en çok 1 saat, toplam yaklaşık 3 saat; istek sınırı 10 saniyede 45, payla).
- **Ayar şeması:** yalnız `trendyolOrtami` (altyapı sahibi, varsayılan deneme). Öteki ayarlar kendi kartlarında eklenir.

### Eklenti (`cekirdek/eklentiler/trendyol-baglantisi/`)

- **`trendyol.ts`:** Trendyol'a özgü her şey burada.
  - Adresler. Deneme ortamında `TRENDYOL_DENEME_ADRESI` ile yerel adrese çevirme; yalnız `localhost`/`127.0.0.1` ve http, kartla ödemenin kuralı.
  - Basic başlığı ve User-Agent.
  - Uç başına istek sınırı: süreç içinde 10 saniyelik pencere, dolunca bekler.
  - Kesinti: Trendyol'a ulaşılamayınca aynı adrese sonraki istekler 60 saniye ağa çıkmadan hata alır. Kuyruk işleri sırayla çalışır, öteki işler beklemesin (kurulumda eklendi, karar 0229).
  - Yanıtın zod şemasıyla doğrulanması.
  - `TrendyolHatasi`: tür (ulaşılamadı, yetki, sınır, istek hatası, beklenmeyen yanıt) ve durum kodu. İleti anahtar taşımaz.
  - Bu kartta yazılan uçlar: kategori ağacı, kategori özellikleri, markalar, ürün oluşturma, toplu isteğin sonucu, stok ve fiyat, sipariş paketleri. Ötekiler (güncelleme, arşiv, paket durumu, tedarik edilemedi, fatura, iadeler, bildirim kaydı) kendi kartlarında eklenir.
- **`durum.ts`:** hazırlık (kapalı, bağlı değil, hazır) ve bağlantı durumunun okunması. Panel ve uçlar Trendyol'u yalnız buradan sorar; dosya `trendyol.ts`'i içe aktarmaz. Vitrin, panel, uçlar ve bileşenlerden `trendyol.ts`, `servis.ts` ve `isler.ts`'e zincir varmaz (test, kurulumda eklendi, karar 0229).
- **`servis.ts`:**
  - `trendyolServisi(site)`: açıklık (`eklentiAcikMi`) ve anahtar denetimi. Ayrımı: kapalı, bağlı değil, hazır.
  - Bağlantı yoklaması: hafif bir okuma isteği (marka listesinin ilk sayfası, bir kayıt). Sonuç bağlantı durumu tablosuna yazılır.
- **`model.ts`:** `trendyol_baglanti_durumu`, tek satır: son başarılı an, son başarısız an, son hatanın türü ve ucu (anahtar ve yanıt gövdesi yazılmaz).
- **`isler.ts`:** `trendyol-baglanti-yoklamasi`, zamanlı (15 dakikada bir).
  - Eklenti kapalıyken ya da anahtar yokken hiçbir istek göndermeden biter.
  - Trendyol'a ulaşılamazsa durumu yazar; kuyruğun yeniden denemesi bu işte yoktur, bir sonraki yoklama yeter.
  - Bölümün öteki işleri bu kartın kuyruk ayarıyla (9 deneme) tanımlanır.
- **`testler/sahte-trendyol.ts`:** yerel HTTP sunucusu.
  - Basic başlığını ve User-Agent'ı denetler: yoksa 403, yanlışsa 401 (`ClientApiAuthenticationException`).
  - Uç başına 10 saniyede 50 istek, fazlası 429.
  - Belgelerin örnek biçimleriyle kategori ağacı, özellikler, markalar, toplu istek numarası ve sonucu (sonradan COMPLETED; onay ya da nedenli ret), stok ve fiyat (15 dakika tekrar kuralı), sipariş paketleri.
  - İstenince yavaşlar, kapanır, 500, bozuk JSON ve şemaya uymayan yanıt verir.
  - Aldığı istekleri kaydeder: testler neyin gittiğini ölçer.
  - Bölümün öteki kartları buna kendi uçlarını ekler.

### Testler

- **İstemci (sahte Trendyol'la):**
  - her uç;
  - Basic ve User-Agent (eksik başlıkla 403, yanlış anahtarla 401);
  - sınır: süreç içi pencere 429'a ulaşmadan bekler; sahte 429 verirse `sinir` hatası;
  - zaman aşımı (yavaş Trendyol), kapalı sunucu, 500, bozuk JSON, şemaya uymayan yanıt: hepsi tanınan hata, işlem yarım kalmaz;
  - deneme adresi yalnız deneme ortamında ve yerel adreste kullanılır.
- **Servis (gerçek veritabanıyla):**
  - eklenti kapalıyken ve anahtar yokken sahte Trendyol'a hiç istek gitmez;
  - yoklama durumu yazar: başarılı, ulaşılamadı;
  - iki site ayrı kalır.
- **Sızma:** anahtar ve gizli anahtar günlükte ve hata izleme olayında görünmez; hata iletisi ve durum tablosu anahtar taşımaz.
- **Mağaza durmasın:** sahte Trendyol kapalıyken ve 20 saniye yavaşken yoklama işi kuyrukta çalışırken vitrinin ve panelin sağlık ucu ve bir sayfa isteği zamanında yanıt verir. Gerçek süreçle `katalog-acilisi.test.ts` kalıbında ölçülür.
- **Bozma:** her denetim bilerek bozulur (açıklık, anahtar, User-Agent, sınır, şema, zaman aşımı, deneme adresi kuralı, maske); kırmızıya düşmeli.

### Karar kaydı

Belgelerden çıkan kurallar, yukarıdaki "gerçek hesapla ölçülecek" listesi ve sahte Trendyol'un sınırı (neyin belgeye göre denendiği) karar kaydına yazılır.

## Gerçek hesaba geçiş (kart 0391)

Bugün Örnek Mağaza'da eklenti açık, anahtar yok: ekran "bağlı değil" der, Trendyol'a istek gitmez (kart 0391, kullanıcı kararı). Bir sitenin Trendyol hesabı açılınca sırayla:

1. **Bilgileri al.** Trendyol satıcı panelinde **Hesap Bilgilerim › Entegrasyon Bilgileri**: satıcı numarası (Satıcı ID), API anahtarı, API gizli anahtarı. Sayfayı yalnız hesabın ana kullanıcısı görür. Deneme ortamının hesap bilgileri ayrıdır; Trendyol'dan ayrıca istenir.
2. **Deneme ortamında başlanacaksa IP izni.** Trendyol çağrı merkezi (0850 258 58 00) sunucunun IP adresini (`sunucu/sunucular.json`, `ipv4`) deneme ortamının izin listesine ekler; izinsiz istek 503 alır (karar 0228). Gerçek ortamda IP izni gerekmez.
3. **Bilgisayarda.** Üç değer `.env`'e sitenin satırıyla yazılır: `TRENDYOL_SATICI_NUMARASI_<KOD ADI>`, `TRENDYOL_API_ANAHTARI_<KOD ADI>`, `TRENDYOL_API_GIZLI_ANAHTARI_<KOD ADI>` (ör. `_ORNEK_MAGAZA`). Değer koda, ayar dosyasına, karta ve sohbete yazılmaz.
4. **Sunucuda.** Her bilgi için bir kez `pnpm sunucu-disaridan-gizli <site klasörü> <deneme|canli> <AD>` (`<AD>` yukarıdaki üç addan biri, son eki olmadan). Değer sitenin gizli bilgi klasörüne 0400 dosya olarak gider. Kutu dosyayı henüz bağlamıyorsa komut "bir sonraki yayınla bağlanır" der: bilgiler bir sonraki yayında kutuya girer.
5. **Ortam.** `trendyolOrtami` altyapı sahibinin ayarıdır (`siteler/<kod>/ayarlar.json`): `deneme` (varsayılan) Trendyol'un deneme ortamı, `canli` gerçek ortamdır. Sahte Trendyol'a yalnız deneme ortamında ve yalnız `localhost` adresinden yönlenilebilir (`TRENDYOL_DENEME_ADRESI`); sunucuda bu değişken verilmez.
6. **Eklenti.** Sitenin `eklentiler` ayarında `trendyol-baglantisi` açılır (Örnek Mağaza'da açık). Ayar ve ortam değişikliği yayınla gider; yayından sonra Trendyol'un Durum sekmesi "bağlı" demeli (bağlantı yoklaması 15 dakikada bir).
7. **İlk iş.** Kategori ve marka eşleştirmesi, birkaç ürünle gönderim ve onay, bir deneme siparişi. Aşağıdaki ölçülecekler bu sırada ölçülür; kodun varsayımı tutmazsa önce kart açılır, sonra bağlantı genişletilir.

### Gerçek hesapla ölçülecekler

Kod belgede yazılı olmayan ya da çelişen yerlerde bir varsayımla yazıldı ve sahte Trendyol o varsayımı kabul ediyor. Her madde gerçek hesapla ölçülür (karar 0229, 0232, 0233, 0234, 0235):

- **İstemci (0385, karar 0229):** yukarıdaki "Belgede olmayanlar" listesinin 11 maddesi; ayrıca yoldaki satıcı numarası hesabınki değilse yanıtın kodu (sahte 401 verir) ve stok ve fiyatta 15 dakika tekrar kuralının yanıtı (sahte 400 ve iletiyle).
- **Ürünler (0387, karar 0232):** özelliğin biçimi, güncellemenin yeniden onaya girmesi, toplu isteğin sonucundaki kalem, onay listelerinin tarih süzgeci, desi, `vatRate`.
- **Stok ve fiyat (0388, karar 0233):** sonucun ürün toplu isteğiyle aynı uçtan sorulması, kalem sonucunun barkod taşıması, yalnız stok ya da yalnız fiyat taşıyan kalemin kabulü, 15 dakika kuralının gövdeyi nasıl karşılaştırdığı.
- **Siparişler (0389, karar 0234):** paket tarih aralığının son değişme anına göre süzülmesi, satırın fiyatı, `orderDate`, `currencyCode`.
- **Siparişin işlenmesi (0390, karar 0235):** tedarik edilemedi neden kodu 500, iade kaleminin Accepted'ta kabulü ve bir adet olması, iadenin satıra `orderLine.id` ile bağlanması, iadelerin tarih süzgeci, kargodaki pakette firmanın dolu olması, Picking'in Invoiced'tan önce gerektiği.
- **Bildirim (kart 0394):** Trendyol'un sipariş bildirimi gerçek hesap açılınca kurulur.
