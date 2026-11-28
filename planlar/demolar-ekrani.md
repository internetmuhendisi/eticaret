# Demolar ekranı planı (kart 0348)

Davranış karar 0204'te, içe aktarmanın yapısı karar 0208'dedir, taslak `planlar/tasarim-yonu/panel-3.html`. Bu dosya
kart sürerken teknik planı ve verilmiş kararları tutar; kart bitince kararlar karar 0209'a yazılır.

## Verilmiş kararlar

1. **İlerleme ve bildirim (kullanıcı kararı, 2026-11-29):** taslaktaki gibi. İçe aktarma sürerken ekran aşamayı ve
   görsellerin kaçta kaçının kaydedildiğini gösterir; iş bitince (tamamlandı ya da içe aktarılamadı) içe aktarma
   iznine sahip yöneticilere panel bildirimi (zil) gider. E-posta gitmez.
2. **Önizleme görselleri:** karar 0204'ün "Demoyu gez"i üç görsel ister (ana sayfa, bir kategori, bir ürün sayfası).
   Paketin tanımına `gezinti` (üç görsel adı, `baslangic/gorseller/` içinde) eklenir; paket biçimi değişir (kart 0345'e
   not, kullanıcıya söylendi). demo1'in görselleri demo1 ile kurulmuş yansız adlı geçici bir deneme sitesinin ekran
   görüntüleridir.
3. **Ekranın verisi:** durum ucu ve sayfa demoların içerik sayılarını (ürün, kategori, blog yazısı, sayfa, kupon) ve
   son içe aktarmanın özetini (isteyenin e-postası, yazılan, kaldırılan, atlanan sayılar) da verir. Özet satırda
   saklanır (`ozet`); içe aktarmanın davranışı değişmez.
4. **Görme izni:** `demo.gor` sınırlı rollerin hepsine (görevli, sipariş görevlisi, içerik editörü) değişiklik
   dosyasıyla verilir. Düğmeler `demo.ice-aktar` ister (yalnız mağaza sahibi).
5. **Örnek ürünler süzgeci:** Ürünler listesine "Örnek ürünler" süzgeci (örnek işareti duran ürünler); sonuçtaki
   "Örnek ürünleri gör" bu süzgeçle açar.

## Yapılacaklar

- [x] Servis: ilerleme alanları (aşama, kaydedilen, toplam), özet alanı, değişiklik dosyası; görsel kaydında ilerleme
- [x] Servis: bitiş bildirimi (panel, e-postasız), bildirim kaydı ve metni
- [x] Paket: `gezinti` görselleri, şema ve doğrulama, panelin paket görseli ucu, içerik sayıları
- [x] İzin: `demo.gor` sınırlı rollere (değişiklik dosyası, başlangıç rolleri, belge)
- [x] Ekran: sayfa, veri, menü (Vitrin grubu), kartlar, pencere, ilerleme, sonuç, hata, geri dönüş, önizleme penceresi
- [x] Ürünler: "Örnek ürünler" süzgeci
- [x] demo1'in üç gezinti görseli: yansız adlı ("Mağazanız"), logosuz ve iletişim bilgisiz geçici site kopyasının temiz deneme veritabanında, masaüstü ilk ekran (1280 × 800)
- [ ] Testler (gerçek veritabanı, jsdom, tarayıcı; düzen kilidi), bozmalar
- [ ] Taslakla karşılaştırma, karar 0209, belgeler, kontrol tablosu, bağımsız kontrol
- [ ] Bütün birim takımı, bitti sayılır denetimi, ana dala alma
