# 0411 · Prova sunucusu: düzenli geri yükleme provası

## Amaç

Yedeklerin açılabildiğini ve doğru olduğunu düzenli olarak, site site ölçmek. Açma anahtarları ana sunucuya konmaz: sunucu ele geçirilse bile eski yedekler okunamamalı (karar 0037). Bu yüzden provayı anahtarları tutan ayrı, küçük bir sunucu yapar (karar 0241, kullanıcı kararı).

Kart 0400'den ayrıldı (2026-12-03). Bekçiler bugün yalnız son başarılı provanın 8 günden yeni olup olmadığını ölçüyor. Bu kart provayı kendisi çalıştırır ve sonucunu bekçilere bağlar.

Bölüm: Tek yerden yönetim.

## Olmazsa olmazlar

- **Prova sunucusu.** Almanya'da, ayrı bir Hetzner sunucusu (karar 0009). Silme koruması açık, dıştaki duvar yalnız gereken kapıları açar; dışarıdan gelen istek kabul etmez. Ana sunucuya ve sitelere erişimi yoktur. Depoyu yalnız okur: anahtarı yazma ve silme yetkisi taşımaz.
- **Anahtarlar.** Sitelerin açma anahtarları yalnız prova sunucusunda ve altyapı sahibinin bilgisayarında durur. Yeni site kurulunca anahtar prova sunucusuna da gider (yeni site kurma komutunun adımı).
- **Prova.** Site site, sırayla, aynı anda tek prova. Her prova yedeği alındığı anın özetiyle karşılaştırır (karar 0240). Dosya kopyaları da ölçülür (karar 0207). Süre ve kaynak kullanımı sınırlıdır.
- **Sonuç.** Her provanın sonucu ana sunucunun kaydına (prova türüyle) ya da bekçilerin okuduğu yere ulaşır. Bekçinin prova kontrolü gerçek provanın sonucunu okur, kırmızı prova uyarı açar.
- **Kendi denetimi.** Sunucu denetimi prova sunucusunu da ölçer: ayakta mı, duvar, son prova ne zaman.
- **Maliyet.** Sunucu açılmadan önce kullanıcı onaylar (aylık ücret).

## Sınırlar

- Ana sunucudaki yedek alma ve geri yükleme akışı değişmez.
- Bekçilerin kendisi kart 0400'dedir.

## Bitti sayılır

- Prova sunucusu kurulu, sunucu denetiminde ölçülüyor.
- Provalar sırayla çalışıyor, iki sitede yeşil. Bilerek bozulan bir yedekte prova kırmızı ve bekçi uyarı açıyor (bir kez ölçüldü).
- Provanın ana sunucuya ve depoya yükü ölçüldü.
- Kural tablosunun ilgili satırları güncellendi.

## Notlar

