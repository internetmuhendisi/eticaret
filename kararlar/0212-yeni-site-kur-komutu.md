# 0212 · "Yeni site kur" komutunun soruları

## Tarih

2026-11-29

## Karar

"Yeni site kur" komutunun (kart 0350) kurulumda sorduğu ve sormadığı bilgiler (kullanıcı kararları):

1. **Mağaza sahibinin adı ve e-postası kurulumda sorulmaz.** Teslim komutu sorar ve mağaza sahibi hesabını o zaman açar. Kurulumda yalnız altyapı sahibinin yönetici hesabı açılır (`pnpm sunucu-yonetici-ac`). Kurulan site satışa kapalıdır; mağaza sahibinin teslimden önce panele girmesi gerekmez.
2. **Uygun sektör demosu olmayan gerçek mağaza boş başlar.** Başlangıç demosu (`baslangicDemosu`) verilmez. Site yalnız mağazanın kendi kategorileri ve vergi sınıflarıyla açılır. Bir demonun görünüşü istenirse mağaza sahibi ya da altyapı sahibi Demolar ekranından örnekli ya da örneksiz içe aktarır (karar 0204). Başlangıç demosundan gelen içerik örnek işareti taşımaz, mağazanın kendisi sayılır (karar 0208). Bu yüzden başlangıç demosu sektörü uyan siteler içindir: demo siteler ve aynı sektördeki mağazalar.
3. **Demoyla kurulan sitede demonun kategorileri kalır.** Komut kategori sormaz, mağazanın kategorileri kurulumdan sonra panelden eklenir. Demosuz sitede komut kategorileri sitenin başlangıç kataloğuna yazar. Demo ile sitenin kendi kataloğu tek parçada karışmaz (karar 0203).

Teknik kararlar (komutun yapısı) aşağıdadır:

4. **Mağaza bilgileri sorulmaz.** Unvan, adres, vergi bilgileri, iletişim, satıcı bilgileri ve banka hesapları (hesap sahibinin adı ve IBAN) mağaza sahibinin ayarlarıdır. Kişisel bilgi taşıyabilirler (şahıs işletmesinde kimlik numarası). Bu yüzden site klasörüne yazılmazlar, panelin Mağaza bilgileri ekranından girilir (kart 0278).
5. **Sorular dosyayla, kuru çalıştırmayla.** `--kuru` sunucuya ve git'e dokunmadan cevapları denetler, site klasörünü kayda girmeyen bir klasöre kurup doğrular ve adımları, nerede onay için duracağını yazar. Komut soruları `--sorular` ile varsayılanları ve önerileriyle yazar. Cevaplar kayda girmeyen bir dosyadadır (`sunucu/olusan/yeni-site/<kod>.cevaplar.json`). Komut her çalışmada cevapların özetini gösterir. Komutu Claude çalıştırır; soruları kullanıcıya Claude sorar.
6. **Geri alınamaz ve başka siteleri etkileyen adımda durur.** Gönderme (kayıt ve ana dal adımı), alan adı ve ilk yedek geri alınamaz. İlk yayın (veritabanı kutusu yeni ağla yeniden kurulur, kart 0355) ve hata izleme denemesi (veritabanı kutusu durur) ortamdaki bütün siteleri birkaç saniye keser. Komut bu adımlara gelince durur ve adımı söyler; adımın onayıyla (`--onay=<adım>`) yeniden çalıştırılınca devam eder. Onay o çalışma içindir, kaydedilmez. Gönderilmiş kaydın hattını beklemek yeniden onay istemez.
7. **Kaldığı yerden sürer.** Yapılan adımlar durum dosyasına (`sunucu/olusan/yeni-site/<kod>.durum.json`) cevapların özetiyle yazılır. Yapılmış adım ikinci kez yapılmaz. Kayıt ve gönderme adımının her alt adımı (kayıt, ana dal ilerlediyse yeniden temele alma, ana dala alma, gönderme, çalışma kopyasını ve dalı kaldırma) git'in hâli ölçülerek yapılır ya da atlanır. Hat kırmızıysa düzeltme ana dala alınıp gönderilir; komut ana dalın yeşil kaydıyla sürer, yayın ana daldan yapılır. Özet tutmazsa komut durur; site henüz gönderilmediyse `--bastan` çalışma kopyasını, dalı ve durumu silip baştan kurar.
7a. **Önce doğrulama.** Komut kurulum başlamadan cevapları tarifin girdi denetiminden geçirir ve site klasörünü geçici bir yerde kurup site doğrulamasından geçirir: hata numara ve çalışma kopyası açılmadan çıkar. Komut yalnız ana klasörün main dalında çalışır.
7b. **İlk yöneticinin şifresi dosyaya.** Şifre ekrana değil, yalnız altyapı sahibinin okuyabildiği bir dosyaya (`~/.altyapi/ilk-yonetici/`, 0600) yazılır: komutu Claude çalıştırdığında şifre onun çıktısına ve oturum kayıtlarına düşmez. Altyapı sahibi şifreyi şifre yöneticisine koyup dosyayı siler.
8. **Kaldırma.** `pnpm site-kaldir` yalnız bu komutla kurulmuş (durum dosyası olan) ve hiç teslim edilmemiş bir siteyi kaldırır; projenin kendi siteleri (Örnek Mağaza, Tema Galerisi) bu komutla kaldırılamaz. Kaldırılacaklar tarifin sunucu kayıtlarıdır; veritabanı kutusu yeniden kurulmaz, yalnız sitenin ağından çıkarılır. Kod adının numara satırı kalır: depodaki yedekler silme kilidi dolana kadar o adı taşır, ad başka siteye verilmez. Hata izleme projesi ve bilgisayardaki açma anahtarı kalır.

