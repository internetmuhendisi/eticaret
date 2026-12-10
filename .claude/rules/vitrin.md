---
paths:
  - "cekirdek/vitrin/**"
  - "cekirdek/moduller/duzen/**"
  - "cekirdek/moduller/menu/**"
  - "cekirdek/katalog/deneme-bolumu/**"
  - "cekirdek/uygulama/app/**"
  - "cekirdek/temalar/**"
  - "cekirdek/demolar/**"
  - "siteler/**"
  - "**/sitemap*"
  - "**/robots*"
---

# Vitrin yapısı

- Ana sayfa afişi, ürün ızgarası, kategori listesi, yorum alanı gibi vitrin bölümlerini ortak bileşenlerden kur ve site tasarım değerleriyle giydir.
- Ortak bileşenle yapılamayan vitrin bölümünü o sitenin klasöründe yaz. İkinci bir sitede de gerekince çekirdeğe taşı.
- Sepet, ödeme formu, adres formu, stok kontrolü ve sipariş takibi bütün sitelerde aynı koddur. Yalnız görünümü site tasarımıyla değişir.
- Ana sayfanın ilk düzenini sitenin klasöründe başlangıç değeri olarak yaz (`baslangic/duzen.json`, yoksa temanın düzeni). Başlangıç dosyaları sitenin demo paketinden de gelebilir (`cekirdek/demolar/<kod>/baslangic/`, karar 0203, `.claude/rules/ayarlar.md`); aşağıdaki `baslangic/` yolları o zaman paketin içindedir. Sonraki düzen mağaza sahibinin ayarıdır, veritabanında durur ve panelden değişir (karar 0010). Düzen değişikliği kod değişikliği gerektirmesin.
- Sitenin başlangıç düzeni kategori, marka, etiket ve ürüne adres adıyla başvurur; adres adı başlangıç kataloğunda olmalıdır. Düzen katalogdan sonra kurulur ve adres adları `baslangicDuzeniniBagla` ile kimliğe çevrilir (`cekirdek/moduller/duzen/baslangic.ts`, karar 0092). Görsele `baslangic/gorseller/` klasöründeki dosyanın adıyla başvurur; görsele başvuran düzeni yalnız arka plan sürecinin açılıştaki kurulumu yazar (karar 0094). Açılıştaki kurulum `baslangiclariKur` (`cekirdek/arka-plan-isleri/baslangic.ts`) ile yapılır; tarayıcı testlerinin hazırlığı da onu çağırır (karar 0097). Temanın düzeni kayda başvurmaz, metin isteyen bölüm de koymaz.
- Ürünün listede, aramada, önerilerde ve sepette görünen kartını tek bileşenden çıkar.
- İndirimli fiyatı, üstü çizili eski fiyatı ve para birimini her yerde tek fiyat bileşeniyle göster.
- Sayfa başlığı, açıklama, yapılandırılmış veri ve paylaşım görselini sayfa türüne göre ortak bir üreticiden al.
- Ürün ya da kategori adresi değişince eski adresi kalıcı olarak yenisine yönlendir. Site haritası kendiliğinden üretilsin.

## Adresler ve sayfa iskeleti (karar 0103)

- Kategori, marka, etiket ve ürün sayfasının adresi `kayitAdresleri` ile kurulur, türler `cekirdek/kayitlar/adres.ts` kaydındadır. Adresteki ad yalnız `kayitAdresiniCoz` (`cekirdek/moduller/gorunurluk/adres.ts`) ile kayda çevrilir: kayıt yoksa sayfa "bulunamadı"dır, eski adres bugünkü adrese kalıcı yönlenir (308), sorgu kısmı korunur. Sayfa bunu `KayitSayfasi` ve `sayfaninKaydi` ile yapar (`cekirdek/vitrin/kayit-sayfasi.tsx`).
- Eski adresleri yalnız veritabanındaki tetikleyici yazar (`eski_adresler`, değişiklikler 0031 ve 0032): ad değişince ve kayıt silinince. Servis bu tabloya yazmaz. Yönlendirme zincirsizdir, silinmiş ya da sayfası açılmayan kayda gitmez; adı şu an görünmeyen bir kayıt taşıyorsa adres bulunamaz.
- Adresli kayıt türlerinde (`adresliKayitTurleri`) adres adı yalnız `adresAdiHatasi` ile denetlenir ve yalnız `bosAdresAdiBul` ile addan üretilir (`cekirdek/moduller/gorunurluk/adres-adi-kullanimi.ts`, kart 0330, karar 0193): aynı türden silinmemiş bir kaydın adresi ve eski adresi kullanılmıştır. Elle verilen eski adres `adres-adi-eski` ile reddedilir, üretilen adres sayı alır; silinmiş kaydın eski adresi ve kaydın kendi eski adresi serbesttir.
- Elle yönlendirme (kart 0472, karar 0269) yalnız `yonlendirmeServisi` ile yazılır (`cekirdek/moduller/gorunurluk/yonlendirme.ts`), yolun kuralları `yonlendirme-yolu.ts`'tedir (`yolAnahtari`: yalnız yol, harf ve sondaki "/" fark etmez). Ara katman vitrin isteğinde sırayla bakar: bugün açılan kayıt ve yönlenen eski adres sayfanındır, sonra elle yönlendirme (308, sorgu taşınır; `elleYonlendirmeAdresi`), sonra kaldırılan ürün (410; `kaldirilanUrun`, ürün sayfası `KaldirilanUrunSayfasi`'nı çizer). Tablo süreçte tutulur (`yonlendirme-onbellegi.ts`); servis yazınca boşalır. Vitrine yeni bir sayfa kökü eklenince `ayrilmisYolKokleri`'ne yazılır (test klasörlerle karşılaştırır). Ürünün sayfasının ilk açıldığı anı (`ilk_yayin_zamani`) yalnız tetikleyici yazar.
- Sekme başlığı ve açıklama yalnız `cekirdek/moduller/gorunurluk/sayfa-bilgisi.ts` ile üretilir. Sayfa başlığını `sayfaBasligi` ile verir ("<sayfa> | <mağaza adı>", tam başlık); başlık vermeyen sayfa mağaza adını alır. Next.js'in `%s` kalıbı kullanılmaz.
- Kaydın ve ana sayfanın arama başlığı ve açıklaması (kart 0470, karar 0266) yalnız `kaydinAramaMetni` ve `anaSayfaAramaMetni` ile bulunur (`cekirdek/moduller/gorunurluk/arama-metni.ts`): alan boşsa kalıp. Kayıt sayfası `kayitSayfaBilgisi`'ni, ana sayfa `anaSayfaBilgisi`'ni kullanır; panelin önizlemesi, yapılandırılmış veri ve paylaşım önizlemesi aynı işlevleri çağırır. Alanların kuralı tek şemadadır (`arama-alanlari.ts`, sınırlar `aramaMotoruSinirlari`).
- Paylaşım önizlemesi (Open Graph, kart 0471) yalnız `paylasimEtiketleri` ile (`cekirdek/moduller/gorunurluk/paylasim.ts`), sayfa bilgisinin içinden yazılır: başlık ve açıklama arama metninin kuralından, adres kaydın kanonik adresi (sayfalı listede ilk sayfa). Görsel `kaydinPaylasimGorseli` (`paylasim-gorseli.ts`) ile kaydın görseli, yoksa mağaza logosu (küçük kartla); yalnız arama motorlarına açık görsel uçlarından (`taranabilenKapiYollari`), kayıttaki en büyük boyutla (`paylasimBoyutu`). Görsel okunamazsa sayfa düşmez, logo yazılır. Çerçevenin varsayılanı adres yazmaz. Yeni bir kayıt türünün görseli `paylasim-gorseli.ts`'e eklenir.
- Yapılandırılmış veri (schema.org, kart 0379, karar 0268): kural yalnız `cekirdek/moduller/gorunurluk/yapilandirilmis-veri.ts`'tedir (`urunVerisi`, `sayfaYoluVerisi`, `magazaVerisi`); betiğe yalnız `YapilandirilmisVeri` ile (`cekirdek/vitrin/yapilandirilmis-veri.tsx`, `jsonLdMetni`) yazılır. Ürün sayfası nesnesini `urunSayfasininYapilandirilmisVerisi` ile sayfanın verisinden kurar: fiyat, stok ve puan yeniden hesaplanmaz. Ürün nesnesi yalnız `aramaMotoruUrunKosulu`'ndan geçen üründe, teklif yalnız sipariş alınan mağazada yazılır. Sayfa yolu görünen adımlarla aynıdır (`KayitSayfasi` ile kategori, marka, etiket; ürün sayfası), mağaza ana sayfa ve ürün sayfasındadır. Adresler mutlaktır (`yapilandirilmisVeriKoku`); kök yoksa nesne yazılmaz.
- Vitrin sayfasının iskeleti kütüphanenin parçalarıyla kurulur: `SayfaYolu`, `SayfaBasligi`, `BosHal`, sayfa geçişinde `Sayfalama` ya da `DahaFazla`. Sayfa bunları kendisi yeniden yazmaz.