- **Kullanıcı kararları (2026-12-04):** cx23, aylık 6,49 € onaylandı. Hetzner'de ayrı projeyle yalnız okuyan anahtar olmadı; prova R2'deki ikinci kopyadan, yalnız okuyan anahtarla okur (karar 0248).
- **Yapılan (sunucusuz kısım):** sahip panelinin sonuç ucu ve tablosu, bekçinin iki kaynağı okuması, prova betiğinin canlısız hâli (gerçek döküm ve geçici kutuyla yerelde denendi), sonuç paketi, kurulum ve anahtar komutu (`pnpm prova-sunucusu-kur`), ortak sunucu açma (`sunucu-acma.mts`), denetimde prova sunucusu, yeni site tarifinde adım.
- **Kalan (anahtar `.env`'e yazılınca):** R2 anahtarının yazamadığını ve silemediğini ölçmek, sunucuyu açmak, ilk prova (iki sitede ve sahip panelinde yeşil), bilerek bozulan bir yedekte provanın kırmızı olması ve bekçinin uyarı açması, provanın R2'ye ve sahip paneline yükü, sahip panelinin yayını (yeni uç ve tablo).
- **2026-12-06:** dal ana dalın üstüne taşındı; sahip panelinin değişikliği kart 0425'in 0003'üyle çakıştığı için 0004 oldu (içerik ve not aynı). R2 anahtarı ölçüldü: liste 200, yeni nesne yazma 403 AccessDenied, silme 403 AccessDenied (imzalı doğrudan HTTP; rclone silmeden önce nesneye baktığı için silmeyi denemiyordu). Sunucu açılamadı: Hetzner `resource_limit_exceeded` (paylaşımlı çekirdek sınırı; hesapta yalnız cx33, 4 çekirdek). Duvar `altyapi-prova-duvar` açıldı, sunucu ve IP yok. Fiyat IPv4'le aylık 7,09 € (6,49 + 0,60). Kalan: kullanıcı Hetzner'den sınır artışı isteyince `pnpm prova-sunucusu-kur --onayli`. Kullanıcı IPv4 dahil aylık 7,09 €'yu onayladı (2026-12-06); sınır artışını kendisi isteyecek, gelince söyleyecek.
- **2026-12-06, sınırlar artınca:** sunucu açıldı (`altyapi-prova-1`, cx23, nbg1, silme koruması açık); betikler (3 site) ve anahtarlar kuruldu. İlk prova (`--simdi`): üç site (ornek-magaza, toprak-atolye, altyapi--sahip) başarılı, gönderim 404 (sonuç ucu yayında değil), süre 1,5 dk (görüntü indirme dahil); bellek 0,5/3,8 GB, disk %8. Sunucu denetimi: prova sunucusunun 24 ölçümünden yalnız "sonuçları gönderildi" kırmızı (beklenen). Çalışma kopyasının `.env`'i 4 Aralık'tan kalma eski kopyaydı (R2 anahtarları yoktu), ana `.env`'e bağ yapıldı. Kalan: 0411'in yayını (sonuç ucu), bilerek bozulan yedekte kırmızı ve bekçi uyarısı, yük ölçümü.
- **2026-12-06, 0.96.0 yayını ve ölçümler:** dal ana dala alındı (afa1d868), hat 47694180168 yeşil; sahip paneli yayın 12 (0.96.0), sonuç ucu ve `prova_sonuclari` tablosu canlıda. Normal prova (`prova.sh`, ölçümle): üç site başarılı, gönderim 200; süre 58 sn, R2'den 90 MB indirildi, panele 1,7 MB gitti, prova sunucusunda işlemci en çok %65, boş bellek en az 1,4 GB, `prova.sh`'in en büyük belleği 33 MB. Ana sunucunun yükü önce 0,34/0,17/0,11, sonra 0,12/0,14/0,10; kullanılan bellek 1807'den 1848 MB'a (prova ana sunucuya yalnız üç sonuç isteği gönderir). Depoya yük: yalnız okuma, gecede bir kez her sitenin en yeni yedeği.
- **Bilerek bozulan yedek (bir kez ölçüldü):** kurulu betiklere dokunmadan, Örnek Mağaza'nın prova betiğinin geçici kopyasında R2'den indirilen yedeğin son 4 KB'ı kesildi (21.26 UTC). `age` "failed to decrypt and authenticate payload chunk" ile durdu, prova "başarısız (açılamadı)" olarak panele gitti (200). Bekçinin prova kontrolü saatte bir çalışır: 22.18'de ilk "sorun", 23.18'de ikinci; uyarı 23.18'de açıldı ("son prova başarısız (prova-sunucusu: acilamadi)"), açılış e-postası gönderildi. Kapanış ölçümü (normal prova ve iki yeşil tur) kalan; altyapı sahibinin kararıyla sonraki oturumda.
- **2026-12-07, uyarının kapanması (sahip panelinin veritabanından okundu):** normal prova 01.27 UTC'de üç sitede başarılı. Bekçinin prova kontrolü 02.18 turunda Örnek Mağaza için "tamam" verdi, uyarı aynı turda kapandı (`duzeldi`), kapanış e-postası `gonderildi`. Uyarı 23.18'den 02.18'e açık kaldı, aradaki dört turun (22.18–01.18) hepsi "sorun". Kural tek yeşil turda kapatır (`sahip-paneli/bekci/calistir.ts`, kural dosyasındaki "düzelince"). Önceki notun "iki yeşil tur" beklentisi yanlıştı. 03.18, 04.18 ve 05.18 turları da "tamam".
- **2026-12-07, zamanlanmış gece provası:** 05.00 UTC'de üç sitede (sahip paneli 7,3 sn, Örnek Mağaza 21,3 sn, Toprak Atölye 18,0 sn) başarılı, sonuçlar panelde. `pnpm sunucu-denetle --hizli`: prova sunucusunun 23 ölçümü yeşil ("son gece bütün provalar başarılı ve sonuçları gönderildi" dahil).
- **Bitti sayılır listesinin denetimi (2026-12-07):**
  - Prova sunucusu kurulu ve sunucu denetiminde ölçülüyor: tamam (yukarıdaki denetim).
  - Provalar sırayla çalışıyor, iki sitede yeşil: tamam (üç sitede, iki gece). Bozuk yedekte prova kırmızı, bekçi uyarı açıyor: tamam (2026-12-06); uyarının kapanışı da ölçüldü.
  - Yük ölçüldü: tamam (2026-12-06 notu).
  - Kural tablosu: "Zamanlanmış kontroller" satırında kart 0411 yazılı (sonuç ucu, bekçinin iki kaynağı, denetimin kuralları, bozmalar; gerçek sunucunun ancak sunucuda ölçüleceği yazılı). Bu kartta ek değişiklik gerekmedi.
- **2026-12-07, teslim (altyapı sahibi Resend'de baktı):** uyarının açılış ("kırmızı") ve kapanış ("düzeldi") e-postalarının ikisi de teslim edildi (Delivered).
- Kalan yok. Kart `/is-bitti 0411`'e hazır.

## Durum

yapılacak
