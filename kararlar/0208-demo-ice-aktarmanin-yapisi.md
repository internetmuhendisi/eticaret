# 0208 · Demo içe aktarmanın yapısı

## Tarih

2026-11-28

## Karar

Açık bir mağazaya demo içe aktarma (davranışı karar 0204) şöyle yapılır (kart 0347):

1. **Örnek işareti tek sütundur.** Aktarılan kayıt (ürün, kategori, marka, etiket, özellik, blog yazısı ve kategorisi, sabit sayfa, menü, kupon) hangi içe aktarmadan geldiğini `ice_aktarma_kimligi` alanında taşır (`cekirdek/moduller/demo/model.ts`). Alanın varsayılanı işlemin `altyapi.ice_aktarma` ayarıdır. İçe aktarma bu ayarı işlemin başında `set_config(…, true)` ile yazar. Böylece kurulum yazıcıları değişmeden işaretli yazar.
2. **İşaret, yönetici kaydı değiştirince kalkar.** Değişiklik kaydının yazıldığı tek yerde (`degisikligiKaydet`, `sahiplenilen`) yapılır. Ürünün parçaları (birim, fiyat, stok, seçenek, değer, galeri) ürünü, menü öğesi menüyü, özellik seçeneği özelliği sahiplenir. Yeni bir düzenleme yolu da değişiklik kaydı yazdığı için kendiliğinden kapsanır.
   - Mağaza sahibinin başka bir işinin yan etkisi `yanEtki: true` ile yazılır ve sahiplenmez: fiyat girişinin çevirdiği fiyatlar ve kuponlar, silinen kategorinin üste çıkan altları, bütün kategorilerin, özelliklerin, blog kategorilerinin ve ürünlerin vitrin sırasının sıralanması.
   - Yeni bir toplu ya da yan etkili yazım işareti koymazsa örnekleri sahiplenir; yalnız disiplindir.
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
7. **Tek işlem.** İçe aktarma tek veritabanı işlemidir. Görseller işlemden önce kaydedilir, işlem düşerse silinmiş işaretlenir (kart 0084, 0087). Tema değişikliği tema servisiyle, aynı işlemin içinde yapılır (kayıt noktası): düzen yolu "koru"dur, mağaza sahibinin ayarlarından yeni temanın kabul etmediği atılır (`yeniTemaninAyarlari`, panelin geçişiyle aynı kural), ardından içe aktarmanın düzeni yazılır. Satıra tema yalnız gerçekten değiştiyse yazılır.
8. **Kilit sırası.** İçe aktarma, geçiş ve geri dönüş kilitleri baştan şu sırayla alır:
   - demo, tema, düzen, menü;
   - katalog, kategori, marka, etiket, özellik, ürün;
   - içerik, kupon, vergi.

   Projedeki mevcut çiftlerle uyumludur (tema→düzen, düzen→kategori, menü→kategori, katalog→…→ürün, ürün→vergi). Yazıcıların kendi kilit alması aynı işlemde yeniden girişlidir.
9. **Değişiklik kaydı.** İçe aktarmanın, geçişin ve geri dönüşün tek tek yazımları kayda girmez. Bunları yapan sistem işlemi `demo-ice-aktarma`dır (`demoIceAktarmaYazari`). İçe aktarma ve geri dönüş yönetici adına tek özet satırı yazar (`demo.ice-aktarildi`, `demo.geri-alindi`). Satırda türlere göre yazılan ve kaldırılan kayıt sayıları vardır.
10. **Geçiş ve geri dönüş.** Yalnız dokunulmamış örnek kaldırılır. Kaldırma, işlemin anıyla yazılan silinme işaretidir. Servislerin silme yolu kullanılmaz, çünkü bağlantıları kalıcı siler ve geri getirilemez.
    - Dokunulmamış örnek, işareti duran ve mağazanın kalan bir kaydının başvurmadığı kayıttır.
    - Ürün ayrıca sipariş kalemi, yorum, favori ve süren ödemenin stok ayırmasını almamış olmalıdır. Mağazanın menü öğesi, kuponunun kapsamı ya da kalan bir ürünün ilgili ürünleri onu göstermemelidir.
    - Kategori, marka, etiket ve özelliğe kalan (silinmemiş) ürün bağlı olmamalıdır. Bu ürün sipariş aldığı için kalan bir örnek de olabilir: grubu da kalır. Kategori ve markayı mağazanın menüsü göstermemeli, kategoriyi kuponu göstermemelidir. Altında başka kategori olan kategori kalır.
    - Blog yazısını ve sayfayı mağazanın menüsü göstermemelidir. Blog kategorisinin kalan yazısı olmamalıdır.
    - Kupon hiç kullanılmamış olmalıdır. Menü öğeleriyle kalkar.

    Geri dönüş yalnız son tamamlanan içe aktarmayı alır.
    - İçe aktarmanın bıraktığı düzen ve tema (sıra değil, içerik) bugünküyle aynı değilse hiçbir şey yazılmaz (`cakisma`, `sonra-degisti`).
    - Aynıysa önceki düzen yeni sürüm olarak yazılır, tema değiştiyse önceki tema sürümüne dönülür.
    - Önce bu içe aktarmanın örnekleri kalkar. Sonra geçişte kaldırdığı önceki örnekler, aynı anla bulunup geri gelir (kullanıcı kararı, 2026-11-28: başka demoya geçişten sonraki dönüş önceki demoyu getirir). Ardından o da geri alınabilir.
    - Arada adres adı, stok kodu ya da kodu başka bir kayda verilen örnek geri gelmez, geri kalanı gelir (her biri kendi kayıt noktasında denenir). Atlananlar özet satırında sayılır (`atlanan`). Gelmeyen menüye bağlı düzen bölümü boş görünür.
11. **Arka plan işi.**
    - İstek satırı (`bekliyor`) ve kuyruktaki iş aynı işlemde yazılır.
    - İstek ve geri dönüş demo kilidini beklemez: kilit tutuluyorsa (iş sürüyor) hemen `is-suruyor` alır. Süren iş varken yeni istek de reddedilir.
    - İş tek denemelidir ve yalnız `bekliyor` satırı alır. Süreç iş sırasında ölürse kuyruk işi yeniden çalıştırmaz, işin son hatası (`sonHata`) satırı `basarisiz` yazar.
    - Kuyruğun iş süresi (5 dakika) dolunca işlem kaydedilmez.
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
- Büyük bir paketin içe aktarması kuyruğun 5 dakikalık iş süresini aşarsa kaydedilmez. Örnek Mağaza'nın paketi (demo1, örnek verileriyle, görseller yeniden kodlanarak) boş bir mağazaya yerelde 29,6 saniyede aktarıldı (2026-11-28, bir kez geçici testle, yük ortalaması 1,5); sunucuda ölçülmedi.
- Mağaza sahibinin kendi menüsü, kuponu ya da ilgili ürün listesi gösterdiği için örnek kalabilir. O zaman mağaza sahibi onu elle siler.
- Örnek ürünün `noindex`'i sayfa bilgisindedir, testte yalnız verinin `ornek` alanı ölçülür.
