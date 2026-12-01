# 0229 · Trendyol istemcisi, sahte Trendyol ve gerçek hesapla ölçülecekler

## Tarih

2026-12-01

## Karar

Trendyol bağlantısının iskeleti (kart 0385) şu kurallarla kuruldu. Kararın ürün tarafı karar 0228'dedir. Uçların belgedeki kaynakları `planlar/trendyol-baglantisi.md`'dedir.

- **Tek dosya:** Trendyol'a özgü her şey `cekirdek/eklentiler/trendyol-baglantisi/trendyol.ts`'tedir.
  - **Adresler:** gerçek ortam `https://apigw.trendyol.com/integration`, deneme ortamı `https://stageapigw.trendyol.com/integration`.
  - **Kimlik:** HTTP Basic, her istekte `<Satıcı ID> - SelfIntegration` biçiminde User-Agent.
  - **Hata:** Yanıt zod şemasıyla okunur. Hata türleri kayıttadır (`trendyolHataTurleri`: ulaşılamadı, yetki, sınır, istek, sunucu, yanıt). Hata iletisi anahtar, satıcı numarası ve yanıt gövdesi taşımaz; ucun adı, durum kodu ve 400'deki Trendyol iletileri yazılır.
- **İstek sınırı:** Belgede uç başına 10 saniyede 50 istek. Süreç içinde uç başına pencere tutulur, 45'te istek bekler. Trendyol yine 429 verirse hata türü "sınır"dır, kuyruk yeniden dener.
- **Kesinti:** Trendyol'a ulaşılamayınca (bağlantı ya da 15 saniyelik zaman aşımı) aynı adrese sonraki istekler 60 saniye ağa çıkmadan "ulaşılamadı" alır.
  - Neden: arka plan kuyruğu işleri sırayla çalıştırır. Trendyol yavaşken her Trendyol işi zaman aşımını bekleseydi e-posta gibi öteki işler gecikirdi.
  - Ölçüm: beş Trendyol işi ve bir öteki iş yalnız ilk zaman aşımı kadar sürdü (test).
- **İstek yalnız arka plandan:** Trendyol'a istek yalnız arka plan işlerinden gider.
  - Vitrin, panel, uçlar ve ortak bileşenler `trendyol.ts`, `servis.ts` ve `isler.ts`'e içe aktarma zinciriyle varmaz (test). Hazırlığı ve bağlantı durumunu `durum.ts`'ten okurlar.
  - Böylece Trendyol yavaşken ya da kapalıyken hiçbir sayfa ve uç onu bekleyemez.
- **İşler:** Trendyol'a giden iş `trendyolIsiTanimla` ile tanımlanır.
  - Eklenti kapalıyken ya da satıcı bilgisi yokken istek göndermeden biter.
  - Başarısızlıkta 9 kez denenir: 60 saniyeden başlayıp iki katına çıkan, en çok 1 saat bekleme, toplam yaklaşık 3 saat. Hakkı biten iş hatalı işler listesine düşer (kart 0059).
  - Trendyol isteği reddettiyse (400, 404: "istek") iş yeniden denenmez, hemen hatalı işlere düşer. Kuyruğa bunun için `KaliciIsHatasi` eklendi (`cekirdek/arka-plan-isleri/kuyruk.ts`). Yetki hatası (401, 403) yeniden denenir: satıcı bilgisi o arada düzeltilebilir.
  - Her denemenin sonucu bağlantı durumuna yazılır. Başarı son hatayı silmez; bağlantının bugünkü hâli son başarılı ve son başarısız anın hangisinin yeni olduğuyla okunur.
  - Bağlantı yoklaması 15 dakikada bir çalışır, yeniden denenmez.
- **Bağlantı durumu:** tek satırlık `trendyol_baglanti_durumu` tablosudur. Son başarılı ve başarısız an, hatanın türü ve ucu, son yoklama yazılır. Panelin "Trendyol'a ulaşılamıyor" uyarısı buradan okunur (kart 0386).
- **Deneme adresi:** Deneme ortamında Trendyol'un adresi `TRENDYOL_DENEME_ADRESI` ile yerel bir adrese çevrilebilir: yalnız http ve `localhost` ya da `127.0.0.1` (kartla ödemenin kuralı). Gerçek ortamda yok sayılır.
- **Sahte Trendyol:** `testler/sahte-trendyol.ts`, belgeden şunları taklit eder: Basic ve User-Agent denetimi (403, 401 ve `ClientApiAuthenticationException`), uç başına sınır ve 429, kategori ağacı, özellikler ve markalar (belgedeki örnek biçimler), toplu istek numarası ve sonradan gelen sonuç (IN_PROGRESS, COMPLETED, nedenli FAILED), stok ve fiyatın 1000 kalem, 20.000 stok ve 15 dakika tekrar kuralları, sipariş paketlerinin tarih aralığı (Unix milisaniye) ve sayfası. İstenince yavaşlar, bağlantıyı keser, 500, bozuk JSON ve şemaya uymayan yanıt verir.