## Filtreli ürün listesi (karar 0105)

- Kategori, marka, etiket ve arama sayfasının ürün listesi yalnız `filtreliUrunListesi` (`cekirdek/vitrin/urun-listesi/veri.ts`) ile kurulur; kapsam koşulu kategori servisinin `kategoriUrunKosulu`'ndan ya da grup servisinin `urunKosulu`'ndan gelir. Sayfa bunu `KayitListesiSayfasi` ile çizer.
- Filtre kuralları ve sayılar yalnız `cekirdek/moduller/urun/filtre.ts`'dedir. Fiyat filtresi ve sıralaması kartın fiyatıdır (`fiyatAraliklari`); fiyat SQL'de yeniden hesaplanmaz.
- Filtre, sıralama ve sayfa adreste durur; adres yalnız `adres.ts` ile okunur ve kurulur. Müşterinin yazdığı tutar biçimleyicinin `paraOku`'suyla okunur.
- Önerilen sıra ürünün vitrin sırasıdır, yalnız `vitrinSirasiniDegistir` yazar.
- Masaüstünde filtrenin yeri `parcaGorunumleriniKur` ile okunur: mağaza sahibinin seçimi, yoksa temanın görünümü (karar 0129).

## Arama (karar 0107)

- Aramanın harf kuralı yalnız `cekirdek/metinler/arama-anahtari.ts`'dedir (`aramaAnahtari`, veritabanında `aramaAnahtariSql`); ad tekilliğinin kuralıyla (`ad-anahtari.ts`) karıştırılmaz.
- Aramanın koşulu ve "en uygun" puanı yalnız `cekirdek/moduller/urun/arama.ts`'den gelir (`aramaSorgusu`, `aramaKosulu`, `uygunlukPuani`); liste `filtreliUrunListesi` ile kurulur, görünürlük orada uygulanır. Sözcük `strpos` ile aranır, `LIKE` kullanılmaz.
- "En uygun" sıralaması yalnız arama sayfasındadır (`aramaSiralamalari`); kategori sayfası adreste görse de yok sayar.
- Arama kutusu `AramaKutusu` (`cekirdek/vitrin/arama-kutusu.tsx`) ile çizilir, kütüphanenin `AramaFormu`'nu kullanır. Arama sayfasının istek sınırı ara katmandadır (`proxy.ts`, `istekSinirlari.arama`).

## Bulunamadı ve hata sayfası (karar 0104)

- Vitrinde olmayan adres ve olmayan kayıt `notFound()` ile `app/(vitrin)/not-found.tsx`'e düşer (`BulunamadiSayfasi`); vitrinin hata sınırı `app/(vitrin)/error.tsx`'tir (`HataSayfasi`). İkisi de çerçevenin içindedir. Sayfa kendi "bulunamadı" ekranını yazmaz.
- Eşleşmeyen adresi `app/(vitrin)/[...adres]` yakalar. Kapı, panel ve geliştirme kendi yakalayıcısıyla ondan ayrılır; vitrin dışı yeni bir adres ailesi açan iş kendi yakalayıcısını ekler. Tarayıcının kendiliğinden istediği dosya adresleri (`/favicon.ico`) yakalayıcıya düşmez.
- `notFound()` veren vitrin sayfası sayfa bilgisinde `bulunamadiSayfaBilgisi`'ni döner: sekme başlığı "Sayfa bulunamadı | <mağaza>" olur.
- Tarayıcıdaki bir vitrin ekranına çerçevenin verisi gerekirse sağlayıcıyla verilir (`VitrinBilgisiSaglayici`); ekran veritabanına gitmez.

## Ürün kartı ve fiyat (karar 0085)

- Ürünün kartı `UrunKarti`, fiyatı `FiyatGosterimi` ile çizilir (`cekirdek/vitrin/urun-karti/`). Kartın verisi yalnız `urunKartlari` ile gelir: görünürlük, fiyat aralığı, indirim oranı, stok durumu ve görsel çekirdeğin tek işlevlerinden. Kartta ya da bölümde fiyat, oran ya da stok durumu yeniden hesaplanmaz.
- Kartın görünümü `urunKartiGorunumu` ile bulunur: bölümün seçimi, yoksa temanınki (vitrin bağlamındaki `parcaGorunumleri`). Görünümler `cekirdek/kayitlar/tema.ts` kaydındadır.
- Ürün görseli yalnız ürün görseli ucundan (`urunGorseliAdresi`) gösterilir; dosyanın kimliği vitrinde adres olmaz.

## Ürün sayfası (karar 0108)

