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

## Durum

yapılacak
