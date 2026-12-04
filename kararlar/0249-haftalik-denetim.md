# 0249 · Haftalık bağımsız denetim

## Tarih

2026-12-04

## Karar

Haftada bir, işi yapmayan bağımsız bir denetçi bütün projeye bakar. Dört şeye bakar:
- korumaları bilerek bozup testin hâlâ yakaladığını örnekler;
- sebepsiz düşen testleri bulur;
- yavaşlayan testleri bulur;
- kural dosyalarıyla kodun ve belgelerin uyumunu ölçer.

Bulguları kart olarak açar ve önem sırasıyla bir rapor yazar. Rapor sahip panelinde görünür, özeti e-postayla gelir. Tarif: `planlar/duzenli-denetim.md`, taslak: `planlar/tasarim-yonu/denetim.html`.

Kullanıcının kararları (2026-12-04, önerilerin hepsi):
- **Çalışma yeri: prova sunucusu** (kart 0411, karar 0248). Kullanıcı önce ayrı küçük bir makineyi seçti, aynı gün yeni sunucu açılmamasını ve prova sunucusunun kullanılmasını istedi.
  - **Prova ile çakışmaz.** Prova her gece 05.00 UTC'de, denetim pazar 00.00 UTC'de (03.00 İstanbul) başlar ve en geç 90 dakikada biter. İkisi ayrıca aynı kilidi tutar: biri sürerken öteki başlamaz, bekler. Aynı anda ağır iş yapmazlar (kullanıcının koşulu).
  - **Anahtarlardan ayrı.** Prova sunucusu bütün sitelerin yedek açma anahtarlarını tutar (kök, 0400). Denetim ayrı ve yetkisiz bir kullanıcıyla çalışır. Bu kullanıcı anahtarları okuyamaz, kök yetkisi (sudo) ve Docker yetkisi yoktur (Docker grubu köke denktir). Veritabanı ve tarayıcı bu kullanıcının kendi süreçleri olarak çalışır.
  - **Erişimsiz.** Makinede ana sunucuya, sitelerin veritabanına, ödeme ya da e-posta hizmetine erişen anahtar yoktur. Yedek deposunun okuma anahtarı yalnız provanındır, denetim kullanıcısı onu göremez. Denetimin dışarıya tek yazması, raporu sahip panelinin ucuna gönderen istektir.
  - **Depoya yazmaz.** Makinede depoya yazan anahtar durmaz. Kartların metni raporla sahip paneline gider. Dal (`denetim/<yıl>-<hafta>`) bilgisayardan, kullanıcının isteğiyle bir komutla kurulur.
  - **Kaynak.** Sunucu küçüktür: 2 çekirdek, 4 GB. Denetimin bellek ve işlemci sınırı provanın yer bırakacağı biçimde konur. Tarayıcı bozmasının (derleme) sığdığı ilk çalışmada ölçülür.
- **Güvenlik ve yetki bulgusu düzelene kadar yalnız sahip panelinde ve e-postada durur.** Kartı düzeltmeyle birlikte depoya girer. Öteki bulgular kart olarak denetçinin dalına girer (yukarıda: dal bilgisayardan kurulur), ana dala kullanıcının onayıyla alınır. Denetim depoya yazmaz, kontrol hattını tetiklemez.
- **E-posta her hafta gelir.** Temiz haftada "temiz" yazar. Alıcı bekçilerle aynıdır: sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241). Rapor beklenen günden sonra gelmezse bekçilerin uyarı yolu açar.
- **Pazar 03.00'te (İstanbul) çalışır.** Haftalık süre sınırı 90 dakikadır; dolunca kalanı yapmaz ve raporda söyler.
- **Haftada 20 koruma bozulur,** en çok 2'si tarayıcı testinin koruması.
- **Önem dört basamaktır:**
  - **kritik:** yetki, veri ayrımı, ödeme, stok, vergi hesabı, yedek ya da gizli bilgi korumasının kaybı ve denetimin çalışamaması;
  - **yüksek:** öteki korumaların kaybı ve hattı son 4 haftada en az iki kez durduran sebepsiz düşüş;
  - **orta:** sınırına yaklaşan test, kural ve kod uyumsuzluğu, bayat bozma kaydı;
  - **düşük:** bayat belge, yalnız süresi artan test.

