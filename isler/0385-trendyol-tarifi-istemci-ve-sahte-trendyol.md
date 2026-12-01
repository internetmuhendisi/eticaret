# 0385 · Trendyol eklentisinin tarifi, istemcisi ve sahte Trendyol

## Amaç

Kullanıcının Trendyol satıcı hesabı yok. Hesap açmak bir şirket ve birkaç günlük onay istiyor. Bu yüzden bağlantı Trendyol'un resmî entegrasyon belgelerine göre yazılır ve Trendyol'u taklit eden yerel bir deneme sunucusuyla denenir (kartla ödemenin sahte kuruluşu gibi, kart 0215). Gerçek hesap bağlanınca yalnız anahtarların gizli dosyaya konması yetmelidir. Bölümün öteki kartları bu kartın istemcisini ve sahte sunucusunu kullanır.

Bölüm: Dış dünyaya bağlanmak. Önce 0384 bitmiş olmalı.

## Olmazsa olmazlar

- **Tarif.** `eklentiler/trendyol-baglantisi.md` katalogdaki on iki başlıkla yazılır, kullanıcıya gösterilir ve onaylanır. Eklenti sonra `/eklenti-ekle trendyol-baglantisi` ile kurulur. Kurulunca kapalı başlar.
- **Belgeler.** Trendyol'un resmî entegrasyon belgeleri okunur. Kullanılacak her uç için şunlar planda kaynağıyla yazılır: adres, kimlik doğrulama, istek ve yanıt alanları, sınırlar (istek sıklığı, toplu istekte en çok kalem), hata kodları ve deneme ortamı.
  - Kullanılacak uçlar: kategori ağacı, kategori özellikleri, markalar, ürün oluşturma ve güncelleme, toplu isteğin sonucu, stok ve fiyat güncelleme, sipariş paketleri.
  - Belgede olmayan ya da belirsiz bir davranış uydurulmaz. "Belgede yok" diye işaretlenir, gerçek hesapla ölçülecekler listesine yazılır.
- **Anahtarlar.** Satıcı numarası, API anahtarı ve gizli anahtar dışarıdan gelen gizli bilgidir. Kayıt `cekirdek/kayitlar/disaridan-gizli-bilgiler.ts`, okuma `disaridanGizliBilgi`. Ayar dosyasına, koda ve günlüğe yazılmaz. Anahtar yokken eklenti "bağlı değil" der ve hiçbir iş göndermez, hata vermez.
- **Belgeden bilinenler (karar 0228).** Her istek `<Satıcı ID> - SelfIntegration` biçiminde User-Agent ister, yoksa 403 döner. Uç başına 10 saniyede en çok 50 istek gider, aşılırsa 429 döner. Deneme ortamı ayrı hesap bilgileri ve IP izni ister.
- **Gerçek anahtarların yeri.** Kullanıcının bugün Trendyol hesabı yok; bağlantı yerel sahte Trendyol'la denenir.
  - **Nereden alınır:** Hesap açılınca üç bilgi Trendyol satıcı panelinde **Hesap Bilgilerim › Entegrasyon Bilgileri** sayfasındadır: satıcı numarası (Satıcı ID), API anahtarı, API gizli anahtarı. Bu sayfayı yalnız hesabın ana kullanıcısı görür.
  - **Kayıt:** Kayda (`cekirdek/kayitlar/disaridan-gizli-bilgiler.ts`) üç ad eklenir: `TRENDYOL_SATICI_NUMARASI`, `TRENDYOL_API_ANAHTARI`, `TRENDYOL_API_GIZLI_ANAHTARI`.
  - **Bilgisayarda:** Değerler `.env`'de sitenin satırıyla durur, ör. Örnek Mağaza için `TRENDYOL_API_ANAHTARI_ORNEK_MAGAZA=...`. `.env` kayda girmez.
  - **Sunucuda:** Her bilgi için bir kez `pnpm sunucu-disaridan-gizli <site klasörü> <deneme|canli> <AD>` çalıştırılır. Değer sitenin gizli bilgi klasörüne 0400 dosya olarak gider, ekranda ve günlükte görünmez.
  - **Ortam ayarı:** `trendyolOrtami` sitenin ayarıdır. `deneme` Trendyol'un deneme ortamıdır: ayrı hesap bilgileri ister ve sunucunun IP adresi Trendyol çağrı merkezinden izin listesine eklenir. `canli` gerçek ortamdır.
  - **Son adım:** Eklenti sitenin `eklentiler` ayarında açılır.
  - **Ne yazılmaz:** Anahtar koda, ayar dosyasına, karta ve sohbete yazılmaz.
