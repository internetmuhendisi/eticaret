# Site komutları

Altyapının üç komutunun tarifi: yeni site kurmak, bir siteyi güncellemek, bir siteyi mağaza sahibine teslim etmek. Her biri için ne zaman kullanıldığı, hangi soruları sorduğu, hangi adımları sırayla yaptığı ve ne zaman bitmiş sayıldığı yazar.

Durum: 2026-10-28 tarihinde taslak olarak yazıldı; yeni site kurmanın adımları 2026-11-28'de kart 0343 ile tarife çevrildi (`komutlar/kurulus-tarifi.mts`). Komutlar henüz yazılmaz. Her iş önce birer kez bu tarife göre elle yapılır, elle yaparken öğrenilenler buraya eklenir, komut ondan sonra yazılır. Yeni site kurma 2026-11-05'te Örnek Mağaza'da, o güne kadar yapılabilen adımlarıyla bir kez elle izlendi (kart 0023, aşağıda "Elle yaparken"). Klasör ve dosya adları karar 0015 ile kesinleşti (`.claude/rules/klasor-duzeni.md`).

**Teslim**, mağaza sahibine yönetim panelini ve kendi hesabını vermektir, kodu ya da sunucuyu vermek değildir. Site ve yazılım devredilmez: ayrılan mağazaya verisi paket olarak verilir ve mağazası kapatılır; ikisi bu üç komutun dışındadır (karar 0261).

## Üç komutun ortak kuralları

- **Bir seferde bir site.** Hiçbir komut birden çok siteye birlikte dokunmaz (değişmez kural 3).
- **Önce sor, sonra yap.** Komut bütün sorularını başta sorar, cevapların özetini gösterir ve onay alır. İşin ortasında yeni soru çıkmaz, çıkarsa komut durur.
- **Ürün kararını sorar, teknik kararı kendi verir.** Siteden siteye değişebilen bir davranışı karar olarak sormaz. Ayar şemasındaki varsayılanı gösterir, bu site için önerdiği değeri söyler, değiştirmek isteyip istemediğini sorar.
- **Kontrol geçmezse durur.** Bir test ya da kontrol kırmızıysa komut sonraki adıma geçmez, eksikleri liste olarak söyler. Kontrolü atlatan bir seçeneği yoktur.
- **Geri alınamaz adımda ayrıca onay ister.** Alan adı bağlamak, siteyi satışa açmak, mağaza sahibine e-posta göndermek gibi adımlardan hemen önce bir kez daha sorar.
- **Gizli bilgiyi kayda yazmaz.** Veritabanı şifresi, durum ucu anahtarı gibi bilgiler sunucuda sitenin kendi gizli bilgi dosyalarında durur, site klasörüne ve GitHub'a girmez (karar 0031).
- **Kendi çalışma kopyasında çalışır.** Site klasöründeki değişiklik ayrı bir kopyada yapılır, kontrollerden geçince kaydedilir ve ana dala alınır.
- **İz bırakır.** Her çalıştırma yayın kaydına (sahip paneli buradan okur) ve tarihçeye bir giriş yazar: hangi site, ne yapıldı, sonuç.

## 1. Yeni site kurmak

### Ne zaman kullanılır

- Yeni bir mağazayla anlaşıldığında, onun sitesini açmak için.
- Yeni bir demo ya da deneme sitesi gerektiğinde.

Var olan bir siteyi değiştirmek için kullanılmaz. Kurulan site satışa açık değildir, yalnız deneme adresinde çalışır. Satışa açmak teslimin işidir.

**Önkoşul:** Çekirdeğin yayınlanmış en az bir sürümü olmalı. Yayınlanmış sürüm, `cekirdek/surum-notlari/` klasöründe notu olan sürümdür. Site gerçek bir mağazaysa yurt dışı veri aktarım belgelerinin şablonu hazır olmalı (karar 0009).

### Sorduğu sorular

1. **Mağazanın adı ne?** Vitrinde ve panelde görünen ad. Kod adı (`ornek-magaza` gibi) ve sipariş numarası öneki (`ORN` gibi) bu addan önerilir.
2. **Gerçek mağaza mı, demo mu?** Demo sitede sahte ürünler yüklenir, site arama motoruna kapalı kalır, teslim edilmez.
3. **Hangi tema?** Hazır temalardan biri. Ardından: "Mağaza sahibi temayı değiştirebilsin mi?" (önerilen: evet; özel tasarlanan mağazada hayır).
4. **Sipariş numarası öneki ve başlangıcı uygun mu?** Önerilen önek mağaza adından üç harf, başlangıç 1001. Bunlar satış başladıktan sonra değiştirilmemeli, o yüzden kurulumda sorulur.
5. **Varsayılandan farklı olacak bir ayar var mı?** Komut mağaza sahibinin ayarlarının başlangıç değerlerini liste olarak gösterir (ödeme yöntemleri, kapıda ödeme seçenekleri, kargoya verme süresi, iade kargosunu kim öder gibi) ve bu site için önerisini söyler. Bunları sonra mağaza sahibi panelden değiştirebilir.
6. **Logo hazır mı?** Hazır değilse mağaza adından geçici bir yazı logosu kullanılır, mağaza sahibi sonra panelden yükler.
7. **Mağaza bilgileri hazır mı?** Ünvan, adres, telefon, e-posta, vergi dairesi ve numarası. Yasal metinler bunlarla dolar. Hazır değilse boş bırakılır, teslimden önce tamamlanması gerekir.

Eklenti sorulmaz. Katalogdaki bir eklenti ayrıca istenmedikçe kurulmaz.

Komutun soruları (kart 0350, karar 0212) bu listeden şöyle ayrılır: mağaza bilgileri (7. soru) sorulmaz, kişisel veri taşıyabildikleri için panelin Mağaza bilgileri ekranından girilir. Gerçek mağazada mağaza sahibinin adı ve e-postası sorulur, panele davet hazırlanır; başlanacak demo ve örnek ürünlerin gelip gelmeyeceği sorulur, demo Demolar ekranının içe aktarmasıyla uygulanır ve örnekler işaretli gelir. Kategoriler ve vergi sınıfları, eklentiler (kodu çekirdekte olan) ve altyapı sahibinin yönetici e-postası da sorulur. Listenin kendisi `pnpm yeni-site-kur --sorular` ile şemadan yazılır.

### Adımlar

Komut: `pnpm yeni-site-kur` (kart 0350, karar 0212); sorular `--sorular` ile, cevaplar kayda girmeyen dosyada, geri alınamaz ve başka siteleri etkileyen adımda durur, kaldığı yerden sürer. Teslim edilmemiş site `pnpm site-kaldir` ile kaldırılır. Planı `planlar/yeni-site-kur.md`. Tarifin tek tanımı `komutlar/kurulus-tarifi.mts`'tedir (kart 0343): adımlar, her adımın komutu ya da elle yapılma nedeni, öncekileri, denetimi ve geri alışı, sitenin klasörü ve sunucu kayıtları. "Yeni site kur" komutu (kart 0350) adımları oradan okur, sunucu denetimi yayındaki her sitenin sunucu kayıtlarını oradan ölçer. Aşağıdaki liste o tanımın metnidir; ikisi ayrışırsa tanım geçerlidir. Bugünkü durum 2026-11-28'de Örnek Mağaza'da ölçüldü.

