# 0213 · Veritabanının adı ortak işçi havuzunu kullanmadan çözülür

## Tarih

2026-11-29

## Karar

Sitenin veritabanına bağlanan soket (`cekirdek/veritabani/soket.ts`) veritabanının adını Node.js'in `dns.lookup`'ı yerine ortak işçi havuzunu kullanmayan çözücüyle (c-ares, `dns.Resolver`) çözer. `baglan` bu soketi bütün bağlantılara verir; site, ara katman ve arka plan süreci aynı yoldan geçer. Ayrıca veritabanı havuzunun kesinti hataları günlüğe hep yazılır, hata izleme aracına havuz başına dakikada yalnız ilki gider.

## Neden

Kart 0361'in sunucu ölçümü: veritabanı kutusu durunca adı Docker'ın ad çözücüsünden kalkar. Site kutusunda var olmayan bir adı `dns.lookup` ile çözmek 5008 ms sürdü (var olan ad 12–60 ms). `dns.lookup` Node.js'in dört işçili ortak havuzunda çalışır; dört bağlanma denemesi havuzu 5 saniye doldurur. Hata izleme aracına giden isteğin ad çözümü de, dosya okuma ve sıkıştırma da sıraya girer. Hata izleme denemesinde veritabanı durduktan sonra sitenin gönderdiği her olay 5 saniyelik süreyi aşıp kayboldu; Bugsink'in günlüğünde o siteden hiçbir istek görünmedi. Kartın ilk tahmini (havuzun 20 hatalık yığını aracı meşgul ediyor) ölçümle doğrulanmadı: yığın Bugsink'e yarım saniyede ulaştı, yerelde 40 olaylık yığını da 0,3 saniyede aldı.

Aynı kutuda c-ares veritabanı kutusunun adını 3 ms'de çözdü, var olmayan adda 13 ms'de hata verdi (ESERVFAIL); bu sırada `dns.lookup` ile hata izleme adresi 169 ms'de çözüldü. Kesintide bağlantı 5 saniye beklemeden hata verir, ortak havuz boş kalır.

Havuz hatalarının sınırı kaybın sebebi değildir; bir kesintide araca giden 20 aynı olay yalnız gürültüdür.

## Düşünülen diğer yollar

- **Ortak havuzun işçi sayısını artırmak (`UV_THREADPOOL_SIZE`):** Sorunu yalnız erteler; yeterince bağlanma denemesi her sayıyı doldurur.
- **Yalnız hata izleme aracının isteğini havuzsuz çözmek:** Araç kurtulurdu ama dosya okuma, sıkıştırma ve şifreleme kesinti boyunca 5 saniyelik ad çözümlerinin arkasında beklemeye devam ederdi. Sebep veritabanı adının çözümüdür, düzeltme oraya yapıldı.
- **Veritabanına adresle (IP) bağlanmak:** Kutunun adresi yeniden kurulunca değişir, yayın komutunun bilmesi gerekirdi.
- **Hata izleme gönderiminin süresini uzatmak:** Kartın sınırı; kaybı gizler, havuzun dolmasını çözmez.

## Sonuçları

- Bu çözücü `/etc/hosts` dosyasını okumaz ve "localhost"u kendisi üretmez. Soket "localhost"u kendisi geri dönüş adresine (127.0.0.1, ::1) çevirir, adres (IP) çözümsüz geçer. Öteki adlar Docker'ın ad çözücüsünde ya da gerçek ad sunucusunda olmalıdır; yalnız `/etc/hosts`'ta duran bir adla bağlanan ortam bağlanamaz.
- c-ares ikinci denemede bekleme süresini ikiye katlar. Süre 1,5 saniye, iki denemedir: yanıt vermeyen ad sunucusunda çözüm en çok 4,5 saniye sürer, bağlantının 5 saniyelik süresinin altında kalır (bağımsız kontrol 2 saniyelik ilk ayarla 5992 ms ölçtü).
- Uygulamanın öteki dış istekleri (hata izleme aracı, e-posta, ödeme kuruluşu) hâlâ `dns.lookup` kullanır; ortak havuzu dolduran başka bir sebep çıkarsa onlar da etkilenir.
- Kesintide araçta havuz başına dakikada tek "veritabanı havuzu" olayı görünür; kaçının düştüğü günlükte yazar.
