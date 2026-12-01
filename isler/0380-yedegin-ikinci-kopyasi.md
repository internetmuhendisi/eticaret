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

## Ölçülenler (2026-12-01)

- Gece yedeğiyle: 2026-12-01 00:00 UTC'deki zamanlanmış gece yedeği iki sitenin asıl yedeğinden sonra ikinci kopyayı da gönderdi. Yedek kaydında `"tur":"ikinci"`, `basarili`: Örnek Mağaza 966 dosya (92,5 MB, 00:00:22), Toprak Atölye 310 dosya (39,0 MB, 00:00:31). Sunucunun günlüğünde iki satır "ikinci kopya", hizmet başarıyla bitti. Bir önceki gecenin (2026-11-30) kaydında ikinci kopya yoktu, ilk kopyalar o gün elle (`--ikinci`) alınmıştı.
- Kilitli ve şifreli: karar 0226'nın "Gerçek depoda ölçülenler" bölümünde (2026-11-30). R2'deki gece yedeğini silme denemesi `409 ObjectLockedByBucketPolicy` ile reddedildi. Dosyalar asıl depodaki aynı `age` şifreli dosyalardır.
- İkinci depodan geri yükleme: `pnpm yedek-prova siteler/toprak-atolye deneme --yeni --ikinci` ile yedek ve dosya kopyaları R2'den okunup geçici veritabanına açıldı (85 tablo, 1833 satır canlıyla aynı). Canlı veritabanını değiştiren tam geri yükleme yapılmadı; kullanıcı kararıyla prova yeterli sayıldı (2026-11-30).
- Açılış kontrolü: ikinci kopyanın yokluğu, başarısızlığı ve 26 saatten eskiliği kırmızı (`komutlar/testler/acilis-kurallari.test.ts`), tam kayıt yeşil.

## Durum

yapılacak
