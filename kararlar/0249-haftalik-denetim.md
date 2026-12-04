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
- **Çalışma yeri: GitHub'ın zamanlanmış hattı.** Denetim haftada bir ayrı bir iş olarak hattın kendi geçici makinesinde çalışır. Sunucu açılmaz.
  - **Anahtarsız.** Yedek açma anahtarları denetimin hiçbir yerinde yoktur. Ana sunucuya, sitelerin veritabanına, ödeme ya da e-posta hizmetine erişen anahtar da yoktur.
  - **İki gizli bilgi.** İşe yalnız şunlar verilir: raporu sahip paneline gönderen anahtar ve denetçinin (Claude) kullanım anahtarı.
  - **Yalnız okur.** İşin depo yetkisi yalnız okumadır (`contents: read`). Denetim depoya yazamaz, kontrol hattını tetiklemez.
  - **Testler.** Hattaki gibi kendi geçici veritabanında çalışır. Sunucuya giden tek şey raporu taşıyan istektir, satıştaki mağazaya istek gitmez.
  - **Herkese açık günlük.** Depo herkese açık olduğu için hattın günlüğü ve yüklediği dosyalar da açıktır.
    - İş günlüğe yalnız sayıları yazar. Test çıktısı ve denetçinin dökümü günlüğe değil dosyaya gider.
    - Hiçbir dosya yüklenmez. Rapor doğrudan sahip paneline gider.
    - İş bitince kendi günlüğünü tarar. Bulgunun ayrıntısını (dosya ya da test adı, bozmanın kendisi) bulursa kırmızı biter ve bunu raporda söyler.
  - **Kartlar.** Kartların metni raporla sahip paneline gider. Dal (`denetim/<yıl>-<hafta>`) bilgisayardan, kullanıcının isteğiyle bir komutla kurulur.
  - **Önce ölçülecek iki şey.** İlk deneme çalışmasında ölçülür (kart 0424):
    - Denetçi, yaptığı işin dökümünü günlüğe basmadan yürüyor mu? Yürüyemiyorsa bu yol bırakılır, ayrı küçük makineye dönülür (kullanıcının kararı).
    - Ücret: haftada yaklaşık bir hat çalışması kadar dakika ve denetçinin kullanımı. Ücretli varsayılıyor, kullanıcı fatura sayfasına bakacak.
- **Güvenlik ve yetki bulgusu düzelene kadar yalnız sahip panelinde ve e-postada durur.** Kartı düzeltmeyle birlikte depoya girer. Öteki bulgular kart olarak denetçinin dalına girer (yukarıda: dal bilgisayardan kurulur), ana dala kullanıcının onayıyla alınır. Denetim depoya yazmaz, kontrol hattını tetiklemez.
- **E-posta her hafta gelir.** Temiz haftada "temiz" yazar. Alıcı bekçilerle aynıdır: sahip panelinin hesabının e-postası, bugün info@ adresi (karar 0241). Rapor beklenen günden sonra gelmezse bekçilerin uyarı yolu açar.
- **Pazar 03.00'te (İstanbul, 00.00 UTC) çalışır.** Haftalık süre sınırı 90 dakikadır; dolunca kalanı yapmaz ve raporda söyler.
- **Haftada 20 koruma bozulur,** en çok 2'si tarayıcı testinin koruması.
- **Önem dört basamaktır:**
  - **kritik:** yetki, veri ayrımı, ödeme, stok, vergi hesabı, yedek ya da gizli bilgi korumasının kaybı ve denetimin çalışamaması;
  - **yüksek:** öteki korumaların kaybı ve hattı son 4 haftada en az iki kez durduran sebepsiz düşüş;
  - **orta:** sınırına yaklaşan test, kural ve kod uyumsuzluğu, bayat bozma kaydı;
  - **düşük:** bayat belge, yalnız süresi artan test.

## Neden