- Ürün sayfası `UrunSayfasi` (`cekirdek/vitrin/urun-sayfasi/sayfa.tsx`) ile çizilir, verisi yalnız `urunSayfasiVerisi`'nden (`veri.ts`) gelir. Her birleşimin fiyatı, stok yazısı ve stok kodu sunucuda fiyat bileşeniyle çizilir; tarayıcı yalnız seçili birleşiminkini gösterir, hesap yapmaz. Tek birleşimin fiyatı `araliginiKur` ile kurulur (rozet ve bitiş kartla aynı kural).
- Renk ve beden seçiminin kuralları ve adresi yalnız `secim.ts`'tedir (`degerDurumu`, `secimiDegistir`, `ilkSecim`, `secimdenSorgu`). Parametre ürün listesinin filtresiyle aynıdır (`secenek-<seçenek>`). İlk seçim ve tükenmiş değerin gösterimi mağaza sahibinin ayarıdır (`secenekOnSecimi`, `tukenmisSecenek`).
- Uzun açıklama yalnız `aciklamayiTemizle` ile temizlenmiş olarak ve `bicimli-metin` stiliyle çizilir.
- Galeri ürün görseli ucundan boyutlarıyla çizilir; video yalnız oynata basınca yüklenir. Seçili birleşimin görseli ilk öğe değilse şerit, sayfanın kodu bağlanmadan satır içi küçük bir betikle o öğeye kaydırılır (karar 0122).
- Eklentilerin ürün sayfası parçası yalnız yuvadan gelir (`UrunSayfasiYuvalari`, karar 0117): stok yazısının altında, seçili birimi `useSeciliBirim` ile okur. Bir eklenti tükenmiş birim için iş görüyorsa tükenmiş değer seçilebilir (`tukenmisSecilebilir`, kart 0144); kural `secimiDegistir`'dedir. Müşterinin elle seçtiği değer sessizce değişmez: tükenmiş değer seçilebiliyorsa korunur, değişmek zorundaysa `degisenSecimler` ile söylenir. Tercih sayfa açılırken yalnız adresteki seçimdir (`adrestekiSecim`); ayarın ilk seçimi tercih değildir (kararlar 0118, 0119).

## Ürün yorumları (karar 0109)

- Yorum yalnız `cekirdek/moduller/yorum/servis.ts` ile yazılır ve okunur. Yalnız yayındaki yorum görünür ve ortalamaya girer: ürün sayfası, ürün kartının puanı ve ana sayfa bölümü `puanOzetleri`, `urunYorumlari` ve `anaSayfaYorumlari`'nı kullanır; yorum ya da puan başka yerde sayılmaz.
- Satın alma denetimi yalnız `satinAldiMi`'dır (`cekirdek/moduller/yorum/satin-alma.ts`): müşterinin o ürünü içeren, `satinAlmaDurumlari`'ndaki (teslim edildi, kısmi iade) siparişi (karar 0145, 0146).
- Yorum metni düz metindir, yazı olarak çizilir (HTML olarak çizilmez). Görünen ad kısaltılmış saklanır (`kisaAd`).
- Panelin yorum listesi, sayıları ve toplu kararı yalnız `cekirdek/moduller/yorum/panel-listesi.ts`'tedir (kart 0277, karar 0174); toplu karar tekil kararla aynı yoldan geçer.
- Sayfa çizilirken müşterinin oturumu okunmaz: yazma izni "Yorum yaz" basılınca müşteri ucundan sorulur. Girişe giden müşteri `girisAdresiDonuslu` ile, yalnız vitrinin kendi sayfasına döner (`vitrinDonusu`).

## Favoriler (karar 0110)

- Favori yalnız `cekirdek/moduller/favori/servis.ts` ile yazılır ve okunur. Listede yalnız sayfası açılan ürün görünür (`vitrinKosulu`, sayfa yeri); sınır sitenin `favoriSiniri` ayarıdır ve yalnız görünen favorileri sayar.
- Vitrinde favori durumu yalnız `cekirdek/vitrin/favori-durumu.ts`'tedir: düğme `FavoriDugmesi`, sayı `FavoriSayisi` ile (`favori-dugmesi.tsx`). Hesap durumundan sonra tek istek gider; değişiklik istekleri sırayla gider. Favori düğmesini başka yerde yeniden yazma.
- Üye olmayan müşterinin listesi ve favoriler sayfasının çerezi yalnız `favori-deposu.ts` ile okunur ve yazılır; yalnız ürün kimlikleri saklanır. Çıkış (`cikisYap`) çerezi siler.
- Favoriler sayfası kartları çerezdeki listeyle sunucuda `urunKartlari` ile çizer; sırayı ve görünenleri tarayıcıdaki durum seçer (`favori-listesi.tsx`). Çerezde ürün yoksa boş hâl durum bilinmeden çizilir (karar 0125).
- Vitrinin bildirim alanı çerçevededir (`VitrinBildirimleri`); vitrin ekranı bildirimi `bildirimGoster` ile verir, ikinci bir alan açmaz.

## Sepet (karar 0135)

- Sepet tarayıcının deposundadır, hesaba bağlanmaz. Durum yalnız `cekirdek/vitrin/sepet/durum.ts`'tedir (`useSepet`, `sepeteEkle`, `adetDegistir`, `sepettenCikar`, `geriKoy`); depo `depo.ts` ile okunur ve yazılır. Sepet durumunu başka yerde yeniden yazma.
- Sepetin tutarları yalnız sunucuda, `sepetiHesapla` (`cekirdek/moduller/sepet/hesap.ts`) ve vitrin verisi `sepetGorunumu` (`veri.ts`) ile, herkese açık sepet ucundan gelir (`useSepetGorunumu`). Tarayıcıda tutar, kargo ya da vergi hesaplanmaz. Satırın birim fiyatı fiyat bileşeniyle çizilir (`SepetFiyati`, `FiyatCizimi`).
- Sepetin hesaplanamadığı hâl `SepetHatasi` ile çizilir (`sepet-hatasi.tsx`, kart 0365, karar 0214): vergi bölgesi bulunamadıysa (`neden: "bolge-yok"`) tutarın teslimat adresine göre hesaplanacağı söylenir ve ödemeye geçilir; ödeme adımı aynı nedeni özetinde söyler.
- Ürün kartının sepet düğmesi `KartSepetDugmesi`, ürün sayfasınınki `SepeteEkleAlani`'dır (`sepete-ekle.tsx`); eklemeden sonrası "Sepete ekleyince" ayarıdır (karar 0132). Üst kısmın sayısı `SepetSayisi`'dır.
- Sepet sayfasının çerezi (`sepetCerezi`) yalnız kalem sayısını taşır, yalnız `depo.ts` ile okunur ve yazılır: depoya her yazımda ve durum kurulunca eşitlenir. Sepet ve ödeme sayfasının yoluna gider. Çerezde kalem yoksa iki sayfa da boş hâli sunucuda çizer (karar 0136, 0140).
- Sepet sayfası `app/(vitrin)/sepet/`, sepet penceresi çerçevede bir kezdir (`SepetPenceresi`). Pencere, sepet düğmeleri, üst kısmın sayısı ve sepet durumu çok sayfaya gider: pencerenin içi `sepet-penceresi-icerigi.tsx`, satırın ortak parçaları `satir-parcalari.tsx`, özet `sepet-ozeti.tsx`'tedir; sepet sayfasının kodu (`sepet-gorunumu.tsx`, kupon alanı), özet ve kampanya kaydının tamamı sepet klasörünün öteki dosyalarından içe aktarılmaz, kupon kodunun sınırları `kayitlar/kupon-kodu.ts`'tedir (kart 0329, `cekirdek/testler/vitrin-kodu.test.ts`). Kargo yalnız `kargoHesapla` ile hesaplanır (`cekirdek/moduller/kargo/hesap.ts`).
- Satışa açılmamış gerçek mağaza (karar 0223) sipariş almaz: kural yalnız `siparisAlinirMi` ve `satistaMi`'dır (`cekirdek/ayar-semasi/satis.ts`). Vitrine sepet ayarlarıyla gelir (`SepetAyarlari.siparisAlinir`): ürün sayfasının sepet satırı "Yakında satışta" yazar, kartın sepet düğmesi yoktur, "Ödemeye geç" kapalıdır, ödeme sayfası form yerine açıklama gösterir, sepet penceresinde ve sepetin hatasında ödeme bağlantısı, ürün sayfasında stoğa gelince haber ver formu yoktur. Ödeme servisi panel dışındaki oturumu `satista-degil` ile reddeder. Sepete ekleyen yeni bir parça da bu bilgiye bakar.
- Kupon kutusu yalnız sepet sayfasının özetindedir (`KuponAlani`, `sepet-gorunumu.tsx`, kart 0312, karar 0185). Kod depoda ayrı anahtarda durur (`sepetKuponAnahtari`), durum `kuponuAyarla` ile değişir ve her sepet hesabına gider; sepet boşalınca ve sipariş verilince silinir. Özetin kupon satırı `SepetOzeti`'ndedir (`sepet-ozeti.tsx`); sipariş alındı, sipariş ayrıntısı ve ödeme özeti aynı satırı gösterir. Ödeme yalnız sepette uygulanmış kuponu gönderir; sunucunun "kupon-gecmedi"sini nedeniyle ve sepete dönüş bağlantısıyla söyler. Geçmeme nedeninin yazısı `kuponNedeni` ile seçilir.

