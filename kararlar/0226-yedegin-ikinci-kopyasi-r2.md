# 0226 · Yedeğin ikinci kopyası Cloudflare R2'de, asıl depodan kopyalanır

## Tarih

2026-11-30

## Karar

Kart 0380'de karar 0224'ün istediği ikinci kopya kuruldu.

- **Depo (kullanıcı kararı, karar 0224):** Cloudflare R2, AB yetki alanında (`eu`) açılmış `altyapi-yedek-ikinci` kovası. Kovayı, kurallarını ve anahtarı kullanıcı açar. Yetki alanı kova açılınca sabitlenir, sonradan değişmez.
- **Kilit ve silme kovanın kurallarıdır:** R2 S3'ün nesne kilidi başlıklarını desteklemez (`x-amz-object-lock-*` "uygulanmadı", Cloudflare'in S3 uyumluluk belgesi, 2026-11-30). Kilidi kovanın kuralı (bucket lock) koyar: bütün kova, 30 gün, her nesne yüklendiği andan. Silmeyi yaşam döngüsü kuralı yapar: 31 gün. Kilit kuralı yaşam döngüsü kuralından önce gelir. Kod kilit başlığı göndermez, silmez.
  - Süre asıl deponun saklama süresiyle (30 gün, `sunucu/yedek/ayar.json`) aynıdır. Asıl depo dosya kopyalarını en geç 23. günde yeniler (yenileme payı 7 gün): yenisi ikinci kopyaya da gider, diskteki her dosyanın R2'de de kilitli bir kopyası hep vardır.
