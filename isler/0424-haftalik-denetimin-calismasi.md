# 0424 · Haftalık denetimin çalışması

## Amaç

Kart 0421, 0422 ve 0423'ün parçalarını haftada bir, işi yapmayan bağımsız bir denetçinin elinde birleştirmek. Denetçi bulgularını kart olarak açar, önem sırasıyla bir rapor yazar.

Denetim sunucuyu ve siteleri yormaz, satıştaki mağazaya dokunmaz (kullanıcının koşulu). Karar 0249'a göre GitHub'ın zamanlanmış hattında, ayrı bir iş akışı olarak çalışır. Sunucu açılmaz, yedek anahtarları hiçbir yerde yoktur.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **İlk ölçüm, her şeyden önce.** Denetçi (Claude) hattın işinde, yaptığı işin dökümünü günlüğe basmadan yürüyor mu? Bir deneme işiyle ölçülür. Yürüyemiyorsa bu yol bırakılır ve ayrı küçük makineye dönülür (kullanıcının kararı). Kart o zaman kullanıcıyla yeniden yazılır.
- **Zamanlanmış çalışma.** Ayrı iş akışı (`.github/workflows/`), pazar 00.00 UTC'de (03.00 İstanbul), elle de başlatılabilir. Kontrol hattından ayrıdır, gönderimle tetiklenmez. Yalnız ana dalda çalışır.
- **Bağımsızlık.** Denetçi projenin kendisini ve hattın kayıtlarını okur. O hafta iş yapan oturumun konuşmasını, notlarını ve hafızasını görmez. Tarifi `planlar/duzenli-denetim.md`'dir.
- **Ortamın sınırları:**
  - İşin gizli bilgileri yalnız iki tanedir: raporu gönderen anahtar ve denetçinin anahtarı. İşin depo yetkisi yalnız okumadır (`contents: read`). İş akışının dosyası bu ikisini testte denetler, bozuk örnekleriyle: başka gizli bilgi, yazma yetkisi, gönderimle tetiklenme.
  - Yedek, sunucu, site veritabanı, ödeme ya da e-posta anahtarı işin hiçbir yerinde yoktur.
  - **Herkese açık günlük.** Günlüğe yalnız sayılar yazılır. Test çıktısı ve denetçinin dökümü dosyaya gider, hiçbir dosya yüklenmez. İş bitince kendi günlüğünü tarar; bulgunun ayrıntısını (dosya ya da test adı, bozma) bulursa kırmızı biter ve raporda söyler. Tarama bozuk örneklerle testtedir.
  - Tek dış yazma, raporu sahip paneline gönderen istektir (kart 0425).
  - Satıştaki mağazanın adresine hiç istek gitmez. İlk denetimde ön kapının günlüğünden ölçülür.
- **Yük.** Ağır işler sırayla çalışır, aynı anda tek test takımı ya da tarayıcı. Süre ve ücret sınırı dolunca denetim kalanı yapmadan biter, rapora "yarıda kaldı" ve neyin yapılmadığını yazar.
- **Bulgular:**
  - Her bulgu şablona uygun bir kart olur: amaç, kanıt, olmazsa olmazlar, bitti sayılır, durum.
  - Var olan açık kart aynı bulguyu taşıyorsa yeni kart açılmaz, rapor o kartı gösterir.
  - Kartların metni raporun içinde sahip paneline gider. Denetimin makinesi depoya yazmaz.
  - Bilgisayardaki bir komut, kullanıcının isteğiyle, raporun kartlarını `denetim/<yıl>-<hafta>` dalına yazar. Dal gönderilmez, ana dala kullanıcının onayıyla alınır (karar 0249).
  - Güvenlik ve yetki bulgusunun kartı bu komutla yazılmaz. Düzeltmeyle birlikte girer.
  - Denetim kontrol hattını tetikleyen gönderim yapmaz.
- **Rapor:**
  - önem sırasıyla bulgular, her birinin kartı ve kanıtı;
  - geçen haftaya göre yeni, düzelen ve süren bulgular;
  - denetimin süresi ve ücreti;
  - yarıda kaldıysa neyin yapılmadığı.

  Raporun biçimi tek yerde tanımlıdır, panel ve e-posta onu okur.
