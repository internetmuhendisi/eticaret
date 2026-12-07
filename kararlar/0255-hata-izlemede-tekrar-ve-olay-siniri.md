# 0255 · Hata izlemede tekrar penceresi ve olay sınırı

## Tarih

2026-12-07

## Karar

Çekirdeğin hata katmanı (`hatayiKaydet`) aynı hatayı hata izleme aracına 10 dakikada bir gönderir (`tekrarPenceresi`). Aynı hata imzasıyla tanınır: seviye, bağlamın kaynağı (`kaynak`, `islem`, `tur`), hatanın türü ve kodu (kendisinde ya da en çok üç nedeninde). Kodu yoksa iletinin ilk satırı kullanılır. İsteğin yolu imzaya girmez. İlk kayıt her zaman gider; tekrarı günlüğe "tekrar, gönderilmedi" diye yazılır. İmzalar sürecin ortak alanında, en çok 1000 tanedir; en eskisi düşer. Bu, uç ve sayfa hataları için de geçerlidir. Kart 0361'in "uç ve sayfa hatası her zaman araca gider" kuralının yerine geçer: artık ilki her zaman gider.

Bugsink'te bir sitenin olay sınırı kurulumunkinin beşte biridir (`olaySinirlari`, `komutlar/hata-izleme.mts`):

| | 5 dakikada | Saatte |
|---|---|---|
| Site | 200 | 1000 |
| Kurulum | 1000 | 5000 |

Saklama sınırı (proje başına 10.000 olay) değişmez.

## Neden

Ölçüldü (2026-12-07, yerelde Bugsink 2.6.2 ile, sunucudakiyle aynı görüntü):

- Bugsink sınırı aşan olayı sessizce atar: sınır dolana kadar gönderen 200 alır, sonra 429. Kurulumun sınırı bütün sitelerin toplamıdır. Varsayılan ayarda proje ve kurulum sınırı eşittir (5 dakikada 1000, saatte 5000). Bir site 1100 olay gönderince hem o sitenin hem öteki sitenin yeni hatası 429 aldı, kaydedilmedi.
- Proje sınırı 200 ve kurulum sınırı 1000 iken öteki sitenin hatası kaydedildi (200). Selin olduğu sitenin yeni hatası yine kayboldu: bunu yalnız çekirdekteki tekrar penceresi önler.
- Saklama sınırı dolunca Bugsink eski hatanın tek olayını silmedi (sınır 10, bir eski hata ve 40 kesinti olayıyla).
- Kesintide bir siteden giden olaylar, kod okunarak: sağlık yoklaması 5 saniyede bir (saatte 720), her ziyaretçi isteği bir olay. Arka plan süreci ve veritabanı havuzu zaten tek kayıt gönderiyordu (kart 0361). Sitelerin veritabanı tek kutudadır: kutu düşünce bütün sitelerin seli aynı anda gelir. On site saatlik kurulum sınırını yaklaşık 40 dakikada doldururdu.

Pencerenin süresi şöyle seçildi: kesinti sürdükçe araçta görünmeye devam etsin (saatte 6 olay), sınırı doldurmasın.

## Düşünülen diğer yollar

- **Yalnız sağlık ucunun tekrarını kesmek (kart 0361'deki havuz gibi):** ziyaretçi isteklerinin seli kalırdı.
- **Yalnız Bugsink'in sınırlarını değiştirmek:** öteki siteler korunur, selin olduğu sitenin yeni hataları yine kaybolur.
- **Kurulum sınırını kaldırmak:** sunucuyu korumak için konmuş bir sınırdır; sel diski ve işlemciyi doldururdu.
- **İmzaya yolu katmak:** kesintide her sayfa ayrı imza olurdu, sel azalmazdı.

## Sonuçları

- Aynı imzalı iki ayrı hata (aynı kod, aynı kaynak, farklı yer) 10 dakika içinde gelirse ikincisi yalnız günlükte görülür. Araçtaki sayı gerçek tekrar sayısını göstermez, sayının gerçeği günlüktedir.
- Kodsuz hatalarda imza iletiye bağlıdır. İletide değişen bir sayı taşıyan hata her seferinde yeni imzadır; bunlar en çok 1000 imzayla sınırlanır.
- Testler birbirinin kaydettiği hatayı tekrar saymasın diye her birim testinden önce imzalar silinir (`cekirdek/testler/vitest-hazirlik.ts`).
- Bugsink'in yeni sınırları sunucuya `pnpm sunucu-hata-izleme` ile gider: kutu yeniden kurulur, kayıtlı hatalara dokunulmaz.
- Bir site kesinti dışında 5 dakikada 200'den çok farklı olay üretirse fazlası kaybolur. Bugün böyle bir hacim yoktur.