- **Gerçek hesaba geçiş.** Gerçek hesaba geçmek için anahtarları gizli dosyaya koymak ve eklentiyi açmak yeter. Ortamın adresi (deneme ya da gerçek) koda gömülmez. Sahte sunucuya yalnız deneme ortamında yönlenilebilir (kartla ödemenin kuralı).
- **İstemci.** Trendyol'a özgü her şey tek dosyada durur: `cekirdek/eklentiler/trendyol-baglantisi/trendyol.ts`, eklenti kuralı.
  - Her istek `disServiseIstek` ile gider ve zorunlu zaman aşımı taşır.
  - Hızlı istek sınırına uyulur.
  - Yanıt şemayla doğrulanır. Beklenmeyen yanıt işlemi yarım bırakmaz, hata olarak döner (iş kuralları).
- **Sahte Trendyol.** `testler/sahte-trendyol.ts`, kimlik doğrulamayı belgelerdeki gibi denetler. Belgelerdeki kalıplarla şunları yapabilir:
  - Kategori ve özellik verir.
  - Toplu ürün isteğini kabul edip sonradan onaylar ya da nedenli reddeder.
  - Stok ve fiyat günceller.
  - Sipariş paketi üretir.
  - İstenince yavaşlar, kapanır, istek sınırı yanıtı ve bozuk yanıt verir.
- **Mağaza durmasın.** Trendyol yavaşlarsa ya da kapanırsa vitrin, sepet, ödeme ve panel etkilenmez. Trendyol'a giden her iş kuyrukta yürür, sınırlı sayıda ve artan aralıkla yeniden denenir, `isKimligi` ile tekrarı önler. Hakkı biten iş hatalı işler listesine düşer (kart 0059).
- **Karar kaydı.** Belgelerden çıkan kurallar ve sahte sunucunun sınırı bir karar kaydına yazılır: neyin belgeye göre denendiği, neyin gerçek hesap gelince ölçüleceği.

## Sınırlar

- Ürün gönderme, eşleştirme, stok, fiyat ve sipariş işleri kendi kartlarındadır (0386–0390). Bu kart istemciyi, sahte sunucuyu ve eklentinin iskeletini kurar.
- Gerçek Trendyol hesabı açılmaz, gerçek uca istek gönderilmez.
- Öteki pazaryerleri ayrı eklentidir (`hepsiburada`, `n11`).

## Bitti sayılır

- Tarif onaylandı. Plan `planlar/trendyol-baglantisi.md`'de, her uç belgedeki kaynağıyla.
- Sahte sunucuyla istemcinin her ucu, kimlik doğrulaması, istek sınırı, zaman aşımı, kapalı sunucu ve bozuk yanıt test edildi. Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Anahtar yokken ve eklenti kapalıyken hiçbir istek gitmiyor (test). Anahtar günlükte ve hata izleme olayında görünmüyor (test).
- Sahte Trendyol kapalıyken ve yavaşken vitrin ve panel açılıyor, iş kuyrukta bekliyor (test).
- Gerçek hesap gelince ölçülecekler listesi kartta ve karar kaydında yazılı.

## Sonuç (2026-12-01)

- **Tarif ve plan.** Kullanıcı onayladı.
  - Tarif: `eklentiler/trendyol-baglantisi.md`, on iki başlıkla.
  - Plan: `planlar/trendyol-baglantisi.md`. Kullanılacak 19 uç belgedeki sayfasıyla yazılı. Belgede olmayan ya da çelişen 11 nokta ayrıca listelendi.
- **Kurulanlar** (`cekirdek/eklentiler/trendyol-baglantisi/`):
  - `trendyol.ts`: adresler, Basic ve User-Agent, uç başına istek sınırı, 15 saniyelik zaman aşımı, kesinti, şemayla okuma, yedi uç (kategori ağacı, özellikler, markalar, ürün oluşturma, toplu istek sonucu, stok ve fiyat, sipariş paketleri).
  - `durum.ts`: hazırlık ve bağlantı durumu.
  - `servis.ts`: istemci, yoklama, durum yazımı.
  - `isler.ts`: `trendyolIsiTanimla` ve 15 dakikalık yoklama.
  - `model.ts`: tek satırlık bağlantı durumu, değişiklik 0079.
  - `testler/sahte-trendyol.ts`: Trendyol'u taklit eden yerel sunucu.
- **Çekirdekte değişenler:**
  - Eklenti kaydı, Trendyol ayarları ve hata türleri (`cekirdek/kayitlar/eklentiler.ts`).
  - Üç gizli bilgi adı.
  - `trendyolOrtami` ayarı.
  - `disServiseIstek` PUT ve DELETE de gönderiyor.
  - Kuyruğa `KaliciIsHatasi`: yeniden denemenin düzeltemeyeceği hata.
  - Sürüm 0.86.0, sürüm notu. Örnek Mağaza'nın kimliği değişmedi: yayını kart 0391'dedir.