- **Denetimin kendi hatası** ("çalışamadı") raporda ve uyarıda ayrı yazılır. Bulgusuz rapor sayılmaz.

## Sınırlar

- Yeni sunucu açılmaz. Prova sunucusu (kart 0411) kullanılmaz (karar 0249).
- Bulgular düzeltilmez. Denetim yalnız bulur, yazar ve kart açar.
- Siteleri güncellemez, yayın yapmaz, bekçilerin işini (kart 0400) tekrarlamaz. Bekçilerin raporunu okumaz: denetim kodu ve hattı denetler, siteleri değil.

## Bitti sayılır

- Denetim elle başlatılınca dört bakış alanını çalıştırıp raporu ve kartları kararlaştırılan yere yazıyor.
- İlk ölçüm yapıldı: denetçinin dökümü günlüğe düşmeden yürüyor (ya da düşüyor, yol değişti ve kullanıcıya söylendi).
- Zamanlanmış iş hatta kurulu. Gizli bilgilerinin ve yetkisinin sınırı bozuk örneklerle denetlendi.
- Bir çalışmanın günlüğü yalnız sayı taşıyor. Ayrıntı basan bir bozma günlük taramasında kırmızıya düştü.
- Kartları dala yazan komut bir raporla denendi, güvenlik bulgusunun kartını yazmadı.
- Süre sınırı küçültülerek "yarıda kaldı" raporu ölçüldü.
- Aynı bulgu ikinci haftada yeni kart açmadan "süren" olarak görünüyor.
- Bir çalışmanın süresi ve ücreti (hattın dakikası ve denetçinin kullanımı) ölçüldü, sınırın altında. Ücret kart 0420'den devralındı: `planlar/duzenli-denetim.md`'ye ve karar 0249'un ölçümüne yazılır.
- Kontrol tablosunda denetimin satırı var.

## Ölçümler

- **İlk iki çalışma.** 47452724749 (elle, 2026-12-05) ve 47617656350 (zamanlanmış, 2026-12-06) ikisi de "çalışamadı" bitti, 19–20 dakikada. Sonuç ikisinde aynı:
  - test geçmişinden 0 hat okundu;
  - okumadan 0 bulgu geldi;
  - bozmalardan 20'de 1 koruma kayıp çıktı.

  Günlük taraması ikisinde de temizdi: denetçinin dökümü günlüğe düşmedi. Hangi parçanın neden düştüğü günlükte yoktu, rapor da hiçbir yere gitmiyor (kart 0425).
- **Düzeltme (karar 0251).** İki şey eklendi:
  - Günlüğe neden satırı: nedenlerin kodu, denetçinin harcaması, okunamayan hat sayısı, korumaların sıra numarası.
  - Testlerin geçmişi GitHub'ın önbelleğinde; önbellek boşken okumaya 40 dakika.

  Başlatılamayan komut artık "süre doldu" sayılmıyor (`baslatilamadi`). Yerelde iki parçayla kuru çalışma: önbellekle okuma 38 sn, günlük taraması temiz.
- **İkinci çalışma.** 47667870316 (e361e554, 2026-12-06) 25,5 dakikada "çalışamadı" bitti.
  - Önbellek boşken 411 hat okundu, 6'sı okunamadı. Önbellek kaydedildi.
  - Neden `okuma:cikti-okunamadi`: denetçi hatasız bitti, çıktısı JSON olarak okunamadı. Harcaması bu yüzden ölçülemedi.
  - Kayıp koruma sırası 12 (`gizli-dosya-izni`, kart 0427).
  - Günlük taraması temiz.
- **Düzeltme.**
  - Denetçinin hata akışı ayrı dosyaya gidiyor.
  - Çıktının önünde başka satır varsa son satır okunuyor.
  - Okunamayan çıktı için iki kod var: `cikti-bos` ve `cikti-json-degil`.

## Durum

yapılacak
