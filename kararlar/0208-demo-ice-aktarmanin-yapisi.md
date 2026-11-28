# 0208 · Demo içe aktarmanın yapısı

## Tarih

2026-11-28

## Karar

Açık bir mağazaya demo içe aktarma (davranışı karar 0204) şöyle yapılır (kart 0347):

1. **Örnek işareti tek sütundur.** Aktarılan kayıt (ürün, kategori, marka, etiket, özellik, blog yazısı ve kategorisi, sabit sayfa, menü, kupon) hangi içe aktarmadan geldiğini `ice_aktarma_kimligi` alanında taşır (`cekirdek/moduller/demo/model.ts`). Alanın varsayılanı işlemin `altyapi.ice_aktarma` ayarıdır. İçe aktarma bu ayarı işlemin başında `set_config(…, true)` ile yazar. Böylece kurulum yazıcıları değişmeden işaretli yazar.
2. **İşaret, yönetici kaydı değiştirince kalkar.** Değişiklik kaydının yazıldığı tek yerde (`degisikligiKaydet`, `sahiplenilen`) yapılır. Ürünün parçaları (birim, fiyat, stok, seçenek, değer, galeri) ürünü, menü öğesi menüyü, özellik seçeneği özelliği sahiplenir. Yeni bir düzenleme yolu da değişiklik kaydı yazdığı için kendiliğinden kapsanır.
3. **Kurulum yazıcıları yeniden kullanılır.** Katalog (`katalogYaz`), sayfa (`sayfalariYaz`), blog (`blogYaz`), menü (`menuleriYaz`) ve kupon (`kuponlariYaz`) yazıcılarının yazan çekirdeği "kurulu mu" sorusundan ve kilitten ayrıldı. Başlangıç kurulumu ve içe aktarma aynı çekirdeği çağırır.
   - Çekirdek, adres adlarını bir çözücüyle kimliğe çevirir: başlangıçta veritabanından, içe aktarmada önceki adımların haritalarından.
   - Düzen paketten kurulur. Menü kodu ve blog kategorisi `duzenBaglariniCevir` ile yeni koda çevrilir, kayıt bağları `baslangicBaglariniCoz` ile kimliğe. Karşılığı olmayan bağ düşer.
4. **Aynı ada bağlanılır (kullanıcı kararı).** Mağazada ad anahtarıyla aynı adlı kayıt varsa demonunki yazılmaz, mağazanınki kullanılır; mağazanın kaydı değişmez ve kaldırılmaz. Kural şu kayıtlarda geçerlidir:
   - üst düzey kategori;
   - marka ve etiket;
   - blog kategorisi (adı mağazada tekildir);
   - özellik: türü aynıysa ve liste türünde demonun bütün seçenekleri mağazanınkinde varsa. Eşleşmeyen özellik sayılı adla gelir ("Renk 2").
5. **Çakışan kod sayı alır.** Demonun kaydının adres adı, menü kodu, kupon kodu ya da blog kategorisinin adres adı mağazada kullanılıyorsa demonunki sayı alır (`bosAdresAdiBul`, karar 0193). Mağazanın kaydı değişmez.
6. **Örnek ürünün adına metin dosyasındaki ek konur** (`yonetim.demolar.urunAdiEki`, sitenin dilinde). Paketteki örnek yorumlar aktarılmaz: gerçek mağazada sahte yorum olurdu.
7. **Tek işlem.** İçe aktarma tek veritabanı işlemidir. Görseller işlemden önce kaydedilir, işlem düşerse silinmiş işaretlenir (kart 0084, 0087). Tema değişikliği tema servisiyle, aynı işlemin içinde yapılır (kayıt noktası): düzen yolu "koru"dur, ardından içe aktarmanın düzeni yazılır.
8. **Kilit sırası.** İçe aktarma, geçiş ve geri dönüş kilitleri baştan şu sırayla alır:
   - demo, tema, düzen, menü;
   - katalog, kategori, marka, etiket, özellik, ürün;
   - içerik, kupon, vergi.

   Projedeki mevcut çiftlerle uyumludur (tema→düzen, düzen→kategori, menü→kategori, katalog→…→ürün, ürün→vergi). Yazıcıların kendi kilit alması aynı işlemde yeniden girişlidir.