## Neden

- Her kartın testi, bağımsız kontrolü ve bozması yalnız o kartın değiştirdiği yere bakıyor. Kart bittikten sonra kod değişince eski korumaların yakalamaya devam ettiğini kimse ölçmüyor. Ara sıra düşen testler de yalnız biri fark edince kart oluyor.
- **Kapalı yerde üretim.** Depo GitHub'da herkese açık (2026-12-04'te ölçüldü). Hattın günlüğü ve yüklediği dosyalar da açık. Ayrıntılı bulgu kapalı bir yerde üretilmelidir. Ana sunucu ve bu bilgisayar başka işlerle paylaşılıyor, denetim onları yormamalı (kullanıcının koşulu).
- **Prova sunucusu.** Kullanıcı yeni sunucu açılmamasını istedi. Prova sunucusu kapalıdır, dışarıdan istek almaz, ana sunucuya erişemez. Prova gece kısa süre çalışır, haftanın geri kalanında boştur.
- **Güvenlik bulgusunun yeri.** Düzeltilmemiş bir açığı herkesin okuyabileceği yere yazmamak için.
- **Her hafta e-posta.** E-postanın gelmesi denetimin çalıştığını da gösterir.

## Düşünülen diğer yollar

- **Ayrı küçük bir makine.** Önce seçildi. Kullanıcı aynı gün yeni sunucu açılmamasını istedi. Anahtarlardan tam ayrılık sağlardı. Bunun yerine ayrılık aynı makinede kullanıcıyla kurulur (yukarıda).
- **Hattın makinesi (GitHub Actions).** Seçilmedi. Günlükler herkese açık olduğu için ayrıntı yazılamaz. Ücretli varsayılıyor. Denetçi için ayrıca bir çalışma gerekir.
- **Claude'un bulutta zamanlanmış görevi.** Seçilmedi. Ortamında veritabanı ve tarayıcı çalıştırabildiği ölçülmedi.
- **Bu bilgisayar.** Seçenek değildi: belleği ve işlemcisi başka projelerle paylaşılıyor.
- **Bütün bulguların depoya kart olarak yazılması.** Seçilmedi: güvenlik bulgusu düzeltilmeden açığa düşer.
- **Yalnız önemli bulguda e-posta.** Seçilmedi: temiz hafta ile çalışmayan denetim e-postadan ayırt edilemez.
- **Gecelik tarama.** Kontrol tablosu böyle bir satır taşıyordu. Haftalık seçildi: ağır işin maliyeti ve raporun okunabilirliği.

## Sonuçları

- **Ortak sunucu, ortak risk.** Denetim depodaki kodu, testleri ve denetçiyi yedek açma anahtarlarıyla aynı sunucuda çalıştırır. Anahtarları yalnız kullanıcı ayrımı korur: yetkisiz kullanıcı, sudo ve Docker yok. Sunucuda kök yetkisi kazandıran bir açık ya da bu ayrımı bozan bir kurulum anahtarları açığa çıkarır. Sunucu denetimi ayrımı ölçmelidir: kullanıcının grupları, anahtarların izni (kart 0424). Ayrı makinenin sağlayacağı tam ayrılık yoktur.
- **Ortak kaynak.** Küçük sunucuda prova ile denetim sırayla çalışır. Biri uzarsa öteki bekler. Bir pazar gecesi prova gecikebilir.
- Denetçinin (Claude) kullanımı ücretlidir. İlk çalışmalarda ölçülür, sınır gerekirse ayarlanır.
- Haftalık süre sınırı bütün işi bitirmeye yetmezse bazı haftalar "yarıda kaldı" olur. Yapılmayanlar gelecek haftaya önce girer.
- Güvenlik bulgusu bir süre yalnız panelde yaşar. Takibi panelin ve kullanıcının disiplinine kalır, kart sayılarında görünmez.
- Denetçi bulgu bulur ama düzeltmez. Kartların önceliğini kullanıcı rapora bakarak verir; açık kart sayısı artabilir.
- Korumaların bozma kaydının güncel tutulması yeni bir yüktür (kart 0422). Yazılmayan bozma yalnız disiplindir.
