# 0424 · Haftalık denetimin çalışması

## Amaç

Kart 0421, 0422 ve 0423'ün parçalarını haftada bir, işi yapmayan bağımsız bir denetçinin elinde birleştirmek. Denetçi bulgularını kart olarak açar, önem sırasıyla bir rapor yazar.

Denetim sunucuyu ve siteleri yormaz, satıştaki mağazaya dokunmaz (kullanıcının koşulu). Nerede çalışacağı, haftalık sınırı ve bulguların nasıl gireceği kart 0420'nin kararıdır.

Bölüm: Düzenli denetim (yirminci bölüm).

## Olmazsa olmazlar

- **Zamanlanmış çalışma** kart 0420'nin kararındaki yerde, gün ve saatte olur. Elle de başlatılabilir.
- **Bağımsızlık.** Denetçi projenin kendisini ve hattın kayıtlarını okur. O hafta iş yapan oturumun konuşmasını, notlarını ve hafızasını görmez. Tarifi `planlar/duzenli-denetim.md`'dir.
- **Ortamın sınırları:**
  - Ortamda sunucuya, sitelerin veritabanına, yedek deposuna ya da yayına erişen anahtar yoktur. Ortamın ayarı bunu bozuk örnekle denetler.
  - Tek dış yazma, raporu sahip paneline gönderen istektir (kart 0425).
  - Satıştaki mağazanın adresine hiç istek gitmez. İlk denetimde ön kapının günlüğünden ölçülür.
- **Yük.** Ağır işler sırayla çalışır, aynı anda tek test takımı ya da tarayıcı. Süre ve ücret sınırı dolunca denetim kalanı yapmadan biter, rapora "yarıda kaldı" ve neyin yapılmadığını yazar.
- **Bulgular:**
  - Her bulgu şablona uygun bir kart olur: amaç, kanıt, olmazsa olmazlar, bitti sayılır, durum.
  - Var olan açık kart aynı bulguyu taşıyorsa yeni kart açılmaz, rapor o kartı gösterir.
  - Kartlar kart 0420'nin kararındaki yoldan girer (öneri: denetçinin dalı, ana dala kullanıcı onayıyla).
  - Denetim kontrol hattını tetikleyen gönderim yapmaz.
- **Rapor:**
  - önem sırasıyla bulgular, her birinin kartı ve kanıtı;
  - geçen haftaya göre yeni, düzelen ve süren bulgular;
  - denetimin süresi ve ücreti;
  - yarıda kaldıysa neyin yapılmadığı.

  Raporun biçimi tek yerde tanımlıdır, panel ve e-posta onu okur.
- **Denetimin kendi hatası** ("çalışamadı") raporda ve uyarıda ayrı yazılır. Bulgusuz rapor sayılmaz.

## Sınırlar

- Bulgular düzeltilmez. Denetim yalnız bulur, yazar ve kart açar.
- Siteleri güncellemez, yayın yapmaz, bekçilerin işini (kart 0400) tekrarlamaz. Bekçilerin raporunu okuyabilir ama sunucudan değil, sahip panelinin herkese açık olmayan uçlarından da değil. Bu okumanın gerekip gerekmediği kart 0420'de kararlaştırılır.

## Bitti sayılır

- Denetim elle başlatılınca dört bakış alanını çalıştırıp raporu ve kartları kararlaştırılan yere yazıyor.
- Zamanlanmış çalışma kurulu. Ortamında sunucu anahtarı olmadığı bozuk örnekle denetlendi.
- Süre sınırı küçültülerek "yarıda kaldı" raporu ölçüldü.
- Aynı bulgu ikinci haftada yeni kart açmadan "süren" olarak görünüyor.
- Bir çalışmanın süresi ve ücreti ölçüldü, sınırın altında.
- Kontrol tablosunda denetimin satırı var.

## Durum

yapılacak
