# 0240 · Prova yedeği alındığı anın özetiyle karşılaştırır

## Tarih

2026-12-03

## Karar

Gece yedeği (ve elle alınan her yedek) veritabanının dökümünü ve özetini aynı anlık görüntüden alır. Yönetici oturumu salt okunur bir işlem açar, görüntüyü dışa verir (`pg_export_snapshot`); `pg_dump --snapshot`, düzen özeti (`pg_dump -s --snapshot`) ve tablo özeti (sitenin kendi kullanıcısıyla, `SET TRANSACTION SNAPSHOT`) o görüntüyü okur. Özet yedekle aynı anahtarla şifrelenir, `<ortam>/<kod>/ozetler/<yedeğin adı>` olarak aynı kilitle yüklenir, yedekle aynı yaşta temizlenir. Prova yedeği açtığı kutunun özetini bu özetle karşılaştırır. Özeti olmayan eski yedekte canlıyla karşılaştırır ve bunu söyler; özet var ama açılamazsa kırmızıdır. Tablo özetinin SQL'i tek dosyadadır (`sunucu/yedek/ozet.sql`), sunucuya gece betikleriyle kurulur.

## Neden

Prova yedeği o anki canlıyla karşılaştırıyordu: yedekten sonra yazılan her satır (zamanlı işler, siparişler) fark sayılıyor, doğru yedek kırmızı bitiyordu (kart 0363, ölçüldü). Bekçiler provayı düzenli çalıştıracak (kart 0400); yanlış uyarı her sitede tekrar ederdi. Aynı görüntüden alınan özet, yedeğin "o anki canlıdan" ne taşıması gerektiğini tam söyler.

## Düşünülen diğer yollar

- Farkı yalnız belli tablolarda (arka plan işleri) yok saymak: siparişi olan mağazada her tablo değişir; kural büyür ve gerçek eksikleri gizler.
- Provayı canlıyla karşılaştırırken yedeğin zamanından sonraki satırları süzmek: her tabloda zaman alanı yoktur, güncellenen ve silinen satırları göremez.
- Özeti dökümden ayrı, yedekten hemen önce ya da sonra almak: arada yazılan satır yine farkı doğurur.
- Özeti yerel diskte saklamak: sunucu kaybolunca özet de gider; ikinci kopyaya da gitmez.
- Provada yedeği iki kez açıp karşılaştırmak: yedeğin canlıdan eksik olup olmadığını hiç ölçmez.

## Sonuçları

- Prova bundan sonra "yedek, alındığı anda canlının tam kopyası mı" sorusunu ölçer, "canlı şimdi aynı mı" sorusunu değil. Yedekten sonra kaybolan veri bu provanın konusu değildir.
- Gece yedeği birkaç saniye daha sürer ve her yedek için küçük bir şifreli dosya daha yüklenir. Görüntüyü tutan salt okunur işlem döküm ve özet boyunca açık kalır (pg_dump zaten böyle bir işlem açıyordu).
- Özet alınamaz ya da yüklenemezse yedek başarısız sayılır: daha önce yeşil biten bir gece kırmızı bitebilir.
- Özeti olmayan eski yedekler saklama süresi dolana kadar canlıyla karşılaştırılır.