- **Plana kurulumda eklenenler** (karar 0229):
  - **Kesinti:** Trendyol'a ulaşılamayınca sonraki istekler 60 saniye ağa çıkmaz. Kuyruk işleri sırayla çalıştığı için, yoksa öteki işler gecikirdi.
  - **`durum.ts` ayrımı:** Vitrin, panel ve uçlar Trendyol'a istek gönderen dosyalara ulaşamaz, durumu `durum.ts`'ten okur (test).
- **Bitti sayılır, tek tek:**
  - **Tarif ve plan:** tarif onaylandı, plan uçların kaynaklarıyla yazılı. Tamam.
  - **İstemci:** her uç, kimlik doğrulama, User-Agent, istek sınırı, zaman aşımı, kapalı sunucu, 500, bozuk ve şemaya uymayan yanıt sahte Trendyol'la test edildi (`trendyol.test.ts`). Tamam.
  - **Bozma denemesi:** 20 denetim bilerek bozuldu, hepsi kırmızıya düştü. İlk denemede deneme adresinin "yalnız http" kuralı yakalanmadı; test https yerel adresle güçlendirildi.
  - **İstek gitmemesi:** eklenti kapalıyken ve satıcı bilgisi eksikken hiç istek gitmiyor, hem serviste hem işte (test). Tamam.
  - **Sızma:** anahtar, gizli anahtar ve Basic başlığı hata iletisinde, günlükte ve hata izleme olayında yok (test, `gizliGeciyor`). Tamam.
  - **Mağaza durmasın:** Trendyol kapalıyken iş kuyrukta 9 denemeyle bekliyor. Trendyol yavaşken öteki işler her Trendyol işinin zaman aşımını beklemiyor (test).
  - **Vitrin ve panel:** "vitrin ve panel açılıyor" maddesi gerçek süreçle değil yapıyla ölçüldü: hiçbir sayfa, uç ve bileşen Trendyol'a istek gönderen dosyaya ulaşamıyor (test). Nedeni karar 0229'da: bugün sayfaların Trendyol'a yolu yok, gerçek süreçle ölçüm boş olurdu.
  - **Ölçülecekler:** gerçek hesap gelince ölçülecek 13 madde (karar 0229'da da):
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
  - **Kullanıcı kararı (2026-12-01):** vitrin ve panelin yapıyla ölçülmesi yeterli sayıldı.
- **Bağımsız denetim.** Yüksek önemde bulgu yok: gizli bilgi sızmıyor, deneme adresi gerçek ortama yönlenemiyor. Orta önemdeki bulgular ve yapılanlar:
  - **Hata izleme testi yoktu:** eklendi.
  - **Reddedilen istek 3 saat deneniyordu:** artık kalıcı hata; kuyruğa `KaliciIsHatasi` eklendi, testi var. Stok kartında (0388) 15 dakika kuralının reddi ayrıca ele alınacak, karta yazıldı.
  - **Kapalı eklentide kuyruktaki iş kayboluyor:** 0386–0390'a "her işin zamanlı taraması" maddesi yazıldı.
  - **"Mağaza durmasın" testi:** gerçek süreç yerine yapı testi, karar kaydına yazıldı.
  - **Düzeltilen küçük bulgular:** sırada beklerken başlayan kesinti istekten önce yeniden soruluyor; gövdenin yazılamaması artık "ulaşılamadı" sayılmıyor. Başarının son hatayı silmemesi tablonun açıklamasına yazıldı.
- **Son kontroller** (çalışma kopyasında): biçim, denetim, denetimin kendi testi, tür kontrolü (eklenti dosyaları geçici ayarla, kart 0056), site doğrulaması geçti. Birim testleri 5388/5388.
  - **Tarayıcı testleri:** tam takımda 391 geçti, 11 düştü:
    - Ekran ölçümünün 8 testi: çalışma kopyasının görsel klasörü boş, görseller 404 veriyor. Ortamdan gelir, ana dalda da aynı.
    - Ekip testi: ortak yerel veritabanında binlerce test yöneticisi birikmiş, sayfa yavaş açılıyor. Ortamdan gelir.
    - Katalog ve kayıt sayfaları: tek başına yeniden çalıştırınca 96/96 geçti, düşüş yüktendi.
    - Sona kalan dört aşama (tema, vitrin ayarı, çerez bandı, demo içe aktarma) 10/10 geçti.
    - Bu kart ekran değiştirmedi.

## Durum

bitti
