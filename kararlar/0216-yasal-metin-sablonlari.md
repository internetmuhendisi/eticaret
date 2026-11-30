# 0216 · Yasal metinlerin şablonları, sürümleri ve eksik bilgi denetimi

## Tarih

2026-11-30

## Karar

Kart 0063'ün teknik kararları (ürün kararları karar 0215'tedir):

- **Şablonun yeri:** yedi metnin şablonu ülkenin bölge verisinin yanında, `cekirdek/bolgeler/yasal/<ülke>.json` dosyasındadır (bugün yalnız `tr.json`). Sitenin şablonu ilk satış ülkesininkidir. Kod ülkeye bağlı değildir; metinlerin listesi, vitrindeki adres adları ve metne dolan bilgiler `cekirdek/kayitlar/yasal-metinler.ts` kaydındadır.
- **Doldurma:** şablon izinli biçimli metin etiketleriyle (vitrinin `aciklamayiTemizle` listesi) yazılır. `{bilgi}` mağaza ayarlarından (ad, adres, iletişim, satıcı bilgileri) ve site ayarlarından (site adresi, kargoya verme süresi, iade süresi, iade kargosu, video siteleri, kişisel veri saklama süresi) sitenin diliyle biçimlenmiş değerle dolar, değer HTML'e kaçırılır; dolmuş metin yine `aciklamayiTemizle`'den geçer. Zorunlu olmayan bilgi yalnız `{?bilgi}...{/}` içinde yazılır, boşsa o parça görünmez. Bölüm başlıkları sayfada h2 olur, içindekiler için kimlik alır.
- **Eksik bilgi:** zorunlu bir bilgi boşsa metinde köşeli parantezli adıyla görünür ve metin eksik sayılır. Bugün zorunlu: mağaza adı, satıcının unvanı ve adresi, telefon, e-posta, vergi dairesi, vergi numarası, site adresi ve ayarlardan gelen süreler; isteğe bağlı: MERSİS, ticaret sicil, KEP, video siteleri. Liste hukukçu sorusudur (`planlar/yasal-sorular.md`, soru 2). `yasalMetinDurumu` gerçek mağazada eksik bilgi ya da şablonu olmayan metin varsa kırmızıdır, demo sitede yalnız bilgi verir; satışa açılış kontrolü (kart 0374) bunu çağırır.
- **Sürüm:** şablonun her metni sürüm listesi taşır (numara, tarih, içeriğin SHA-256 özeti). Metnin sürümü "<ülke>-<numara>"dır (bugün `tr-1`); kayıttaki üyelik sözleşmesi ve KVKK satırları bu sürümü yazar (`onayMetniSurumu`). İçerik değişip yeni sürüm yazılmazsa test kırmızıdır. Şablonu olmayan ülkede satır "sablon-yok" yazar. Pazarlama izni ve siparişin onayları kendi kartlarına kadar (0369, 0371) eski `taslak-1` sürümünde kalır.
- **Vitrindeki adres:** `/yasal/<adres adı>` (ör. `/yasal/mesafeli-satis-sozlesmesi`). Taslak sabit sayfaların öneki `/sayfa/`'yı gösteriyordu; yasal metin mağaza sahibinin sabit sayfası değildir ve aynı adres adını taşıyan bir sabit sayfayla çakışmasın diye ayrı önektedir. Var olan iki adres (`/yasal/uyelik-sozlesmesi`, `/yasal/kvkk-aydinlatma`) değişmedi; menülerdeki bağlantılar kırılmaz.
- **KVKK bilgisi:** kayıtta ve ödemede onay kutusu kalktı, bağlantılı bilgi satırı geldi (`KvkkBilgisi`). Kayıt ucunun ve ödeme ucunun girdisinde `kvkkOnayi` yoktur (sıkı şema eskisini reddeder). Kayıt satırı yine yazılır: `verildi` her zaman doğrudur, müşterinin hangi metin sürümüyle bilgilendirildiğini gösterir.
- **Alt kısım:** demo paketlerinin "Sözleşmeler" sütunu ticari ileti izni dışındaki altı metne kayıt sırasıyla bağlanır (sitenin kendi adresi). Menü mağaza sahibinin verisidir: çalışan sitelerin veritabanındaki menüye bağlantılar yayından sonra panelden eklenir (kullanıcı kararı: "Menüden, kontrollü").

- **Sabit hukuki süreler:** cayma süresi (14 gün, teslimden sonra) ve bedelin geri ödenme süresi (14 gün) şablonun metnidir, ayardan gelmez: mağaza sahibinin kısalttığı bir ayar yasal süreyi metinde kısaltmasın. Sitenin iade talebi süresi yalnız iade koşullarında yazar.
- **Metin bugünkü davranışı yazar:** çerez politikası bugün yalnız zorunlu çerezleri anlatır; bant ve ölçüm çerezleri kart 0370 ile yeni sürümde gelir. Teslimat cümlesi kapıda ödemeyi de kapsar.

## Neden

Metin ülkenin mevzuatına bağlıdır, mağazaya değil: ülke verisinin yanında durursa yeni ülke kod değişmeden gelir. Bilgilerin ayardan dolması mağaza sahibinin aynı bilgiyi iki yerde yazmasını ve ikisinin ayrışmasını önler. Sürümün içeriğin özetine bağlanması, metin değişip sürüm unutulduğunda onay kaydının yanlış metni göstermesini testte yakalar.

## Düşünülen diğer yollar

- **Metinleri metin dosyasında (`tr.json`) tutmak:** metin dosyası ekran metinleri içindir, sürümü yoktur; uzun hukuki metinler vitrinin tarayıcı koduna giden dosyayı da büyütürdü.
- **Şablonu veritabanına başlangıç verisi olarak yazmak:** mağaza sahibinin değiştirmesi ve sürüm geçmişi kart 0368'in işidir; bugün yazılsaydı kartın düzeni önceden bağlanırdı.
- **Sürümü elle artırmak (eski `taslak-1` gibi):** unutulunca hiçbir şey yakalamazdı.

## Sonuçları

- Sürüm koruması yalnız son sürümün özetine bakar: içerik değişip eski sürüm satırının özeti yerinde değiştirilirse test yeşil kalır, yalnız disiplindir (yayınlanmış sürüm satırına dokunulmaz). Metne dolan değerler (mağaza bilgileri, süreler, `tr.json`'daki yazılar) sürüme girmez: aynı sürüm, değerler değişince başka bilgilerle görünür.

- Şablonun her değişikliği yeni sürüm ister; elle özet hesaplanır (`cekirdek/bolgeler/README.md`).
- Zorunlu bilgi listesi hukukçunun cevabıyla değişebilir; değişince açılış kontrolü kendiliğinden yeni listeyi okur.
- Kayıt ucunun girdisi değişti: `kvkkOnayi` gönderen eski bir istemci 400 alır. Bugün tek istemci sitenin kendi formudur.
- Çalışan sitelerde alt kısımdaki yeni bağlantılar yayından sonra elle eklenir; yapılmazsa yasal sayfalar açıktır ama alt kısımda görünmez.
