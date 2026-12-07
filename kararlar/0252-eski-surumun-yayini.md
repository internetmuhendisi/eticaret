# 0252 · Eski sürümün yayını: çekirdek deneme sitesindeki yayının kaydından

## Tarih

2026-12-07

## Karar

`pnpm site-guncelle` bir hedef sürüm alır (`--surum`, kart 0436). Hedef, çekirdeğin sürümünden eski olabilir. Bu durumda yayının çekirdeği, Örnek Mağaza'da o sürümü kuran son başarılı yayının git kaydından alınır:

- Görüntü o kaydın çalışma kopyasında, o kaydın kendi görüntü komutuyla üretilir. Bilgisayarda o kayıttan üretilmiş görüntü duruyorsa yeniden üretilmez.
- Veritabanı değişiklikleri görüntünün içinden uygulanır. Notları ve demo paketleri de o kayıttan okunur.

Komutun kendisi, yayın kilitleri, kutu tanımı ve site klasörü ana dalın kaydından gelir. Yayın kaydında `kayit` çekirdeğin kaydıdır; `siteKaydi` site klasörünün ve komutun kaydıdır.

Yayın şu durumlarda sunucuya dokunmadan durur:

- sürüm çekirdekten eski değil;
- site Örnek Mağaza'nın kendisi;
- sürüm Örnek Mağaza'da başarıyla yayınlanmamış;
- çekirdeğin kaydı ana dalın geçmişinde değil;
- kaydın parmak izi Örnek Mağaza'daki yayınınkiyle aynı değil (karar 0205);
- site klasörü o kayıttakinden farklı (kimlikteki sürüm dışında).

Deneme sitesinin koşulu genelleşir. Hedef sürüm, Örnek Mağaza'nın yayın kayıtlarından okunan son kesintisiz döneminde en az 24 saat (güvenlik sürümünde 1 saat) yayında kalmış olmalıdır. O dönem içinde açılan uyarı, kapanmış olsa bile durdurur. Açık uyarı her zaman durdurur. Dönem sürüyorsa kural bugünküyle aynıdır.

## Neden

21. bölümde ana dal Örnek Mağaza'da 24 saatini doldurmuş sürümden ilerleyecek. Komut yalnız çekirdeğin sürümüne geçirebilseydi, gerçek mağaza her yeni sürümde bir gün daha beklerdi. 2026-12-07'de Toprak Atölye bu yüzden güncellenemedi.

Karar 0205'e göre bir sürüm numarası yalnız bir çekirdeği gösterir. Sürümün siteye gitmesinin güvencesi, o çekirdeğin Örnek Mağaza'da çalışmış olmasıdır. Bu yüzden çekirdek, Örnek Mağaza'ya giden yayının kaydından alınır, ana daldan yeniden kurulmaz. Parmak izi bunu ölçer.

Site klasörü yalnız kimlikteki sürümde ayrışabilir. Başka bir fark (ayar, test, marka) o çekirdekte hiç denenmemiştir.

## Düşünülen diğer yollar

- **Yayını tümüyle eski kaydın çalışma kopyasından, onun komutlarıyla yapmak:** Eski kaydın komutları sunucunun bugünkü hâlini bilmez. Örneğin 0.94.0'ın sunucu denetimi prova sunucusunu tanımaz. Ayrıca yayın kilidi, kaydın hat dosyalarının ana daldakiyle aynı olmasını ister. 0.94.0'ın kaydında bunlar farklı (kart 0421'in raporcusu sonradan eklendi). Bu yüzden seçilmedi.
- **Görüntüyü sunucudaki Örnek Mağaza yayınından kopyalamak:** Bayt bayt aynı görüntü olurdu. Ama veritabanı değişikliklerinin notları ve demo paketleri yine kayıttan okunmak zorunda. Ayrıca bilgisayardaki görüntü denetimi (gizli değer, kök kullanıcı) atlanırdı. Kayıttan yeniden üretmek, Örnek Mağaza'ya giden yolun aynısıdır.
- **Deneme koşulunu sürüme bağlı olmayan uyarılarda gevşetmek:** Örneğin bilerek bozulan prova uyarısını saymamak. Kullanıcı istemedi (2026-12-07): koruma gevşemez.

## Sonuçları

- Kutu tanımı ana daldandır. Ana dalda eski çekirdeğin beklediği bir ortam değişkeni kalkarsa sağlık kontrolü geçmez. Bu durumda yayın başarısız biter ve eski kutu çalışmaya devam eder. Kutu tanımının eski çekirdekle uyumu ayrıca denetlenmez, yalnız sağlık kontrolüyle yakalanır.
- Demo paketleri çekirdeğin kaydından gelir. Site klasörü ana dalın doğrulamasından, ana dalın demo paketleriyle geçer. Eski paketlerin bugünkü doğrulamadan geçmesi ayrıca denetlenmez.
- Yayın, eski çekirdeğin çalışma kopyasını `.claude/worktrees/cekirdek-<sürüm>` altında açar, bağımlılıkları çevrimdışı kurar ve sonunda kopyayı zorlamadan kaldırır. Kaldırılamazsa söylenir.
- Eski çekirdeğin görüntüsü bilgisayardaki `altyapi-cekirdek:<sürüm>` etiketini o kayda çevirir.
- Kapsam yalnız deneme sitesinde yayınlanmış sürümdür. Bir sitenin geçmişteki herhangi bir sürüme dönmesi bu karar değildir: o iş `pnpm geri-don`'dadır.
