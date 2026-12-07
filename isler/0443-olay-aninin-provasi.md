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
- Bu sırada bulunan (kart 0442'nin kaydı 3855dea6): sunucu aracının içe aktarma zincirinde uzantısız yollar Node ile açılmıyordu ve sahip veritabanı testinin tablo listesinde `haber_alicilari` yoktu; ikisi düzeldi (hat iptal edildiği için gönderilmiş kırmızı hat yok).

## Durum

yapılacak
