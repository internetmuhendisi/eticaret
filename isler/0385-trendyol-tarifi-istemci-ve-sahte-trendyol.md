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

## Durum

yapılacak
