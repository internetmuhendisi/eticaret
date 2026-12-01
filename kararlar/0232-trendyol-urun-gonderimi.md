# 0232 · Ürünlerin Trendyol'a gönderilmesi ve durumları

## Tarih

2026-12-01

## Karar

Ürünler panelden (toplu ya da ürün ekranından) ve ayarla kendiliğinden Trendyol'a gönderilir; gönderim, güncelleme ve satıştan kaldırma arka plan işidir, sonuç Trendyol'un listelerinden okunur (kart 0387, karar 0228 ve 0229'un uygulaması).

- **Çeviri tek yerde (`ceviri.ts`).** Her birim bir kalemdir: barkod, stok kodu (yoksa barkod), ana kod (ürünün kimliği, birleşimlerde ortak), ad, temizlenmiş açıklama, görseller (birimin görseli önce, sitenin adresiyle, en çok 8), Trendyol kategorisi, markası ve özellikleri (karar 0231'in eşleştirmesi; zorunlu olmayan özellik eşleşmesi ve değeri varsa gider), desi (ölçülerin hacmi / 3000 ile kilogramdan büyüğü, yukarı yuvarlanır, en az 1), vergi oranı (mağaza bölgesinde sınıfın oranlarının toplamı, tam sayı yüzde), fiyat ve stok.
- **Fiyat ve stok (ilk gönderim).** Fiyat vergi dahil tüketici fiyatıdır: satış fiyatı `listPrice`, ödenecek tutar `salePrice`; ikisine Trendyol fiyat farkı (mağaza ayarı, yüzde, −50..200) eklenir, kuruşa yuvarlanır. Stoktan "gösterilmeyecek son ürün sayısı" (mağaza ayarı, 0..1000) düşülür, en az 0, en çok 20.000; takibi kapalı birim 20.000, satılamayan birim 0. Sonraki eşitleme kart 0388'dedir.
- **Gönderilememe.** Eşleştirmenin nedenlerine ürünün kendi eksikleri eklenir: sayfası vitrinde açılmıyor (Trendyol görselleri sitenin adresinden alır), sitenin adresi yok, birimi yok, barkodsuz birim, uzun barkod ya da ad, aynı barkod başka birimde ya da üründe (Trendyol ürünü barkoduyla tanır), görsel yok, fiyatsız birim, ölçü ve ağırlık yok, vergi oranı yok ya da tam sayı değil. Eksiği olan ürün gönderilmez, satır açılmaz. Sınırı aşan açıklama düz yazıyla gider (etiketin ortasından kesilmesin).
- **Durumlar (`trendyolUrunDurumlari`).** Gönderiliyor, onay bekliyor, satışta, reddedildi, eşitleme hatası, satıştan kaldırıldı; satırı olmayan ürün "gönderilmedi", eksiği olan "gönderilemez" (yalnız süzgeç ve ekran). Bekleyen işlemi ya da sonucu beklenen isteği olan ürün ekranda "gönderiliyor" görünür, saklanan durumu sonuç gelene kadar değişmez. Ret ve eşitleme hatasının nedeni Trendyol'un metniyle saklanır.
- **Eşitleme işi.** Sırası: değişen ürünler (ürün kancasının izi), bekleyen istekler (oluşturma, onaysız ürünün güncellemesi, onaylı ürünün içerik güncellemesi, arşiv durumu; her biri en çok 1000 kalemlik toplu istek, bir ürünün kalemleri bölünmez; bir işte en çok 3000 satır), toplu isteklerin sonucu, onay bekleyenlerin durumu. Zamanlı tarama 5 dakikada bir aynısını yapar ve kaçan değişikliği içerik özetinden bulur (en uzun süredir bakılmayan önce, bir taramada en çok 500 ürün); "yeni ürünler kendiliğinden gönderilsin" açıkken gönderilmemiş, yayındaki eksiksiz ürünü gönderir (en çok 500).
- **Hata ve sonuçlanmama (bağımsız kontrolün bulguları).** Trendyol bir isteği reddederse (400) yalnız o parçanın ürünleri eşitleme hatasıdır, nedeni Trendyol'un iletisi; öteki parçalar sürer, iş hatalı işlere düşmez. Ulaşılamazsa iş hata verir, kuyruk yeniden dener. Sonucu 4 saatte tamamlanmayan ya da sorulamayan istek eşitleme hatasıdır. Bir isteğin sonucu sorulamazsa ötekiler sorulmaya devam eder. Oluşturmada Trendyol'un aldığı barkodlar işaretlenir: kısmen oluşturulan varyantlı ürün kalan barkodları yeniden oluşturur.
- **Onay.** Onay bekleyen ürünler barkoduyla onaylı listede, yoksa reddedilenlerde aranır; en uzun süredir bakılmayan önce, bir eşitlemede en çok 40 ürün (liste taraması büyük mağazada ilerlemiyordu). Satıştan kaldırma (arşiv) yalnız onaylı üründe yapılır; onaylanmamış ürünün sayfası kapanırsa onaylandıktan sonraki tarama kaldırır.
- **Aynı anda iki iş.** Sonuç ve onay yazımı satırın beklenen hâline koşulludur (aynı toplu istek, hâlâ onay bekliyor); satır değişmediyse kayıt ve bildirim yazılmaz, ret bildiriminin anahtarı önceki durumun anıdır.
- **Aynı ürün iki kez gitmez.** Satır işin kimliğiyle alınır (`alindi:<iş>`), istek gidince numarası yazılır; işin yeniden denemesi yalnız kendi aldığını gönderir, sahipsiz kalan satır 10 dakika sonra yeniden alınır. Sonucu beklenen ürüne panel yeni istek eklemez. İçeriği (fiyat ve stok hariç) gönderilenle aynı olan satıştaki ürün yeniden gitmez.
- **Ürün kancası (yeni bağlantı noktası, kullanıcı onayı).** Çekirdeğin ürün servisi ürünü ekleyince, değiştirince, silince, galerisini ve seçeneklerini değiştirince, işlemin içinde `urunDegisti` (`cekirdek/eklentiler/urun-kancalari.ts`) çağrılır. Trendyol'un kancası yalnız en az bir kategori eşleştirmesi olan sitede iz bırakır ve 30 saniye gecikmeli eşitlemeyi kuyruğa koyar; geri alınan işlem iz bırakmaz. Eşitleme izi okuduğu anla (mikro saniyesiyle) siler: okunduktan sonra yenilenen iz başka anla kalır. Arşive alınan, silinen ya da sayfası kapanan ürün Trendyol'da satıştan kalkar; değişen ürünün içeriği güncellenir.
- **Panel.** Ürünler listesine eklenti eki (süzgeç, sütun, toplu işlem) ve ürün ekranına eklenti bölümü yeri açıldı (`urun-listesi-ekleri.ts`, `urun-ekrani-bolumleri.tsx`); çekirdeğin listesi ve ekranı eklentiyi tanımaz. "Trendyol'a gönder" önce önizler (gönderilecek, gönderilemeyen nedeniyle, sonucu beklenen). Ürün ekranının Trendyol bölümü durum, neden, eksikler, kategori (ürüne özel seçim), barkod, Trendyol'a gidecek fiyat ve stok, son eşitleme ve eylemleri gösterir. Yeni izin `trendyol.gonder`, yalnız mağaza sahibinde.
- **Kayıt ve bildirim.** İstek yöneticinin, durum değişikliği sistemin yazımıyla değişiklik kaydına girer (`trendyol-urunu`). Ret Trendyol sayfasını görene panelde bildirilir (`trendyol-ret`, yalnız panelde, e-postasız).

## Neden

- Trendyol toplu isteği sonradan işler; ürünün onayı ayrı bir süreçtir: gönderimi beklemek panelin Trendyol'u beklemesi olurdu (karar 0229).
- Satırı işin kimliğiyle almak dış serviste tekrar anahtarı olmayan bir isteğin iki kez gitmesini önler; yalnız istek gitti ama numarası yazılamadıysa yeniden gönderim olabilir (Trendyol aynı barkodu ikinci kez oluşturmaz).
- Çekirdeğe yalnız iz bırakan bir kanca: değişikliği saniyeler içinde göndermek (kullanıcı kararı) ve çekirdeğin eklentiyi tanımaması birlikte.
- Eşleştirmesiz sitede iz bırakmamak: Trendyol'u kullanmayan sitenin ürün yazımına tek sorgudan fazlası eklenmez.

## Düşünülen diğer yollar

- Yalnız zamanlı tarama (çekirdeğe dokunmadan): değişiklik ve arşiv 15 dakikaya kadar gecikirdi; kullanıcı hızlı yolu seçti.
- Durumu her seferinde Trendyol'dan barkod barkod sormak: istek sınırına takılırdı; onay bekleyenler için en eski bekleyenin anından listeler sayfa sayfa okunur.
- Ürün başına Trendyol fiyatı: karar 0228'de yüzde fark seçildi.

## Sonuçları

- Belgede çelişen ya da yazılı olmayanlar varsayımla yazıldı, gerçek hesapla ölçülecek: oluşturmada özelliğin biçimi (`attributeValueId`/`customAttributeValue`) ile güncellemedeki (`attributeValueIds`/`attributeValue`) farkı, güncellemenin yeniden onaya girip girmediği, sonuçtaki `requestItem`'ın barkod ya da `contentId` taşıdığı, onay listelerinin tarih süzgecinin değişikliği kapsadığı, desi hesabı, `vatRate`'in izinli değerleri.
- Onaylı ürüne sonradan eklenen yeni birleşim içerik güncellemesiyle gitmez (Trendyol'un yeni varyant ucu bu kartta yok); eşitleme hatası verebilir, ölçülecek.
- Ürün listesinin "gönderilemez" süzgeci gönderilmemiş bütün ürünlerin çevirisini hesaplar: büyük mağazada yavaş olabilir, ölçülmedi.
- Kancayı çağırmayan doğrudan yazım (demo örneklerinin kaldırılması, veritabanına elle yazı) taramayla bulunur; tarama Trendyol'un aldığı ürünlere bakar, hiç gönderilmemiş ürünü yalnız "yeni ürünler" ayarı açıkken. Büyük mağazada bütün ürünlere bakmak birkaç taramayı alır.
- İzin yazımı ile eşitlemenin okuması arasında kalan pencere kapandı sayılır ama sırayla denenmedi (yalnız disiplin).