- Her kartın testi, bağımsız kontrolü ve bozması yalnız o kartın değiştirdiği yere bakıyor. Kart bittikten sonra kod değişince eski korumaların yakalamaya devam ettiğini kimse ölçmüyor. Ara sıra düşen testler de yalnız biri fark edince kart oluyor.
- **Anahtarlardan uzak.** Kullanıcının koşulu: yedek anahtarlarının durduğu makinede depodaki kod çalışmaz. Hattın makinesi her çalışmada yeni ve geçicidir. Üstünde hiçbir sitenin anahtarı yoktur, ana sunucuyla ve prova sunucusuyla hiçbir şey paylaşmaz.
- **Sunucu gerekmez.** Kullanıcı sunucu gerektirmeyen bir yeri istedi. Hattın ortamı (veritabanı, tarayıcı, derleme) zaten kurulu ve her hafta ölçülüyor.
- **Açık günlüğün bedeli.** Depo herkese açık (2026-12-04'te ölçüldü). Ayrıntı günlüğe düşmemeli, bu yüzden günlük yalnız sayı taşır ve iş kendini tarar. Ana sunucu ve bu bilgisayar başka işlerle paylaşılıyor, denetim onları yormamalı (kullanıcının koşulu).
- **Güvenlik bulgusunun yeri.** Düzeltilmemiş bir açığı herkesin okuyabileceği yere yazmamak için.
- **Her hafta e-posta.** E-postanın gelmesi denetimin çalıştığını da gösterir.

## Düşünülen diğer yollar

- **Ayrı küçük bir makine.** Önce seçildi. Kullanıcı aynı gün yeni sunucu açılmamasını istedi. Hattın yolu yürümezse (denetçinin dökümü günlüğe düşerse) buna dönülür.
- **Prova sunucusu (kart 0411).** Kısa süre seçildi, sonra bırakıldı. Kullanıcı yedek anahtarlarının durduğu makinede depodaki kodun çalışmasını kabul etmedi. Anahtarları yalnız kullanıcı ayrımı koruyacaktı.
- **Claude'un bulutta zamanlanmış görevi.** Seçilmedi. Ortamında veritabanı ve tarayıcı çalıştırabildiği ölçülmedi.
- **Bu bilgisayar.** Seçenek değildi: belleği ve işlemcisi başka projelerle paylaşılıyor.
- **Bütün bulguların depoya kart olarak yazılması.** Seçilmedi: güvenlik bulgusu düzeltilmeden açığa düşer.
- **Yalnız önemli bulguda e-posta.** Seçilmedi: temiz hafta ile çalışmayan denetim e-postadan ayırt edilemez.
- **Gecelik tarama.** Kontrol tablosu böyle bir satır taşıyordu. Haftalık seçildi: ağır işin maliyeti ve raporun okunabilirliği.

## Sonuçları

- **Herkese açık günlük.** Bir yanlışlık ayrıntıyı günlüğe basarsa bulgu herkese açılır. Günlüğün kendini taraması bunu kırmızıya düşürür ama günlüğü silmez; o günlük elle silinir (GitHub'da çalışmanın günlüğü silinebilir).
- **Ücret.** Hattın dakikası ücretli varsayılıyor: haftada yaklaşık bir hat çalışması.
- **Gizli bilgiler.** Hatta iki yeni gizli bilgi vardır: sahip panelinin rapor anahtarı ve denetçinin anahtarı. Zamanlanmış iş yalnız ana dalda çalışır, dışarıdan gelen değişiklik önerilerine gizli bilgi verilmez.
- Denetçinin (Claude) kullanımı ücretlidir. İlk çalışmalarda ölçülür, sınır gerekirse ayarlanır.
- Haftalık süre sınırı bütün işi bitirmeye yetmezse bazı haftalar "yarıda kaldı" olur. Yapılmayanlar gelecek haftaya önce girer.
- Güvenlik bulgusu bir süre yalnız panelde yaşar. Takibi panelin ve kullanıcının disiplinine kalır, kart sayılarında görünmez.
- Denetçi bulgu bulur ama düzeltmez. Kartların önceliğini kullanıcı rapora bakarak verir; açık kart sayısı artabilir.
- Korumaların bozma kaydının güncel tutulması yeni bir yüktür (kart 0422). Yazılmayan bozma yalnız disiplindir.