## Ödeme adımı (karar 0140)

- Ödeme bilgilerinin alanları (metin, il ve ilçe seçimi, adres, hata metni) `cekirdek/vitrin/odeme/alanlar.tsx`'tedir, teslimat ülkeleri `teslimatUlkeleri` (`ulkeler.ts`) ile kurulur; panelin elle siparişi de onları kullanır (kart 0236).
- Ödeme sayfası `/odeme` vitrinin çerçevesinin dışındadır, sade çerçevesi `OdemeCercevesi`'dir (`cekirdek/vitrin/odeme/cerceve.tsx`; `app/(odeme)/`). Form `OdemeFormu` (`odeme-formu.tsx`), şeması uçla ortaktır (`cekirdek/moduller/odeme/semalar.ts`).
- Oturum ve stok ayırması yalnız ödeme servisindedir (`odemeServisi`, `cekirdek/moduller/odeme/servis.ts`); stok ayırma yalnız `stokAyir` ve `ayirmayiBirak` ile (stok servisi). Ayırma vitrindeki stok durumunu değiştirmez (kullanıcı kararı).
- Özetin tutarları sepet ucundan, teslimat ve fatura bölgesiyle gelir (`useSepetGorunumu`, `vergiBolgeleri`); tarayıcı tutar göndermez.
- Sepetin "Ödemeye geç"i `OdemeyeGec`'tir (`sepet-gorunumu.tsx`): ödemeye geçilemiyorsa kapalı görünür, odak alır, nedenini söyler.

## Sipariş alındı ve havale bildirimi (karar 0141)

- Ödeme adımının yöntemleri sunucuda `kullanilabilirYontemler` ile gelir, form yöntem kartlarını `SecenekGrubu` (`gorunum="kart"`) ile çizer. Sipariş oluşunca siparişe giren kalemler `siparisKalemleriniCikar` ile sepetten çıkar, müşteri `/siparis-alindi`'ye gider.
- Sipariş alındı sayfası (`cekirdek/vitrin/siparis/alindi-sayfasi.tsx`) siparişi yalnız erişim çereziyle (`siparisErisimCerezi`, `siparisServisi.erisimleOku`) okur; çerez yoksa bulunamadı. Tutarlar siparişin saklanan değerleridir, yeniden hesaplanmaz; özet `SepetOzeti` ile çizilir. Adresi `vitrinAdresleri.siparisAlindi`, çerezin yoluyla tektir.
- Havale bildirimi formu (`havale-bildirimi-formu.tsx`) üyede müşteri ucuna, üye olmayanda ertelenmiş robotlu gönderimle herkese açık uca gider; numarayı adresten (`?siparis=`) alır, e-posta adrese yazılmaz.
- Giriş yapmış müşteri adres defterinden seçer (`/kapi/musteri/adresler`, kart 0237): varsayılan teslimat adresi seçili gelir, varsayılan fatura adresi başkaysa fatura adresi dolar. Defteri boşsa son siparişinin teslimatı önerilir (`/kapi/musteri/son-teslimat`) ve "Adreslerime kaydet" işaretli gelir; kayıtlı adresi olanda "Yeni adres" seçilince işaretsiz görünür (kullanıcı kararları, karar 0149). Kayıt ödeme oturumunun işleminde `odemedenKaydet` ile yapılır. Ödeme sayfası çizilirken oturum okunmaz.

## Kartla ödeme (karar 0142)

- "Kartla öde" seçilince ödeme ucu siparişi değil müşterinin gideceği adresi döner (`yonlendir`); form gitmeden önce bilgileri sekmenin deposuna yazar (`taslagiSakla`, `cekirdek/vitrin/odeme/kart-donusu.ts`; şifre ve onaylar yazılmaz). Ödeme olmazsa müşteri `/odeme?kart=<sonuç>` ile döner: form doldurulur, sonuç hata kutusunda yazar, adresten silinir.
- Kartla ödenen sipariş alındı sayfasında tahsilatı gösterir; sepeti `SepetiTemizle` yalnız ödemeyi başlatan sekmede ve sepet hazır olunca temizler.
- Ürün sayfasının taksit satırı eklenti yuvasındadır (`kartlaOdemeYuvasi`); tablo pencere açılınca taksit ucundan, tutarlar sunucuda biçimlenmiş gelir.

## Ana sayfa bölümleri ve görseller (karar 0087)

- Ana sayfa düzenin ana sayfa alanını çizer; bölüm yoksa sade sayfa görünür. Bölümün başlığı h2'dir, sayfanın h1'i mağaza adıdır.
- Bölümün ve kategorinin görseli yalnız vitrin görseli ucundan (`vitrinGorseliAdresi`) ve `BolumGorseli` ile (`cekirdek/vitrin/bolum-kutuphanesi/gorsel.tsx`) gösterilir. Görselin ölçüsü ve adresleri vitrin bağlamındadır; bölüm görsel adresi yazmaz.
- Bölüm metnindeki ayar değeri yalnız yer tutucuyla gelir (`cekirdek/kayitlar/yer-tutucular.ts`, `yerTutuculariDoldur`). Değeri olmayan yer tutucuyu taşıyan metin çizilmez.
- Renkli zemin `zeminSiniflari` ile okunur çiftiyle seçilir (`cekirdek/vitrin/bolumler/ortak/zemin.ts`), renkli zeminde odak yazının rengindedir.
- Kendiliğinden hareket eden bölüm durdurulabilir ve hareket azaltma tercihinde kendiliğinden hareket etmez (`useHareketAzaltma`).

