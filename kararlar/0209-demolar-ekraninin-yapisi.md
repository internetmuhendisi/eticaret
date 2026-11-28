# 0209 · Demolar ekranının yapısı

## Tarih

2026-11-29

## Karar

Panelin Demolar ekranı (kart 0348, davranışı karar 0204, içe aktarmanın yapısı karar 0208) şöyle yazılır:

1. **Yer ve izin.** Ekran menünün Vitrin grubunun sonundadır (`cekirdek/yonetim-paneli/demolar/`). Görmek `demo.gor`, içe aktarmak ve geri dönmek `demo.ice-aktar` ister. Mağaza sahibi tam yetkiyle ikisine de sahiptir. Görevli, sipariş görevlisi ve içerik editörü yalnız görür (değişiklik 0074).
2. **Menüde site ayarı.** Sayfa ağacına `menuAyari` alanı eklendi. Demolar ekranı ayarı kapalıyken sayfa menüde yoktur; adresle gelen sayfayı açar ve "kapalı" hâlini görür (taslak). Ayarın açıklığı servisin kuralıyla aynı işlevdendir (`demolarAcikMi`, `menu-ayarlari.ts`).
3. **Sonuç adreste.** İstek gönderilince ekran `?sonuc=<kimlik>` adresine geçer. Sayfa o içe aktarma sürüyorsa ilerlemeyi, bittiyse sonucu ya da hatayı sunucuda kurar (`demolarEkraniVerisi`). İş sürerken sayfa iki saniyede bir yenilenir. Panel bildirimi aynı adrese bağlanır.
4. **İlerleme (kullanıcı kararı, 2026-11-29: taslaktaki gibi).** İçe aktarma satırı aşamayı (`gorseller`, `yaziliyor`) ve görsellerin kaçta kaçının kaydedildiğini taşır. Görseller tek işlemden önce tek tek kaydedilir; her biri ayrı bir yazımla sayılır. Aşama "yazılıyor", tek işlemin başında yazılır. İşlemin içindekiler iş bitene kadar görünmez.
5. **Bitiş bildirimi (kullanıcı kararı).** Tamamlanan ve içe aktarılamayan iş için içe aktarma iznine sahip yöneticilere panel bildirimi gider, e-posta gitmez.
   - Bildirim, satırı kapatan yazımla aynı işlemdedir: işin kendisi, kuyruğun son hatası ve yarıda kalan işin temizliği.
   - Yalnız panelde görünen bildirimler e-postalı yönetici bildirimlerinden ayrı bir kayıttadır (`yalnizPanelBildirimTanimlari`). Panelin türleri ikisinin birleşimidir (`panelBildirimTurleri`, `panelBildirimIzni`). E-posta, kuyruk ve Sipariş ayarlarının anahtarları bunlara dokunmaz.
