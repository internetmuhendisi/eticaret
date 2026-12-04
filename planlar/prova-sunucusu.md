# Prova sunucusu (kart 0411)

Yedeklerin açılabildiğini site site, düzenli olarak ölçen ayrı sunucu. Açma anahtarları ana sunucuya hiç gitmez (karar 0037, 0241).

## Sunucu

- **Tür ve yer:** cx23 (2 çekirdek, 4 GB), Nürnberg (nbg1), aylık 6,49 € (kullanıcı onayı, 2026-12-04). Ana sunucudan ayrı veri merkezinde.
- **Duvar:** Dışarıdan yalnız 22 (ssh). Giriş yalnız anahtarla, kök girişi kapalı; ana sunucununkiyle aynı kurulum (`ilkAcilisAyari`).
- **Erişim:** Ana sunucunun ssh anahtarı prova sunucusunda yok, prova sunucusununki ana sunucuda yok. Prova sunucusu ana sunucuya bağlanmaz.
- **Kurulum:** `pnpm prova-sunucusu-kur` (`--onayli` açar; fiyat onaysız söylenir). Sunucu açma ana sunucununkiyle ortaktır (`komutlar/sunucu-acma.mts`), tanım `provaSunucusuTanimi`, kayıt `sunucu/prova-sunucusu.json`.

## Depo

- Prova ikinci kopyadan (Cloudflare R2, `altyapi-yedek-ikinci`, AB yetki alanı; karar 0226) okur. Anahtar R2'nin kova başına yalnız okuyan anahtarıdır: yazamaz, silemez (ölçülecek).
- Hetzner'de ayrı projeyle yalnız okuyan anahtar yolu denendi, olmadı (kullanıcı, 2026-12-04). Asıl deponun provası elle kalır (`pnpm yedek-prova`).
- İkinci kopya her gece asıl depodan kopyalanır ve `check --one-way` ile ölçülür (karar 0226): yedek, özeti ve dosya kopyaları oradadır.

## Prova

- **Sıra ve sıklık:** Her gece 05.00 UTC'de bütün siteler sırayla, aynı anda tek prova (`sunucu/prova/prova.sh`, `flock`). Bir sitenin provası düşse de ötekiler sürer; çalışmanın sonucu `son-calisma` dosyasındadır.
- **Karşılaştırma:** Yedek ağsız, sınırlı bir PostgreSQL kutusunda açılır. Yedeğin alındığı anın özetiyle karşılaştırılır (karar 0240). Dosyaların depodaki kopyaları açılır ve kayıtla karşılaştırılır (karar 0207).
- **Canlının diski:** Prova sunucusu canlının diskini görmez. Diskteki eksik dosyayı sitenin gece temizliği bildirir (karar 0207, 0247).
- **Ortak betik:** Prova betiğinin gövdesi ana sunucudakiyle aynıdır (`provaGovdesi`), canlısız çalışır; yedek ikinci kopyadan okunur (`provaSiteBetigi`).

## Sonuç

- **Gönderim:** Prova sunucusu sonucu sahip panelinin yeni ucuna gönderir (`POST /kapi/herkese-acik/prova-sonucu`). Uç yalnız prova anahtarını kabul eder: sahip panelinin ana anahtarından türer (HMAC), ana sunucuda türetilip prova sunucusuna götürülür.
- **Saklama:** Sonuç sahip panelinin `prova_sonuclari` tablosuna yazılır.
- **Bekçi:** Bekçinin prova kontrolü iki kaynağı birlikte okur: ana sunucunun yedek kaydı (elle prova) ve bu tablo. Her kaynağın son provası ayrı okunur; başka kaynağın sonraki başarısı bir kaynağın kırmızısını örtmez.

## Anahtarlar

- **Yer:** Sitelerin açma anahtarları prova sunucusunda kökün okuyabildiği klasörde (0400) durur.
- **Gönderim:** `pnpm prova-sunucusu-kur --anahtarlar` anahtarları bilgisayardan ssh'ın girdisiyle gönderir. Yeni site kurma komutunda ayrı adımdır (`prova-sunucusu`).

## Denetim

- **Sunucu denetimi:** Prova sunucusunu da ölçer: Almanya, silme koruması, duvar, kök girişi, güvenlik güncellemeleri, kapılar; zamanlayıcı, kurulu dosyaların projedekiyle aynılığı (sitelerin betikleri dahil), her sitenin anahtarı ve izinleri, son gecenin bütün provalarının başarısı. Ölçümleri yayını durdurmaz; denetim yarıda kalırsa da öyle.
- **Bekçi:** "Prova sunucusu sessiz" bekçinin prova kontrolüyle görünür (8 gün).

## Senden gerekenler

1. **Aylık ücret onayı:** `pnpm sunucu-kur` fiyatı Hetzner'den okuyup söyler.
2. **R2'de `altyapi-yedek-ikinci` için yalnız okuyan anahtar:** Cloudflare panelinden açılır, değerleri `.env`'e yazılır, sohbete yazılmaz.
