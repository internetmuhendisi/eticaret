# 0252 · Eski sürümün yayını: çekirdek deneme sitesindeki yayının kaydından

## Tarih

2026-12-07

## Karar

`pnpm site-guncelle` bir hedef sürüm alır (`--surum`, kart 0436). Hedef, çekirdeğin sürümünden eski olabilir. Bu durumda yayının çekirdeği, Örnek Mağaza'da o sürümü kuran son başarılı yayının git kaydından alınır:

- Görüntü o kaydın çalışma kopyasında, o kaydın kendi görüntü komutuyla üretilir. Bilgisayarda o kayıttan üretilmiş görüntü duruyorsa yeniden üretilmez.
- Veritabanı değişiklikleri görüntünün içinden uygulanır. Notları ve demo paketleri de o kayıttan okunur.

Komutun kendisi, yayın kilitleri, kutu tanımı ve site klasörü ana dalın kaydından gelir. Yayın kaydında `kayit` çekirdeğin kaydıdır; `siteKaydi` site klasörünün ve komutun kaydıdır.

Aşağıdaki kurallar iki yerde ölçülür. Önce güncellemenin önkoşulunda, kimlik gönderilmeden ve hat çalışmadan önce. Sonra yayın komutunda, aynı işlevle (`eskiSurumuOlc`). Komut şu durumlarda sunucuya dokunmadan durur:

- sürüm çekirdekten eski değil;
- site Örnek Mağaza'nın kendisi;
- sürüm Örnek Mağaza'da başarıyla yayınlanmamış;
- çekirdeğin kaydı bu bilgisayarda yok;
- çekirdeğin kaydı ana dalın geçmişinde değil;
- kaydın parmak izi Örnek Mağaza'daki yayınınkiyle aynı değil (karar 0205), ya da iz başka biçimde olduğu için karşılaştırılamıyor;
- site klasörü o kayıttakinden farklı (kimlikteki sürüm dışında).

Deneme sitesinin koşulu genelleşir:

- Hedef sürüm, Örnek Mağaza'nın yayın kayıtlarından okunan son kesintisiz döneminde en az 24 saat (güvenlikte 1 saat) yayında kalmış olmalıdır.
- Uyarı penceresi, sürümün Örnek Mağaza'da ilk etkin olduğu andan başlar; aynı çekirdeğin önceki dönemleri de sayılır. Pencere, son dönemin bitişinden 15 dakika sonra biter: uyarı art arda iki kırmızı turda açılır. Bu pencerede açılan uyarı, kapanmış olsa bile durdurur. Açık uyarı her zaman durdurur.
- Pencerenin başı bekçilerin kuruluşundan (2026-12-03) ya da kapanmış uyarıların saklama süresinden (90 gün) eskiyse durulur, çünkü uyarısızlık ölçülemez. Bekçi sorgusu da uyarıları bu süre kadar okur (eskiden 30 gün).
- Dönem sürüyorsa kural bugünküyle aynıdır.

Yarım ya da geri dönülmüş güncellemenin hedefi korunur. Komutun önerdiği satırla (`--surum`) ya da seçeneksiz yeniden çalıştırılınca aynı hedefle sürer, hedef sessizce çekirdeğin sürümüne kaymaz. Hedef, kimlikteki değil güncellemenin başladığı sürümle denetlenir.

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
- Yayın, eski çekirdeğin çalışma kopyasını `.claude/worktrees/cekirdek-<sürüm>-<süreç>` altında açar. Her çalıştırmanın kendi kopyası vardır, aynı sürüme iki yayın birbirinin kopyasını silmez. Bağımlılıkları çevrimdışı kurar ve sonunda kopyayı zorlamadan kaldırır. Hazırlık yarıda kalırsa kopya hemen kaldırılır, kaldırılamazsa söylenir.
- Bağımsız kontrolün altı bulgusu düzeltildi (kart 0436).
- Eski çekirdeğin görüntüsü bilgisayardaki `altyapi-cekirdek:<sürüm>` etiketini o kayda çevirir.
- Kapsam yalnız deneme sitesinde yayınlanmış sürümdür. Bir sitenin geçmişteki herhangi bir sürüme dönmesi bu karar değildir: o iş `pnpm geri-don`'dadır.