## Ürün bölümleri (karar 0088)

- Ürün gösteren bölüm ürünlerini yalnız ürün kaynağından, vitrin bağlamı üzerinden alır (`kaynaklarinUrunleri`, `cekirdek/vitrin/urun-kaynagi.ts`; anahtar `urunKaynagiAnahtari`). Kaynakta görünürlük, tükenen ürün ve sıra sorgudadır; bölüm ürünü yeniden süzmez, sıralamaz.
- İndirimdeki ürünün listesi yalnız `indirimdekiUrunKosulu` ile süzülür. Kartta görünen indirim tek ölçüdür: rozeti çıkaran oran (`fiyat.indirim`); geri sayım, "indirimdekiler" ve fırsatlar ona bakar. İndirimin bitişi kartın fiyatından (`indirimBitisi`) okunur; geri sayımın bitişi elle girilmez, bölümde hesaplanmaz.
- Ürün bölümünün ızgarası, başlık satırı ve yan afişi ortak parçalardır (`cekirdek/vitrin/bolumler/ortak/urun-izgarasi.tsx`, alanları `urun-alanlari.ts`). Yan afişin görseli masaüstünde altta kalan yüksekliği doldurur, daha darda sağda kendi oranıyla durur (karar 0121).
- Sayfa açıkken değişen vitrin bilgisi (geri sayım) sunucuda bağlamın anıyla çizilir, tarayıcıda yalnız değişeceği anda yeniden kurulur.

## İşleve bağlı bölümler (karar 0090)

- Yorum, blog ve bülten bölümlerinin verisi vitrin bağlamındadır (`yorumlar`, `blogYazilari`, `bultenKaydi`; türleri `cekirdek/vitrin/bolum-kutuphanesi/islev-verisi.ts`). İşlev yazılınca bağlamı bu türlerle doldur, bölümü değiştirme. Bülten bölümü bağlamda gönderim adresi yoksa çizilmez.
- Bütün odaklanabilir öğeleri zemin renginde bir kutuda olan renkli bölge `zeminSiniflari(…, { odak: false })` kullanır: renkli zeminin odak kuralı iç kutuya geçip odağı görünmez yapar.
- Vitrinde içeriği boş kaldığı için çizilmeyen bölüm türü boşluğunu tek işlevle bulur ve kaydeder (`bolumBosluklari`, `cekirdek/vitrin/bolum-kutuphanesi/gorunumler.tsx`, kart 0172): görünüş o işlevle `null` döner, panel aynı işlevle vitrinin bağlamını okuyarak "şu an vitrinde görünmüyor" der (`bosBolumMetinleri`). Boşluğu veriye bağlı yeni tür kayda ve metin listesine eklenir (tür kontrolü ister); görünüş boşluğu ayrıca yazmaz.
- Paneldeki çizilmeme nedeninin metni yalnız `cizilmemeNedeniMetni` ile seçilir. Yeni işlev eklenince `islevYokMetinleri`'ne metni eklenir (tür kontrolü ister).
- Pazarlama onayının metni tektir (`vitrin.onay.pazarlama`). Onay isteyen yeni form da onu kullanır.
- Her sayfada ya da ana sayfada duran robotlu form `useRobotluGonderim({ ertele: true })` kullanır: sayfa açılınca robot sorusu istenmez.

## Bölüm kütüphanesi (karar 0081)

- Üst kısım, ana sayfa ve alt kısım bölümlerden kurulur. Bölüm türünün tarifi (`cekirdek/vitrin/bolum-kutuphanesi/tarif.ts`) adını, konabileceği alanları, alanlarını ve türlerini, görünümlerini ve bağlı olduğu işlevi yazar. Alanların şeması, panelin düzenleme formu ve düzen servisi bu tariften çıkar.
- Yeni bölüm türü `cekirdek/vitrin/bolumler/<tür>/` klasörüne yazılır, tarifi `kutuphane.ts`'e, görünüşü `gorunumler.tsx`'e kaydedilir; üst ya da alt kısma konabilen türün görünüşü `cerceve-gorunumleri.tsx`'e (kart 0392: vitrin çerçevesi ve bulunamadı sayfası her vitrin sayfasının ağacındadır, bütün kaydı içe aktarmaz, `cekirdek/testler/vitrin-kodu.test.ts`). Bölüm kodunda elle içerik (ürün adı, fiyat, görsel adresi, bağlantı, cümle) yazmak denetimde hatadır; içerik alan değerlerinden ve veriden gelir.
- Düzen yalnız `cekirdek/moduller/duzen/servis.ts` ile okunur ve değişir. Vitrin bölümleri `cizilecekBolumler` ile alır ve `DuzenAlaniCizimi` ile çizer: her bölüm kendi hata sınırının içindedir.
- Panel düzeni düzen uçlarıyla değiştirir (`cekirdek/kapi/yonetici/duzen.ts`, kart 0142, karar 0115). Önceki hâline dönüş `oncekiHaleDon`'dur: çağıranın gördüğü son sürümü ister, tema değişikliğinin yazdığı sürümü geri almaz. Formun seçenekleri `duzenSecenekleri` ile gelir.
- Düzen yazması kategoriye başvurunca satırları kilitlemeden önce kategori kilidini alır; kilit sırası düzen, kategori, satırlar (karar 0114). Kategori servisi düzen kilidini almaz. Ürünlerin vitrin sırasıyla kilitlenme kart 0159'dadır.
- Bölümün bağlı olduğu işlev `cekirdek/kayitlar/islevler.ts` kaydındadır. İşlev yazılınca orada açılır; bölüm kendiliğinden çizilir.
- Yayınlanmış bir görünüm, alan, seçim seçeneği ya da renk tariften ancak `eskiKodlar`'da bugünkü karşılığı yazılarak kaldırılır ya da adı değişir (karar 0113): eski düzen okunurken karşılığına çevrilir. Tarife eklenen her yeni kod `yayinlanan-kodlar.json`'a da eklenir; kayıt yalnız büyür. İkisini `testler/yayinlanan-kodlar.test.ts` denetler. Bölüm türü kaldırmak ayrı karar ister.

## Menüler (karar 0082)