- **Kopyalama asıl depodan:** Gece işi her sitenin asıl yedeği ve dosya yedeğinden sonra sitenin asıl depodaki klasörünü olduğu gibi ikinci kovaya kopyalar (`rclone copy`, yalnız orada olmayanlar), sonra `rclone check --one-way` ile asıldaki her dosyanın ikinci kovada aynı boyut ve özetle durduğunu ölçer. Sonuç yedek kaydına `ikinci` türüyle, dosya sayısı ve toplam boyutla yazılır. Asıl yedek başarısız olsa da çalışır: depodaki son hâl ikinci kovaya da gitsin. Elle: `gece.sh --ikinci <ortam> <kod adı>`.
- **Şifreleme değişmez:** Giden dosyalar asıl depodakilerin aynısıdır, sitenin kendi age anahtarıyla şifrelidir; açma anahtarı yalnız altyapı sahibinin bilgisayarındadır (karar 0037).
- **Anahtar:** R2'nin hesap kimliği, erişim ve gizli anahtarı bilgisayarda `.env`'dedir (`IKINCI_DEPO_*`). Anahtar yalnız bu kovada nesne okuma ve yazma iznidir. Sunucuda asıl deponun rclone ayarının `[ikinci]` bölümündedir (0400, kök); `pnpm yedek-kur` kurar. Bağlantı AB yetki alanının ucudur (`<hesap>.eu.r2.cloudflarestorage.com`), `no_check_bucket`: kod kova açmaz.
- **Denetim:** Sunucu denetimi her sitenin son ikinci kopyasının başarılı ve 26 saatten yeni olduğunu ve kovanın yalnız AB ucundan görünüp genel uçtan görünmediğini ölçer (R2'de AB kovası genel uçtan bulunamaz; ölçüm kovanın gerçekten AB yetki alanında açıldığını gösterir). R2'nin anahtarları da kayıtlarda aranır. Açılış kontrolü sitenin son ikinci kopyasını gece yedeğinin sınırıyla ister.
- **Okuma yeri:** Geri yükleme ve prova `--ikinci` ile ikinci kovadan okur; okuma yeri ortak parçada tek değişkendir (`$OKU`, `DEPO_KAYNAGI`). Yazan işler (gece yedeği, geri yüklemeden önceki yedek) her zaman asıl depoya yazar. İkinci kovanın provası kayda `prova-ikinci` türüyle yazılır; asıl deponun prova kaydı ondan dolmaz.

## Neden

- Hetzner hesabını kaybetmek site ile yedekleri birlikte götürür (karar 0224). İkinci firma bu riski kapatır.
- Asıl depodan kopyalamak gece işinin yükleme adımlarına dokunmaz; asıl depoya giden her dosya (veritabanı ve dosya kopyaları) tek adımda ikinci kovaya da gider ve ölçüm asıl depoyla karşılaştırır. Yükleme anında iki depoya birden yazmak iki ayrı kod yolu olurdu.
- Kovanın kuralı kilidi koddan bağımsız kılar: sunucu ele geçirilse de, anahtar okuma-yazma iznine sahip olsa da kopya 30 gün silinemez.
- AB ucundan görünme ölçümü, Hetzner için "yalnız kendi veri merkezinden görünür" ölçümünün karşılığıdır (karar 0037).

## Düşünülen diğer yollar

- **Yükleme anında iki depoya yazmak:** Gece işinin iki yükleme yolu (veritabanı, dosyalar) ikişer kez yazılırdı; ölçüm de ikişer kez. Seçilmedi.
- **İkinci kovada kodla temizlik:** Asıl deponun temizlik kurallarının (en yeni yedek, diskteki dosyanın en yeni kopyası) aynısı yazılırdı. Kova kuralı aynı sonucu kodsuz verir; yalnız gece işi 30 günden uzun başarısız kalırsa en yeni kopya da silinir, o durumu sunucu denetimi 26 saatte kırmızı gösterir.
- **Kovanın kuralını API ile kurmak:** Cloudflare anahtarı yalnız alan adı kayıtlarına izinlidir (karar 0032). Kurallar panelde bir kez kurulur; kilidin çalıştığı silme denemesiyle ölçülür.

## Sonuçları

- Gece işi her sitenin depodaki klasörünü listeler ve eksikleri Hetzner'den indirip R2'ye yükler: Hetzner'in çıkış trafiği (1 TB dahil, karar 0037) ve R2'nin ücretsiz katmanı bugünkü boyutta yeter (karar 0224). Boyut büyüdükçe R2 ücretlenir; bunu bugün hiçbir şey ölçmez.
- Kovanın kuralları kodda değil panelde durur: biri kuralı kaldırırsa kod bunu görmez. Kilidin varlığı yalnız elle silme denemesiyle ölçülür (kart 0380'de bir kez).
- Asıl depo bir gün yoksa geri yüklemenin "önce o anki durumun yedeği" adımı asıl depoya yazamaz; `--son-yedeksiz` gerekir.
- `rclone check` ikinci kovada fazlası olan dosyayı hata saymaz (yaşam döngüsü siler).

## Gerçek depoda ölçülenler (2026-11-30)

- Kullanıcı kovayı AB yetki alanında, 30 günlük kilit ve 31 günde silme kuralıyla açtı; anahtar yalnız bu kovaya okuma-yazma.
- `pnpm yedek-kur` ikinci deponun ayarını ve yeni gece betiğini kurdu. İlk kopya: Örnek Mağaza 965 dosya (91,8 MB), Toprak Atölye 308 dosya (38,1 MB); ikisinde de `check --one-way` tuttu.
- Kendi anahtarımızla R2'deki bir gece yedeğini silme denemesi `409 ObjectLockedByBucketPolicy` ile reddedildi, dosya yerinde kaldı.
- Kova AB ucundan görünüyor, genel uçtan görünmüyor; sunucunun yedek denetimi yeşil.
- `pnpm yedek-prova siteler/toprak-atolye deneme --yeni --ikinci`: taze yedek asıl depoya ve R2'ye gitti, yedek ve dosya kopyaları R2'den okunarak açıldı; 85 tablo, 1833 satır canlıyla aynı, 305 dosyanın kopyası kayıtla tutuyor.
- Canlı veritabanını R2'deki yedekle değiştiren tam geri yükleme yapılmadı (prova geçici veritabanına açar).
