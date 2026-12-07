# 0443 · Olay anının provası

## Amaç

Olay anı tarifi (kart 0439), hata izleme uyarısı (0440), olay notları (0441) ve mağaza sahibine haber (0442) ancak gerçek bir olayda birlikte denenince güvenilir olur. Bu kart deneme sitesinde bilerek olaylar çıkarır ve tarifi baştan sona uygular.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Bölümün olay parçasının son işi; önce 0430, 0050, 0440, 0441, 0442 bitmiş olmalı.

## Olmazsa olmazlar

- Yalnız Örnek Mağaza (deneme sitesi) üzerinde, en az üç olay: site düşer (kutu durur), yedek ya da prova bozulur (kart 0411'deki gibi, kurulu betiğe dokunmadan), hata yağmuru başlar.
- Her olayda tarifin adımları sırayla uygulanır: uyarı gelir (e-posta teslimi ölçülür), olay açılır, adımlar işaretlenir, mağaza sahibine haber gider (deneme sitesinin sahibine), düzeltilir, kapanış notu yazılır.
- Ölçülenler: uyarının fark edilme süresi (olaydan uyarı e-postasına), düzeltme süresi, haberin ulaşma süresi.
- Tarifte eksik ya da yanlış çıkan her adım tarife yazılır ya da kart olarak açılır.
- Satıştaki mağazaya ve öteki sitelere dokunulmaz; ölçüm boyunca onların yoklaması kesintisiz kalır (kart 0403'ün yoklayıcısı gibi).
- Kullanıcı kararıyla (2026-12-07) panele girmeden olay kapatılabilir: sahip panelinin sunucu aracına "olay kapat" komutu (`pnpm sunucu-sahip-olay-kapat <olay kimliği> <not dosyası>`, açık olayların listesi `pnpm sunucu-sahip-acik-olaylar`). Olay kimliğini ve beş alanlı notu alır, panelin kapatırken kullandığı servisle (`olayiKapat`) kapatır, olaya "kapatan: sunucu aracı" yazar; veritabanına elle yazılmaz. Komut hazır olunca açık olayların hepsi notlarıyla kapatılır.

## Sınırlar

- Yeni özellik yazılmaz; bulunan eksik kart olur. İstisna: kullanıcının eklediği olay kapatma komutu.
- Ana sunucunun kaybı bu kartta değil (0446).

## Bitti sayılır

- [ ] Üç olay tarifle baştan sona uygulandı, süreler karta yazıldı.
- [ ] Olay notları sahip panelinde.
- [ ] Bulunan eksikler tarife ya da karta yazıldı.
- [ ] Sunucu aracının olay kapatma komutu var, testleri yeşil ve bozularak kırmızı; açık olayların hepsi onunla notlarıyla kapatıldı.

## Ölçümler

- Kullanıcı kararları (2026-12-07): üç olayda tarifin karar tablosuna uyulur (Örnek Mağaza demo, önem düşük, mağaza sahibine haber yok; haberin ulaşma süresi kart 0442'nin sunucudaki ölçümünden alınır); kapanış notları sunucu aracıyla yazılır.
- Olay kapatma komutu: kapatan alanı (değişiklik 0009, `olaylar_kapatan`, kayıt `olayKapatanlari`), `olayiKapat`'ın zorunlu `kapatan`'ı (panel ve sunucu aracı), aracın `acik-olaylar` ve `olay-kapat` işleri (`sahip-paneli/olaylar/arac.ts`, not standart girdiden JSON), bilgisayardaki komut (`komutlar/sunucu-sahip-olay.mts`; kabuğa yalnız biçimi denetlenmiş kimlik). Kapanmış olayın sayfası kapatanı yazar. Beş bozma kırmızı: kapatanın yazılması, aracın kapatanı, aracın gördüğü sürüm, notun fazla alanı, komutta kimlik denetimi.
- **Olay 1 · site düşer (2026-12-07, Örnek Mağaza):** kutu `site-deneme-ornek-magaza-25` 18:45:48 UTC'de durduruldu. "Site açık" uyarısı 18:51:15'te açıldı (fark etme 5 dk 27 sn), açılış e-postası 18:51:16,6'da gönderildi, 18:51:18,1'de teslim edildi (`sahip_epostalari`). Tarifin adımları: yerin önemi düşük (demo), mağaza sahibine haber yok (karar 0253); `pnpm sunucu-denetle --hizli` 18:51:34–18:53:05 kutunun çalışmadığını ve deneme adresinin 503 verdiğini söyledi; tek kutu düştüğü için kutu 18:53:13'te başlatıldı, 18:53:20'de sağlıklı, deneme adresi 200 (kanama durdu, düzeltme kutunun duruşundan 7 dk 32 sn, uyarıdan 2 dk 5 sn sonra). "Site açık" uyarısı 18:56:15'te "düzeldi" ile kapandı, kapanış e-postası 18:56:18,3'te teslim edildi. Prova boyunca Toprak Atölye ve sahip paneli iki saniyede bir yoklandı, 660 yoklamanın hepsi 200.
- Bulgu: "Kutular" uyarısı kutu düzeldikten sonra 18:56:15'te açıldı, 19:01:15'te kapandı (iki e-posta, ikisi de teslim edildi). Kontrol toplayıcının beş dakikada bir aldığı ölçümü okuyor, 18:56'daki tur 18:52:23'teki eski ölçümü gördü: kart 0453.
- Bulgu: bu kesinti yeni olay açmadı. Uyarılar bugün kart 0441'in ölçümünde açılıp kapatılmamış "Örnek Mağaza: Site açık" ve "Sunucu: Kutular" olaylarına bağlandı (tarifin kuralı: aynı tür ve yerde açık olay varsa ona bağlanır). Kural doğru çalıştı; iki ayrı kesinti, eski olaylar notla kapatılmadığı için tek olayda birleşti. Tarife eklenecek not: olay notu düzelir düzelmez yazılır, açık bırakılan olay sonraki kesintiyi kendine katar.
- **Olay 2 · yedek bozuk (2026-12-07, Örnek Mağaza):** prova sunucusunda kurulu betiklere dokunmadan, prova betiğinin geçici köke (`PROVA_KOKU`) konan kopyasında indirilen yedeğin son 4 KB'ı kesildi (kart 0411'in yolu); kurulu `prova.sh` o kökle çalıştı, `age` "failed to decrypt" ile durdu, sonuç 19:03:24'te "başarısız (açılamadı)" olarak sahip paneline gitti; geçici kök silindi, kurulu betik değişmedi. Bekçinin prova turu 19:16:15'te ilk "sorun", 20:16:15'te ikinci; uyarı ve yeni olay "Örnek Mağaza: Geri yükleme provası" (önem düşük) 20:16:15'te açıldı (fark etme 1 sa 13 dk: kontrol saatte bir, iki kırmızı tur). Açılış e-postası 20:16:16,9'da gönderildi, 20:16:18,4'te teslim edildi. Düzeltme: 20:16:59–20:17:58 `pnpm prova-sunucusu-kur --simdi`, üç sitede başarılı. Uyarı 21:16:15'te "düzeldi" ile kapandı (düzeltmeden 58 dk sonra: kontrol saatte bir), kapanış e-postası 21:16:16,6'da gönderildi, 21:16:18,2'de teslim edildi (`sahip_epostalari`). Olay açık kaldı, notuyla kapatılacak.
- Prova boyunca (18:45–21:06) Toprak Atölye ve sahip paneli iki saniyede bir yoklandı: 8266 yoklamanın hepsi 200, en büyük ara 2,1 sn.
- Bu sırada bulunan (kart 0442'nin kaydı 3855dea6): sunucu aracının içe aktarma zincirinde uzantısız yollar Node ile açılmıyordu ve sahip veritabanı testinin tablo listesinde `haber_alicilari` yoktu; ikisi düzeldi (hat iptal edildiği için gönderilmiş kırmızı hat yok).

## Durum

yapılacak
