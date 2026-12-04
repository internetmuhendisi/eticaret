# 0424 · Haftalık denetimin çalışması

## Amaç

Kart 0421, 0422 ve 0423'ün parçalarını haftada bir, işi yapmayan bağımsız bir denetçinin elinde birleştirmek. Denetçi bulgularını kart olarak açar, önem sırasıyla bir rapor yazar.

Denetim sunucuyu ve siteleri yormaz, satıştaki mağazaya dokunmaz (kullanıcının koşulu). Karar 0249'a göre prova sunucusunda (kart 0411) çalışır, prova ile aynı anda ağır iş yapmaz. Kart 0411 bu karttan önce biter: prova sunucusu henüz açılmadı.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **Zamanlanmış çalışma.** Prova sunucusunda pazar 00.00 UTC'de (03.00 İstanbul) olur, elle de başlatılabilir.
- **Prova ile ortak kilit.** Denetim ve prova (her gece 05.00 UTC) aynı kilidi tutar. Biri sürerken öteki başlamaz, bekler; bekleme ikisinin raporuna yazılır. Kilitle sıra kurularak testte ölçülür.
- **Bağımsızlık.** Denetçi projenin kendisini ve hattın kayıtlarını okur. O hafta iş yapan oturumun konuşmasını, notlarını ve hafızasını görmez. Tarifi `planlar/duzenli-denetim.md`'dir.
- **Ortamın sınırları:**
  - Denetim ayrı ve yetkisiz bir kullanıcıyla çalışır. Yedek açma anahtarlarını ve provanın depo anahtarını okuyamaz; sudo ve Docker grubu yoktur. Veritabanı ve tarayıcı bu kullanıcının süreçleridir.
  - Sunucu denetimi (`pnpm sunucu-denetle`) bu ayrımı ölçer: kullanıcının grupları, anahtar dosyalarının sahibi ve izni, kullanıcının bir anahtarı okuyamadığı. Bozuk örneklerle testtedir.
  - Bellek ve işlemci sınırı provaya yer bırakır (sunucu 2 çekirdek, 4 GB).
  - Ortamda ana sunucuya, sitelerin veritabanına, ödeme ya da e-posta hizmetine ve depoya yazan anahtar yoktur. Ortamın ayarı bunu bozuk örnekle denetler.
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

- Prova sunucusunun kurulumu kart 0411'dedir. Bu kart yalnız denetim kullanıcısını, kilidi ve zamanlayıcıyı ekler. Yeni sunucu açılmaz.
- Bulgular düzeltilmez. Denetim yalnız bulur, yazar ve kart açar.
- Siteleri güncellemez, yayın yapmaz, bekçilerin işini (kart 0400) tekrarlamaz. Bekçilerin raporunu okumaz: denetim kodu ve hattı denetler, siteleri değil.

## Bitti sayılır

- Denetim elle başlatılınca dört bakış alanını çalıştırıp raporu ve kartları kararlaştırılan yere yazıyor.
- Zamanlanmış çalışma prova sunucusunda kurulu. Ortamında sunucu anahtarı olmadığı bozuk örnekle denetlendi. Denetim kullanıcısının yedek anahtarlarını okuyamadığı sunucuda ölçüldü.
- Prova ile ortak kilit sıra kurularak ölçüldü: biri sürerken öteki bekledi.
- Kartları dala yazan komut bir raporla denendi, güvenlik bulgusunun kartını yazmadı.
- Süre sınırı küçültülerek "yarıda kaldı" raporu ölçüldü.
- Aynı bulgu ikinci haftada yeni kart açmadan "süren" olarak görünüyor.
- Bir çalışmanın süresi ve ücreti ölçüldü, sınırın altında.
- Kontrol tablosunda denetimin satırı var.

## Durum

yapılacak