| Adım | Ne yapar | Komut | Bugün |
|---|---|---|---|
| 1. Kod adı | Kod adı geçerli ve `siteler/` ile `sunucu/site-kullanicilari.json`'da kullanılmamış | `kodAdiKullanimHatalari` | komutlu |
| 1a. Kapasite | Sunucuda yeni sitenin iki kutusuna yer var: kullanılabilir bellek iki kutunun sınırının yarısından çok, disk %80'in altında ve en az 5 GB boş | `kapasiteHatalari` | komutlu (kart 0350) |
| 2. Numara | Site numarası numaralar dosyasına yazılır (kutu kullanıcısı 30000 + numara) | `pnpm yeni-site-kur` | komutlu (kart 0350): çalışma kopyasında, site klasörüyle aynı kayıtta |
| 3. Site klasörü | `kimlik.json`, `ayarlar.json` girdiden (ayarlarda varsayılanıyla aynı değer yazılmaz); başlangıç içeriği `baslangicDemosu` ayarındaki demo paketinden (`cekirdek/demolar/<kod>/`, karar 0203), sitede yalnız mağazanın kendi başlangıç dosyaları (`ayarlar.json`, `vergi.json`, `tema.json`); `KURALLAR.md`, `marka/`, `testler/`, `tema/` siteye özel | `pnpm yeni-site-kur` (`siteKlasorunuYaz`) | komutlu (kart 0350): kimlik, ayarlar, mağazanın başlangıç ayarları (kişisel veri taşıyabilenler hariç, karar 0212), vergi, tema, demosuz sitede kategoriler, logo, `KURALLAR.md` iskeleti; `testler/` ve `KURALLAR.md`'nin içeriği siteye özeldir, elle |
| 4. Doğrulama | Klasör ayar şemasından geçer | `pnpm site-dogrula` | komutlu; çalışma kopyasındaki çekirdeğin şemasıyla, kimlikteki sürümünkiyle değil |
| 5. Kayıt ve hat | Kaydedilir, ana dala alınır, gönderilir, hat yeşil beklenir | `pnpm yeni-site-kur` (`git push`, `pnpm hat-sonucu`) | komutlu; gönderme geri alınamaz, onay ister; hat sürerken komut durur, sonra yeniden çalıştırılır |
| 5a. Alan adı | Asıl adres varsa alan adında sunucuya bağlanır: alt adreste sitenin A ve AAAA kaydı (`altyapi: site <kod>` açıklamasıyla); kendi alan adında mağaza sahibi www'lu ve www'suz adın kayıtlarını açar (karar 0202) | `pnpm alan-adi --onayli` | komutlu; geri alınamaz, onay ister. Kendi alan adında komut açılacak kayıtları yazar. Kimlikteki asıl adres herkese açık ad sunucularında sunucuyu göstermeden yayın komutu durur; ön kapı da çözülmeyen adı eklemez |
| 5b. E-posta anahtarı | Gerçek mağazada e-posta hizmetinin sitenin anahtarı sunucudaki gizli bilgi klasörüne kurulur (karar 0225); site klasörünün ayarına `epostaHizmeti` ve `<kod adı>@posta.eticaretmagazasi.com` gönderen adresi tarif yazar | `pnpm sunucu-disaridan-gizli siteler/<kod adı> deneme EPOSTA_ANAHTARI` | komutlu (kart 0060); anahtarı altyapı sahibi Resend'de açar (yalnız gönderim izni, posta alan adına sınırlı, adı kod adı) ve `.env`'ye `EPOSTA_ANAHTARI_<KOD ADI>` satırıyla yazar; satır yoksa komut durur, yazılınca sürer. Demo sitede adım yok |
| 6. Yayın | Gizli bilgiler, hata izleme projesi, veritabanı ve kullanıcısı, veritabanı kutusunun site ağı, dosya klasörü, kutular, ön kapı satırı, yayın kaydı ve `etkin` | `pnpm yayinla siteler/<kod adı> deneme` | komutlu; ilk yayında veritabanı kutusu yeniden kurulur ve ortamdaki siteler birkaç saniye kesilir (kart 0355): onay ister |
| 6a. Destek hesabı | Sitenin destek hesabı (kart 0461, karar 0261): tam yetkili, şifresiz, yalnız destek yoluyla girilir; demo içe aktarmasını ister, mağaza sahibinin davetini gönderir. Kurulumun son adımı başka altyapı hesabı kalmadığını ölçer | `pnpm sunucu-destek-hesabi-ac` | komutlu; mağaza sahibi davetle gelir (karar 0212) |
| 6b. Demo | Gerçek mağazada seçilen demo Demolar ekranının içe aktarmasıyla, örnek ürünlü ya da ürünsüz; örnekler işaretli | `pnpm yeni-site-kur` (sunucudaki yönetici aracının `demo-iste`) | komutlu (kart 0350); demo seçilmezse ya da demo sitede adım yok |
| 6c. Mağaza sahibinin daveti | Mağaza sahibi rolüyle panel daveti; bağlantı altyapı sahibinin okuyabildiği dosyada, o iletir; 3 gün geçerli | `pnpm sunucu-sahip-daveti` | komutlu (kart 0350); süresi dolunca aynı komutla yenilenir (karar 0212) |
| 7. Yedek | Sitenin anahtar çifti, `sunucu/yedek/ayar.json` satırı, sunucuda sitenin yedek bilgisi, ilk yedek | `pnpm yedek-kur` | kısmen: açma anahtarının kopyası şifre yöneticisine elle konur; `sunucu/yedek/ayar.json` kayıt dışı değişiklik bırakır, ayrıca kaydedilir. Geri alınamaz: ilk yedek silme kilidiyle yazılır |
| 7a. Prova sunucusu | Sitenin prova betiği ve açma anahtarı prova sunucusunda (kök, 0400); her gece ikinci kopyadan prova, sonuç sahip panelinde (kart 0411, karar 0248) | `pnpm prova-sunucusu-kur --betikler`, `--anahtarlar` | komutlu; prova sunucusu yoksa atlanır. Anahtar ana sunucuya gitmez |
| 8. Hata izleme | Olay etiketli ve maskeli araca ulaşıyor | `pnpm hata-izleme-denemesi siteler/<kod adı>` | komutlu; ortamın veritabanı kutusunu kısa süre durdurur, aynı ortamdaki bütün siteler o arada veritabanısız kalır: onay ister |
| 9. Denetim | Sunucu denetimi (tarifin sunucu kayıtları dahil) ve panel | `pnpm sunucu-denetle`, `pnpm panel-denemesi siteler/<kod adı>` | komutlu; panel denemesi ilk yöneticinin yanında geçici bir yönetici açıp kapatır. Veri ayrımı denemesi (`pnpm sunucu-veritabani-denemesi`) ortamın denemesidir, veritabanı kutusunu yeniden kurup siteleri keser (kart 0355): kuruluşta çalıştırılmaz, sitenin veri ayrımını sunucu denetimi ölçer |
| 10. Yedek provası | İlk yedekten geri yükleme | `pnpm yedek-prova siteler/<kod adı> deneme --yeni` | komutlu; prova sitenin kendi kullanıcısıyla çalışır (kart 0068, karar 0206) |
| 11. Ana dal | Kalan kayıtlar (yedek ayarı) ve tarihçe girişi kaydedilip gönderilir | `pnpm yeni-site-kur` (kartlı işte `/is-bitti`) | komutlu; gönderme onay ister |

