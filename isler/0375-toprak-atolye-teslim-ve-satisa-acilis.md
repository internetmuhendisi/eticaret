# 0375 · Toprak Atölye'nin teslimi ve satışa açılışı

## Amaç

Bölümün son işi: altyapının ilk gerçek mağazası Toprak Atölye (kart 0352) satışa açılır. Teslim ilk kez elle, tarifin adımlarıyla yapılır; eksik ve yanlış adımlar tarife yazılır, teslim komutu bu düzeltilmiş tarifle sonra yazılır (`planlar/komutlar.md`, "Elle yaparken").

Bölüm: Açılış (on yedinci bölüm). Bölümün öteki kartları bitmiş olmalı.

Toprak Atölye bir örnek mağazadır (kullanıcı kararı, 2026-11-30): satıcı bilgileri uydurma kalır, gerçek para geçen ödeme denenmez.

## Olmazsa olmazlar

- Başlamadan kullanıcıya sorulur: uydurma satıcı bilgileriyle arama motorlarına açılıp açılmayacağı; gerçek bir ziyaretçinin sipariş verebileceği ödeme yöntemi (havale ve kapıda ödeme) açık kalacak mı, kalırsa vitrinde bunun örnek mağaza olduğu yazacak mı; tarifin 5. ve 6. sorusunun (hukukçu onayı, aktarım belgeleri) örnek mağazada nasıl cevaplanacağı.
- Tarifin adımları sırayla: ön kontroller (`pnpm acilis-kontrolu`, kart 0374), deneme adresinde baştan sona sipariş (sepet, ödeme, sipariş e-postası gerçek gönderimle, panelde görünme, iptal, stoğun dönmesi), özet ve onay, mağaza sahibinin hesabı ve iki aşamalı girişi, alan adı (Toprak Atölye'nin kendi alan adı istenmiyorsa asıl adres alt adres kalır, karar 0202), satışa açma ve arama motorları (her biri ayrı onayla), canlı adreste sağlık, güvenlik ve ekran ölçümü, kimlikte teslim durumu, teslim e-postası (ayrı onayla).
- Gerçek hesap gereken her yerde (e-posta servisi, arama motoru araçları, ölçüm aracı, varsa ikinci yedek deposu) hesabı kullanıcı açar; Claude neyi nerede açacağını ve anahtarın nereye konacağını söyler.
- Mağaza sahibinin panele girişi tarayıcıyla, telefon ve bilgisayarda gezilir: yasal metinler ekranı, çerez bandı, ödeme pencereleri, onay geçmişi.
- Kurulumdan önce ve sonra sunucunun bellek ve işlemci kullanımı ölçülür; aynı anda yalnız bir ağır test ya da tarayıcı çalışır.
- Örnek Mağaza etkilenmez (ölçülür).
- `planlar/komutlar.md`'ye ilk teslimin adımları ve öğrenilenler yazılır.

## Sınırlar

- Teslim komutu yazılmaz.
- Gerçek ödeme, kartla ödemenin canlı ortamı ve toplu e-posta yok.

## Bitti sayılır

- Teslim tarifinin "Ne zaman bitmiş sayılır" listesinin her maddesi kartta (sahip panelinin maddeleri sahip paneli olmadığı için gerekçesiyle).
- `pnpm acilis-kontrolu` Toprak Atölye'de yeşil.
- Tarif güncel, tarihçeye giriş yazıldı.

## Sonuç (2026-12-01)

Adımlar ve öğrenilenler `planlar/komutlar.md`, "Teslim: ilk kez elle, Toprak Atölye". Teslim tarifinin "Ne zaman bitmiş sayılır" maddeleri:

- Ön kontrollerin hepsi geçti: `pnpm acilis-kontrolu siteler/toprak-atolye` 0.85.0'da yeşil, beyan satıcısız mağazada uygulanmaz (karar 0227).
- Mağaza sahibi panele kendi hesabıyla girdi ve iki aşamalı girişi kurdu: Deniz Arslan, doğrulama uygulamasıyla; panel bilgisayar ve telefonda gezildi.
- Site kendi alan adında şifreli açılıyor, deneme adresi yönleniyor: kendi alan adı istenmedi, asıl adres `seramik.eticaretmagazasi.com` (karar 0202); denetim şifreli açılmayı ve 308 yönlenmeyi ölçtü.
- Satışta ve arama motoruna açık: satışta; arama motorlarına bilerek kapalı (satıcısız mağaza, karar 0227; açılış kontrolü kapalılığı ölçer).
- Kimlikte "teslim edildi" ve tarih: kimlikte böyle bir alan yok; `teslimDurumu` yazıldı (sahip hesabı tamam, belgeler gerekmez), tarih bu kartta ve tarifte. Alan kart 0382.
- Sahip panelinde canlı ve teslim edilmiş: sahip paneli henüz yok, sunucu denetimi ve sağlık ucu canlılığı ölçer.
- Teslim e-postası gitti: kullanıcı onayıyla 2026-12-01'de mağaza sahibinin adresine, sitenin gönderen adresinden (Resend kabul etti, 250); panel adresi, giriş, örnek mağaza bilgisi, ilk günler.
- Tarihçeye giriş: `/is-bitti` yazar.

Elle bulunanlar: KVKK metninin şablonun yeni sürümüne geçirilmesi ve yönetici bildirimlerinin uydurma adrese gitmesi (alıcılar mağaza sahibine indirildi); açılış kontrolünün ölçmesi kart 0383.

## Durum

bitti
