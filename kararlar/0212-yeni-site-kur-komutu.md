# 0212 · "Yeni site kur" komutunun soruları

## Tarih

2026-11-29

## Karar

"Yeni site kur" komutunun (kart 0350) kurulumda sorduğu ve sormadığı bilgiler (kullanıcı kararları):

1. **Mağaza sahibinin adı ve e-postası kurulumda sorulur, panele davet hazırlanır.** Gerçek mağazada zorunludur, demo sitede sorulmaz. Kurulumda önce altyapı sahibinin yönetici hesabı açılır (`pnpm sunucu-yonetici-ac`), sonra mağaza sahibi rolüyle (tam yetkili) bir ekip daveti hazırlanır. Davetin göndereni bu hesaptır. Mağaza sahibi daveti kabul edince, site satışa kapalıyken de panelde çalışabilir.
   - **Bağlantı altyapı sahibine dosyayla verilir.** Bağlantı yalnız altyapı sahibinin okuyabildiği bir dosyaya yazılır (`~/.altyapi/davet/`, 0600), mağaza sahibine o iletir. Davetin e-postası da kuyruğa girer, gerçek gönderim bağlanınca (kart 0060) kendiliğinden gider.
   - **Davet 3 gün geçerlidir, süresi dolunca komutla yenilenir** (karar 0179'un süresi). Yenileme bekleyen daveti geri alıp yenisini hazırlar (`pnpm sunucu-sahip-daveti`). Mağaza sahibi daveti kabul ettiyse yenileme yapılmaz.
   - **Ad, kabul formunda hazır gelir.** Kişi formda adını değiştirebilir. Ad ve e-posta davetin satırında durur, site klasörüne ve GitHub'a girmez. Satır davetin saklama süresi dolunca silinir (karar 0179).
   - **Teslimin işi değişir.** Teslim komutu mağaza sahibi hesabını açmaz. Hesap açılmışsa iki aşamalı girişin kurulduğuna bakar, açılmamışsa daveti yeniler.
2. **Gerçek mağazada başlanacak demo Demolar ekranının içe aktarmasıyla uygulanır.** Kurulumda demo ve örnek ürünlerin gelip gelmeyeceği sorulur. Demo seçilirse yayından ve davetten sonra Demolar ekranının içe aktarması çalışır. Örnek ürünler istenmişse içe aktarma "örnek verili" çalışır, istenmemişse "verisiz" çalışır, yani yalnız menü ve düzen gelir (karar 0208). Gelen ürünler, sayfalar, blog ve kuponlar örnek işaretlidir. Panelde "Örnek ürünler" süzgeciyle bulunur, geçişte ve geri dönüşte kalkar. Mağaza sahibinin düzenlediği örnekler onun olur (karar 0208). Tema verilmezse demonun önerdiği tema gelir. Gerçek mağazada `baslangicDemosu` kullanılmaz. Demo seçilmezse site boş başlar, demo sonra Demolar ekranından da içe aktarılabilir.
   - Demo sitede başlangıç demosu (`baslangicDemosu`) kalır, örnek işareti yoktur: demonun içeriği sitenin kendisidir (karar 0203).
3. **Gerçek mağazada kategoriler demoyla birlikte de verilir.** Komut kategorileri sitenin başlangıç kataloğuna yazar. İçe aktarma, paketteki aynı adlı üst düzey kategoriyi mağazanınkine bağlar (karar 0208). Demo sitede kategori sorulmaz, demonun kataloğu tek parçadır (karar 0203).

Teknik kararlar (komutun yapısı) aşağıdadır:

4. **Mağaza bilgileri sorulmaz.** Unvan, adres, vergi bilgileri, iletişim, satıcı bilgileri ve banka hesapları (hesap sahibinin adı ve IBAN) mağaza sahibinin ayarlarıdır. Kişisel bilgi taşıyabilirler (şahıs işletmesinde kimlik numarası). Bu yüzden site klasörüne yazılmazlar, panelin Mağaza bilgileri ekranından girilir (kart 0278).
5. **Sorular dosyayla, kuru çalıştırmayla.** `--kuru` sunucuya ve git'e dokunmadan cevapları denetler, site klasörünü kayda girmeyen bir klasöre kurup doğrular ve adımları, nerede onay için duracağını yazar. Komut soruları `--sorular` ile varsayılanları ve önerileriyle yazar. Cevaplar kayda girmeyen bir dosyadadır (`sunucu/olusan/yeni-site/<kod>.cevaplar.json`). Komut her çalışmada cevapların özetini gösterir. Komutu Claude çalıştırır; soruları kullanıcıya Claude sorar.
6. **Geri alınamaz ve başka siteleri etkileyen adımda durur.** Gönderme (kayıt ve ana dal adımı), alan adı ve ilk yedek geri alınamaz. İlk yayın (veritabanı kutusu yeni ağla yeniden kurulur, kart 0355) ve hata izleme denemesi (veritabanı kutusu durur) ortamdaki bütün siteleri birkaç saniye keser. Komut bu adımlara gelince durur ve adımı söyler; adımın onayıyla (`--onay=<adım>`) yeniden çalıştırılınca devam eder. Onay o çalışma içindir, kaydedilmez. Gönderilmiş kaydın hattını beklemek yeniden onay istemez.
7. **Kaldığı yerden sürer.** Yapılan adımlar durum dosyasına (`sunucu/olusan/yeni-site/<kod>.durum.json`) cevapların özetiyle yazılır. Yapılmış adım ikinci kez yapılmaz. Kayıt ve gönderme adımının her alt adımı (kayıt, ana dal ilerlediyse yeniden temele alma, ana dala alma, gönderme, çalışma kopyasını ve dalı kaldırma) git'in hâli ölçülerek yapılır ya da atlanır. Hat kırmızıysa düzeltme ana dala alınıp gönderilir; komut ana dalın yeşil kaydıyla sürer, yayın ana daldan yapılır. Özet tutmazsa komut durur; site henüz gönderilmediyse `--bastan` çalışma kopyasını, dalı ve durumu silip baştan kurar.
7a. **Önce doğrulama.** Komut kurulum başlamadan cevapları tarifin girdi denetiminden geçirir ve site klasörünü geçici bir yerde kurup site doğrulamasından geçirir: hata numara ve çalışma kopyası açılmadan çıkar. Komut yalnız ana klasörün main dalında çalışır.
7b. **İlk yöneticinin şifresi dosyaya.** Şifre ekrana değil, yalnız altyapı sahibinin okuyabildiği bir dosyaya (`~/.altyapi/ilk-yonetici/`, 0600) yazılır: komutu Claude çalıştırdığında şifre onun çıktısına ve oturum kayıtlarına düşmez. Altyapı sahibi şifreyi şifre yöneticisine koyup dosyayı siler.
8. **Kaldırma.** `pnpm site-kaldir` yalnız bu komutla kurulmuş (durum dosyası olan) ve hiç teslim edilmemiş bir siteyi kaldırır; projenin kendi siteleri (Örnek Mağaza, Tema Galerisi) bu komutla kaldırılamaz. Kaldırılacaklar tarifin sunucu kayıtlarıdır; veritabanı kutusu yeniden kurulmaz, yalnız sitenin ağından çıkarılır. Kod adının numara satırı kalır: depodaki yedekler silme kilidi dolana kadar o adı taşır, ad başka siteye verilmez. Hata izleme projesi ve bilgisayardaki açma anahtarı kalır.

## Neden

- Mağaza sahibi ürünlerini, görünüşünü ve mağaza bilgilerini teslimden önce kendisi girebilir. Teslim, panelde iş bitince yalnız satışa açmaya kalır.
- Gerçek e-posta gönderimi henüz bağlı değil (kart 0060). Bağlantının altyapı sahibinde olması daveti bugün de ulaştırır.
- Tam yetki veren bağlantının uzun süre açık kalması tehlikelidir. Yenilemek ucuzdur.
- Başlangıç demosunun içeriği mağazanın kendisi sayılır. Başka sektörün ürünleriyle başlayan mağaza onları tek tek silmek zorunda kalırdı. İçe aktarma örnekleri işaretli getirir, geçişte ve geri dönüşte kaldırır. Teslimin "sahte ürün kalmamış" denetimi de işaretten ölçülür.
- İçe aktarma mağazanın kategorilerine aynı adla bağlandığı için demo ile mağazanın kategorileri karışmadan birlikte durur. Karar 0203'ün tek parça kuralı yalnız sitenin başlangıç dosyaları içindir.

## Düşünülen diğer yollar

- **Mağaza sahibinin adı ve e-postasının teslimde sorulması, hesabın orada açılması** (bu kararın ilk hâli): mağaza sahibi teslimden önce panelde çalışamazdı. Kullanıcı değiştirdi.
- **Mağaza sahibi hesabının kurulumda doğrudan açılması:** şifre altyapı sahibinde olurdu ve ona iletilmesi gerekirdi. Davet kişinin kendi şifresini koymasını sağlar.
- **Bağlantının yalnız e-postayla gitmesi:** kart 0060 bitene kadar davet mağaza sahibine ulaşmazdı. Kullanıcı seçmedi.
- **Kurulum davetinin 14 gün geçerli olması:** daha az yenileme gerekir, ama ele geçirilen bağlantı daha uzun süre işe yarar. Kullanıcı seçmedi.
- **Gerçek mağazada başlangıç demosu:** demo ürünleri mağazanın kendisi sayılırdı, işaretsiz kalırdı. Kullanıcı değiştirdi.
- **Kategorilerin demoyla verilmemesi** (bu kararın ilk hâli): başlangıç demosunun tek parça kuralı içindi. İçe aktarmada gerekmez.
- **Etkileşimli sorular (terminalde tek tek):** komutu Claude çalıştırır ve terminale cevap yazamaz. Dosya, özetin aynı cevaplardan kurulmasını ve yeniden çalıştırmayı da sağlar.

## Sonuçları

- Kurulan demosuz sitenin ana sayfası temanın başlangıç düzeniyle açılır. Ürün yoktur, ürünler ve görünüş panelden ya da Demolar ekranından gelir.
- Kurulumun iki yeni adımı vardır: mağaza sahibinin daveti (`sahip-daveti`) ve demo içe aktarma (`demo-ice-aktarma`). İkisi de sunucudaki yönetici aracıyla, sitenin klasörü bağlanarak çalışır. İçe aktarmanın işini sitenin arka plan kutusu yapar, komut bitmesini bekler.
- Panelin davet ekranı tam yetkili rolle davet göndermez (karar 0179). Mağaza sahibi daveti yalnız sunucu aracıyla, yani altyapı sahibinin eliyle hazırlanır.
- Teslim tarifi (`planlar/komutlar.md`) mağaza sahibi hesabını açmaz, davetin kabulüne ve iki aşamalı girişe bakar.
- Cevap dosyası altyapı sahibinin ve mağaza sahibinin e-posta adresini, mağaza sahibinin adını taşır. Bilgisayarda kalır, kayda girmez. Davet bağlantısının dosyası da bilgisayarda kalır, altyapı sahibi iletince siler.
- Komutun yarıda kalma yolları birim testinde git'in hâlleriyle (`kayitIslemleri`) ölçülür; git'in kendisiyle baştan sona yalnız sunucudaki denemede.
- Kaldırmadan sonra veritabanı kutusunun sunucudaki tanımı eski ağ listesini taşır: bir sonraki kurulumda kutu yeniden kurulur (kesinti ertelenir, kart 0355).
- Kaldırılan sitenin kod adı tekrar kullanılamaz. Bunu çözmek için depodaki yedeklerin süresi dolunca ad elle serbest bırakılır; bu yalnız disiplindir.
