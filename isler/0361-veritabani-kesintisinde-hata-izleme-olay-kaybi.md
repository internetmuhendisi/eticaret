# 0361 · Veritabanı kesintisinde hata izleme olay kaybı

## Amaç

Veritabanı durunca site süreci havuzdaki her boş bağlantı için ayrı bir hata gönderiyor. Bu yığın hata izleme aracını birkaç saniye meşgul ediyor ve hemen ardından gelen gerçek uç hataları 5 saniyelik gönderim süresini aşıp kayboluyor. Kesinti, hataların en çok gerektiği andır; o anda hata kaybolmamalı.

Kart 0350'nin sunucu denemesinde iki kez ölçüldü. 2026-11-29'da deneme-kurulum sitesinde (0.82.1) `pnpm hata-izleme-denemesi` iki çalışmada da yalnız "uçtaki hata (giriş ucu) araçta" ölçümüyle kırmızıydı. Ölçülenler:

- Veritabanı durunca site sürecinden aynı milisaniyelerde yaklaşık 21 olay gitti. Hepsi `kaynak: veritabani-havuzu` kaynaklı 57P01 ("terminating connection due to administrator command") hatasıydı (`cekirdek/veritabani/baglanti.ts:39`).
- Giriş ucunun hatası günlüğe yazıldı ve gönderildi, ama tam 5 saniye sonra "hata izleme aracı hatayı alamadı (TimeoutError)" kaydı düştü. İlk çalışmada 13:10:32.580'de yazıldı, 13:10:37.584'te kayboldu. İkinci çalışmada da aynı kalıp görüldü.
- Sağlık ucu ve panel kapısı olayları ulaştı.
- Olaylar küçük (1–8 KB), yani sorun boyutta değil sayıda.
- Aynı denemede kutuların işlemci kullanımı boştaydı.

Örnek Mağaza'da bu ölçüm daha önce yeşildi. Fark havuzdaki boş bağlantı sayısında olabilir; yeni sitede demo içe aktarma havuzu doldurmuştu. Bu ölçülmedi.

## Olmazsa olmazlar

- Sebep ölçülür: bir kesintide havuz kaç olay üretiyor, araç bir olayı ne kadar sürede alıyor, kayıp hangi koşulda başlıyor.
- Kesintide aynı türden havuz hatası sınırlı sayıda gider. Örneğin bağlantı başına değil, kesinti başına bir kez ya da kısa süreli toplama ile. Günlükte kalması serbesttir.
- Kesinti sırasındaki gerçek uç ve sayfa hataları araca ulaşır.
- Bilerek bozulduğunda kırmızıya düşen bir test eklenir. Örneğin gerçek veritabanıyla havuz dolu iken kesintide gönderilen olay sayısı ölçülür.
- `pnpm hata-izleme-denemesi` deneme-kurulum ya da benzer dolu havuzlu bir sitede yeşil geçer.

## Sınırlar

- Hata izleme denemesinin ölçümü gevşetilmez. Bekleme ya da zaman aşımı kayıp gizlenecek biçimde uzatılmaz.
- Bugsink'in kendi ayarına (işçi sayısı) dokunmak ancak ölçümle gerekçelendirilirse ayrı bir karar kaydıyla yapılır.
- Kart 0350'nin işine karıştırılmaz.

## Bitti sayılır

- Kaybın sebebi ölçümle kartın notlarına yazıldı.
- Kesintide havuz hatalarının sınırlandığını gösteren test var ve sınır kaldırılınca kırmızı.
- `pnpm hata-izleme-denemesi` dolu havuzlu sitede yeşil.
- Kurallar tablosunun (`.claude/rules/kurallari-koruyan-kontroller.md`) hata izleme satırı güncel.

## Notlar

2026-11-29, sebep ölçüldü (karar 0213):

- Kartın tahmini doğrulanmadı. Havuzun 20 hatalık yığını (13:10:25.48–25.76, hepsi 57P01) Bugsink'e 13:10:26.07'ye kadar ulaştı (kutunun erişim günlüğü). Yerelde aynı Bugsink görüntüsü, sunucudaki gibi dört işçiyle, 21 olaylık yığını 0,04–0,2 sn'de, 40 olaylığı 0,3 sn'de aldı; ardından gönderilen olay 0,08–0,3 sn'de ulaştı.
- Yığından sonra sitenin gönderdiği hiçbir olay Bugsink'e varmadı: 13:10:31'den sonraki her olay (sağlık, giriş ucu, vitrin görseli) tam 5 sn sonra TimeoutError ile düştü. Aynı anda Örnek Mağaza'nın olayları ulaştı.
- Sebep ad çözümü. Site kutusunda `dns.lookup` ile var olan ad 12–60 ms, var olmayan ad 5008 ms (EAI_AGAIN) sürdü. Veritabanı kutusu durunca adı Docker'ın çözücüsünden kalkar; her bağlanma denemesi 5 sn ad çözmede bekler (günlükte "Connection terminated due to connection timeout"). `dns.lookup` Node.js'in dört işçili ortak havuzunda çalışır; dört deneme havuzu doldurur, hata izleme adresinin çözümü sıraya girer ve 5 sn'lik gönderim süresi dolar. Kayıp, aynı anda dört bağlanma denemesi bekleyince başlar; deneme-kurulum'un sayfası 13 vitrin görseli istediği için oldu, Örnek Mağaza'da olmamış olabilir (ölçülmedi).
- Aynı kutuda c-ares (`dns.Resolver`) veritabanı adını 3 ms'de çözdü, var olmayan adda 13 ms'de ESERVFAIL verdi; bu sırada `dns.lookup` ile hata izleme adresi 169 ms'de çözüldü.
- Düzeltme: veritabanı soketi adı c-ares ile çözer (`cekirdek/veritabani/soket.ts`); havuz hataları araca dakikada bir gider. Test `cekirdek/veritabani/testler/kesinti.test.ts`, beş bozma kırmızı.
- Bağımsız kontrolün bulgularıyla: c-ares localhost'u yalnız sistemin ad sunucusu üretirse çözüyordu (soket artık kendisi çevirir, ad sunucusu kapalıyken testte); çözücünün en uzun süresi 2 sn değil 6 sn'ydi (iki katlanan bekleme, 5992 ms ölçüldü), 1,5 sn'ye indi (en çok 4,5 sn). Havuz penceresinin 60 sn içindeki ikinci kesintiyi yalnız günlüğe yazması bilinçli seçimdir.
- Sunucuda sonuç (2026-11-29): hat 46282158733 (cb29f7e2) yeşil; deneme-kurulum 0.82.2 ile yayınlandı (yayın 3, sağlıklı); `pnpm yeni-site-kur … --onay=hata-izleme` ile hata izleme denemesi dolu havuzlu (demo2 örnekli) sitede yeşil geçti (adım durum dosyasına yazıldı; önceki iki çalışma 0.82.1'de "uçtaki hata" ile kırmızıydı). Denemenin satır satır çıktısı saklanmadı, yalnız sonucu.

## Durum

çalışılıyor