## Neden

- **Sahte Trendyol:** Kullanıcının Trendyol hesabı yok. Hesap bir şirket ve Trendyol'un onayını istiyor. Bağlantı belgeye göre yazılır, sahte Trendyol'la denenir. Gerçek hesap gelince yalnız satıcı bilgileri gizli dosyaya konur (kart 0385'te adımları).
- **Kesinti ve "yalnız arka plandan":** "Dış servis yavaşlarsa ya da kapanırsa mağaza durmasın" isteği iki katmanla korunur.
  - Yapı: hiçbir sayfa Trendyol'u çağıramaz.
  - Kuyruk: Trendyol işleri öteki işleri bekletmez.

## Düşünülen diğer yollar

- **Sayfalardan ve uçlardan Trendyol'a doğrudan istek** (ör. kategori ararken): seçilmedi. Trendyol'un yavaşlığı paneli yavaşlatırdı. Kategori ve markalar arka planda alınıp saklanır (kart 0386).
- **Kesinti beklemesiz yalnız zaman aşımı:** seçilmedi. Kuyruk tek sırada çalıştığı için Trendyol kapalıyken her iş 15 saniye kaybettirirdi.
- **Trendyol işleri için ayrı kuyruk süreci:** bu bölüm için gereksiz. Kesinti beklemesi aynı sonucu daha az parçayla verir; Trendyol işleri çoğalırsa yeniden düşünülür.

## Sonuçları

- **Sahte Trendyol belgenin yorumudur.** Belgede yazmayanlar gerçek hesapla ölçülür. Kod aşağıdaki varsayımla yazıldı, her biri tek yerde durur:
  1. Basic'te kullanıcı adı API anahtarı, şifre API gizli anahtarıdır (belge hangisinin hangisi olduğunu yazmıyor).
  2. 429'un başlıkları ve gövdesi (bekleme süresi verip vermediği).
  3. 401, 403, 404 ve 500'ün gövdeleri.
  4. Ürün özelliğinin biçimi: şemada `attributeValueIds[]`, kılavuzda `attributeValueId` ve `customAttributeValue`. Kılavuzdaki biçim kullanıldı.
  5. `vatRate`'in izin verilen değerleri (belgede yalnız örnek: 0, 1, 10, 20).
  6. Ürün güncellemesinin yeniden onaya girip girmediği.
  7. Toplu isteğin sonucundaki `requestItem`'ın biçimi; kalem barkoduyla eşlenecek.
  8. Sipariş paketinde satırın kimliği (`lines[].id` ya da bildirimdeki `lineId`).
  9. Sipariş tarihlerinin saat dilimi (Unix milisaniye olduğu için an olarak okunur).
  10. `reasonId` (tedarik edilemedi) değerlerinin anlamları.
  11. Deneme ortamının sahte veriyle mi gerçek katalogla mı çalıştığı.
  12. Yoldaki satıcı numarası hesabınki değilse yanıtın kodu; sahte Trendyol 401 verir.
  13. Stok ve fiyatta 15 dakika tekrar kuralının yanıtı; sahte Trendyol 400 ve iletiyle verir.
- **Süreç içindeki pencere:** İstek sınırı süreç içinde tutulur. Aynı site iki arka plan süreciyle çalışırsa iki pencere olur. Bugün sitenin tek arka plan süreci vardır.
- **Kesinti beklemesi:** Trendyol düzeldikten sonra en çok 60 saniye işler yine "ulaşılamadı" alır ve kuyruğun sonraki denemesini bekler.
- **"Mağaza durmasın"ın testi:** Planda gerçek süreçle bir sağlık ve sayfa ölçümü yazıyordu. Onun yerine iki test var: içe aktarma zinciri (hiçbir sayfa ve uç Trendyol'u çağıramaz) ve kuyruk (Trendyol işleri öteki işleri bekletmez). Gerçek süreçle ölçüm bugün boş olurdu: sayfa ve uçların Trendyol'a yolu yoktur. Zincir paket adıyla yapılan içe aktarmayı izlemez; eklentinin kodu paket olmadığı için yalnız disiplindir.
- **Kesinti ve sıra:** Sırada (istek sınırı) beklerken başlayan kesinti, istek gönderilmeden önce yeniden sorulur. Bunun testi yoktur, yalnız disiplindir.
- **Kapanış:** Kapanışta süren Trendyol isteği iptal edilmez, en çok zaman aşımı (15 saniye) kadar beklenir.
- **Kaybolan iş:** Eklenti kapalıyken ya da satıcı bilgisi yokken kuyruktaki iş istek göndermeden biter. Kaybolan değişikliği her işin zamanlı taraması bulur; bu, eklenti kuralıdır ve sonraki kartlarda (0386–0390) her iş için kurulur.
- **Deneme ortamı:** sunucunun IP iznini çağrı merkezinden ister. Gerçek hesapla ilk deneme kullanıcının onayıyla, elle yapılır (kart 0391).