- Menüler ve alt bilgi bağlantıları mağaza sahibinin verisidir. Yalnız `cekirdek/moduller/menu/servis.ts` ile okunur ve değişir. Türler, hedefler, derinlik ve sınırlar `cekirdek/kayitlar/menu.ts` kaydındadır: derinliği ya da hedef türünü kodda elle yazma.
- Telefonun yan penceresi kategori ağacından gelen menüyü tek bir "Kategoriler" dalı olarak çizer (`YanMenuGrubu`, bağlamın `kategoriMenuleri`; karar 0120).
- Vitrin menüyü koduyla `vitrinMenusu` ile alır. Görünmeyen öğeyi (silinmiş ya da açılmayan hedef, boş başlık) süzmek servisin işidir, bölüm yeniden süzmez. Kategori menüsü ağaçtan gelir, kategori listesini bölümde ayrıca okuma.
- Başlangıç menüleri sitenin `baslangic/menuler.json` dosyasındadır. Kayıtlı hedef adres adıyla yazılır, başlangıç kataloğunda (sabit sayfa başlangıç sayfalarında) olmalıdır.
- Sabit sayfa ve blog yazısı da kayıtlı hedeftir (karar 0177). Blog yazısının öğesi blog kapalıyken görünmez: menüyü okuyan her yer blogun açıklığını verir (`vitrinMenusu(vt, kod, { blogAcik })`, `panelMenusu` de); verilmezse kapalı sayılır.
- Panel menüleri menü uçlarıyla değiştirir (`cekirdek/kapi/yonetici/menu.ts`, kart 0143, karar 0116). Öğe uçta nesne olarak alınır, ortak şemayla serviste doğrulanır.

## Üst ve alt kısım (karar 0083)

- Vitrin sayfaları `app/(vitrin)/` altındadır; çerçeve üst ve alt kısmı düzenden `UstKisim` ve `AltKisim` (`cekirdek/vitrin/ust-alt-kisim.tsx`) ile çizer. Yeni vitrin sayfası bu klasöre yazılır.
- Bölüm mağaza adı, logo, iletişim, sosyal hesaplar, menüler gibi veriyi yalnız vitrin bağlamından alır (`baglam.ts`); bağlam istek başına bir kez `vitrinBaglaminiOku` ile okunur. Bölüm veritabanına kendisi gitmez.
- Vitrinin adresleri `cekirdek/vitrin/adresler.ts` dosyasındadır; kategori, marka, etiket ve ürün sayfasının adresi `kayitAdresleri` ile kurulur.
- Henüz yazılmamış bir sayfaya giden düğme (arama, favori, sepet) işlevine bağlanır; işlev açılınca görünür.
- Müşterinin oturumu vitrinde yalnız `useHesapDurumu`, çıkış yalnız `cikisYap` ile (`cekirdek/vitrin/hesap-durumu.ts`, karar 0098): sayfada tek istek gider (`GET /kapi/herkese-acik/hesap-durumu`, kart 0187): girişsiz ziyaretçi 401 değil "girişsiz" cevabı alır, konsola hata düşmez; sunucu ve ağ hatası "bilinmiyor"dur. Hesabım menüsü üst satırdadır, katalogun örnek bağlamında (`musteriOturumu: "ornek"`) istek gitmez.
- Radix tetikleyicisine (`asChild`) verilen ve ipucuyla sarılı parça (ikon düğmesi) sunucuda çizilen bölümde tetikleyicinin özelliklerini almaz; böyle bir parça tarayıcıda çizilen bileşene yazılır (`menu-dugmesi.tsx`).

## Müşteri hesabı (karar 0149)

- Hesabım `/hesabim` altındadır (adresler `vitrinAdresleri`, açılış sayfası `hesapIlkSayfasi`). Sayfa önce `hesapSayfasiniAc(adres)` ile açılır (`cekirdek/vitrin/hesap/oturum.ts`): demoda bulunamadı, girişsiz müşteri girişe gider ve döner. Oturum sunucuda anahtar değiştirilmeden okunur (`hesapOturumu`); hesap sayfası verisini sunucuda çizer, arama motorlarına kapalıdır (`hesapSayfaBilgisi`).
- Sayfa `HesapCercevesi` içinde çizilir (`cerceve.tsx`): masaüstünde yan menü, telefonda yatay kayan şerit (karar 0145). Yeni hesap sayfası menüye ve üst satırın Hesabım menüsüne (`hesap-menusu.tsx`) birlikte eklenir. Hesap Siparişlerim ile açılır (kart 0238); ayrıntı sayfası çerçeveye `sonAdim` ile numarasını verir.
- Adres defteri yalnız `adresServisi` ile okunur ve değişir (`cekirdek/moduller/musteri/adres.ts`); alanlar ödemenin teslimat şemasıdır, kuralları ödemeyle aynı işlevdir. Ekran `AdresDefteri`'dir, alanları ödemenin alanlarıdır (`odeme/alanlar.tsx`). Adres satırı `adresSatiri` ile, adlar tarayıcıda `ulkeVerisindenAdlar` ile bulunur: il ve ilçe listesi tarayıcı koduna ayrıca alınmaz.
- Girişli müşteride favori bağlantısı Favorilerim'e gider (`HesapliBaglanti`); Favorilerim favoriler sayfasının listesini (`FavoriListesi`) hesabın favorileriyle çizer.
- Giriş, kayıt ve şifre sayfaları `GirisDuzeni` ile çizilir (`giris-duzeni.tsx`). Doğrudan girişe gelen müşteri hesabına gider; girişten kayda geçen müşterinin dönüş adresi taşınır (`kayitAdresiDonuslu`). Hesabın yararları kutusunda (`HesapYararlari`) yalnız bugün olan işler yazar.

## Siparişlerim ve sipariş takibi (karar 0150)

- Müşterinin siparişi yalnız `musteriSiparisleri` (`cekirdek/moduller/siparis/musteri.ts`) ile okunur: `liste` ve `ayrinti` hesabın kimliğiyle, `takipBaslat` ve `takipleOku` numara ve e-postayla. İç not, iade nedeni, başarısız iade ve yazanlar orada süzülür; takipte teslimat orada kısaltılır. Ekran yeniden süzmez.
- Ayrıntı iki yolda da `SiparisAyrintisi` (`cekirdek/vitrin/siparis/ayrinti.tsx`) ile çizilir. Sipariş alındı, ayrıntı ve liste ortak yazılışları (durum rozeti, ödeme yöntemi, adres ve fatura satırı, tutar özeti, havale kutusu) `parcalar.tsx`'ten alır. Kalemin bugünkü görseli ve sayfası `siparisUrunleri` ile gelir: sayfası açılmayan ürünün ikisi de yoktur.
- Mağazanın kestiği fatura (karar 0170) iki yolda da `SiparisAyrintisi`'nin "Fatura" bölümündedir (`faturaBelgesi`): numara, tarih ve dosya varsa "Faturayı indir" bağlantısı (hesapta `/kapi/musteri/siparis-faturasi`, takipte takip uçlarının yolundaki `/fatura`). Sunucuda çizilir, tarayıcı koduna bir şey eklemez.
- Takip anahtarının çerezi (`siparisTakipCerezi`) yalnız takip sayfasının yoluna ve takip uçlarının yoluna (`kapiYolu`) gider; adres `vitrinAdresleri.siparisTakibi`, çerezin yoluyla tektir. Anahtarı okuyan yeni takip ucu `kapiYolu`'nun altına yazılır (karar 0151). Sayfa adresteki numarayı (`?siparis=`) yalnız formu doldurmak için okur; e-posta adrese yazılmaz.

