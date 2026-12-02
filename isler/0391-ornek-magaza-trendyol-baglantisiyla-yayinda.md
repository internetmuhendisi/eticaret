# 0391 · Örnek Mağaza Trendyol bağlantısıyla yayında

## Amaç

Bölümün sonunda Örnek Mağaza yeni çekirdek sürümüne geçer ve Trendyol eklentisi kurulu olarak yayına çıkar. Gerçek Trendyol hesabı olmadığı için bağlantı ya kapalı kalır ya da deneme ortamında sahte Trendyol'a bağlanır. Hangisi olacağı kullanıcıya sorulur.

Bölüm: Dış dünyaya bağlanmak. Bölümün son işi. Önce bu bölümün öteki kartları bitmiş olmalı.

## Olmazsa olmazlar

- **Yayından önce kullanıcıya sorulanlar:**
  - Örnek Mağaza'da eklenti açılacak mı?
  - Açılacaksa sunucuda sahte Trendyol mu çalışacak, eklenti anahtarsız "bağlı değil" hâlinde mi kalacak?
  - Bu bölümde önerilen site ayarlarının Örnek Mağaza değerleri neler olacak?
- **Demo site.** Örnek Mağaza demo sitedir: gerçek ödeme almaz, gerçek Trendyol'a istek göndermez (karar 0007).
- **Sürüm ve hat.** Kimlik yeni çekirdek sürümüne çıkar, sürüm notu yazılır, sitenin testleri çalışır. Yeşil hattan geçmiş kayıtla yayınlanır. Veritabanı değişiklikleri yayın komutuyla uygulanır.
- **Yayından sonra:**
  - Sağlık kontrolü ve sunucu denetimi.
  - Deneme adresinde tarayıcıyla, telefon ve bilgisayarda gezinti: bağlantı durumu, eşleştirme ekranı, ürün listesinde Trendyol durumu, sipariş süzgeci, hatalı işler.
  - Eklenti açıksa ayrıca sahte Trendyol'la şunlar denenir: ürün gönderme, sitede satış sonrası stoğun gitmesi, Trendyol siparişinin panele düşmesi.
- **Gerçek hesaba geçiş.** Kullanıcı Trendyol hesabını açınca yapılacak adımlar `planlar/trendyol-baglantisi.md`'de yazılı olur:
  - anahtarların nereden alınıp hangi gizli dosyaya konacağı (kart 0385'te yazılı);
  - deneme ortamı için Trendyol'un istediği izinler: ayrı hesap bilgileri ve sunucunun IP adresinin Trendyol çağrı merkezinden izin listesine eklenmesi (karar 0228); gerçek ortamda IP izni gerekmez;
  - gerçek hesapla ölçülecekler listesi (0385).
- **Paylaşılan sunucu.** Sunucunun belleği ve işlemcisi başka projelerle paylaşılıyor. Aynı anda yalnız bir ağır test ya da tarayıcı çalışır, sistem yükünü bekleyen döngü kurulmaz.

## Sınırlar

- Gerçek Trendyol hesabı bağlanmaz.
- Gerçek mağazalara (Toprak Atölye) dokunulmaz, eklenti onlarda açılmaz.

## Bitti sayılır

- Deneme adresinde gezintinin her adımı çalışıyor (karta yazılı).
- Sağlık ve sunucu denetimi yeşil.
- Gerçek hesaba geçiş adımları planda yazılı.

## Sonuç (2026-12-02)

- **Kullanıcı kararları:** eklenti Örnek Mağaza'da açık; sunucuya anahtar konmaz, ekran "bağlı değil" der, Trendyol'a istek gitmez (sahte Trendyol sunucuda çalışmaz). Site ayarları karar 0228'in değerleri (gösterilmeyecek son ürün 1, fiyat farkı %0, yeni ürünler kendiliğinden gönderilmez, varsayılan marka boş): varsayılan değerler oldukları için ayar dosyasına yazılmadı.
- **Sürüm:** kimlik 0.82.0'dan 0.86.0'a; 0.86.0'ın sürüm notuna kart 0392 ve bu kararlar eklendi (sürüm henüz hiçbir sitede yayınlanmamıştı). Site doğrulaması, sürüm notu ve ön kapı testleri (220) ve sitenin testleri (57) geçti.
- **Hat:** 71ac5bcd'nin hattı 46816216289 yeşil. Sahte Trendyol'la ürün gönderme ve Trendyol siparişinin panele düşmesi bu hatta gerçek tarayıcıda denendi (`trendyol-urunleri.test.ts`, `trendyol-siparisleri.test.ts`); satıştan sonra stoğun gitmesi birim testinde (`stok-fiyat.test.ts`), tarayıcıda değil. Canlıda sahte Trendyol olmadığı için bu üçü canlıda denenmedi (kullanıcı kararı).
- **Yayın:** `pnpm yayinla siteler/ornek-magaza deneme`: yayın 19, sürüm 0.86.0, veritabanı değişiklikleri (0079–0086) yayın komutuyla uygulandı, kutu sağlıklı, trafik yeni yayında. Ardından `pnpm sunucu-denetle` (tam, dışarıdan kapı taraması dahil) yeşil.
- **Gezinti** (`sunucu/olusan/gezinti-0391.mts`, kayda girmez; geçici tam yetkili yönetici açılıp sonunda kapatıldı; telefon 390 ve bilgisayar 1280): Trendyol Durum sekmesi "Trendyol hesabı bağlı değil", Kategori eşleştirme, Ürünler listesinde Trendyol süzgeci ve satırların Trendyol durumu ("Gönderilmedi"), Siparişler Kaynak süzgeci Trendyol'la süzülü, Hatalı işler; her sayfa 200, beklenen öğe görünür, yana kayma ve kod hatası yok. İlk çalışmada telefonda ürünler adımı kaldı: ölçüm telefonda gizli olan tablo başlığına bakıyordu (satırlar kart olarak çiziliyor, Trendyol durumu görüntüde görünüyor); ölçüm süzgeç düğmesine çevrildi, ikinci çalışma 14/14 yeşil.
- **Gerçek hesaba geçiş:** `planlar/trendyol-baglantisi.md` "Gerçek hesaba geçiş": anahtarların yeri ve kurulumu, deneme ortamının IP izni, ortam ayarı, eklentinin açılması, gerçek hesapla ölçülecekler (kart kart).
- **Dokunulmayanlar:** Toprak Atölye ve Tema Galerisi değişmedi (denetimde Toprak Atölye 0.85.0'da sağlıklı).

## Durum

yapılacak
