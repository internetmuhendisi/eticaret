# 0363 · Yedek provası canlı site yazarken fark buluyor

## Amaç

Yedek provası (`pnpm yedek-prova`) yedeği geçici kutuya açar ve o anki canlıyla karşılaştırır. Yedek alındıktan sonra canlıya yazan her şey (arka plan sürecinin zamanlı işleri, siparişler) fark sayılır; yedek doğru olduğu hâlde prova kırmızı biter.

2026-11-29, kart 0350'nin sunucu denemesinde ölçüldü: deneme-kurulum'un yedeği `20261129T170958Z-elle` 17:09:58'de alındı, o anda `arka_plan_isleri` 99 satırdı; 17:10:08'de zamanlı `excel-taramasi` eklendi, prova canlıyı ~14 sn sonra özetlediği için "100 satır, yedekte 99" dedi. Zamanlı işler yaklaşık 5 dakikada bir geldiği için boş bir sitede bile her provada kabaca %5 ihtimal var; siparişi olan mağazada daha sık.
Bölüm: Tek yerden yönetim (2026-12-02'de bu bölüme alındı). Bekçiler provayı düzenli çalıştıracak (kart 0400); yedek doğruyken kırmızı biten prova her sitede yanlış uyarı verirdi. 0400'den önce yapılır.

## Olmazsa olmazlar

- Prova yedeği, yedeğin alındığı andaki canlıyla karşılaştırır (örneğin yedekle aynı anlık görüntüden alınan özet, yedeğin yanında saklanır); sonradan yazılan satır fark sayılmaz, eksik ya da bozuk yedek yine kırmızıdır.
- Ölçümle doğrulanır: yedekten hemen sonra canlıya satır yazılınca eski prova kırmızı, yenisi yeşil; yedekten bir satır eksiltilince yenisi kırmızı.
- `pnpm yedek-denemesi`, `pnpm yeni-site-kur`'un prova adımı ve gece yedeği yeni kuralla çalışır.

## Sınırlar

- Yedeğin kendisi değişmez (doğru olduğu ölçüldü).
- Geri yükleme akışına dokunulmaz.

## Bitti sayılır

- Kural testte, bozularak kırmızı.
- Sunucuda canlı yazan bir sitede prova yeşil.

## Sonuç (2026-12-03)

- **Kural (karar 0240).** Gece yedeği ve elle alınan her yedek dökümü ve özeti aynı anlık görüntüden alır. Yönetici oturumu salt okunur bir işlem açıp görüntüyü dışa verir. Döküm (`pg_dump --snapshot`), düzen özeti ve tablo özeti o görüntüyü okur. Tablo özeti sitenin kendi kullanıcısıyla, tek yerdeki `sunucu/yedek/ozet.sql` ile alınır. Özet şifrelenir ve `ozetler/<yedeğin adı>` olarak aynı kilitle yüklenir; temizlik onu yedekle aynı yaşta siler. Prova yedeği bu özetle karşılaştırır. Özeti olmayan eski yedekte canlıyla karşılaştırır ve bunu çıktıda söyler. Özet var ama açılamazsa kırmızıdır. Özet alınamaz, boş döner ya da yüklenemezse yedek başarısızdır. Dökümün biçimi ve içeriği değişmedi; pg_dump zaten tek görüntüden döküyordu, artık o görüntü özetle paylaşılıyor. Geri yükleme akışına dokunulmadı.
- **Test.** Karşılaştırma kuralı `provaFarklari`'dadır, gece betiği sahte araçlarla denenir (`komutlar/testler/yedek.test.ts`). Ortak parçanın güvenli oturumu `site-ust-bilgi.test.ts`'te denenir. On üç bozma ayrı ayrı denendi, her biri kırmızıya düştü. Boş özet denetimi ilk denemede yeşil kaldı; boş dönen özetin testiyle güçlendirildi. Komut testlerinin hepsi (1010) ve veri ayrımı testi (45) geçti.
- **Yerelde ölçüldü.** Gerçek veritabanında görüntüden alınan özet, görüntüden sonra yazılan satırı içermiyor. Biçimi provanın canlı özetiyle birebir aynı. Eski kural aynı durumda "346310 satır, yedekte 346311" farkı buldu.
- **Sunucuda ölçüldü (2026-12-03).**
  - Betikler `pnpm yedek-kur` ile kuruldu.
  - Örnek Mağaza'nın yedeği `20261203T104029Z-elle` 10:40:29'da alındı. Canlı yedekten sonra 7 iş satırı yazdı (6552 → 6559). Bu yedeğin provası 10:45'ten sonra yeşil bitti: "105 tablo, 9552 satır, yedeğin alındığı anla aynı".
  - `pnpm yedek-denemesi` 32/32 yeşil. Üç yeni ölçüm: yedekten sonra yazılan satırla prova yeşil; yedekte eksik satırla kırmızı ("4 satır, yedekte 3"); süresi dolan yedeğin özeti silindi, yenisininki kaldı.
  - `pnpm sunucu-denetle --hizli` yeşil; kurulu dosyalara `ozet.sql` de girdi.
- **Kalanlar.** `pnpm yeni-site-kur`'un prova adımı (`yedek-prova --yeni`) aynı yolu kullanır, ayrıca çalıştırılmadı. Bu gecenin yedeğinden sonra her sitenin depoda özetli yedeği olur. Özeti olmayan eski yedekler saklama süresi dolana kadar canlıyla karşılaştırılır.

## Durum

yapılacak
