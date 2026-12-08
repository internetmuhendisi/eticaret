# Teslimden sonra

Mağaza sahibi panelini aldıktan sonra ne olur: ilk girişi, göremedikleri, bizim panele girişimiz, güncellemeler, kendi alan adına geçiş, ayrılması. Bölüm: Teslim (yirmi ikinci bölüm), kartlar 0458–0465, 0055, 0306.

Bu dosya tariftir, kod yazılmadan önce yazıldı (kart 0458). Kararları karar 0261'dedir. Teslimin kendisi (satışa açılışa kadar) `planlar/komutlar.md`'nin 3. bölümündedir; bu tarif oradan sonrasını anlatır.

## Neden

Toprak Atölye 2026-12-01'de ilk kez elle teslim edildi (kart 0375). Teslimden sonrası yazılı değildi:
- Mağaza sahibine panelin ne olduğunu, kimin neyi yaptığını söyleyen bir karşılama yok.
- Mağaza sahibinin neyi göremeyeceği tek listede yazılı değil, onun gözünden ölçülmedi.
- Bizim panele girişimiz mağaza sahibine görünmüyor. Kurulumun açtığı hesap teslimden sonra kullanılmadan ve iki aşamalı girişsiz açık kaldı (2026-12-08'de kapatıldı).
- Güncellemeden sonra yenilikler yalnız okununca kaybolan bir bildirimde.
- Kendi alan adına geçiş ve ayrılan mağaza hiç denenmedi.

## Kim

- **Altyapı sahibi** siteyi barındırır, yayınlar, günceller, destek verir, veri paketini hazırlar, mağazayı kapatır.
- **Claude** komutları çalıştırır, ölçer, geri alınamaz işi (kapatma, alan adı, satıştaki mağazaya yazma) onaysız yapmaz.
- **Mağaza sahibi** kendi panelinde mağazasını yönetir. Kodu, sunucuyu, sahip panelini ve öteki siteleri görmez (karar 0014). Destek erişimini açıp kapatır, alan adını kendi adına alır, ayrılmak isterse bize yazar.

## 1. İlk giriş (kart 0459, 0306, 0055)

Kurulumda mağaza sahibine davet hazırlanır (karar 0212). Daveti destek hesabı gönderir (karar 0261).

1. **Davetin durumu.** Teslimden önce bakılır: hesap açılmış ve iki aşamalı girişi kurulmuş mu.
   - Açılmışsa davet yenilenmez (`hesap-var`).
   - Açılmamışsa ve davet 3 günü geçtiyse ya da kullanılmadıysa `pnpm sunucu-sahip-daveti` daveti yeniler: eskisi geri alınır, yeni bağlantı altyapı sahibine dosyayla verilir (`~/.altyapi/davet/`, 0600), davetin e-postası da kuyruğa girer.
2. **Kabul.** Mağaza sahibi bağlantıyı açar. Adı hazır gelir. Şifresini koyar, telefonundaki doğrulama uygulamasıyla iki aşamalı girişi kurar ve 10 yedek kodunu saklar (karar 0044, 0179). Giriş sayfaları taslaktaki kartlı görünüştedir (kart 0306).
3. **Karşılama.** İlk girişte tek kart, 3–4 madde (karar 0261):
   - panelin ne işe yaradığı;
   - ilk yapılacaklar (panonun açılış adımları, kart 0186);
   - yayını ve güncellemeleri bizim yaptığımız, yenilerin "Yenilikler"de görüneceği;
   - destek erişiminin ne olduğu ve nereden kapatılacağı.
   Hesap başına bir kez kendiliğinden görünür, kapatılabilir, Yardım'dan yeniden açılır.
4. **Uyarılar.** Doğru şifreyle yanlış kod denenirse ya da yedek kodla girilirse mağaza sahibine bildirim gider (kart 0055): şifresinin ele geçtiğini gösterir.

**Ölçüm:** geçici, satıştaki gerçek türde bir deneme sitesinde mağaza sahibi gibi baştan sona gerçek tarayıcıyla. Toprak Atölye'nin mağaza sahibi bu adımları 2026-12-01'de yaptı; karşılama ona güncellemeyle gider (kart 0465).

## 2. Mağaza sahibinin sınırları (kart 0460)

Mağaza sahibi kendi mağazasında her şeyi yönetir (tam yetkili rol). Göremediği ve değiştiremediği her şey ve nerede korunduğu:

| Sınır | Nasıl korunur | Nerede ölçülür |
|---|---|---|
| Sahip paneli | Ayrı uygulama ve veritabanı, ayrı hesap (karar 0237); mağaza hesabıyla girilmez | Mağaza sahibinin şifresiyle giriş reddedilir (`sahip-paneli/kapi/testler/giris.test.ts`); oturumu, sitenin ve sahip panelinin çerez adlarıyla, panelin her sayfasında girişe yönlenir, her ucunda reddedilir, hiçbir satır yazılmaz (`sahip-paneli/kapi/testler/magaza-sahibi.test.ts`) |
| Öteki siteler | Her sitenin ayrı veritabanı ve kullanıcısı (karar 0003, 0023); çerez sitenin adresine bağlı | Başka sitenin mağaza sahibinin geçerli oturumu bu sitenin her yönetici ucunda `oturum-yok`, hiçbir şey yazılmaz (`cekirdek/kapi/testler/magaza-sahibinin-sinirlari.test.ts`); sitenin kullanıcısının başka sitenin veritabanına girememesi `cekirdek/testler/veri-ayrimi.test.ts` |
| Sahip girişinin uçları (`/kapi/sahip/`: durum, olay haberi) | Yalnız sahip anahtarı; izinleri hiçbir yönetici rolüne verilmez (karar 0239) | Mağaza sahibi rolü her `/kapi/sahip/` ucunda reddedilir (`cekirdek/kapi/testler/rol-uc-erisimi.test.ts`); canlıda anahtarsız ve uydurma anahtarla 401 (bir kez okuyarak, 2026-12-09) |
| Yayın, güncelleme, geri dönüş | Bilgisayardaki komutlar; panelde böyle bir iş yok | Panelin her sayfası ve ayrıntı ekranı mağaza sahibiyle gezilir: çekirdek sürümü ve altyapı sözcükleri yok (`cekirdek/testler/uctan-uca/magaza-sahibinin-sinirlari.test.ts`); yayın ve güncelleme ucu yok (uç listesi rol erişim testinde belgeyle birebir) |
| Altyapının ayarları (kimlik, çekirdek sürümü, satışa açılış, asıl adres, arama motorları, eklentilerin açıklığı, e-posta hizmeti) | Site klasöründe durur, yalnız yayınla değişir (karar 0055); panelin ayar uçları yalnız mağaza ayarlarını yazar | Mağaza ayarı şeması altyapı ayarlarıyla ve kimlikle ayrık, servis altyapı ayarının adını reddeder, mağaza sahibinin her yazan uca altyapı ayarlarıyla isteği site klasörünü, mağaza ayarlarını ve değişiklik kaydını değiştirmez, çalışırken dosya yazan kod bilinen iki yer (`cekirdek/kapi/testler/magaza-sahibinin-sinirlari.test.ts`); panelde altyapı ayarının adını taşıyan form alanı yok (tarayıcı testi) |
| Sunucu, yedekler, hata izleme, bekçiler | Panelden hiçbir yol yok | Panelde altyapının araçlarının adı (sunucu, hata izleme, yedek deposu, bekçi) ve sitenin kendisi ile tema demosu dışına bağlantı yok (tarayıcı testi) |
| Altyapı adı | Yalnız giriş sayfasında ve alt köşede (karar 0004) | Panelin her sayfasında yalnız menünün alt köşesinde (tarayıcı testi) |

Ölçüm mağaza sahibinin rolüyle yapılır, kontrol hattında kalan testlerdir: uçlarda geçici deneme sitelerinde (iki site, gerçek veritabanı), ekranda Örnek Mağaza'nın tarayıcı testlerindeki veritabanında. İlk ölçümde açık bulunmadı (2026-12-09); her korumanın bozması kırmızıya düştü, ikisi `denetim/korumalar.json`'da. Bulunan açık hemen kapatılır.

## 3. Destek erişimi (kart 0461)

Kurallar karar 0261'de.

- **Destek hesabı.** Kurulum hesabı destek hesabı olarak açılır. Mağaza sahibinin ekip listesinde "Destek" diye ayrı görünür, mağaza sahibi onun rollerini değiştiremez, onu silemez; yalnız erişimi kapatır ve açar.
- **Giriş.** Altyapı sahibi destek yoluyla girer: kendi kimliği, iki aşamalı giriş zorunlu, kısa oturum. Giriş sahip panelinin site ayrıntısından başlar. Şifre dosyası kalmaz.
- **Açık başlar.** Teslimde açıktır. Mağaza sahibi panelinde kapatır; kapalıyken destek yoluyla girilemez (uçta, sunucu aracında). Açma ve kapatma kayda girer.
- **Görünürlük.** Her girişte:
  - mağaza sahibinin panelinde kayıt (kim, ne zaman, ne kadar kaldı, ne değiştirdi; değişiklik kaydıyla bağlı);
  - mağaza sahibine e-posta;
  - destek hesabının her işlemi değişiklik kaydında "destek" diye işaretli.
- **Kapalıyken olay.** Panele girilmez. Olay haberiyle (karar 0253) mağaza sahibinden erişimi açması istenir. Sunucudan yapılan işler (yedek, geri dönüş, güncelleme, yayın, yedekten dönüş) panel erişiminden bağımsızdır; bunu karşılama ve Yardım mağaza sahibine söyler.
- **Kurulumun kuralı.** `pnpm yeni-site-kur` destek hesabı dışında altyapıya ait açık hesap bırakmaz; kurulumun son ölçümü bunu ölçer. Geçici yönetici (`pnpm sunucu-yonetici-ac`) yalnız teslim edilmemiş sitede kullanılır, iş bitince kapanır.
- **Var olan siteler.** Toprak Atölye'nin kullanılmayan kurulum hesabı 2026-12-08'de kapatıldı. Destek hesabı ona güncellemeyle ve ilk destek girişiyle gelir (kart 0465).

## 4. Güncellemeden sonra (kart 0462)

- Güncellemeyi altyapı sahibi yapar (`pnpm site-guncelle`, karar 0246); satıştaki mağazada güncelleme saatinde (02.00–05.00).
- Görünür yenilik varsa panelde "Mağazanız güncellendi" bildirimi çıkar (karar 0246), bugünkü gibi.
- Panelde ayrıca **Yenilikler** sayfası: son güncellemelerin mağaza sahibine görünen notları, yeniden eskiye, sitenin sürümüne kadar. İçerik sürüm bilgisinden gelir (`magazaSahibineNot`, `aradakiSurumler`; karar 0243); altyapıya ait değişiklik görünmez. Bildirim bu sayfaya bağlanır.
- Güncelleme bir şeyi bozarsa site geri döner (karar 0236); mağaza sahibine yalnız olay tarifinin kuralıyla haber verilir (karar 0253).

## 5. Kendi alan adına geçiş (kart 0463)

Teslimde asıl adres altyapının alt adresi olabilir (`<ad>.eticaretmagazasi.com`, karar 0202). Mağaza sahibi sonra kendi alan adına geçmek isterse:

| Sıra | Kim | Ne |
|---|---|---|
| 1 | Mağaza sahibi | Alan adını kendi adına alır (karar 0261). Anahtarı bizde durmaz. |
| 2 | Biz | `pnpm alan-adi` açılacak kayıtları yazar: www'suz ve www'lu adın A ve AAAA kaydı, vekilsiz (karar 0202). |
| 3 | Mağaza sahibi | Kayıtları kendi sağlayıcısında açar. |
| 4 | Biz | Kayıtlar herkese açık ad sunucularında sunucuyu gösterene kadar bekleriz (yayın kilidi bunu ölçer). |
| 5 | Biz | Kimlikte asıl adres değişir, kayıt, hat, yayın (ayrı onayla). Ön kapı yeni adrese sertifika alır. |
| 6 | Biz | Eski asıl adres (alt adres) yeni adrese kalıcı yönlenir (308), yol ve sorgu korunur; deneme adresi de yeni adrese yönlenir, sağlık ucu deneme adresinde kalır. |
| 7 | Biz | Site haritası yeni adresle; arama motorlarına açıksa arama motoru araçlarına adres değişikliği bildirilir (hesap kullanıcıda). |
| 8 | Biz | Ölçüm: yeni adreste şifreli açılma, eski adresin her yolu (vitrin, panel, sipariş takibi, şifre ve davet bağlantıları, görseller) yönleniyor, sipariş ve e-posta bağlantıları yeni adresle. |

- E-posta altyapının gönderen alan adından gitmeye devam eder (karar 0225); mağaza sahibinin kendi alan adından göndermesi bu tarifte yok.
- Yasal metinlerde ve e-postalarda adres sitenin asıl adresinden gelir; yayından sonra kendiliğinden değişir. Mağaza sahibinin kendi yazdığı yasal metinde eski adres elle yazıldıysa panel onu söylemez: Claude bakıp mağaza sahibine söyler.
- Panel oturumu ve sepet adres değişince kaybolur (çerez adrese bağlı): mağaza sahibine önceden söylenir.
- Geri dönüş: kimlikteki asıl adres eski hâline alınıp yayınlanır, eski adres yeniden asıl olur; mağaza sahibinin kayıtları kalabilir, yönlenme kalkar.
- **Ölçüm:** geçici deneme sitesi önce alt adreste kurulur, sonra altyapının deneme alan adının bir adına geçirilir. Toprak Atölye'nin adresine dokunulmaz.

## 6. Ayrılan mağaza (kart 0464)

Site ve yazılım devredilmez (karar 0261, 0014'ün devir maddesinin yerine).

1. **İstek.** Mağaza sahibi bize yazar. Altyapı sahibi kimliğini doğrular (kayıtlı e-posta ve telefon).
2. **Paket.** Altyapı sahibi komutla hazırlar:
   - okunur dosyalar: ürünler ve görselleri, kategoriler, müşteriler, siparişler ve faturalar, yasal metinler ve onayların kopyaları, mağaza ayarları;
   - veritabanının dökümü;
   - içindekiler listesi ve dosyaların özetleri.
   Gizli bilgi ve altyapıya ait veri (oturumlar, anahtarlar, iki aşamalı giriş gizlileri, destek kayıtları dışındaki altyapı kayıtları) girmez; çekirdeğin kodu girmez. Paket o anki veriyle karşılaştırılarak doğrulanır.
3. **Verilmesi.** Paket mağaza sahibine süreli bir bağlantıyla gider; bağlantı ve indirme kayda girer.
4. **Kapatma.** Her biri ayrı onayla, sırasıyla:
   - vitrin ve panel kapanır, kapanış sayfası görünür;
   - son yedek alınır;
   - kutular, veritabanı, dosyalar ve gizli bilgiler silinir;
   - ön kapının satırı, hata izleme projesi, bekçilerin ve sahip panelinin kaydı kalkar;
   - alt adresin alan adı kaydı silinir; kendi alan adıysa mağaza sahibine kayıtları kaldırması söylenir.
5. **Sonrası.** Yedekler silme kilidi dolunca silinir (karar 0261); o güne kadar asıl depoda ve ikinci kopyada durur. Kod adı ve numarası yedekler silinene kadar başka siteye verilmez. Yasal saklama yükümlülüğü paketle mağaza sahibine geçer (hukukçuya soru: `planlar/yasal-sorular.md`).

**Ölçüm:** geçici deneme sitesi siparişlerle ve müşterilerle doldurulur, paketi alınıp açılır ve karşılaştırılır, sonra kapatılır; sunucuda, depoda ve sahip panelinde kalanlar bu listeyle ölçülür, öteki sitelerin etkilenmediği ölçülür.

## Bölümün kartları

| Sıra | Kart | İş |
|---|---|---|
| 1 | 0458 | Bu tarif, taslak ve kararlar |
| 2 | 0461 | Destek erişimi ve kurulumun açık hesap kuralı (öncelikli) |
| 3 | 0459 | İlk giriş ve karşılama |
| 4 | 0306 | Giriş sayfalarının taslaktaki görünüşü |
| 5 | 0055 | Yanlış kod ve yedek kodla girişte uyarı |
| 6 | 0460 | Mağaza sahibinin sınırları |
| 7 | 0462 | Yenilikler sayfası |
| 8 | 0463 | Kendi alan adına geçiş |
| 9 | 0464 | Veri paketi ve kapatma |
| 10 | 0465 | Toprak Atölye'de teslim sonrasının yeni parçaları |

## Kurallar

- Satıştaki mağazanın (Toprak Atölye) verisine, adresine ve müşterilerine dokunulmaz; ölçümler geçici deneme sitesinde ve Örnek Mağaza'da yapılır, Toprak Atölye yalnız okunur. Ona yazmak kart 0465'te, onayla.
- Sunucunun belleği ve işlemcisi başka projelerle paylaşılır: aynı anda tek ağır test ya da tarayıcı.
- Geçici deneme sitesi her ölçümden sonra kaldırılır ve kayıtlarının kalmadığı ölçülür.
