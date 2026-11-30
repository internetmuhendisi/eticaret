# 0380 · Yedeğin ikinci kopyası (Cloudflare R2)

## Amaç

Yedekler bugün yalnız Hetzner'de (Nürnberg) durur. Hetzner hesabını kaybetmek site ile yedekleri birlikte götürür (karar 0037). Kullanıcı kararıyla (karar 0224) yedeklerin şifreli ikinci kopyası Cloudflare R2'de tutulur.

Bölüm: Açılış (on yedinci bölüm). Toprak Atölye'nin satışa açılışından (0375) önce: açılış kontrolü (kart 0374) ikinci kopyayı ister.

## Olmazsa olmazlar

- **Hesap ve kova:** Hesabı kullanıcı açar (Cloudflare hesabı var, ücretsiz katman). Claude neyi nerede açacağını söyler.
  - Kova R2'nin AB yetki alanıyla açılır (veri AB'de, karar 0009).
  - Nesne kilidi (bucket lock) açılır, saklama süresi asıl depoyla aynıdır.
- **Anahtar:** Bilgisayarda `.env`'de, sunucuda gizli bilgi klasöründe durur. Karar 0037'nin rclone ayarı yolu izlenir.
- **Gece işi:** Asıl yedekten sonra aynı şifreli dosyaları ikinci depoya da gönderir. Sonuç yedek kaydına ayrı türle yazılır.
- **Denetim:** Sunucu denetimi ikinci kopyanın tazeliğini ölçer. Açılış kontrolündeki sabit `ikinciKopya: false` (`komutlar/acilis-kontrolu.mts`) bu ölçümle değişir.
- **Geri yükleme:** İkinci depodan da yapılabilir ve bir kez denenir.

## Sınırlar

- Asıl depo değişmez.

## Bitti sayılır

- İkinci kopya gece yedeğiyle birlikte gidiyor, kilitli ve şifreli (ölçüldü).
- İkinci depodan geri yükleme bir kez denendi.
- Açılış kontrolünün yedek maddesi ikinci kopya varken yeşil, yokken kırmızı (testte).

## Durum

yapılacak
