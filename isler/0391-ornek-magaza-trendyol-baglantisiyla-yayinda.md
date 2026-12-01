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

## Durum

yapılacak