Sunucu kayıtları (bir site, bir ortam; `sunucuKayitlari`): gizli bilgi klasörü (kök, 0700) ve her gizli bilginin dosyası (kutu kullanıcısı, 0400), `site_<kod>` veritabanı ve kullanıcısı, `site-<ortam>-<kod>` ağı, yayın klasörü (kök, 0755) ve yayın kaydı (kök, 0644), trafiği alan yayının numarası (`etkin`, kök, 0644), dosya klasörü (kutu kullanıcısı, 0700; 0.15.0'dan eski yayında yok), ön kapı satırı (`/srv/altyapi/on-kapi/caddy/siteler/<kod>.caddy`, kök, 0644), gece yedeğinin site bilgisi (`/srv/altyapi/yedek/siteler/<ortam>/<kod>`, kök, 0400). Kutular yayına göre değişir, yayın kaydındadır. Betikle ölçülmeyen öteki kayıtlar (`digerKayitlar`): numaralar dosyasındaki satır, `sunucu/yedek/ayar.json` satırı, bilgisayardaki açma anahtarı, hata izleme projesi.

Asıl adres (karar 0202): girdi `asilAdres`, kimlikte `adresler.canli`. Alt adres `<ad>.eticaretmagazasi.com`, komut kod adını önerir; ayrılmış adlar (`ayrilmisAltAdlar`) verilemez. Kendi alan adı www'suz yazılır, www'lu hâli ona yönlenir. Asıl adres ön kapıya girince deneme adresi ona 308 ile yönlenir; sağlık ucu ve `robots.txt` deneme adresinde kalır. Asıl adres `aramaMotorlarinaAcik` ayarı kapalıyken arama motorlarına kapalıdır (satışa açılışta açılır).

Tarifte olmayanlar: deneme adreslerinin alan adı kaydı (joker kayıt, karar 0032; yeni site için dokunulmaz), sahip paneli (yok), ekran ölçümü (hatta, yayından sonra canlıda yok), mağaza sahibinin kendi hesabı (davetle o açar), dışarıdan gelen gizli bilgiler (kartla ödeme anahtarları, `cekirdek/kayitlar/disaridan-gizli-bilgiler.ts`; sunucuya kuruluşu canlıya geçişte, mağazanın sözleşmesiyle). Tablo ile tanımın aynı kalması yalnız disiplindir.

### Ne zaman bitmiş sayılır

- [ ] Site klasörü ana dalda ve ayar şemasından geçiyor.
- [ ] Kimlik dosyasında çekirdek sürümü yazıyor; teslim adımları gerçek mağazada "bekliyor", demoda "gerekmez".
- [ ] Sitenin ayrı veritabanı var, başlangıç değerleri yüklü.
- [ ] Site deneme adresinde açılıyor, arama motoruna kapalı, gerçek ödeme kapalı.
- [ ] Çekirdeğin ve sitenin testleri, veri ayrımı testi ve ekran ölçümü geçti.
- [ ] Sağlık ucunda çalışan sürüm kimlikteki sürümle aynı (sahip paneli yazılınca orada da görünür).
- [ ] Gece yedeği tanımlı, ilk yedek alındı, geri yükleme denendi.
- [ ] Hiçbir gizli bilgi kayda girmedi.
- [ ] Tarihçeye giriş yazıldı.

## 2. Bir siteyi güncellemek

Komut: `pnpm site-guncelle siteler/<kod-adi> [--surum=<sürüm>] [--onay=<adım>]` (kart 0403, 0436, karar 0236, 0246, 0252). Adımların tek tanımı `komutlar/guncelleme.mts`'tedir; aşağıdaki tablo onun metnidir, sırası testte denetlenir (`komutlar/testler/guncelleme.test.ts`).

### Ne zaman kullanılır

- Çekirdeğin yeni bir sürümü çıktığında, bir siteyi o sürüme geçirmek için.
- Güvenlik açığı kapatan bir sürüm çıktığında. Sahip paneli bu siteleri ayrıca işaretler, bunlar önce güncellenir.

Yalnız site klasörü değiştiğinde (örneğin altyapı sahibinin bir ayarı) bu komut değil, yayın komutu kullanılır. Birden çok sitenin sırası kart 0404'tedir; bu komut bir siteyi güncellemektedir.

**Sıra:** Her yeni sürüm önce Örnek Mağaza'ya gider (karar 0007). Başka bir site o sürüme ancak şu koşullarla geçer:

- Sürüm Örnek Mağaza'da en az 24 saat (güvenlik sürümünde 1 saat) kesintisiz yayında kalmıştır.
- Sürüm Örnek Mağaza'da ilk yayına girdiğinden son döneminin bitişinden 15 dakika sonrasına kadar bekçi uyarısı açılmamıştır. Açık uyarı her zaman durdurur.
  Bilerek yapılan bir denemenin (prova, bozma) olayına bağlı kapanmış uyarı sayılmaz: olay açıkken "bilerek yapılan deneme" diye işaretlenir (panelde ya da sunucu aracıyla), komut sayılmayan uyarıyı nedeniyle yazar (kart 0467, karar 0263). İşaret yalnız o olayın uyarılarını kapsar.
- Bu pencere bekçi uyarı kayıtlarının içindedir.

Komut bunu Örnek Mağaza'nın yayın kayıtlarından ölçer. Örnek Mağaza o arada daha yeni bir sürüme geçmiş olabilir (kart 0436, karar 0252).

### Sorduğu sorular

Komut soru sormaz. Hedef sürüm bu çekirdeğin sürümüdür; ana dal Örnek Mağaza'da bekleme süresini doldurmuş sürümden ilerlediyse o sürüm `--surum` ile verilir (kart 0436, karar 0252). Bu durumda yayının çekirdeği (görüntü, veritabanı değişiklikleri, demo paketleri) Örnek Mağaza'da o sürümü kuran yayının git kaydından alınır; komut, kilitler, kutu tanımı ve site klasörü ana daldandır. Site klasörü o kayıttakiyle aynı olmalıdır (kimlikteki sürüm dışında), parmak izi Örnek Mağaza'daki yayınınkiyle aynı olmalıdır. Bunlar önkoşulda, kimlik gönderilmeden ölçülür; yayın komutu aynı ölçümü yeniden yapar ve tutmazsa sunucuya dokunmadan durur. Yarım ya da geri dönülmüş güncelleme, `--surum` ile ya da seçeneksiz yeniden çalıştırılınca kendi hedefiyle sürer. Başta aradaki sürümleri, güvenlik sürümlerini, siteden istenenleri ve "yedekten" değişikliği yazar. Mağaza sahibine e-posta gitmez: aradaki sürümlerden biri mağaza sahibine görünürse panelde "Mağazanız güncellendi" bildirimi sürümlerin yenilik notlarıyla çıkar (karar 0246).

Satıştaki mağaza yalnız güncelleme saatinde yayınlanır (site ayarı `guncellemeSaati`, varsayılan 02.00–05.00 sitenin saat diliminde); saatin dışındaysa komut yayından önce durur, saatinde yeniden çalıştırılır. Büyük sürümde (ilk sayı artıyorsa) komut durur.

### Adımlar

| Sıra | Adım | Ne yapar | Onay |
|---|---|---|---|
| 1 | `onkosullar` | Hedef sürüm kimliktekinden yeni, çekirdekten yeni değil ve büyük sürüm aynı; site açık, çalışan sürüm ve etkin yayın kimliktekiyle aynı, bekçi son 15 dakikada rapor yazmış, son raporlarında sorun ve açık uyarı yok; Örnek Mağaza koşulu. Tutmazsa hiçbir şeye dokunmadan durur. Yalnız Örnek Mağaza'daki 24 saatlik (güvenlikte 1 saatlik) bekleme sürüyorsa durmaz: kimlik ve hat şimdi yapılır, bekleme `yedek` adımında ölçülür (kart 0468, karar 0264) | Yok |
| 2 | `istekler` | Aradaki sürümlerin siteden istedikleri (site klasörü, ayar, gizli bilgi) varsa altyapı sahibi yapar | Her zaman |
| 3 | `kimlik` | Kimlikteki sürümü yazar, kaydeder, ana dala alır ve gönderir. Yayın komutu kimlikteki sürümün kayıttaki çekirdekle aynı olmasını ister (kart 0041) | Her zaman |
| 4 | `hat` | Kontrol hattı yeşil: site klasörü hedef şemadan, çekirdeğin ve sitenin testlerinden geçer. Hat sürerken komut durur | Yok |
| 5 | `yedek` | Satıştaki mağazada güncelleme saati beklenir; önkoşullar yeniden ölçülür (hat ve saat beklenirken site ya da Örnek Mağaza bozulmuş olabilir); sitenin yedeği, "guncelleme-oncesi" türünde, dosyalarıyla. Yedekten sonra saat geçtiyse yedek saatinde yeniden alınır | Yok |
| 6 | `yayin` | `pnpm yayinla` (veritabanı değişiklikleri, sağlık kontrolü içeriden ve dışarıdan; sağlık geçmezse eski kutu çalışmaya devam eder). Yarıda kalan yayın yeniden yapılmaz, etkin yayından okunur | Yalnız "yedekten" değişiklikte |
| 7 | `gozlem` | 30 dakika, beş dakikada bir: sağlık ucu art arda iki kez düşmez, yayından sonra sitede bekçi uyarısı açılmaz, hata izlemede sunucudan yayından önceki yedi günde görülmemiş hata gelmez (iletideki sayılar silinerek). Tarayıcıdaki yeni hata yalnız söylenir | Yok |
| 8 | `bildirim` | Aradaki sürümlerden biri mağaza sahibine görünürse panel bildirimi, bir kez | Yok |
| 9 | `kayit` | Sahip panelinin okuduğu güncelleme kaydına (`/srv/altyapi/okuma/guncelleme/<ortam>/<kod>.jsonl`) bir satır; tarihçe satırını yazar | Yok |

Yapılan adımlar `sunucu/olusan/guncelleme/<kod>.durum.json`'dadır: komut yeniden çalıştırılınca kaldığı yerden sürer (gönderilmiş kimlik yeniden gönderilmez, yarıda kalan gözlem başladığı andan sürer). Biten güncellemenin durumu silinir. Sonuç güncelleme kaydına yazılamazsa (bağlantı koptu) sonraki çalışma yalnız kaydı yeniden yazar. Tarihçeyi komut kaydetmez: gönderilmemiş kayıt sonraki yayının hat kilidini durdururdu; satırı altyapı sahibinin sıradaki kaydına girer.

Komut yapmaz, yalnız disiplindir: veritabanı değişikliğinin canlının kişisel bilgileri silinmiş kopyasında denenmesi (kart 0403'ün elle güncellemesinde de yapılamadı), canlıda ekran ölçümü.

Geri dönüş: Gözlemde site bozulursa komut yalnız bu siteyi `geriDon` ile önceki yayına döndürür, etkin yayının eski sürümde olduğunu ölçer ve durur (sonuç `geri-donuldu`); dönülen yayın kendi kutu tanımını, site klasörünü ve görüntüsünü kullanır (karar 0035). Kimlikteki sürüm ana dalda yeni sürümde kalır; geri dönülmüş ya da yayını düşmüş güncellemeden sonraki güncelleme çalışan sürümden başlar. "Yedekten" değişiklikte ya da geri dönüşün koşulu tuttuğunda (karar 0244, 0245) dönülmez, sonuç `ileri-duzeltilecek`: düzeltme yeni bir sürümle gelir. Yayın başarısızsa (`yayin-basarisiz`) eski kutu zaten çalışır. 5. adımdaki yedek veri bozulmasına karşıdır: `pnpm yedek-geri-yukle` veriyi getirir ama bugünkü kodla açar.

### Ne zaman bitmiş sayılır

- [ ] Kimlik dosyasında yeni sürüm yazıyor ve ana dalda.
- [ ] Sahip panelinde çalışan sürüm ile kimlikteki sürüm aynı.
- [ ] Hat, sağlık kontrolü ve 30 dakikalık gözlem geçti.
- [ ] Güncellemeden hemen önce alınan yedek duruyor.
- [ ] Yayın kaydında, güncelleme kaydında ve tarihçede giriş var.
- [ ] Güvenlik güncellemesiyse sahip panelindeki işaret kalktı.

## 3. Bir siteyi mağaza sahibine teslim etmek

### Ne zaman kullanılır

- Kurulmuş ve denenmiş bir gerçek mağaza sitesi, sahibine verilip satışa açılacağı zaman. Her sitede bir kez kullanılır.

Demo sitede kullanılmaz, Örnek Mağaza teslim edilmez. Teslimde mağaza sahibine panel ve kendi hesabı verilir, kod ve sunucu verilmez (karar 0014).

Teslimden sonrası (ilk giriş, sınırlar, destek erişimi, yenilikler, kendi alan adına geçiş, ayrılan mağaza): `planlar/teslim-sonrasi.md` (karar 0261).

### Sorduğu sorular

1. **Hangi site?** Yalnız "teslim edilmedi" durumundaki gerçek mağazalar listelenir.
2. **Mağaza sahibinin telefonu?** Ad ve e-posta kurulumda sorulur (karar 0212). Telefon iki aşamalı giriş için gerekebilir.
3. **Hangi alan adı?** Alan adının kimin adına kayıtlı olduğu ve yönetimine erişimimiz olup olmadığı da sorulur. Alan adı bağlamak geri alınamaz sayılır, ayrıca onay alınır.
4. **Satışa ne zaman açılsın?** Hemen ya da belirli bir tarihte. O tarihe kadar vitrinde bakım modu ("Yakında açılıyoruz") görünür, mağaza sahibi panelde çalışabilir.
5. **Yasal metinler mağaza sahibinin hukukçusuna kontrol ettirildi mi?**
6. **Yurt dışı veri aktarım belgeleri imzalandı ve Kurum'a bildirildi mi?** Aktarımların listesi karar 0225'te: Almanya (sunucu, veritabanı, yedekler; karar 0009) ve ABD (e-postalar, Resend).

5. ve 6. sorunun cevabı "hayır" ise komut satışa açmaz. Mağaza sahibi hesabı yine açılabilir, site bakım modunda kalır.

### Adımlar

1. Ön kontrolleri çalıştırır (`pnpm acilis-kontrolu <site klasörü>`, kart 0374, karar 0224; kurallar `komutlar/acilis-kurallari.mts`, komutun maddeleri aşağıdakilerin ölçülen hâlidir). Biri bile geçmezse eksikleri liste olarak söyler ve satışa açma adımlarına geçmez:
   - site kurulmuş, son kontrolleri yeşil, son güncellemesi başarılı;
   - mağaza bilgileri (ünvan, adres, iletişim, vergi bilgileri) dolu;
   - yasal metinler doldurulmuş ve kontrol edilmiş;
   - en az bir ödeme yöntemi açık, bilgileri dolu (örneğin havale için banka hesabı);
   - kargo ücreti ve kargoya verme süresi girilmiş;
   - e-posta hizmeti bağlı (`epostaHizmeti`), gönderen alan adının SPF (hizmetin `send.` alt adında), DKIM ve DMARC kayıtları var, deneme e-postası ulaşıyor (karar 0225);
   - sitede sahte ürün ya da deneme siparişi kalmamış (örnek işaretli ürün yok: Ürünler'in "Örnek ürünler" süzgeci boş, karar 0212);
   - yurt dışı veri aktarım belgeleri tamam.
   - yasal metinler çekirdeğin güncel şablonunda: şablondan alınmış metinde şablonun yeni sürümü kalmamış; mağaza sahibinin kendi yazdığı metinde yeni sürüm uyarı olarak söylenir, mağaza sahibine iletilir (kart 0383, karar 0242);
   - yönetici bildirimlerinin alıcıları (sipariş ayarları; boşsa tam yetkili bütün yöneticiler) e-posta alan alan adlarında ve altyapı sahibince onaylı: kısaltılmış liste gösterilir, doğruysa `pnpm acilis-kontrolu <site klasörü> --alicilari-onayla` özetini kimliğe yazar (kayıt ve yayın gerekir); liste değişince yeniden sorulur (kart 0383, karar 0242).
2. Baştan sona bir sipariş dener: sepete ekleme, ödeme, sipariş e-postası, panelde görünme, iptal ve stoğun geri dönmesi. Deneme adresi ile asıl adres aynı kutuya ve aynı veritabanına gider (karar 0202), bu yüzden deneme siparişi ilk numarayı alır ve iptal edilmiş olarak listede kalır (kart 0375).
3. Cevapların ve kontrol sonuçlarının özetini gösterir, onay alır.
4. Mağaza sahibi hesabına bakar (karar 0212): hesap kurulumdaki davetle açılmış ve iki aşamalı giriş kurulmuş olmalı. Davet kabul edilmediyse yenilenir (`pnpm sunucu-sahip-daveti`), bağlantı mağaza sahibine iletilir.
5. Alan adını siteye bağlar (ayrı onayla), şifreli bağlantı sertifikasını kurar, deneme adresinden yeni adrese yönlendirme ekler.
6. Satış tarihi gelmediyse siteyi bakım modunda bırakır. Geldiyse satışa açar: bakım modu kapanır, site arama motoruna açılır, site haritası gönderilir.
7. Canlı adreste sağlık kontrolünü, güvenlik kontrollerini ve ekran ölçümünü çalıştırır. Canlıda ekran ölçümünün komutu yok; kart 0375'te tek seferlik betikle yapıldı.
8. Kimlik dosyasına teslim durumunu (`teslimDurumu`: mağaza sahibi hesabı, aktarım belgeleri, hukukçu onayı) ve teslim gününü (`teslimTarihi`, YYYY-AA-GG; kart 0382) yazar. Teslim tarihi yalnız gerçek mağazada ve mağaza sahibinin hesabı tamamken yazılır; yazılmışsa site teslim edilmiştir ve `pnpm site-kaldir` onu kaldırmaz.
9. Mağaza sahibine teslim e-postasını gönderir (ayrı onayla): panel adresi, ilk giriş, ilk günlerde yapacakları, yardım içeriği.
10. Kaydeder, ana dala alır, tarihçeye yazar.

### Ne zaman bitmiş sayılır

- [ ] Ön kontrollerin hepsi geçti.
- [ ] Mağaza sahibi panele kendi hesabıyla girdi ve iki aşamalı girişi kurdu.
- [ ] Site kendi alan adında şifreli bağlantıyla açılıyor, deneme adresi oraya yönleniyor.
- [ ] Satış tarihi geldiyse site satışta ve arama motoruna açık; gelmediyse bakım modunda ve açılış tarihi sahip panelinde görünüyor.
- [ ] Kimlik dosyasında "teslim edildi" ve tarih yazıyor, ana dalda.
- [ ] Sahip panelinde site canlı ve teslim edilmiş görünüyor.
- [ ] Teslim e-postası gitti.
- [ ] Tarihçeye giriş yazıldı.

## 4. Yedeklerden sunucu kurmak

`pnpm felaket-kur --prova|--gercek [--ana-dustu] [--onayli] [--adim-onayi=<kod>]` (kart 0445, karar 0260). Tarifi `planlar/felaket-kurulumu.md`, adımları ve süzgeci `komutlar/felaket-kurulumu.mts`, akışı `komutlar/felaket-yurutucu.mts`.

- Onaysız hiçbir sunucuya dokunmaz. Yedekleri ve gizli kopyayı ikinci kopyadan okuyup her adımın ve her sitenin planını yazar.
- `--onayli` adımları sırayla yürütür. Yarıda kalırsa aynı komut kaldığı adımdan sürer; site adımları site site sürer.
- Gerçek kipte adresler ve bağlama adımı ayrıca `--adim-onayi` ister.
- Bağlama adımı bugün elle yapılır (`planlar/felaket-provasi.md`).
- Sonunda adım adım süreler yazılır.

## Elle yaparken

Her komut yazılmadan önce bir kez elle yapılır:

- yeni site kurmak: ilk kez Örnek Mağaza kurulurken;
- güncellemek: çekirdeğin ikinci sürümü çıkınca, Örnek Mağaza'da;
- teslim: ilk gerçek mağazada.

Elle yaparken bu tarifin adımları sırayla izlenir. Eksik, fazla ya da yanlış sıradaki adım buraya not edilir. Komut, düzeltilmiş tarife göre yazılır.

### Yeni site kurmak: ilk kez elle, Örnek Mağaza (kart 0023, 2026-11-05)

Kurulan: Örnek Mağaza, çekirdek `0.1.0` ile `https://ornek-magaza.deneme.eticaretmagazasi.com` adresinde. Adımlar sırayla:

| Adım | Ne oldu |
|---|---|
| Sorular | Ad, tür (demo), kod adı ve sipariş numarası öneki (`ORN`, başlangıç varsayılan 1001) Örnek Mağaza'nın klasöründe zaten vardı (kart 0010). Şemadaki öteki bütün ayarlar (ülke, dil, para birimi ve biçimi, saat dilimi, ölçü birimleri, sipariş başlangıcı, tema değiştirilebilir mi, vitrinde altyapı adı) varsayılanında kaldı. Hazır tema, logo ve mağaza bilgileri sorulamadı: temalar, marka dosyaları ve mağaza bilgisi alanları henüz yok. Mağaza sahibinin ayarları da yok; şemada yalnız altyapı sahibinin ayarları var. |
| 1. Kod adı | `ornek-magaza`. Başka sitenin kullanmadığını bugün `sunucu/site-kullanicilari.json` ve `siteler/` klasörü gösteriyor; ikisine birlikte bakan bir kontrol yok. |
| 2. Özet ve onay | Kullanıcı kartın planını onayladı. |
| 3. Çalışma kopyası | `.claude/worktrees/0023`. Kopyada `.env` yoktur; veritabanı testleri için ana klasördeki `.env` kopyaya alınır (kayda girmez). |
| 4. Site klasörü | Yalnız `kimlik.json`, `ayarlar.json`, `KURALLAR.md` var. Kimliğe deneme adresi yazıldı; adres ön kapının kod adından ürettiği adresle aynı olmalı, testi `komutlar/testler/on-kapi.test.ts`. `baslangic/`, `marka/`, `testler/` açılmadı: içine konacak tema, ürün, logo ve siteye özel kural yok. |
| 5. Doğrulama | `pnpm site-dogrula` geçti. Klasör "kimlikte yazan sürümün şemasıyla" değil, çalışma kopyasındaki çekirdeğin şemasıyla doğrulanıyor; ikisi bugün aynı (0.1.0). Sürümler ayrışınca bu adım o sürümün kaydını kullanmalı. |
| 6. Kayıt ve hat | Kart dalı GitHub'a gönderildi, hat yeşil geçti. Tarifin ilk hâlinde bu adım yoktu. |
| 7. Yayın | `pnpm yayinla` gizli bilgiyi, veritabanını, hata izleme projesini ve yayını tek komutta yaptı. Tarifin ilk hâlindeki 6 ve 7. adım ayrı komut değil, yayının parçası. |
| 8. Depo, yedek, kontroller | Yapılamadı: dosya deposu (ürün görseli yok), gece yedeği (kart 0024) ve zamanlanmış kontroller henüz yok. Hata izleme etiketi yayın komutunun içinde. |
| 9. Hata izleme | `pnpm hata-izleme-denemesi` yeşil. |
| 10. Kontroller | Sağlık: yayın komutu içeriden ve dışarıdan ölçtü; `pnpm sunucu-denetle` artık her yayındaki sitenin adresini, arama motorlarına kapalılığını ve sağlık ucundaki sürümü ölçüyor. Beklenen sürüm bilgisayardaki kimlikten değil, sunucudaki etkin yayının kaydından okunur: kimlik bir sonraki sürüme geçmişken eski yayın çalışıyorsa öteki sitelerin yayını durmamalı (bağımsız kontrol buldu). Çekirdeğin testleri hatta geçti. Sitenin kendi testleri yok. Veri ayrımı: `pnpm sunucu-veritabani-denemesi` yeşil (sunucuda iki site birbirinin veritabanına giremiyor). Ekran ölçümü kurulmadı. |
| 11. Sahip paneli | Yapılamadı: sahip paneli yok. |
| 12. İlk yedek | Yapılamadı: kart 0024. |
| 13. Kayıt ve tarihçe | Kart dalı ana dala alınır, tarihçeye `/is-bitti` yazar. |

Öğrenilenler, komut yazılırken uyulacak:

- **Sıra:** Yayın komutu kurma tarifinin ortasını kendisi yapıyor. Kurma komutu yayın komutunu çağırmalı, onun adımlarını yeniden yazmamalı.
- **Hat:** Yayın yalnız GitHub'da yeşil geçmiş kayıtla yapılır. Kurma komutu site klasörünü kaydedip gönderdikten sonra hattı beklemeli; gönderme kullanıcının onayını ister.
- **Sürüm:** "Yayınlanmış sürüm" ancak sürüm notuyla tanımlı oldu. Notun varlığını ve biçimini `cekirdek/testler/surum-notlari.test.ts` denetliyor. Aynı numarayla farklı çekirdeğin yayınlanabilmesi ayrı bir iştir (kart 0040).
- **Adres:** Deneme adresi kimlikte belge olarak, ön kapıda kod adından üretilerek iki yerde duruyor. Kurma komutu adresi kimliğe kendisi yazmalı; adres yoksa ya da farklıysa test yakalar (`kimlikAdresiHatasi`, `komutlar/on-kapi.mts`).
- **Ölçüm:** Yayından sonra sağlık kontrolü yalnız yayın anında değil, her sunucu denetiminde de çalışıyor. Bu yüzden ayrı bir "sağlık kontrolü" adımı komutta denetim çağrısı olur.
- **Kimlik ile çalışan sürüm:** Sunucu denetimi çalışan sürümü yayın kaydıyla karşılaştırır, kimlikle karşılaştırmaz. Bir site geri dönünce ya da yayını düşünce kimlik sonraki sürümde kalabilir; bugün bunu hiçbir ölçüm söylemez. Farkı sahip paneli göstermeli (karar 0011), güncelleme komutu da 1. adımda bu farkta durmalı.
- **Henüz yapılamayanlar:** Tarifin 4 (`baslangic/`, `marka/`, `testler/`), 8, 11 ve 12. adımları ve ekran ölçümü. Her biri ilgili parça yazılınca bu tabloya işlenir.
- **Kart 0343 (2026-11-28) ile kapananlar:** 4. adımın parçaları var (`baslangic/`, `marka/`, `testler/` Örnek Mağaza'da), 8. adım `pnpm yedek-kur`, 12. adım `pnpm yedek-prova` (kart 0068'e bağlı), hata izleme etiketi ve dosya klasörü yayın komutunda, sağlık her denetimde. Açık kalan: 11. adım (sahip paneli yok) ve yayından sonra canlıda ekran ölçümü. Güncel adımlar yukarıdaki tablodadır.

### Bir siteyi güncellemek: ilk kez elle, Örnek Mağaza (kart 0041, 2026-11-05)

Güncellenen: Örnek Mağaza, çekirdek `0.1.0` → `0.2.0` (ana sayfada "Yakında açılıyoruz." yazısı, yeni site ayarı). Veritabanı değişikliği yoktu. Canlı ortam olmadığı için güncelleme deneme adresinde yapıldı. Ardından geri dönüş ve yeniden yayın denendi.

| Adım | Ne oldu |
|---|---|
| 1. Şu anki durum | Sağlık ucu `0.1.0`, ana daldaki kimlik `0.1.0`; site açık, son denetim yeşil. |
| 2. Örnek Mağaza hedef sürümde mi | Güncellenen site Örnek Mağaza olduğu için geçilmedi. |
| 3. Çalışma kopyası | `.claude/worktrees/0041`. |
| 4. Büyük sürüm | Değil (orta sürüm); site klasöründe yalnız yeni ayarın değeri ve kimlikteki sürüm değişti. |
| 5. Doğrulama | `pnpm site-dogrula` geçti. |
| 6. Veritabanı değişikliği denemesi | Değişiklik yoktu. Kişisel bilgileri silinmiş kopya da henüz yok (kontrol tablosunda "kurulmadı"). |
| 7. Testler | Birim, tarayıcı ve hat testleri geçti. Önce bilgisayarda bakıldı, kullanıcı onayladı; üç genişlikte yana kayma yok. |
| 8. Kimlikte sürüm | Yayından önce kaydedilmek zorunda: yayın komutu kimlikteki sürümün kayıttaki çekirdekle aynı olmasını ister. Tarifin ilk hâlinde bu adım deneme yayınından sonraydı; sıra düzeltildi. |
| 9. Deneme adresinde yayın | Tek ortam deneme olduğu için 9 ve 11. adım aynı yayın oldu. |
| 10. Yedek | Yapılamadı: gece yedeği ve yedek komutu yok (kart 0024). |
| 11. Yayın | `pnpm yayinla` yayın 4'ü açtı. Sağlık içeriden ve dışarıdan `0.2.0`. |
| 12. Sağlık ve ekran ölçümü | Sağlık geçti; `pnpm sunucu-denetle` yeşil. Ekran ölçümü kurulmadı, üç genişlik elle bir betikle ölçüldü. |
| 13. Sahip paneli | Yapılamadı: sahip paneli yok. |
| 14. Bir saat hata izleme | Hata izleme denemesi yeni sürümle yeşil. Bir saat boyunca "bu siteye ait yeni hata"yı soran bir komut yok; yönetim ekranından (`pnpm hata-izleme-ac`) elle bakılabilir. |
| 15. Mağaza sahibine e-posta | Demo site, gerekmedi. |
| 16. Ana dala alma | Kart dalı ana dala alınır, tarihçeye `/is-bitti` yazar. |
| Geri dönüş | `pnpm geri-don` yayın 3'e döndü: yazı kalktı, sağlık `0.1.0`. Kimlik ana dalda `0.2.0` kalırken denetim yeşil kaldı, çünkü denetim beklenen sürümü yayın kaydından okuyor (kart 0023). Ardından aynı kayıtla `pnpm yayinla` yayın 6'yı açtı, yazı geri geldi. |

Öğrenilenler, komut yazılırken uyulacak:

- **Sıra:** Kimlikteki sürüm yayından önce kaydedilir (tarifte düzeltildi, 8. adım). Komut: kimliği değiştir, kaydet, hattı bekle, yayınla.
- **Sürüm:** Çekirdekteki her yayınlanan değişiklik yeni bir sürüm ve not ister. Aynı numarayla farklı çekirdeğin yayınlanmasını henüz bir şey durdurmuyor (kart 0040).
- **Ayar ve eski sürüm:** Yeni bir ayar eski sürümün şemasında yoktur, eski sürüm o ayarla açılmaz. `pnpm geri-don` eski klasörü kullandığı için etkilenmez; elle eski sürüme dönülürken ayar da kaldırılmalı. Sürüm notunun "Sitelere etkisi" bölümü bunu söylemeli.
- **Hata izleme:** "Yayından sonra bu siteye ait yeni hata var mı" sorusunu cevaplayan bir komut gerekir (14. adım). Bugsink'in okuma ucu bunu verebilir.
- **Henüz yapılamayanlar:** 6 (kişisel bilgisi silinmiş kopya), 10 (yedek), 13 (sahip paneli), ekran ölçümü ve 14'ün komutu.

### Bir siteyi güncellemek: elle, Örnek Mağaza 0.89.0 → 0.92.0 (kart 0403, 2026-12-03)

Kart 0403'ün "önce elle" maddesi Örnek Mağaza'da yapıldı (kullanıcı kararı: Tema Galerisi sunucuda yok). Aradaki sürümlerde veritabanı değişikliği ve siteden istenen bir şey yoktu. Saatler UTC.

| Adım | Ne oldu |
|---|---|
| 8. Kimlikte sürüm | Kimlik `0.92.0` olarak kaydedildi (dbcd6afa). |
| 10. Yedek | 23:51:52'de elle yedek (`20261203T235152Z-elle.dump.age`). |
| 11. Yayın | `pnpm yayinla` 23:52–23:55:31, yayın 21. Yayın kilidi ana klasördeki son kaydın yeşil hattan geçmiş olmasını ister. O sırada gönderilmemiş bir kayıt vardı, bu yüzden sahip panelinin yayını ayrı bir çalışma kopyasından yapıldı. |
| 12. Sağlık ve ekran ölçümü | Sağlık ve `pnpm sunucu-denetle` yeşil. Canlıda ekran ölçümü yine yok. |
| 13. Sahip paneli | Siteler ekranı Örnek Mağaza'yı 0.92.0'da gösterdi, 23:58'deki bekçi turu yeşildi. |
| 14. Bir saat gözlem | Yayından 00:56'ya kadar 13 bekçi turunun hepsi Örnek Mağaza'da yeşil: site açık, sertifika, yedek, kuyruk, hatalı işler, e-posta (prova 00:18'de yeşil). Uyarı açılmadı. Hata izleme aracında yayından sonra tek olay var: 00:00:12'de dosya temizliğinin gece raporu ("dosya deposunda bakılması gereken dosyalar var", 420 kayıtsız dosya). Bu rapor 30 Kasım'dan beri her gece aynı sayıyla geliyor, güncellemeyle gelmedi (kart 0416). 2026-12-04 02:40'ta yeniden okundu: başka olay ve sorunlu bekçi turu yok. Gözlem yayın anında beklenmedi, sonradan hata izleme aracından (`sonOlaylariOku`, sınır yayının başlangıcı) ve sahip panelinin bekçi raporlarından okundu. |
| 15. Mağaza sahibine e-posta | Demo site, gerekmedi. |

Öğrenilenler, komut yazılırken uyulacak:

- **Gözlemin kaynağı:** Bir saatlik gözlem yeni bir araç istemiyor. Bekçi raporları (sitenin her kontrolü beş dakikada bir) ve hata izleme aracının yayından sonraki olayları yetiyor. Komut gözlemi bu ikisinden okur.
- **Bilinen olay:** Gözlem, yayından önce de gelen olayı yeni hatadan ayırmalı. Örnekte her gece gelen temizlik raporu ilk bakışta yeni hata gibi görünüyordu. Komut olayı yayından önceki günlerle karşılaştırır, önceden de geliyorsa ayrı söyler.
- **Öteki siteler:** Aynı saatte Toprak Atölye'nin üç kontrolü "ölçülemedi" (durum ucu cevap vermedi). Site 0.85.0'da, durum ucu 0.89.0'la geldi; güncellemeyle ilgisi yok. Gözlem yalnız güncellenen sitenin kontrollerine bakar.
- **Henüz yapılamayanlar:** 6 (kişisel bilgisi silinmiş kopya) ve canlıda ekran ölçümü.

### Teslim: ilk kez elle, Toprak Atölye (kart 0375, 2026-12-01)

Teslim edilen: Toprak Atölye, çekirdek `0.85.0`, asıl adres `https://seramik.eticaretmagazasi.com`. Örnek mağazadır (satıcısız, karar 0227): satıcı bilgileri ve banka hesabı uydurma, vitrinde "Bu bir örnek mağazadır, siparişler işleme alınmaz." duyurusu, gerçek para geçen ödeme denenmedi.

| Adım | Ne oldu |
|---|---|
| Sorular | Kullanıcıya soruldu: örnek mağaza işareti (kimlikte `saticisiz`, kart 0381), demo ürünler kaldırılıp yerine kullanıcının görselleriyle beş "(örnek)" ürün, havale açık ve kapıda ödeme kapalı, arama motorlarına kapalı. 5. ve 6. soru satıcısız mağazada uygulanmaz. Telefon sorulmadı: iki aşamalı giriş doğrulama uygulamasıyla. |
| 1. Ön kontroller | `pnpm acilis-kontrolu` önce sitenin eski çekirdeğinde ölçemedi; 0.85.0 yayınından sonra bütün maddeler geçti, beyan "uygulanmaz". Ölçmediği iki eksik elle bulundu: KVKK metninde şablonun yeni sürümü vardı (panelden şablona geçildi, sürüm 2) ve yönetici bildirimleri ekipteki uydurma yonetici@ adresine de gidip geri döndü (alıcılar mağaza sahibinin adresine indirildi). İkisinin ölçümü kart 0383. |
| 2. Deneme siparişi | Vitrinden üye olmadan havaleyle TOP-1001 (409,80 ₺), mağaza sahibinin davet adresiyle. "Siparişiniz alındı" ve "iptal edildi" e-postaları Resend'de teslim edildi; panelde göründü; stok 12 → 11, panelden iptal, stok 12. Deneme siparişi aynı veritabanında olduğu için ilk numarayı aldı (tarifte düzeltildi). |
| 3. Özet ve onay | Kullanıcı satışa açılışı onayladı ("Evet, satışa aç"). |
| 4. Mağaza sahibi | Deniz Arslan daveti kabul etti, iki aşamalı girişi kurdu, paneli bilgisayar ve telefonda gezdi: yasal metinler, çerezler ve ölçüm, müşterinin onayları, vitrin duyurusu, sözleşme. Panel işleri altyapı tarafında geçici bir yöneticiyle panel uçlarından yapıldı, hesap iş bitince kapatıldı. |
| 5. Alan adı | Kendi alan adı istenmedi; asıl adres altyapının alt adresi (karar 0202), kart 0352'de bağlandı. |
| 6. Satışa açma | `ayarlar.json`'da `satisaAcilis: acik`, kayıt, hat ve yayın. Hat iki kez yalnız ürün sayfasının hız ölçümüyle (2508 ms, sınır 2500; kart 0249) kırmızıydı; kullanıcı kararıyla yeniden çalıştırıldı, ikinci denemede yeşil. Arama motorlarına kapalı kaldı (satıcısız mağaza). |
| 7. Canlı ölçüm | `pnpm sunucu-denetle --hizli` yeşil, sağlık 0.85.0. Ekran ölçümü tek seferlik betikle: 11 sayfa türü 390 ve 1280 px'te yana kaymasız, konsol hatasız, axe ihlalsiz. Sunucu yükü önce 0,05 ve 1733 MB, sonra 0,11 ve 1774 MB; Örnek Mağaza denetimde yeşil. |
| 8. Kimlik | `teslimDurumu`: mağaza sahibi hesabı `tamam`, aktarım belgeleri ve hukukçu onayı `gerekmez` (satıcısız). Teslim tarihi alanı o gün yoktu; kart 0382'yle 2026-12-02'de `teslimTarihi: 2026-12-01` yazıldı. |
| 9. Teslim e-postası | Ayrı onayla; kartın sonucunda. |
| 10. Kayıt | Kart dalı ana dala alınır, tarihçeye `/is-bitti` yazar. |

Öğrenilenler, komut yazılırken uyulacak:

- **Çekirdek sürümü önce:** Açılış kontrolünün site içi ölçümü sitenin çalışan çekirdeğinde yapılır; teslim, site güncel çekirdekte yayınlandıktan sonra başlar.
- **Hız ölçümünün sınırı:** Satışa açma yayını hız ölçümünün sınırdaki sayfasında iki kez durdu. Teslim komutu hattı yeniden çalıştırmayı kendisi seçmemeli, kullanıcıya sormalı.
- **Geçici yönetici:** Altyapı sahibinin panel işi için açılan hesabın oturumu iş sırasında düşebilir; kod gizlisi iş bitene kadar 0600 dosyada durur, hesap kapatılınca dosya silinir.
- **Ekipteki uydurma hesaplar:** Bildirim alıcıları boşken tam yetkili her yöneticiye gider; ekipteki uydurma hesaplar teslimden önce gözden geçirilir.

## Komutla

### Yeni site kurmak: `pnpm yeni-site-kur` (kart 0350, 2026-11-29)

Komut soruları bir cevap dosyasından okur (`sunucu/olusan/yeni-site/<kod>.cevaplar.json`, kayda girmez), özeti gösterir ve tarifin adımlarını sırayla yürütür. Durumu cevap dosyasının yanındaki `<kod>.durum.json`'dadır: aynı komut yeniden çalışınca yapılmış adımı atlar, kaldığı yerden sürer. Geri alınamaz adımda durur ve `--onay=<adım>` ile sürer. `--kuru` sunucuya ve git'e dokunmadan site klasörünü kurup doğrular. Teslim edilmemiş site `pnpm site-kaldir <kod> --onayli` ile kaldırılır.

İlk çalıştırma: geçici gerçek mağaza `deneme-kurulum` (demo2, örnek ürünlerle), deneme adresinde. Adımlar: kod adı, kapasite, numara, site klasörü, doğrulama, kayıt ve hat, yayın, ilk yönetici, demo içe aktarma, sahip daveti, yedek, hata izleme, denetim, yedek provası, ana dal; sonra kaldırma. Sunucu denetimi kaldırmadan önce ve sonra yeşil.

Öğrenilenler:

- **Çekirdek sürümü:** Komut çalışırken çekirdek değişirse ilk yayın karar 0205'in kuralıyla durur (aynı sürüm numarası başka çekirdekte yayında); kurulum o noktada kaldı, sürüm artırılınca aynı komutla sürdü (yarıda kalıp sürme bu çalışmada ölçüldü).
- **Hata izleme:** Veritabanı kesintisinde olaylar kayboluyordu (kart 0361, karar 0213); düzeltilen çekirdekle yeniden yayınlanıp adım sürdü.
- **Kuyruk denemesi:** Hattın yerel ortam denemesi öndeki işlerin doğurduğu işleri beklemiyordu (kart 0360, 0362).
- **Yedek provası:** Prova, yedeği o anki canlıyla karşılaştırır; arka plan süreci yedekten hemen sonra zamanlı iş yazınca fark çıkar (ölçüldü: yedek 17:09:58, iş 17:10:08). Yedek doğrudur; prova yeniden çalışınca yeşil geçti. Kalıcı düzeltmesi kart 0363.
- **Yedek ayarı:** Yedek adımı `sunucu/yedek/ayar.json`'u değiştirir; yayın kilidi kirli ana klasörde durduğu için bu dosya yayından önce kaydedilmelidir (ana dal adımı da kaydeder).

### İlk gerçek mağaza: Toprak Atölye (kart 0352, 2026-11-29)

`toprak-atolye`, asıl adres `seramik.eticaretmagazasi.com`, demo1 örnek ürünlerle; geri alınamaz her adım ayrı onayla. Sonuçlar kartın "Sonuç" bölümünde.

Öğrenilenler:

- **Kod adı genel bir sözcük olmamalı:** "seramik" çekirdekteki bir demo ürününde ve testlerde geçtiği için site adı taramasında durdu. Kod adı mağazaya özgü seçilir; alt adres kod adından farklı olabilir. Kuru çalıştırma bunu yakalamıyor (kart 0364).
- **Gönderme ve hat:** İlk kayıtta komut göndermedi, hattı yalnız kaydın kendisinde arıyor (kart 0364). Örnek Mağaza 0.93.0 güncellemesinde aynısı görüldü, iki kural düzeldi (2026-12-04): ana dala alınan kayıt her zaman gönderilir, ana dalda olup uzakta olmayan kayıt hat beklenirken gönderilir; kaydın hattı hiç çalışmamışsa kaydı içeren ana dal ucunun hattına bakılır (`komutlar/git-kaydi.mts`). Kart 0364'ün kod adı taraması maddesi açık.
- **Mağaza adresi:** Mağaza bilgileri kurulumda sorulmadığı için adres boştur. Kurulumda sepet açılmadı (`vergi-bolgesi-yok`); kart 0365'ten beri tek ülkeye satan mağazada vergi adres girilene kadar ülkenin genel oranıyla hesaplanır, sepet açılır (karar 0214). Birden çok ülkeye satan mağazada sepet teslimat adresine kadar hesaplanamaz; panel bunu söyler. Adres vitrinin alt kısmında ve e-postalarda görünür: kurulumdan sonra sahibine ilk iş olarak söylenir. Toprak Atölye'de 2026-11-30'da panelden girildi.
- **Ödeme:** Banka hesabı sorulmaz, kapıda ödeme kapalı başlar; sahibi panelden açana kadar sipariş alınamaz. Sahibi açarsa yasal metinler yer tutucuyken sipariş alınabilir: satışa açılıştan önce sahibine söylenir.
- **Menü:** Demoyla gelen düzen ve menü demonun kategorilerini gösterir; mağazanın kendi kategorileri menüye kendiliğinden girmez.
- **Veri ayrımı denemesi:** Çekirdek Örnek Mağaza'dan ilerideyken `sunucu-veritabani-denemesi` görüntüyü Örnek Mağaza'nın sürümüyle etiketleyip duruyordu. Kart 0366'dan beri sürüm bilgisayardaki çekirdeğinkidir; Örnek Mağaza gerideyken deneme iki geçici siteyle ölçer (2026-11-30'da sunucuda yeşil, 10 ölçüm).

## Henüz açık olanlar

- Klasör adları karar 0015 ile, gizli bilgilerin sunucuda saklanması karar 0031 ile, deneme adresinin biçimi (`<kod-adi>.deneme.eticaretmagazasi.com`) karar 0032 ile kapandı.
- Alan adını kimin satın alıp kimin adına kaydettireceği. Kayıtları mağaza sahibinin açtığı ve asıl adresin www'suz olduğu karar 0202'dedir; satın alma ve kimin adına kayıtlı olduğu teslimde konuşulur.
- Teslim edilmiş bir sitenin sahibi değişirse ya da bir site kapatılırsa ne yapılacağı. Bunlar bu üç komutun dışındadır, gerekince ayrı tarif yazılır.
- Devir yok (karar 0261). Ayrılan mağazanın veri paketi ve kapatılmasının tarifi kart 0458'de, komutları kart 0464'te.
