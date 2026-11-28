# Demo içe aktarma planı (kart 0347)

Davranış karar 0204'tedir. Bu dosya kart sürerken teknik planı ve verilmiş teknik kararları tutar; kart bitince
kararlar karar 0208'e yazılır.

## Verilmiş teknik kararlar

1. **Örnek işareti tek sütun:** `ice_aktarma_kimligi` (`cekirdek/moduller/demo/model.ts`, `iceAktarmaKimligi`).
   - Sütun şu tablolarda var: ürünler, kategoriler, markalar, etiketler, özellikler, blog kategorileri ve yazıları, sabit sayfalar, menüler, kuponlar.
   - Değişiklik 0072. İçe aktarmalar `demo_ice_aktarmalari` tablosunda, durumlar `cekirdek/kayitlar/demo.ts`'te.
2. **İşaretin kalkması:** Bir yönetici kaydı değiştirince işaret değişiklik kaydının yazıldığı tek yerde kalkar (`degisikligiKaydet`, `sahiplenilen`).
   - Ürünün parçaları (birim, fiyat, stok, seçenek, değer, galeri) ürünü, menü öğesi menüyü, özellik seçeneği özelliği sahiplenir.
   - Sistem işlemleri işareti bırakır.
3. **İşaretin yazılması:** İçe aktarma, işleminin başında `set local altyapi.ice_aktarma = '<kimlik>'` yazar. Sütunun varsayılanı `nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid`'dir. Mevcut kurulum yazıcıları değişmeden işaretli yazar. (Henüz uygulanmadı: varsayılan değişikliği 0072'ye eklenecek.)
4. **Kurulum yazıcıları yeniden kullanılır:** katalog, sayfalar, menüler, düzen, blog ve kuponların yazan kısmı "kurulu mu" sorusundan ayrılır. İçe aktarma onları paketin parçalarıyla ve `demo-ice-aktarma` sistem işlemiyle çağırır.
5. **Aynı ad (kullanıcı kararı, 2026-11-28):** Mağazada aynı adlı (ad anahtarıyla) kategori, marka, etiket ya da özellik varsa demo ona bağlanır; demonunki yazılmaz, mağazanın kaydı değişmez ve kaldırılmaz. Kategoride yalnız üst düzey kategori eşleşir (paketin kategorileri düzdür). Özellik ancak türü aynıysa ve liste türünde demonun bütün seçenekleri mağazanınkinde varsa eşleşir; değilse demonunki sayılı adla ("Renk 2") ayrı gelir.
5a. **Bağlar haritadan çözülür (2026-11-28, 5b'nin yerine):** Yazıcıların çekirdeği bir çözücü alır: paketin asıl adres adından kimliğe. Başlangıç kurulumunda çözücü bugünkü gibi veritabanından arar; içe aktarmada önceki adımların döndürdüğü haritalardan çözer. Paketin metni yeniden yazılmaz. Yeni kayıt mağazada kullanılan bir adres adına denk gelirse kaydın kendi adres adı sayı alır (`bosAdresAdiBul`, karar 0193); haritanın anahtarı paketteki asıl addır. Eşleşen kayıt (karar 5) haritaya mağazanın kimliğiyle girer. Menü kodu, kupon kodu ve blog kategorisinin adres adı da aynı yolla sayı alır; düzenin menü bağı yeni koda çevrilir.
5b. **(Eski, 5a'ya bırakıldı) Adres adı çakışması:** Paketin kayıtlarının adres adı mağazada (canlı ya da eski adres, karar 0193) varsa demonunki sayı alır. Bunun için paketin parçalarındaki adres adı başvuruları yapı bilinerek yeniden yazılır: katalogun iç bağları, menü hedefleri, düzenin kayıt bağları, kupon kapsamı, blog kategorisi. Kör metin değiştirme yapılmaz.
6. **Menüler:** Demonun menüleri yeni menü olarak eklenir. Kodu çakışırsa sayı alır, düzenin menü bölümleri yeni koda bağlanır. Mağazanın menüleri silinmez. Geri dönüşte demonun işaretli menüleri silinir.
7. **Düzen:** İçe aktarma düzene yeni bir sürüm yazar; önceki sürümün sırası saklanır. Geri dönüş, içe aktarmanın yazdığı sürüm hâlâ son sürümse önceki sürümün düzenini yeni sürüm olarak yazar; değilse çakışma verir.
8. **Tema:** Seçilirse tema servisinin değişikliğiyle (düzen yolu "koru") önerilen temaya geçilir; temanın ayarları servis kuralıyla korunur. Önceki tema sürümü saklanır; "Önceki hâline dön" temayı da o sürüme döndürür (kullanıcı kararı, 2026-11-28). İçe aktarma temayı değiştirmediyse dönüş temaya dokunmaz.
9. **Örnek yorumlar aktarılmaz:** Paketin ürünlerindeki örnek yorumlar gerçek mağazaya sahte yorum olurdu.
10. **Dokunulmamış örnek:** İşareti duran kayıt.
    - Ürün ayrıca sipariş kalemi, yorum ve favori almamış olmalı.
    - Kategori, marka ve etiket ancak işaretsiz (mağazanın) bir ürün bağlı değilse kaldırılır.
    - Kupon ancak kullanılmamışsa kaldırılır.
    - Kaldırma silme işaretidir (servislerin silme yolu); adres adı serbest kalır.
11. **Satıştaki mağaza:** Satışa açılış ayarı Açılış bölümünde gelir. Servis "satışta mı" sorusunu tek işlevden alır; bugün her zaman hayır döner, testte iki değer verilir.
11b. **Kilit sırası (2026-11-28 tarandı):** İçe aktarma, geçiş ve geri dönüş tek işlemde kilitleri şu sırayla baştan alır: tema, düzen, menü, katalog-baslangic, kategori, marka, etiket, özellik, ürün, içerik (blog, sayfa), kupon-baslangici, vergi.
   - Projedeki mevcut çiftler bununla uyumlu: tema→düzen (tema değişikliği), düzen→kategori, menü→kategori (menü kurulumu), katalog→kategori→marka→etiket→özellik→ürün, kategori→ürün, özellik→ürün, ürün→vergi (fiyat girişi). İçerik ve vergi kilidinden sonra başka kilit alan iş yok.
   - Yazıcıların kendi kilit alması yeniden girişlidir (aynı işlemde ikinci kez almak bekletmez).
12. **Arka plan işi:** İstek satırı `bekliyor` yazılır, iş `calisiyor` yapar ve tek işlemde yazar. Görseller işlemden önce kaydedilir (karar 0058), başarısızlıkta silinmiş işaretlenir. 30 dakikadır `calisiyor` ya da `bekliyor` görünen iş, süreç açılırken `basarisiz` yazılır. Aynı anda tek iş: istek, süren iş varken reddedilir (tekil kısmi indeks).

## Servisin akışı (yazılacak: cekirdek/moduller/demo/servis.ts)

- `iste(vt, kim, { demo, ornekVeri, tema: "onerilen" | "simdiki" })`: site ayarı (Demolar ekranı, kullanılabilir demolar) ve yalnız mağaza sahibi (uçta izin); satıştaki mağazada örnek veri yazılmaz (ornek_veri false); süren iş varken reddedilir; satır `bekliyor`, arka plan işi kuyruğa.
- `calistir(vt, kimlik)` (arka plan işi): `calisiyor`; paket okunur; görseller işlemden önce kaydedilir; tek işlem: kilitler (karar 11b), `set local altyapi.ice_aktarma`, önceki içe aktarmaların dokunulmamış örnekleri kaldırılır (geçiş), önceki düzen ve tema sürümü saklanır, tema (seçildiyse), katalog (örnek veride), sayfalar ve blog (örnek veride), menüler, düzen, kuponlar (örnek veride); satır `tamamlandi`. Hata: işlem geri alınır, satır ayrı işlemde `basarisiz`, görseller silinmiş işaretlenir.
- Eşleşenler (karar 5) örnek veri olmasa da hesaplanır: menü ve düzen mağazanın aynı adlı kaydına bağlanır.
- `geriAl(vt, kim, gorulen)`: yalnız son `tamamlandi` içe aktarma; düzenin son sürümü içe aktarmanınki değilse çakışma; önceki düzen yeni sürüm olarak yazılır, tema önceki sürümüne döner (değiştiyse), bu içe aktarmanın dokunulmamış örnekleri ve menüleri kaldırılır; satır `geri-alindi`.
- Kaldırma servislerin silme yoluyla, `demo-ice-aktarma` sistem işlemiyle; silme işlevleri işlemi de kabul edecek biçimde genişler.

## Yapılacaklar

- [x] Model, kayıt, değişiklik 0072
- [x] İşaretin yönetici değişikliğinde kalkması
- [ ] Paketin okunması (`demoPaketiniOku`) ve adres adlarının yeniden yazılması
- [x] Katalog yazıcısı ayrıldı (`katalogYaz`, seçenekler: kim, eslesenler, adresAdi, ozellikAdi, urunAdi, yorumlar; döndürdüğü `YazilanKatalog` paketteki adres adından kimliğe)
- [x] Sütun varsayılanı (değişiklik 0073)
- [x] Menü (`menuleriYaz`, çözücü ve kod), sayfa (`sayfalariYaz`), blog (`blogYaz`), kupon (`kuponlariYaz`, çözücü ve kod) yazıcıları ayrıldı; mevcut testler değişmeden geçiyor
- [x] `duzenBaglariniCevir` (duzen.ts) ve paketin okunması (`demoPaketiniOku`, `demoKodlari`, cekirdek/moduller/demo/paket.ts)
- [ ] Düzen: `baslangictanDuzen` + `duzenBaglariniCevir` + `baslangicBaglariniCoz` (haritalarla) + `islemdeDuzenYaz` (yeni değişiklik işlemi adı gerekir)
- [ ] İçe aktarma servisi, geçiş, geri dönüş, satıştaki mağaza
- [ ] Arka plan işi, yarıda kalan iş
- [ ] Uçlar (başlat, durum, geri dön), izin (mağaza sahibi), uç belgesi, erişim testi, tema demosunda kapalı
- [ ] Vitrin: örnek ürün uyarısı, noindex, site haritası
- [ ] Site ayarları: Demolar ekranı açık mı, kullanılabilecek demolar
- [ ] Testler (gerçek veritabanı), bozmalar, bağımsız kontrol, karar 0208, belgeler