## İade talebi ve müşterinin iptali (karar 0151)

- Siparişin ayrıntısı talebin ve iptalin durumunu `musteriSiparisleri`'nden alır (`iadeTalebi`, `iptal`, kalemin `talepEdilebilir`'i); sitenin kuralları `musteriKurallariniOku` ile okunur. Ekran kuralı yeniden hesaplamaz.
- Talep sayfası iki yoldadır: hesapta `hesapIadeTalebiAdresi`, takipte `vitrinAdresleri.takipIadeTalebi`; ikisi de `IadeTalebiFormu`'nu çizer (`cekirdek/vitrin/siparis/iade-talebi-formu.tsx`), şeması uçla ortaktır (`iade-talebi-semalari.ts`). Üye olmayanın gönderimi ertelenmiş robotludur.
- İptal `SiparisIptali` ile (`siparis-iptali.tsx`) onay penceresinden yapılır; sonuç bildirimle söylenir. Takipte geçmiş yoktur: talepler ve sonucu (ret açıklamasıyla) takip yolunda ayrı bölümde görünür.

## Blog (karar 0176)

- Yazı yalnız `cekirdek/moduller/icerik/` ile yazılır ve okunur. Vitrinde görünme koşulu tektir (`blogYazisiVitrinde`): liste, yazı sayfası, adres çözümü (`kayitAdresiniCoz`, tür `blog-yazisi`), ana sayfanın blog bölümü ve vitrin görseli ucu onu kullanır. Blogun açıklığı mağaza ayarıdır (`blogAcik`): sayfa ve bağlam ayrıca okur, kapalıyken sayfa bulunamadı, bölüm boştur.
- Sayfalar `app/(vitrin)/blog/`, çizimi `cekirdek/vitrin/blog/sayfa.tsx`, verisi `veri.ts`. Yazının içeriği yalnız `aciklamayiTemizle` ile temizlenmiş olarak ve `bicimli-metin` stiliyle çizilir. Kapak `VitrinGorseli` ile vitrin görseli ucundan gelir. Listenin adresi `blogListesiAdresi` ile kurulur (`?kategori=`, `?sayfa=`).
- Sitenin başlangıç blogu `baslangic/blog.json`'dadır, açılış kurulumunun dördüncü adımıdır (`blogBaslangiciniKur`).

## Sabit sayfalar (karar 0177)

- Sayfa yalnız `cekirdek/moduller/icerik/sayfa.ts` ile yazılır ve okunur. Vitrinde görünme koşulu tektir (`sabitSayfaVitrinde`: silinmemiş ve yayında): sayfa, adres çözümü (`kayitAdresiniCoz`, tür `sayfa`) ve menü onu kullanır.
- Sayfa `app/(vitrin)/sayfa/[adresAdi]/`, çizimi `cekirdek/vitrin/sayfa/sayfa.tsx`. İçerik yalnız `aciklamayiTemizle` ile temizlenmiş olarak ve `bicimli-metin` stiliyle çizilir. Arama motoru açıklaması boşsa içeriğin düz yazısıdır (`bicimliMetninDuzYazisi`).
- Sitenin başlangıç sayfaları `baslangic/sayfalar.json`'dadır, açılış kurulumunda katalogdan sonra, menülerden önce kurulur (`sayfaBaslangiciniKur`). Başlangıç menüsü sayfaya adres adıyla bağlanır.

## Yasal metinler (karar 0216)

- Yasal metin yalnız `cekirdek/moduller/yasal-metinler/servis.ts` ile okunur (`yasalMetniOku`): ülkenin şablonu (`cekirdek/bolgeler/yasal/<ülke>.json`) mağaza ve site ayarlarıyla dolar, değerler kaçırılır, sonuç `aciklamayiTemizle`'den geçer. Metinlerin listesi, adres adları ve bilgiler `cekirdek/kayitlar/yasal-metinler.ts` kaydındadır. Şablon hukukçu onayından geçmemiştir (`planlar/yasal-sorular.md`).
- Sayfa `app/(vitrin)/yasal/[adresAdi]/`, çizimi `cekirdek/vitrin/yasal/yasal-sayfa.tsx`; adres `yasalAdresi(kod)` ile kurulur. Metne bağlantı veren yer (kayıt, ödeme, bülten, alt kısım) adresi buradan alır.
- Gerçek mağazanın metinlerinde zorunlu bilgi eksikse `yasalMetinDurumu` kırmızıdır; açılış kontrolü onu çağırır.
- Geçerli metin veritabanındaki son sürümdür (`yasal_metin_surumleri`, karar 0217); sürümü olmayan metnin şablonu ilk okumada bir kez yazılır, çekirdeğin yeni şablonu siteye kendiliğinden geçmez. Yasal metne bağlı onay `onayMetniniKaydet` ile sürümün kimliğini ve dolu metnin kopyasını yazar; eski onayın metni `onayinMetni` ile okunur.
- KVKK aydınlatma metni formlarda onay kutusu değil `KvkkBilgisi` satırıdır (karar 0215).
- Ticari ileti izninin kutusu her formda `TicariIletiKutusu`'dur (`cekirdek/vitrin/ticari-ileti-kutusu.tsx`, karar 0220): metni tek (`vitrin.onay.pazarlama`), altında metnin sayfasına bağlantı. İzin "ticari-ileti" metnine bağlı onaydır, yeri (kayıt, ödeme, Hesabım) satıra yazılır. Ödemede kutu yalnız üyeye ve hesap açana görünür, sunucu hesapsız alışverişte gelen izni yok sayar.
- Ödeme adımının ön bilgilendirme ve mesafeli satış penceresi yasal metnin geçerli sürümünü mağaza bilgileriyle dolu ve altında siparişin bilgileriyle gösterir (`YasalMetinPenceresi`, `cekirdek/vitrin/yasal/metin-penceresi.tsx`, karar 0218); form metnin özetini (`yasalMetinOzeti`) `gorulenMetinler` ile gönderir, sunucu kopyanın özetiyle karşılaştırır (`metin-degisti`). Siparişin onaylanan metinleri yalnız `siparisinSozlesmeleri` ile okunur: sipariş alındı e-postası (`belge` bloğu) ve ayrıntı (hesap, takip, panel) onu kullanır. Dolu yasal metin her yerde `YasalMetinGovdesi` ile çizilir.

## Çerez bandı ve ölçüm kodları (karar 0219)