9. **Değişiklik kaydı.** İçe aktarmanın, geçişin ve geri dönüşün tek tek yazımları kayda girmez. Bunları yapan sistem işlemi `demo-ice-aktarma`dır (`demoIceAktarmaYazari`). İçe aktarma ve geri dönüş yönetici adına tek özet satırı yazar (`demo.ice-aktarildi`, `demo.geri-alindi`). Satırda türlere göre yazılan ve kaldırılan kayıt sayıları vardır.
10. **Geçiş ve geri dönüş.** Yalnız dokunulmamış örnek kaldırılır. Kaldırma servislerin silme yoluyla yapılır (silme işareti; adres adı serbest kalır).
    - Dokunulmamış örnek, işareti duran kayıttır.
    - Ürün ayrıca sipariş kalemi, yorum ya da favori almamış olmalıdır.
    - Kategori, marka, etiket, özellik ve blog kategorisine kalan (silinmemiş) bir ürün ya da yazı bağlı olmamalı. Bu kalan ürün sipariş aldığı için kalan bir örnek de olabilir: grubu da kalır.
    - Altında başka kategori olan kategori kalır.
    - Kupon hiç kullanılmamış olmalıdır (`kuponServisi.sil`, yeni).

    Geri dönüş yalnız son tamamlanan içe aktarmayı alır. İçe aktarmanın yazdığı düzen sürümünden sonra düzen ya da tema değiştiyse hiçbir şey yazmaz (`cakisma`). Önceki düzen yeni sürüm olarak yazılır; tema değiştiyse önceki tema sürümüne dönülür.
11. **Arka plan işi.**
    - İstek satırı (`bekliyor`) ve kuyruktaki iş aynı işlemde yazılır. Süren iş varken yeni istek reddedilir; demo kilidiyle aynı anda iki istekten biri yazılır.
    - İş tek denemelidir. Süreç ölürse kuyruğun yeniden verdiği iş `calisiyor` satırı baştan yazar.
    - 30 dakikadır `bekliyor` ya da `calisiyor` görünen satır, yarım saatte bir çalışan temizlikle `basarisiz` yazılır. Temizlik bunu iş sürerken yaptıysa işin son güncellemesi satırı bulamaz, işlem geri alınır.
12. **Uçlar ve izinler.** `GET /kapi/yonetici/demolar` (`demo.gor`), `POST /kapi/yonetici/demo-ice-aktar` ve `POST /kapi/yonetici/demo-geri-al` (`demo.ice-aktar`).
    - İki izin bugün yalnız mağaza sahibindedir (tam yetki).
    - Öteki rollerin ekranı görmesi (karar 0204) ekranla, kart 0348'de gelir.
    - Demolar ekranı ayarı kapalıyken ve tema demosunda servis kapalıdır.
13. **Satıştaki mağaza.** "Satışta mı" sorusu tek işlevdir (`magazaSatistaMi`); satışa açılış ayarı gelene kadar her zaman hayır döner. Satıştaki mağazada örnek veri istenirse reddedilir.
14. **Vitrin.** Örnek ürünün sayfasında "Bu bir örnek üründür." uyarısı durur, sayfa arama motorlarına kapalıdır (`noindex`). Site haritası henüz yoktur; yazılınca örnek ürünü almaz (karar 0204).

## Neden

- Tek sütunlu işaret, mevcut kurulum yazıcılarına dokunmadan her kaydı içe aktarmaya bağlar. Geçiş ve geri dönüş yalnız bu sütunla bulunur.
- Sahiplenmeyi değişiklik kaydına bağlamak, bugünkü ve ileride yazılacak her panel düzenlemesini tek yerden kapsar.
- Yazıcıları yeniden kullanmak, paketin her kuralının (doğrulama, galeri, varyant, yer tutucu) tek yerde kalmasını sağlar.
- Özet satırı kartın "tek satır, ölçülü ayrıntı" kuralıdır. İşaret, hangi kaydın hangi içe aktarmadan geldiğini zaten söyler.

## Düşünülen diğer yollar

- **Paketin metnini yeniden yazmak:** adres adlarını yapı bilerek değiştirip kurulum yazıcılarını olduğu gibi çağırmak. Her parçanın başvurularını ayrıca yazmak gerekirdi; bir başvuru unutulursa sessizce yanlış kayda bağlanırdı.
- **İçe aktarılan kayıtları ayrı bir tabloda listelemek:** işaret sütunu yerine. Sahiplenmede iki yeri birlikte güncellemek gerekirdi.
- **Her yazımı kayda geçirmek:** büyük demoda binlerce satır olurdu.
- **İşi uçta, isteğin içinde çalıştırmak:** görsellerin yeniden kodlanması isteğin süre sınırını aşabilirdi.

## Sonuçları

- Demo yazımları değişiklik kaydında tek tek görünmez. Bir örnek kaydın geçmişi özet satırı ve işaretle bulunur. Kayıtta `degisikligiKaydet` bu yazımlar için `kimlik: null` döner (kayıt kimliğini kullanan fatura bunu denetler).
- Düzendeki serbest bağlantılar (`/kategori/giyim` gibi adres yazıları) çevrilmez. Demonun kategorisi sayılı adres aldıysa ya da mağazanın aynı adlı kategorisine bağlandıysa bağlantı mağazanın o adresteki sayfasına gider.
- Temizlik 30 dakikadan uzun süren bir içe aktarmayı da yarıda kalmış sayar ve geri alır.
- Örnek ürünün `noindex`'i sayfa bilgisindedir, testte yalnız verinin `ornek` alanı ölçülür.