6. **Özet satırda.** Tamamlanan içe aktarmanın türlere göre yazılan ve kaldırılan sayıları satırda saklanır (`ozet`). Değişiklik kaydının özet satırıyla aynıdır. "Son içe aktarma" ve sonuç bununla yazılır; isteyenin e-postası yöneticiler tablosundan okunur.
7. **Paketin görselleri (paket biçimi değişti, kart 0345'e not).**
   - Tanıma `gezinti` eklendi: "Önizlemeye bak"ın üç görseli (ana sayfa, kategori, ürün sayfası). Görseller paketin görselleri klasöründedir ve zorunludur.
   - Panel onları ve kartın önizlemesini `GET /kapi/yonetici/demo-gorseli` ile alır. Yalnız sunulan paketin, yalnız tanımın adlandırdığı dört görseli verilir; türü içerikten bulunur, önbellek özeldir.
8. **İçerik sayıları.** Kartın sayıları (ürün, kategori, blog yazısı, sayfa, kupon) paketin parçalarından doğrulamadan sayılır (`demoIcerikSayilari`), süreç başına bir kez. Ekran sık okur; paket ayrıca içe aktarmada doğrulanır.
9. **Örnek ürünler süzgeci.** Ürünler listesine "Örnek" süzgeci eklendi (`ornek`, karar 0204'ün sonucu): örnek işareti duran ürünler. Sonucun "Örnek ürünleri gör" bağlantısı bu süzgeçle açar (`ornekUrunlerAdresi`).
10. **Çakışan stok kodu sayı alır (karar 0208'in 5. maddesinin eksiği).** Paketin bir biriminin stok kodu mağazanın silinmemiş bir biriminde (harf ayrımsız) varsa demonunki `<kod>-2`, `<kod>-3`... olur; aday paketin öteki kodlarıyla da çakışmaz, mağazanın kaydı değişmez (`stokKodlariniCoz`). Eskiden içe aktarma bütünüyle düşüyordu: Örnek Mağaza'ya kendi demosunu (demo1) aktaran tarayıcı testi buldu. Stok koduna başka kayıt başvurmadığı için paketin kopyasında değiştirilir.
11. **Bağımsız kontrolün bulgularıyla:**
    - Başarısız içe aktarmanın sonucu yalnız son tamamlanandan sonra istendiyse gösterilir; eski hatanın bağlantısı sonradan kurulan demonun yanında "içe aktarılamadı" demez.
    - İzlenen iş bitip sonuç gelince odak sonucun kutusuna geçer (ekran okuyucu okur). Pencereler kapanınca odak pencereyi açan öğeye döner ("Yeniden dene" de).
    - İsteyen yöneticinin e-postası servisten yalnız istenince döner (`durumOku`'nun `isteyenEpostasi`'sı): uç hiç vermez, ekran yalnız `ekip.gor` izni olana gösterir. Bunun nedeni, ekip listesini göremeyen rolün bir iş arkadaşının e-postasını görmemesidir.
    - İçerik sayılarında var olup okunamayan parça önbelleğe girmez. Çakışan stok kodunun uzunluğu şemanın sınırından okunur (`stokKoduEnCok`).

## Neden

- Sonucun adreste olması ekranın sayfadan ayrılan yöneticiye de aynı şeyi göstermesini sağlar: bildirim, yenileme ve geri tuşu aynı sonucu açar. İstemcide tutulan bir "izlenen iş" durumu sayfa yenilenince kaybolurdu.
- Tek işlemin içindeki ilerleme başka bağlantıdan görünmez. Görsellerin kaydı işin uzun süren kısmıdır ve zaten işlemin dışındadır; aşama ve görsel sayısı dürüst bir ilerleme verir.
- Panel bildiriminin e-postalı bildirimlerden ayrı kayıtta durması, e-posta şablonu ve ayar anahtarı gerektirmeyen bir türü e-posta yoluna sokmadan ekler.
- Özetin satırda durması değişiklik kaydını ekranın okuma yoluna çevirmeden sonucu verir.
- Üç önizleme görseli karar 0204'ün "Demoyu gez"idir; ayrı demo sitesi yoktur.

## Düşünülen diğer yollar

- **İlerlemesiz "içe aktarılıyor" yazısı:** en az iştir, ama taslağın onaylanan ilerlemesi ve bildirimi gelmezdi. Kullanıcı taslaktakini seçti.
- **Bildirimin e-postalı kayda `sablon: null` ile eklenmesi:** e-posta kuyruğu, Sipariş ayarlarının anahtarları ve gönderim kodu boş şablonu ayrıca ele almak zorunda kalırdı.
- **Sonucun değişiklik kaydından okunması:** ekranın her yenilemesi kaydı arardı; kayıt değerleri maskelenmez ama okuma yolu değildir.
- **Önizleme görseli olarak tek görsel:** karar 0204'ün üç sayfasını göstermezdi.
- **İçerik sayılarının tanıma yazılması:** parçalarla tanım ayrışabilirdi; sayılar tek yerden, parçalardan gelir.

## Sonuçları

- Paket biçimi değişti: her paket üç gezinti görselini taşımak zorundadır. demo1'in görselleri demonun kendi vitrininin ekran görüntüleridir; paketin içeriği değişince yeniden alınmaları gerekir. Bu yalnız disiplindir.
- İçerik sayıları süreç başına bir kez okunur: paket yayınla değişir, aynı süreçte paket dosyası değişirse eski sayı görünür (yalnız geliştirmede).
- Bitiş bildirimi yalnız içe aktarma iznine sahip olana gider; içe aktarmayı isteyen kişiye özel değildir. Bugün ikisi aynıdır (yalnız mağaza sahibi).
- Sonuç yalnız son tamamlanan ya da son başarısız içe aktarmanın kimliğiyle açılır. Daha eski bir bildirimin bağlantısı sonucu değil, güncel ekranı gösterir.
- Tarayıcı testlerinde arka plan süreci yoktur: Demolar testi kuyruktaki işi kendisi çalıştırır. Bütün vitrini değiştirdiği için kendi aşamasındadır (`demo-ice-aktarma`, vergi testinden sonra).