- Ölçüm aracının yüklenebildiği yer, bandın görünüp görünmeyeceği ve ayarlar penceresinin grupları yalnız `olcumDurumu` (`cekirdek/moduller/gorunurluk/olcum.ts`) ile bulunur: tema demosunda ve deneme adresinde araç yoktur, `cerezBandi` site ayarı bandı açar ya da kapatır. Araçlar, grupları, kimlik kalıpları ve betik adresleri `cekirdek/kayitlar/cerezler.ts` kaydındadır; aracın kodu yalnız `olcum-araclari.ts`'tedir, betik yalnız bant izin verince eklenir.
- Bant ve "Çerez tercihleri" çerçevededir (`CerezBandi`, `CerezTercihleriDugmesi`, `cekirdek/vitrin/cerez-bandi.tsx`); seçim zorunlu çerezde politikanın sürüm sırasıyla durur, yalnız `cerez-tercihi.ts` okur ve yazar. Sunucu bandı seçime göre ilk karede çizer. Bant sabit konumlu karttır, sayfanın sonundaki görünmez kopyası yer açar; telefonda "Çerez politikası" kendi satırındadır (yazı tipi yüklenince satır içinde atlayıp kayma sayılıyordu). Bandın parçası tembel yüklenir, ayarlar penceresi (`cerez-ayarlari-penceresi.tsx`) ve aracı yükleyen kod ayrıca yalnız gerekince iner; hız ölçümü bandın parçasını sayfanın kodundan ayrı, kendi sınırıyla ölçer (`cerezBandiKodu`).
- Satış olayları (kart 0474, karar 0266, 0272) yalnız Google Analytics'e gider: adları ve türleri `cekirdek/kayitlar/olcum-olaylari.ts`, sayfa olayı yalnız `olcumOlayiBildir` ile kuyruğa yazar (`cekirdek/vitrin/olcum-olayi.ts`; sunucunun kurduğu olay `OlcumOlayiGonder` ile). Aracın yazılışı `gaOlayi`'dır, kuyruğu yalnız `olcum-araclari.ts` araç yüklenince boşaltır: izin yoksa istek gitmez. Satın alma sipariş alındı sayfasında, izinli çizimde siparişin işaretiyle (`satinAlmaOlcumunuAl`) bir kez; ziyaretçinin seçimi sunucuda `ziyaretcininSecimi` ile okunur. Sepete ekleyen ya da sepeti gösteren yeni parça olayını aynı yoldan yazar.
- Sitenin zorunlu çerezleri ve tarayıcı depo anahtarları `cekirdek/kayitlar/zorunlu-cerezler.ts` kaydındadır; çerez politikasının maddeleri onunla aynıdır. Yeni çerez ya da depo anahtarı kayda eklenir, yeni çerez yazan dosya `cekirdek/testler/cerez-politikasi.test.ts`'e (test kırmızı olur).

## Arama motorları (karar 0222)

- Sitenin arama motorlarına açıklığı yalnız `aramaMotorunaAcikMi` ile, robots.txt yalnız `robotsMetni` ile bulunur (`cekirdek/moduller/gorunurluk/arama-motoru.ts`): ayar (`aramaMotorlarinaAcik`) açık ve site tema demosu değilse açık. Ön kapının kapalı metni `kapaliRobotsMetni` ile aynıdır (testte). Arama motoruna kapatılacak yeni vitrin adresi `taranmayanYollar`'a yazılır.
- robots.txt ve site haritasını kapının iki ucu verir (`cekirdek/kapi/herkese-acik/arama-motoru.ts`); bilinen adresler Next.js'in yönlendirmesiyle gelir (`next.config.ts`, dosyalardan önce). Site haritası `/sitemap.xml` dizini ve `/site-haritasi/<tür>-<sıra>.xml` parçalarıdır (`cekirdek/moduller/gorunurluk/site-haritasi.ts`, kayıt `cekirdek/kayitlar/arama-motoru.ts`). Her tür kendi vitrin koşulunu kullanır, harita koşul yazmaz. Ürünün dizine girmesi yalnız `aramaMotoruUrunKosulu`'dur (`cekirdek/moduller/urun/vitrin.ts`): ürün sayfasının `noindex`'i ve site haritası onu kullanır. Yeni bir dizine giren sayfa türü haritaya tür olarak eklenir.
- Demo sitenin vitrininin ve ödeme sayfasının en üstünde "Bu mağaza bir örnektir" şeridi durur (kart 0477, karar 0271): kural `ornekMagazaSeridiGorunurMu` (`cekirdek/ayar-semasi/ornek-serit.ts`, ayar `ornekMagazaSeridi`), çizimi `OrnekMagazaSeridi`; iki çerçeve onu sorar, sayfa kendisi çizmez.
- Kapalı site uygulamada da kapalıdır (kart 0473, karar 0270): ara katman `aramaMotorunaAcikMi` yanlışken her yanıta `X-Robots-Tag` yazar, ön kapı ikinci katmandır. Müşterinin hesabına giden sayfa (`musteriSayfasiBilgisi`) her zaman noindex yazar. Sayfa türlerinin beklentisi (`dizinBeklentisi`), noindex ve robots.txt okuması ve adresin açıklık kuralı (`adresAcikligiHatalari`) yalnız `cekirdek/moduller/gorunurluk/dizin.ts`'tedir; tarayıcı testi (`arama-motoru-acikligi.test.ts`), yerel ortam denemesi, sunucu denetimi ve bekçinin "Arama motorları" kontrolü onu kullanır. Yeni vitrin sayfa türü `vitrin-sayfa-adresleri.ts`'e ve beklentiye birlikte yazılır.
- Kanonik adresler mutlaktır: vitrin çerçevesi `metadataBase`'i sitenin adresinden verir. Kayıt sayfası kanoniğini `kayitSayfaBilgisi`'nden alır, filtresiz liste sayfa numarasını ekler.

## Tema demosu (karar 0127)

- Vitrin temayı yalnız `vitrinTemasi` ile okur (`cekirdek/vitrin/tema-secimi.ts`): tema demosunda (site ayarı `temaDemosu`) ziyaretçinin seçtiği tema, öteki sitelerde kayıtlı tema. Panel kayıtlı temayı okur (`siteninGecerliTemasi`).
- Seçim adreste `?tema=<kod>` ile gelir; ara katman çereze yazıp parametresiz adrese yönlendirir (`cekirdek/uygulama/proxy.ts`). Sitenin kullanamayacağı tema yok sayılır. Sabitler `temaDemosu` kaydındadır (`cekirdek/kayitlar/tema.ts`).
- Demoda ziyaretçi yalnız gezer: müşterinin hesabına giden sayfa `musteriSayfasiniAc` ve `musteriSayfasiBilgisi` ile bulunamadı verir (`cekirdek/vitrin/yalniz-gezinti.ts`), bağlamın müşteri oturumu `"yok"`tur (hesap öğesi çizilmez), "Yorum yaz" ve favoriler sayfasının giriş bağlantısı yoktur, tarayıcıdaki hesap durumu sayfa kökündeki işaretle oturum sormaz. Yeni bir müşteri işlemi aynı yolla kapanır.
- Demo şeridi (`TemaDemosuSeridi`) vitrinin en üstündedir; tema geçişi sayfayı baştan yükler, çünkü temanın değerleri kök düzendedir.
- Demo arama motorlarına kapalıdır: ara katman her yanıta `X-Robots-Tag`, çerçeve `noindex` yazar.