## Neden

- Kişisel bilgiyi teslimden haftalar önce sitede tutmanın getirisi yok; site satışa kapalıyken mağaza sahibi panelde çalışmaz. Teslim zaten bu bilgiyi soruyor.
- Başlangıç demosunun içeriği mağazanın kendisi sayılır. Başka sektörün ürünleriyle başlayan mağaza onları tek tek silmek zorunda kalırdı. Demolar ekranının içe aktarması örnekleri işaretli getirir, geçişte ve geri dönüşte kaldırır.
- Demonun ana sayfası ve menüleri demonun kategorilerine bağlıdır. Kategorilerin yer değiştirmesi ya da karışması karar 0203'ün parça kuralını değiştirirdi.

## Düşünülen diğer yollar

- **Mağaza sahibi hesabının kurulumda kapalı açılması:** kişisel bilgi teslimden önce sitede durur. Kullanıcı seçmedi.
- **Kurulumda ekip daveti:** mağaza sahibi hemen panele girebilirdi, ama davet 3 günde düşer ve satışa kapalı sitede iş yoktur. Kullanıcı seçmedi.
- **En yakın demoyla başlamak:** demo ürünleri mağazanın kendisi sayılırdı. Kullanıcı seçmedi.
- **Kategorilerin demonunkilerin yerine geçmesi ya da yanına eklenmesi:** biri demonun düzenini ve menülerini boşaltırdı, öteki karar 0203'ü değiştirirdi. Kullanıcı seçmedi.
- **Etkileşimli sorular (terminalde tek tek):** komutu Claude çalıştırır ve terminale cevap yazamaz. Dosya, özetin aynı cevaplardan kurulmasını ve yeniden çalıştırmayı da sağlar.

## Sonuçları

- Kurulan demosuz sitenin ana sayfası temanın başlangıç düzeniyle açılır. Ürün yoktur, ürünler ve görünüş panelden ya da Demolar ekranından gelir.
- Teslim komutu mağaza sahibi hesabını açmayı da yapmak zorundadır. Bu, `planlar/komutlar.md`'nin teslim tarifinde zaten yazar.
- Cevap dosyası altyapı sahibinin e-posta adresini taşır (ilk yönetici hesabı). Bilgisayarda kalır, kayda girmez.
- Komutun yarıda kalma yolları birim testinde git'in hâlleriyle (`kayitIslemleri`) ölçülür; git'in kendisiyle baştan sona yalnız sunucudaki denemede.
- Kaldırmadan sonra veritabanı kutusunun sunucudaki tanımı eski ağ listesini taşır: bir sonraki kurulumda kutu yeniden kurulur (kesinti ertelenir, kart 0355).
- Kaldırılan sitenin kod adı tekrar kullanılamaz. Bunu çözmek için depodaki yedeklerin süresi dolunca ad elle serbest bırakılır; bu yalnız disiplindir.
