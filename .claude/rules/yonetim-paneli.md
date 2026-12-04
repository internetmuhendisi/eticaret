---
paths:
  - "cekirdek/yonetim-paneli/**"
  - "cekirdek/uygulama/app/yonetim/**"
  - "sahip-paneli/**"
---

# Yönetim paneli düzeni

- Her panel sayfasını aynı iskeletle kur: üstte komut çubuğu, altında içerik.
- Liste, tablo, pano ve rapor ekranlarını tam genişlikte aç.
- Form, ayar ve detay pencerelerini küçük, orta ya da geniş standart genişliklerden birinde aç.
- Komut çubuğuna "Yeni ürün", "Dışa aktar", "Ayarlar" gibi eylemleri koy. Arama ve filtre altındaki şeritte durur.
- Komut çubuğunda dolu renkli tek düğme olsun, o da sayfanın asıl eylemi.
- Aynı eylem her sayfada aynı ikon, aynı ad ve aynı yerde dursun. Eylem tanımlarını tek dosyadan oku.
- Yan menüyü, sayfa yolunu ve sayfa başlıklarını tek sayfa ağacından üret. Sayfa yolu kök, sayfanın menüdeki grubu (bağlantısız, grubun sayfası yoktur), üst sayfalar ve sayfanın kendisidir (`sayfaYoluAdimlari`, kart 0301). Sayfa yolunun ilk adımı "Panel"dir (`sayfaYoluKokAdi`). Menünün grupları taslağın sırasıyla (karar 0200): Satış, Katalog, İçerik, Vitrin, Ayarlar; mağaza ayarlarının ekranları (mağaza bilgileri, sipariş ayarları, ödeme yöntemleri ve banka hesapları, kargo, vergi) Ayarlar'da, Ekip'ten önce.
- Ayar ve rapor alt sayfalarında ana sayfanın komut çubuğunu kullan, yalnız seçili öğe değişsin.
- Kullanıcının yetkisi olmayan düğme, menü ya da bağlantıyı hiç gösterme. Yetki bilgisini sunucudan oku, ikinci bir liste yazma.
- Panelin ana ekranında günün satışını, bekleyen siparişleri ve uyarıları tek bakışta göster.
- Her ayar penceresinin başına ne işe yaradığını söyleyen bir iki cümlelik açıklama koy.
- Bir düğmeyi yalnız fare üzerine gelince görünür yapma.

## Panelin kapısı (karar 0042)

- Girişsiz panel adresi `cekirdek/uygulama/proxy.ts` ile giriş sayfasına yönlenir, `(panel)` düzeni anahtarı değiştirmeden ikinci kez sorar. Yeni panel sayfası `app/yonetim/(panel)/` altına yazılır; yalnız giriş sayfası dışarıda durur.
- Sayfa çizerken `istektenOturumAl` çağrılmaz; oturum anahtarı değiştirmeden okunur: `oturumAcikMi`, yöneticinin kendisi gerekiyorsa `panelOturumu` (`oturumunHesabi`, kart 0141). Bu ve yukarıdaki yer kuralını `cekirdek/kapi/testler/panel-katmanlari.test.ts` denetler (adres dosyaları ve `cekirdek/yonetim-paneli/`).
- Girişten sonraki dönüş adresi yalnız `guvenliDonus` ile kullanılır (`cekirdek/yonetim-paneli/adresler.ts`).

## Çerçeve ve sayfa ağacı (karar 0111)

- Panelin sayfaları `cekirdek/yonetim-paneli/sayfa-agaci.ts` dosyasındadır. Yeni ekran önce ağaca yazılır, sonra `app/yonetim/(panel)/` altına; sayfa `<PanelSayfasi kod="...">` ile çizilir. Ağaç ile sayfa dosyalarının aynı olmasını `cekirdek/yonetim-paneli/testler/sayfa-agaci.test.ts` denetler.
- Menüdeki ve sayfadaki izin ağaçtaki `izin` alanından okunur, yöneticinin izinleri `panelOturumu` ile istek başına bir kez gelir. İzni olmayan sayfa bulunamadı verir (`panelSayfasiniAc`).
- Komut çubuğunun eylemleri `EylemDugmesi` ve `EylemBaglantisi` ile, kodu `cekirdek/yonetim-paneli/eylemler.ts` kaydında yazılır. Asıl eylem `asil` alır.
- Panelin ikonları (menü sayfası, eylem, boş hâl) `PanelIkon` ve `panelIkonu` ile çizilir (`panel-ikon.tsx`, karar 0172): yalnız panelin kullandığı ikon panelin sözlüğüne yazılır, vitrinin koduna gitmez.
- Elle sıralanan küçük listeler `SiralanabilirListe` ile, metinleri `siralamaMetinleri` ile yazılır.
- Eklentinin getirdiği sayfa ağaçta `eklenti` alanını taşır (karar 0117): eklenti sitede kapalıysa menüde yoktur, `panelSayfasiniAc` bulunamadı verir.

## Pano (karar 0199)

- Panelin açılış sayfası panodur (`cekirdek/yonetim-paneli/pano/`, kart 0186): başlık günün selamı, açılış adımları (biri eksikken, yalnız mağaza sahibine), bakılması gerekenler, son 14 günün satışı, kısa sayılar ve kısayollar. Verisi sunucuda `panoVerisi` ile kurulur; her kaynak kendi okunur, okunamayanın hatası bir kez kaydedilir, kutu öteki satırlarını gösterip eksik olduğunu söyler.
- Sayılar çekirdeğin tek kurallarındandır: siparişler `panoSayilari` (sipariş listesinin "Bakılması gereken" koşulları; havale, talep ve iade tek satırdır, sayısı sekmeninki), stok `urunStokSayilari` (ürün listesinin stok süzgeci), yorum `onayBekleyenYorumOzeti`, satış raporun servisleri. Pano kendi koşulunu yazmaz; satır o listenin süzülmüş adresine (`listeAdresi`) gider.
- Kutu ve satır sayfa ağacının izniyle görünür (`gorulenSayfa`); kısayollar ve adımlar `pano/tanim.ts`'tedir, eylemler eylem kaydından. Eklentinin satırı bağlantı noktasından gelir (`cekirdek/eklentiler/pano-satirlari.ts`).
- Sayı kutusu raporlarınkiyle ve sahip panelininkiyle ortaktır (`SayiKutusu`, `cekirdek/yonetim-paneli/sayi-kutusu.tsx`): `adres` verilince kutunun adı bütün kutuyu kaplayan bağlantıdır.

## Panelin araması (karar 0191)

- Arama çerçevededir (`cekirdek/yonetim-paneli/arama/panel-aramasi.tsx`, kart 0321): masaüstünde ana bölgenin üstündeki şeritte, telefon ve tablette üst çubuktaki büyüteçle; Ctrl K kutuya götürür. Ekran kendi arama kutusunu çerçeveye eklemez.
- Aranan türler, uçları ve izinleri `cekirdek/kayitlar/panel-arama.ts` kaydındadır; düzen yöneticinin izni olan türleri verir, ekran ötekilerin isteğini göndermez. Yeni tür kayda, kendi ucuyla ve izniyle eklenir.
- Satırlar (başlık, alt yazı, adres) sunucuda sitenin biçimiyle kurulur (`arama/veri.ts`). Sipariş, ürün ve müşterinin arama koşulu listeninkiyle tek işlevdir (ürün listesi barkodu da arar); birini değiştiren ikisini değiştirir.
- Kısayol Ctrl K'dır, Mac'te Cmd K (`aramaKisayoluMu`, `useAramaKisayolu`); başka bir dinleyicinin işlediği tuş yok sayılır.

## Panelin bildirimleri (karar 0198)

- Zil çerçevededir (`cekirdek/yonetim-paneli/bildirimler/zil.tsx`, kart 0280): masaüstünde aramanın sağında üst şeritte, telefon ve tablette üst çubukta. Okunmamış sayısı çerçevede tek yerde tutulur (`useBildirimSayisi`): iki zil onu paylaşır, sayfa yenilenince düzenin sayısı alınır, adres (yol ya da sorgu) değişince bir istekle sorulur. Düzen ilk sayıyı ve Sipariş ayarlarının bildirim bölümüne bağlantıyı (sayfayı göremeyene yok) verir; panel açılınca liste istenir. Rozet en çok 99 yazar ("99+"). Ekran kendi zilini ya da bildirim listesini yazmaz.
- Bildirim yalnız `yoneticiBildirimiYaz` (stokta `stokUyarisiYaz`) ile, e-postasıyla birlikte yazılır; panel satırları `panelBildirimiYaz` (`cekirdek/moduller/yonetici-bildirimi/panel.ts`) ile olayın iznine sahip yöneticilere gider. Okuma, sayı ve okundu izni yeniden sorar (`gorulebilenBildirimler`). Yeni bildirim kayda izniyle eklenir.
- Satırın yazısı ve adresi sunucuda kayıttan kurulur (`panelBildiriminiKur`, `bildirimler/veri.ts`); satırda kişisel veri saklanmaz.

## Vitrin bölümleri ekranı (karar 0115)

- Panel ekranı kapıya yalnız `panelIstegi` ile gider (`cekirdek/yonetim-paneli/panel-istegi.ts`); sonucu bildirimle verir (`bildirimGoster`). Bildirim alanı çerçevededir, ekran ikinci bir alan açmaz.
- Sayfa izni `panelSayfasiniAc` ile veriden önce denetlenir; veri sunucuda servisle okunur, değişiklik uçlardan gider, sonra `router.refresh()`.
- Bölümün formu `BolumDuzenleyici` ile (`vitrin-bolumleri/bolum-duzenleyici.tsx`): görünüm, tariften çıkan alanlar (`BolumFormu`), "Kaydet ve yayınla"; formun hatası formun içindedir, bildirim verilmez. Görsel alanı `GorselSecimi` ile, önizlemesi `panel-gorseli` ucundandır.
- Geri dönüş ekranın gördüğü sürümün sırasını gönderir (`son`); "Geri al" kendi işleminin yazdığı sürümün sırasını. Son sürüme göre koşulsuz geri dönüş yazma.
- Menüdeki sayfanın adının yanındaki işaret ağaçtaki `isaret` alanıdır ("Kısayol").
- Menüdeki sayı (bakılması gereken kayıt, kart 0277, karar 0174) ağaçtaki `sayac` alanıdır; değeri ve ekran okuyucu yazısı `cekirdek/yonetim-paneli/menu-sayaclari.ts`'tedir. Düzen yalnız menüde görünen sayfaların sayısını okur, okunamayan sayı menüyü düşürmez. Yeni sayı aynı kayda eklenir; ekran menüyü kendisi yazmaz.

## Menüler ekranı ve ortak parçalar (karar 0116)

- Değiştiren işlem `usePanelIslemi` ile yapılır (`cekirdek/yonetim-paneli/panel-islemi.ts`): uca gönderir, sayfayı yeniler, bildirir; formun hatası formda kalır. Ekran kendi işlem kalıbını yazmaz.
- Sunucunun verisinden kurulan form `useSunucuFormu` ile tutulur (`cekirdek/yonetim-paneli/sunucu-formu.ts`, kart 0223): başarıda `kaydedildi(gonderilen)` çağrılır, "Vazgeç" `vazgec`'tir. Kaydın yankısı olan yenileme formu ezmez; farklı veri yalnız kaydedilmemiş değişiklik yoksa forma geçer. Ekran sunucunun verisi değişince formu `useEffect` ile baştan kurmaz.
- Kategori, marka ve ürün yalnız `KayitArama` ile, arayarak seçilir (`cekirdek/yonetim-paneli/kayit-arama.tsx`, uç `kayit-ara`). Başka bir kaynakta arama aynı kutuyu kendi `ara` işleviyle kullanır (elle siparişin ürün ve müşterisi, kart 0236); seçilemeyen öneri `secilemez` ile işaretlenir. Çevreleyen pencere öneri listesi açıkken Escape'i yok sayar (`kayitAramaAcikMi`).
- Pencerede kaydedilmemiş değişiklik sorusu `useKapatmaSorusu` iledir (`cekirdek/yonetim-paneli/kapatma-sorusu.tsx`); ekran kendi kopyasını yazmaz.
- Geri dönüşsüz eylem (silme) `OnayPenceresi` ile sorulur. Açılır menüden açılan pencere menü kapandıktan sonra açılır (`onCloseAutoFocus`): aynı anda açılınca menü sonra yeniden açılmıyordu.
- Menü öğesinin taşınması yalnız derinlik sınırını aşmayan yerleri sunar; kural menü kaydındadır (`menuSinirlari.derinlik`), ekran onu yeniden yazmaz, servis yine denetler.

## Tema ekranı (karar 0129)

- Ekran `cekirdek/yonetim-paneli/tema/` klasöründedir; verisi `temaEkraniVerisi` ile sunucuda kurulur. Her temaya geçerken gönderilecek ayarlar orada `yeniTemaninAyarlari` ile hazırlanır; tarayıcı tema tanımını taşımaz.
- "Demoyu gez" bağlantısı yalnız `temaDemosuBaglantisi` ile kurulur (`cekirdek/ayar-semasi/tema-demosu-adresi.ts`). Adres kutuya `TEMA_DEMOSU_ADRESI` ile gelir; değeri komutlar demo sitesinin kimliğinden üretir (`komutlar/tema-demosu-adresi.mts`). Siteye özel temanın bağlantısı yoktur.
- Tema değişikliği düzenin yolunu pencerede sorar; varsayılan seçim yoktur. Geri dönüş ekranın gördüğü sürümü gönderir (`son`).
- Tema ayarları Tema'nın alt sayfasıdır (`tema/ayarlar-ekrani.tsx`, kart 0260, karar 0168): Logo, Renkler, Yazı tipi, Köşeler ve düğmeler, Görünüm (vitrinde koyu tema, filtrenin yeri). Verisi `temaAyarlariVerisi` (`tema/ayarlar-verisi.ts`), formun başlangıcı ve tema ucunun girdisi `temaAyarlariFormu` ve `temaAyarlariGirdisi` ile (`tema/ayarlar-formu.ts`); alanlar temanın açtıklarından çıkar, ekran tema tanımını taşımaz. Dokunulmayan seçim ve temanın kendi rengi yazılmaz. Panelde önizleme yoktur (karar 0080): seçenek kartlarında örnek ve demo bağlantısı vardır. Okunmayan renk kayıtta reddedilir, sunucunun önerisi (`oneri`) alanın altında "Bu tonu kullan" ile seçilir; alana bağlanan kodların metni `temaAyariAlanHatasi`'ndadır. Kayıt ekranın gördüğü sürümü (`son`) gönderir, arada yazılan sürümde çakışır; kaydedilmemiş form yeni veriyle üç yönlü birleşir (`ucYonluBirlestir`). Kayıtlı tema kullanılamıyorsa ekran yalnız gösterir. Tema ile tema ayarları komut çubuğunda birbirine bağlıdır (`tema-ayarlari`, `tema-degistir` eylemleri).
- Logo tema ayarlarının "Logo" bölümündedir (`tema/logo-bolumu.tsx`, kart 0094, karar 0165): önizleme logo ucunun özetli adresinden, yükleme `DosyaYukleme` ile `logo-yukle` ucuna, kaldırma onayla `logo-kaldir` ucuna. Logo mağaza ayarıdır: `magaza-ayarlari.degistir` ister, "Mağaza sahibi temayı değiştirebilir" ayarına bağlı değildir. Dosyanın reddi alanın altında yazar, odak yükleme düğmesine gider.

## Kargo ekranı (karar 0135)

- Ekran `cekirdek/yonetim-paneli/kargo/` klasöründe, menüde "Ayarlar" altındadır (kart 0301). Ayarlar mağaza ayarlarıdır: görmek `magaza-ayarlari.gor`, değiştirmek `magaza-ayarlari.degistir` ister.
- Tutar sitenin para biçimiyle yazılı gider, sunucuda `kargoAyarlariniDegistir` (`cekirdek/moduller/kargo/servis.ts`) biçimleyicinin `paraOku`'suyla okur. Ekran tutarı kendisi çevirmez; alanın hatası koduyla döner. Uç şemasının kendi kodu (boş zorunlu alan) ortak eşlemeden (`kodluAlanHatalari`) alana bağlanır (kart 0284); kendi kod eşlemesini yazan ekran şemanın kodunu da karşılar.

## Vergi ekranı (kart 0322)

- Ekran `cekirdek/yonetim-paneli/vergi/` klasöründe, menüde "Ayarlar" altında Kargo'dan sonradır. Görmek `vergi.gor`, değiştirmek `vergi.degistir` ister (silme dahil); izni olmayan yönetici alanları kapalı görür, düğmeleri görmez.
- Genel ayarlar tek formdur (`vergi-ayarlari`, servis `vergiAyarlariniDegistir`, `cekirdek/moduller/vergi/ayarlar.ts`): vergi açık-kapalı, vergi adı, fiyatın gösterimi, fiyatın yanındaki metin (vergi adından, metinsiz ya da kendi metni; ayarda yazılmamış, boş ya da metin), verginin adresi, yuvarlama ve kargonun vergi sınıfı. Fiyat girişi formda değildir: yanındaki "Değiştir" yan pencerede önizler (çevrilecek fiyat sayısı, müşteriye 1 kuruş farklı görünecek fiyatlar ve CSV'si, kargo, kuponlar) ve onay penceresiyle önizlemenin sürümünü gönderir (`vergi/fiyat-girisi.tsx`, karar 0201); çakışmada pencere nedenini söyler ve önizlemeyi yeniler. Yalnız `vergi.degistir` ve `fiyat.degistir` izni olana görünür.
- Sınıflar `SiralanabilirListe` ile taşınır taşınmaz kaydedilir (`vergi-siniflari-sirala`, silinmemiş sınıfların tam kümesi). Sınıf yan pencerede eklenir ve düzenlenir; yeni sınıf eklenince pencere onun oranlarına geçer. Oran pencerenin içinde eklenir, düzenlenir ve onayla silinir; bölgesi ve yazılışı sunucuda sitenin biçimiyle kurulur (`vergiEkraniVerisi`). Sınıf silme onayı bağlı ürün sayısını söyler (`sinifUrunSayilari`); ürünler silinmiş sınıfın oranlarıyla vergilenmeye devam eder (karar 0060).
- Mağaza adresi yokken (vergi açıkken) ekranın başında uyarı verginin ne yaptığını söyler (`magazaAdresiUyarisi`, karar 0214): mağazanın vergi bölgesi tabloda varsa ülkenin genel oranı, yoksa sepet teslimat adresine kadar hesaplanamaz. Kural `adressizSepetHesaplanirMi` (`cekirdek/moduller/vergi/bolge.ts`); panonun mağaza adımı da onu kullanır.
- Fiyatın gösterimini değiştirmek bütün vitrinin fiyatlarını değiştirir: tarayıcı testi kendi aşamasında, tema testinden sonra çalışır (`vitrin-ayari`).

## Siparişler (karar 0146)

- Ekranlar `cekirdek/yonetim-paneli/siparisler/` klasöründe, menüde "Satış" altındadır: Siparişler, Sipariş ayrıntısı (alt sayfa, `?numara=`); Sipariş ayarları "Ayarlar" altındadır (kart 0301). Görmek `siparis.gor`, işlemler `siparis.yonet`, havale onayı `siparis.havale-onayla` (görevlide yok); sipariş ayarları mağaza ayarıdır.
- Hangi işlemin görüneceği sunucuda siparişin durumu, ödeme yöntemi ve yöneticinin izniyle bulunur (`siparisAyrintisiVerisi`); ekran işlemi yeniden süzmez. İşlem ekranın gördüğü durumu gönderir.
- Durumun rozeti ve metni kayıttan okunur (`siparisDurumTanimlari`, `durumMetni`); durum adını ekranda elle yazma.
- Siparişler listesi liste motorundadır (karar 0158, `liste-tanimi.ts`): durum sekmesi, tarih, ödeme yöntemi ve kargo firması süzgeçleri (karar 0169), sıralama ve sayfa adrestedir; arama aranan metni adrese yazmaz, liste ucuna gider. Toplu işlem "Hazırlamaya al" (`siparisler-toplu`), her sipariş `islemYap` ile. "Bakılması gereken" sekmesi (`bakilacak`) bildirilmiş havaleyi, bekleyen iade talebini, sonucu beklenen iadeyi, onaylanmış ve iadesi yapılmamış talebi ve başarısız iadeyi toplar; satırın işaretleri aynı koşullardır (servis `liste`). Kargo firması seçenekleri siparişlerdeki adlardır (`kargoFirmalari`), sayfa `siparisListesiSecenekleri` ile verir.
- Dış satış kanalının siparişi (kart 0389, 0390; karar 0234, 0235): listede kanalın rozeti ve "Kaynak" süzgeci (`kaynakMetni`), stok yetmeyen sipariş iptale kadar "Bakılması gereken"dedir. Ayrıntıda stok yetmedi uyarısı ürünün stok bölümüne bağlantıyla (yalnız `urun.gor` izni olana) ve eklentinin düğmeleriyle; eklentinin kartı sağ sütunun başında, eylemi komut çubuğunda (`siparisAyrintisiEkBolumleri`'nin `yan`, `eylemler`, `stokYetmedi`'si). Panelin durum işlemi, iadesi, adres düzeltmesi ve müşteriye notu yoktur (`siparisAyrintisiVerisi` süzer, servisler reddeder; iç not yazılır); fatura eklenir, "Faturanız hazır" e-postası yoktur; kanala gönderilmiş faturanın düğmeleri yoktur, nedeni yazar (`faturaKanalaGitti`).
- Elle sipariş (karar 0148) Siparişler'in alt sayfasıdır (`elle-siparis.tsx`, verisi `elle-veri.ts`): ürün ve müşteri `KayitArama`'nın kendi aramasıyla, adres alanları vitrinin ödeme adımınınkilerle (`cekirdek/vitrin/odeme/alanlar.tsx`), özet elle sipariş hesabı ucundan (`sepetGorunumu`). Hatalar ve odak ortak form yapısındadır (karar 0159); özet sol sütunun başındadır (`FormunHataOzeti`).
- Müşterinin iade talebi (karar 0151) ayrıntının en üstünde `IadeTalebiKutusu`'dur (`iade-talebi-kutusu.tsx`): onay onay penceresiyle, ret yan pencerede zorunlu açıklamayla, yalnız `siparis.iade` izni olana. Onaylı ve iadesi yapılmamış talep varken iade penceresi talebin ürünleri ve nedeniyle seçili açılır, iade talebe bağlanır. Bekleyen talebi olan sipariş listede işaretlidir ve "Bakılması gereken" sekmesindedir (`?durum=bakilacak`; eski `?durum=iade-talebi` adresi de onu açar, kart 0267). Sipariş ayarlarının "İptal ve iade" bölümü `iptal-ve-iade-ayarlari.tsx`'tir.
- Sipariş ayarlarının "Yönetici bildirimleri" bölümü (karar 0154) `yonetici-bildirimleri-ayarlari.tsx`'tir: adresler tek alanda virgülle yazılır, sunucuda ayrılıp doğrulanır (hata alanın koduyla); her bildirim `Anahtar` ile. Ekranda yalnız sitede görünen bildirimler durur (`gorunenBildirimler`). Siparişin ayrıntı adresi tek yerdedir (`siparisAyrintisiAdresi`, `cekirdek/yonetim-paneli/adresler.ts`); e-posta da onu kullanır.
- Fatura (karar 0170) ayrıntının sol sütunundaki karttır, düğmeleri ve yan penceresi `FaturaIslemleri`'dir (`fatura.tsx`): numara ve tarih zorunlu, PDF isteğe bağlı ve seçilince `fatura-yukle` ucuyla hemen yüklenir (`useDosyaYuklemesi(belgeSinirlari.enCokBayt)`, hata metni `dosyaHatasiMetni(…, "belge")`), "Faturanız hazır" kutusu eklemede işaretli, düzenlemede işaretsiz, e-posta gidemezken yok (`faturaEpostasiGidebilir`). Pencere açıldığında gördüğü faturayı gönderir (çakışmadan sonra da); kaldırma onay penceresiyledir. Ekler, değiştirir ve kaldırır `siparis.yonet`; indirme bağlantısı `siparis.gor` ucundandır, adı görünen yazısıdır.
- Sipariş fişi (karar 0171) Siparişler'in alt sayfasıdır (`fis.tsx`, verisi `fis-verisi.ts`, `?numara=A,B`): ayrıntının ve listenin toplu çubuğunun "Fiş yazdır"ı (`siparisFisiAdresi`) yeni sekmede açar ve yazdırma penceresini getirir. Fiş her zaman açık renktedir (`data-renk="acik"`), A4'tür (`fis-sayfasi`, `@page fis`), her fiş yeni sayfadan başlar, satır bölünmez. Kalemler, tutarlar ve fatura bilgisi ayrıntıdakiyle aynı işlevlerden yazılır. Fiyatlar `fisteFiyatlar` ayarıyla (Sipariş ayarlarının "Sipariş fişi" bölümü, `fis-ayarlari.tsx`); iç notlar fişe girmez; kişisel bilgisi silinmiş siparişin fişi yoktur (toplu fişte atlanır ve söylenir; adresteki numaralar `fisNumaralariniOku` ile). Yazdırma penceresi sayfanın görselleri ve yazı tipleri yüklenince açılır (`fis-yazdirma.tsx`); yazdırırken fişin dışında zemin yoktur (`tailwind.css`).
- Siparişleri dışa aktarma (kart 0316, karar 0185, 0194): komut çubuğundaki "Dışa aktar" listenin süzgeçleriyle (adresin sorgusu; arama yok), toplu çubuktaki seçilenlerle yan pencereyi açar (`siparisler/disa-aktarma.tsx`). Dosya CSV'dir, yalnız `csvYazici` (`cekirdek/metinler/csv.ts`) ve biçimleyicinin `csvTutari`/`csvAyraci`'yla yazılır; kurallar `siparisDisaAktarmaServisi`'ndedir (`cekirdek/moduller/siparis/disa-aktarma.ts`), kapsamın siparişleri listeyle aynı koşuldan (`listeninSiparisleri`). Dosya arka planda hazırlanır; listenin üstündeki kutu (`DisaAktarmaKutusu`) hazırlanırken sayfayı yenileyerek sorar, hazır olunca indirme bağlantısını verir. Yalnız isteyen indirir, her indirme değişiklik kaydına girer, dosya 24 saat sonra silinir. İzin `siparis.gor`.
- Yazdırılacak panel sayfası çerçeveyi kendisi gizlemez: yazdırırken yan menü, üst çubuk ve komut çubuğu `print:hidden`'dır (panel-cercevesi, panel-sayfasi).
- Teslimat ve fatura bilgilerinin düzeltmesi (kart 0269, karar 0180) Teslimat bölümündeki "Düzelt"in yan penceresidir (`adres-duzeltme.tsx`): elle siparişin alanları (`cekirdek/vitrin/odeme/alanlar.tsx`), pencerenin açıldığı andaki özet (`surum`) gider, yalnız `siparis.yonet` izni olana, kargoya verilene kadar (`adresDuzeltilebilirDurumlar`) ve kişisel bilgisi silinmemiş siparişte görünür (`siparisAyrintisiVerisi`'nin `adresDuzeltme`'si). Kural servistedir (`siparisAdresServisi`, `cekirdek/moduller/siparis/adres-duzeltme.ts`); geçmişin satırı değişen önceki bilgileri gösterir.
- İptal ve iade (karar 0147) yan penceredir (`iade-penceresi.tsx`), yalnız `siparis.iade` izni olana ve durumu izin veren siparişte görünür; tutar ve vergi önizlemesi sunucunun `iadeyiHesapla`'sıyla ve sitenin biçim ayarlarıyla (`siteninBicimAyarlari`) çizilir, gönderilen yalnız seçimdir.

## Kuponlar (karar 0188)

- Ekranlar `cekirdek/yonetim-paneli/kuponlar/` klasöründe, menüde "Satış" altında Müşteriler'den sonradır: Kuponlar (liste motoruyla, `liste-tanimi.ts`), Yeni kupon, kuponun sayfası (`kupon?kimlik=`, özet ve kullanıldığı siparişler) ve Kuponu düzenle. Görmek `kupon.gor` (görevli ve sipariş görevlisi de), açmak, değiştirmek, kapatmak ve açmak `kupon.degistir` (yalnız mağaza sahibi). Kupon silinmez.
- Sorgular `cekirdek/moduller/kampanya/panel.ts`'tedir: durum yalnız `kuponDurumuSql`, formun metinleri yalnız `panelKuponGirdisi` ile okunur; kurallar servisin `kuponuDenetle`'sindedir. Form yalnız değişen alanları ve gördüğü değişme anını gönderir (`kuponGirdisi`); kullanılmış kuponun kilitli alanları kapalıdır.

## Raporlar (karar 0195)

- Ekran `cekirdek/yonetim-paneli/raporlar/` klasöründe, menüde grupsuz, Karşılama'dan sonradır. Görmek ve CSV indirmek `rapor.gor` ister (yalnız mağaza sahibi). Sekmeler (Satış, Ürünler, Müşteriler, Kuponlar; karar 0196) aynı sayfadadır, adreste `?rapor=`; şerit `SekmeBaglantilari`, üst kısım ve boş hâl `raporlar/ortak.tsx`'tedir, sayı kutuları `sayi-kutusu.tsx`'tedir.
- Hangi sipariş ve iadenin hangi günde sayıldığı yalnız `cekirdek/moduller/rapor/kural.ts`'tedir (karar 0195); satış, ürün, müşteri ve kupon servisleri (`satis.ts`, `urun.ts`, `musteri.ts`, `kupon.ts`) onu kullanır, ekran ve CSV kural yazmaz, pano da servisleri çağırır.
- Dönem ve karşılaştırma adrestedir (`raporAdresi`); sayfa ve CSV ucu isteği aynı işlevle çözer (`raporIsteginiCoz`, geçersiz dönem sitenin varsayılan dönemine düşer). Dönem seçimi `DonemSecici` ile (liste motorunun tarih süzgecinden ayrı: dönem boş olamaz, kendi hazır dönemleri ve karşılaştırması vardır). Sayılar sunucuda sitenin biçimiyle yazılır (`satisRaporuVerisi`), takvim günü `takvimGunuYazisi` ile.
- Grafik `SeriGrafigi`'dir: çizim ekran okuyucudan gizli, tablo karşılığı her zaman ekran okuyucuya açık, "Tablo olarak göster" ekranda da gösterir. CSV dört rapor için tek uçtan (`rapor-csv`), `cekirdek/moduller/rapor/csv.ts` ile ortak CSV yazıcısından, komut çubuğunun "Dışa aktar"ından iner; müşteri raporunun indirmesi değişiklik kaydına girer. Ürün, müşteri ve kupon tabloları sayfa sayfadır (`panelSayfaBoyu`), sayfa ve ürün raporunun sırası adrestedir.

## Mağaza bilgileri (karar 0175)

- Ekran `cekirdek/yonetim-paneli/magaza-bilgileri/` klasöründe, menüde "Ayarlar" grubunun başındadır (kart 0301). Mağaza ayarıdır: görmek `magaza-ayarlari.gor`, değiştirmek `magaza-ayarlari.degistir`.
- Alanlar yazı olarak `magaza-bilgileri` ucuna gider; kurallar ayar şemasındadır, servis `magazaBilgileriniDegistir` (`cekirdek/moduller/magaza-ayarlari/bilgiler.ts`) uygular ve hatayı alanın yolu ve şemanın koduyla döndürür. Ekran kural yazmaz; kodların metni ekrandadır (`kodMetinleri`). Sosyal hesabın hata yolu gönderilen sıradır, ekran onu alanına çevirir.
- Adres alanları ödeme adımının parçalarıdır (`AdresAlanlari`, ülkeler `bolgeUlkeleri` ile sitenin satış ülkelerinden). İzni olmayan yönetici için alanlar kapalı bir fieldset içindedir.

## E-postalar (karar 0197)

- Ekranlar `cekirdek/yonetim-paneli/epostalar/` klasöründe, menüde "Ayarlar" altında Vergi'den sonradır: E-postalar (gönderen kartı ve e-postaların listesi) ve E-posta metni (alt sayfa, `?kod=`). Mağaza ayarıdır: görmek `magaza-ayarlari.gor`, değiştirmek `magaza-ayarlari.degistir`.
- Düzenlenebilen e-postalar ve bilgileri tek kayıttadır (`epostaMetinBirimleri`, `cekirdek/moduller/eposta/metin-birimleri.ts`); ekran birim listesini yeniden yazmaz. Metin yazı olarak gider, sunucuda `metinleriCevir` parçalara çevirir; kayıt ekranın gördüğü sürümü gönderir (`cakisma`).
- Önizleme `eposta-onizleme` ucundan, gönderimin işleviyle çizilir, betiğe kapalı çerçevededir; ekran e-postayı kendisi çizmez. Deneme düğmesi yalnız `gidebilir` iken görünür.

## Müşteriler (karar 0173)

- Ekranlar `cekirdek/yonetim-paneli/musteriler/` klasöründe, menüde "Satış" altındadır: Müşteriler (liste motoruyla, `liste-tanimi.ts`) ve Müşteri ayrıntısı (alt sayfa, `?kimlik=`). Görmek `musteri.gor`, not `musteri.not`, şifre sıfırlama bağlantısı `musteri.sifre-sifirlama` ister; görevlide yok.
- Servis `musteriYonetimi` (`cekirdek/moduller/musteri/yonetim.ts`): yalnız üyeler; ad, sipariş sayısı, toplam (iptal ve tamamlanan iade düşülerek) ve kampanya izni tek sorguda. Panelin şemaları `panel-semalari.ts`'tedir, vitrinin müşteri şemalarına yazılmaz.
- Notlar `MusteriNotlari` ile (`notlar.tsx`): ekleme ortak form yapısıyla, silme onay penceresiyle; not düzenlenmez, müşteriye gitmez, değişiklik kaydına metni girmez. Şifre sıfırlama `sifreSifirlamaIste` ile gider, sonucu söylenir (sınır doluysa).
- Müşteri ayrıntısının "Onaylar" bölümü `MusteriOnaylari`'dır (`onaylar.tsx`, kart 0371, karar 0220): hesabın onay satırları ve siparişlerinin onayları servisin `ayrinti`'sinden (`onaylar`, `onayMetinleri`) gelir, ekran süzmez. Her onay metni bir kez gelir, satır kopyanın kimliğiyle başvurur; sürüm `YasalMetinPenceresi` ile onay anındaki metni açar.
- Ayrıntı ekranlarının bölüm, satır ve bilgi parçaları `ayrinti-parcalari.tsx`'tedir (sipariş ve müşteri ayrıntısı). Sipariş ayrıntısında üye müşterinin adı, izni olana müşteri ayrıntısına bağlantıdır (`musteri.ayrintiAdresi`).

## Ödeme yöntemleri ve banka hesapları (karar 0141)

- Ekranlar `cekirdek/yonetim-paneli/odeme-yontemleri/` klasöründe, menüde "Ayarlar" altındadır (kart 0301). Görmek `odeme-yontemi.gor` (görevli de), değiştirmek `odeme-yontemi.degistir` (yalnız mağaza sahibi) ister; izni olmayan yönetici yalnız okur, anahtar ve düğmeler kapalıdır ya da yoktur.
- Ödeme yöntemlerinin anahtarları, kapıda seçenekleri ve iptal süresi tek formdur, birlikte "Kaydet" ile kaydedilir. Yöntemlerin sırası taşınır taşınmaz kendi ucuyla (`odeme-yontemleri-sirala`) kaydedilir ve formun kaydedilmemiş değişikliğini götürmez (karar 0144). Banka hesabı yan pencerede eklenir ve düzenlenir, onay penceresiyle silinir, sıralama hemen kaydedilir. IBAN'ın hatası alanın koduyla döner, ekran doğrulamaz.
- Açma-kapama yalnız `Anahtar` parçasıyladır (`bilesenler/parcalar/anahtar.tsx`); durumun yazısı yanında görünür.

## Ortak form yapısı (karar 0159)

- Panelin veri formu `usePanelFormu` ve `PanelFormu` ile yazılır (`cekirdek/yonetim-paneli/form/panel-formu.tsx`); alan `PanelAlani` ya da (radyo grubu, kayıt arama, tablo) `AlanKabi` ile. Elle `<Form>` panelde taramayla yakalanır (`panel-formu.test.tsx`; giriş, kod formu ve liste araması dışında).
- Sunucunun ve tarayıcının hataları yalnız `hatalariGoster(alanlar, genel)` ile gösterilir: alan hatası alanın altında, tek hatada odak alana, birden çok hatada ya da alanı olmayan hatada özete. Ekran odağı kendisi taşımaz, alan sırası tutmaz; hatanın yolunda alan yoksa en yakın üst alan bulunur. Tek girişi olmayan alanın odaklanacak öğesi `data-hata-odagi` ile işaretlenir.
- Gönderim `isle` ile yapılır: sürerken ikinci gönderim yok sayılır, `KaydetCubugu` kapalıdır. Sayfadaki ayar formunda çubuk durum yazısıyla ve değişiklik yokken kapalı düğmelerle çizilir (`durumYazisi`, `degisiklikGerekli`).
- Kaydedilmemiş değişiklikle çıkarken çerçevedeki `CikisKorumasi` sorar (`cikis-korumasi.tsx`): form `usePanelFormu`'na `degisti` ve varsa `kaydet` verir ("Kaydet ve çık"). Ekran `beforeunload` dinleyicisini kendisi yazmaz. Pencere kapatılırken soru `useKapatmaSorusu`'ndadır.
- Zorunlu alan `zorunlu` ile işaretlenir: etiketin yanında yıldız, alan `aria-required`; `zorunlu={false}` "(isteğe bağlı)" yazar.

## Kategoriler, markalar ve etiketler, özellikler (karar 0160)

- Ekranlar `cekirdek/yonetim-paneli/kategoriler/`, `markalar/` ve `ozellikler/` klasörlerinde, menüde "Katalog" altındadır. Görmek `kategori.gor`, `marka.gor` (etiket listesi ayrıca `etiket.gor`), `ozellik.gor`; değiştirmek `*.degistir`, silmek `*.sil` ister (görevli silemez).
- Kategoriyi başka bir kategorinin altına almak satırın "Diğer işlemler" menüsünden ya da formdaki "Üst kategori"den yapılır (menüler ekranının yolu); kendisi ve alt ağacı sunulmaz. Sıralama kardeşlerin tamamını tek uçla gönderir; eski sıra `cakisma` alır.
- Kodlu hata döndüren modülün formu `useKodluForm` ile yazılır (`cekirdek/yonetim-paneli/kodlu-form.ts`): alan hatası alanın altında, alanı olmayan hata özette modülün metniyle. Açılır menüden pencere açmak `useMenudenPencere` iledir (`menuden-pencere.ts`).
- Özelliğin formu tek kayıtla gider (`ozellik-kaydet`); değeri olan özelliğin türü seçilemez, değeri olan seçenek çıkarılınca kayıttan önce sorulur. Var olan seçeneği çıkarmak `ozellik.sil` ister (uç denetler, ekran düğmeyi göstermez).
- Birden çok kategori ya da özellik satırını güncelleyen yazma (sıralama, silme) önce ürün kilidini alır (`urun/kilit.ts`). Görseli görme izni olmayana görsel alanı ve listesi gösterilmez. Silme onayı etkilenen ürün sayısını sunucunun sayımından söyler.
- Satırın küçük görseli `KatalogGorseli` ile, önizlemesi `panel-gorseli` ucundandır; o uç `dosya.gor` ister (sitedeki görselleri görmek, görevlide de vardır).

## Yorumlar (karar 0174)

- Ekran `cekirdek/yonetim-paneli/yorumlar/` klasöründe, menüde "Katalog" altındadır; servisi `cekirdek/moduller/yorum/panel-listesi.ts`. Görmek `yorum.gor`, karar ve ana sayfa işareti `yorum.onayla` (görevlide de); ürün adı yalnız `urun.gor` izni olana ürün ekranına bağlantıdır.
- Liste Onay bekleyen sekmesiyle açılır (varsayılan sekme), her genişlikte karttır. Kart eylemleri `yorum-karari` ve `yorum-ana-sayfa` uçlarına, toplu işlem `yorumlar-toplu`'ya gider. Karar ekranın gördüğü durumu (`gorulen`) gönderir; arada değişen yorum çakışır (`yorum-degisti`). Toplu işlemler sekmeye göredir (`yorumTopluIslemleri`'nin `sekmeler`'i). Eylemden sonra odak kartta, sonraki ya da önceki kartta, liste boşalınca seçili sekmede kalır; odak yenilenen liste gelince yerleşir.
- Silinmiş ürünün yorumu listede, sayılarda ve menüdeki sayıda yoktur. Yönetici e-postasının "Yorumlara git" düğmesi `yorumlarAdresi`'ne gider.

## Ürünler listesi (karar 0161)

- Ekran `cekirdek/yonetim-paneli/urunler/` klasöründe, menüde "Katalog" grubunun başındadır; servisi `cekirdek/moduller/urun/panel-listesi.ts`. Görmek `urun.gor`; yayınla, taslağa al, arşive al `urun.degistir`, sil `urun.sil` ister (`urunTopluIslemleri`, `cekirdek/kayitlar/urun.ts`).
- Satırın fiyatı yalnız `fiyatAraliklari`, stok durumu yalnız `urunPanelStokDurumu` ile bulunur; stok süzgeci `urunPanelStokKosulu` ile, iki kural aynı sonucu verir (test). Ad sıralaması sitenin dilinin harf sırasıyladır, dil koda yazılmaz.
- Listenin asıl eylemi "Ürün ekle"dir (`urun-ekle`), satırdaki ad ürün ekranına gider (kart 0263).
- Eklentinin süzgeci, sütunu ve toplu işlemleri bağlantı noktasından gelir (kart 0387, `cekirdek/eklentiler/urun-listesi-ekleri.ts`); sayfa ve liste ucu etkin ekleri `urunListesiEtkinEkleri` ile bulur, liste yalnız onları çizer. Ürün ekranının eklenti bölümleri `urunEkraniEkBolumleri` ile sağ sütuna gelir.
- Ürün kopyalama (kart 0320, karar 0190): "Kopyala" (`urun-kopyala` eylemi) ürün ekranının komut çubuğunda ve listenin satır menüsündedir ("Diğer işlemler", yalnız `urun.degistir` izni olana). Yan pencere `urunler/kopyalama.tsx`'tir, `urun-kopyala` ucuna gider, kopyanın ürün ekranını `?kopya=1` ile açar. Fiyat izni olmayana kopyanın fiyatsız açılacağını, kaydedilmemiş değişiklik varsa (`useDegisenFormVar`, çıkış koruması) onun kaybolacağını söyler. Ürün ekranı kimlikle anahtarlanır (`key`): başka ürüne geçince form baştan kurulur. Kopyalama yalnız `urunKopyala` (`cekirdek/moduller/urun/kopyalama.ts`) ile, parçaların kendi servisleriyle yapılır.
- Toplu düzenleme (kart 0314, karar 0189): "Fiyatı değiştir", "Stoğu değiştir", "Kategoriye ekle", "Kategoriden çıkar" çubukta durum işlemlerinden öncedir, izinleri `urunTopluDuzenlemeleri`'ndedir (`fiyat.degistir`, `stok.duzelt`, `urun.degistir`). Pencere `urunler/toplu-duzenleme.tsx`'tir: önce `urunler-toplu-onizle`, sonra yalnız değişecek ürünler önizlemenin `gorulen`'iyle `urunler-toplu-duzenle`'ye gider. Hesap ve yazım yalnız `cekirdek/moduller/urun/toplu-duzenleme.ts`'tedir; fiyat, stok ve kategori yalnız kendi servislerinden yazılır. Önizlemenin tutarları sunucuda biçimlenir (`toplu-duzenleme-verisi.ts`).

## Ürün ekranı (karar 0162)

- Ekran `cekirdek/yonetim-paneli/urunler/urun-ekrani.tsx`, verisi `urun-verisi.ts`. Yeni ürün (`yeniUrunAdresi`) ve ürün (`urunEkraniAdresi`, `?kimlik=`) Ürünler'in alt sayfalarıdır. Tek sayfa, tek form: bölüm eklenecekse (varyant, fiyat, stok, galeri) aynı forma ve "Bu sayfada" listesine (`bolumler`) eklenir.
- Uçlar `urun-ekle`, `urun-degistir`, `urun-sil` (`cekirdek/kapi/yonetici/urun.ts`). Ağırlık ve sayı türündeki özellik değeri metin gider, sunucuda `panelGirdisiniCevir` okur (`cekirdek/moduller/urun/panel-girdisi.ts`); ekran sayı çevirmez.
- Birden çok kayıt seçimi `CokluKayitSecimi` iledir (`cekirdek/yonetim-paneli/coklu-kayit-secimi.tsx`): kategori, etiket, ilgili ürünler. Tek kayıt (marka) `KayitArama`'dır.
- Biçimli metin `BicimliMetinAlani` ile yazılır; bağlantı kuralı `aciklamaBaglantisiGecerliMi`'dir (`cekirdek/moduller/urun/aciklama-baglantisi.ts`), temizlik de onu kullanır.
- Seçenekler bölümü (kart 0264, karar 0163) `urunler/secenekler-bolumu.tsx`, kuralları `urunler/varyant-formu.ts`: formun `varyant` alanı seçenekleri ve birleşim alanlarını taşır, birleşim satırları `birlesimSatirlari` ile kurulur (yeni seçenekle dönen birimin alanları dahil), girdi `varyantGirdisi` ile yalnız bölüm değişince gider. Birleşimin ağırlığı metin gider, sunucuda `panelVaryantiniCevir` okur. Görünen etiketi olmayan alan (tablo hücresi, değer) adını `aria-label`'dan, hatasını altından alır.
- Fiyat ve stok bölümleri (kart 0265, karar 0164) `urunler/fiyat-stok-bolumleri.tsx`, girdisi `urunler/fiyat-stok-formu.ts` (`fiyatStokGirdisi`, yalnız değişen birim), verisi `fiyat-stok-verisi.ts`; sunucuda `panelFiyatStokYaz` ürünle aynı işlemde, en son yazar. Fiyat `fiyat.degistir`, stok `stok.duzelt` ister; izni olmayanın alanı kapalıdır. Birleşimlerin fiyatı ve stoğu seçenekler tablosunda, stok değişikliğinin sebebi tablonun altında tektir. Basit ürünün stoğu "Stoğu düzelt" penceresiyle hemen kaydedilir (`urun-stok-duzelt`). Sayfanın formunun içinden açılan pencerenin formu da `PanelFormu`'dur: gönderimi dıştaki forma taşmaz. Kayıtlı birimin satırı birim kimliğini taşır. Ürün ekranının formu sayfa yenilenince üç yönlü birleşir (`useSunucuFormu(veri, urunFormunuUzlastir)`): yalnız değişen alanı gönderen form dokunulmamış alanın eski değerini göndermez.
- Galeri bölümü (kart 0266, karar 0167) `urunler/galeri-bolumu.tsx`, kuralları `urunler/galeri-formu.ts`: görsel seçilince `urun-gorseli-yukle` ucuyla hemen yüklenir, formda dosyasıyla durur; galeriye bağlanması, sırası, alternatif metni, silme ve video bağlantısı `galeriGirdisi` ile ürünün "Kaydet"inde gider, sunucuda `panelGaleriYaz` (`cekirdek/moduller/urun/panel-galeri.ts`) ürünle aynı işlemde yazar. Ekran gördüğü kayıtlı öğeleri gönderir, arada değişen galeri `galeri-degisti` alır. Öğenin hatası `galeri.ogeler.<sıra>` yoluyla satırın Düzenle düğmesine bağlanır (`satirVerisi`). Küçük görsel reddedilmez, uyarılır (`galeriOnerilenEnAz`). Birleşime yalnız kayıtlı görsel seçilir. Sayfa yenilenince kayıtla bağlanmış yeni öğeler dosyasıyla eşlenir (`galeriyiEsle`, `urunFormunuUzlastir` içinde); yükleme sürerken çıkışta sorulur (`yuklemeSuruyor`), bölüm kalkınca yükleme iptal edilir. İzni olmayana sıralama düğmeleri gösterilmez.


## Blog (karar 0176)

- Ekranlar `cekirdek/yonetim-paneli/blog/` klasöründe, menüde "İçerik" altındadır: Blog (anahtar ve liste motoruyla liste, `liste-tanimi.ts`), Yeni yazı, Yazı (`?kimlik=`) ve Blog kategorileri. Görmek `icerik.gor`, yazmak `icerik.degistir`, silmek `icerik.sil`; blogun açıklığı mağaza ayarıdır (`blog-ayari`, `magaza-ayarlari.degistir`).
- Servis `icerikServisi` (`cekirdek/moduller/icerik/servis.ts`), panel listesi `blogPanelListesi`: durum yazının vitrindeki durumudur. Yazı ekranı yalnız değişen alanları ve gördüğü değişme anını gönderir (`blogYazisiGirdisi`, `gorulen`); arada değişen yazı `yazi-degisti` alır. Kapak `blog-kapagi-yukle` ile hemen yüklenir, yazıya kayıtla bağlanır; alternatif metni zorunludur.

## Sabit sayfalar (karar 0177)

- Ekranlar `cekirdek/yonetim-paneli/sayfalar/` klasöründe, menüde "İçerik" altındadır: Sayfalar (kısa liste, liste motoruna girmez), Yeni sayfa ve Sayfa (`?kimlik=`). İzinler blogunkilerdir (`icerik.gor`, `icerik.degistir`, `icerik.sil`). Sayfa ekranı blog yazısı ekranının yolundan gider: yalnız değişen alanları ve gördüğü değişme anını gönderir (`sayfaGirdisi`, `gorulen`), arada değişen sayfa `sayfa-degisti` alır.
- Sayfanın menülerdeki yeri `kayitlarinMenuYerleri` (menü servisi) ile okunur, yazısı `menuYeriYazisi` ile (`sayfalar/menu-yeri.ts`). "Menüye ekle" menüler ekranını `menuyeSayfaEkleAdresi` ile açar: öğe penceresi o sayfa seçili açılır (`MenulerSaglayici`'nın `hazirHedef`'i); sayfa ekranında ayrı bir menü formu yazılmaz.
- Menü formunda sabit sayfa ve blog yazısı da `KayitArama` ile aranır: kutu türün ucunu kendisi seçer, içeriğin kayıtları `icerik-ara`'dan (`icerik.gor`), katalogunkiler `kayit-ara`'dan.


## Ekip (karar 0178)

- Ekranlar `cekirdek/yonetim-paneli/ekip/` klasöründe, menüde "Ayarlar" altındadır: Ekip (kullanıcılar, kısa liste, liste motoruna girmez), Roller (izin tablosu, yalnız okunur) ve Kullanıcı (`ekip/kisi?kimlik=`); yöneticinin kendi hesabı `hesabim/` (yedek kodları yenileme). Görmek `ekip.gor`, rol vermek `ekip.rol-ata`, hesap kapatmak `ekip.hesap-kapat`, iki aşamalı girişi sıfırlamak `ekip.iki-asama-sifirla`, kendi yedek kodlarını yenilemek `ekip.kendi-hesabi.degistir`.
- Kullanıcı ekranı bütün rolleri birlikte gönderir (`ekip-rolleri`, servis `rolleriAyarla`). Kendi hesabında ve son mağaza sahibinin tam yetkili rolünde kutular kapalıdır, nedeni yazar; ekranın işaretleri (`kendi`, `sonSahip`) `ekipKisiVerisi`'nden gelir, servis yine denetler.
- Ekibe davet (kart 0275, karar 0179): Ekip'in asıl eylemi "Davet et"tir (`ekip/davet.tsx`, izin `ekip.davet-et`): e-posta ve mağaza sahibi dışındaki roller, servis `davetGonder` (`cekirdek/moduller/ekip/davet.ts`). Bağlantı "Davet hazır" penceresinde bir kez gösterilir ve `KopyalaDugmesi` ile alınır. Bekleyen davetler kullanıcı listesinin sonundadır, "Daveti geri al" onay penceresiyledir; satır kalkınca odak "Davet et"e geçer. Kabul sayfası `/yonetim/giris/davet` panelin giriş düzenindedir (`davet-kabul-formu.tsx`): anahtar adresin `#` sonrasındadır, ara katman sayfayı yönlendirmez (`panel-korumasi.ts`); kabul hesabı açar ve kurulum ekranına geçer. Davetle gelen yöneticinin adı (`yoneticiler.ad`) listede ve kullanıcının ekranında görünür. Kurulumda hazırlanan mağaza sahibi davetinin adı (`yonetici_davetleri.ad`, karar 0212) kabul formunda hazır gelir; panelin daveti adsızdır.
- İzin tablosunun satırları kayıttaki yönetici izinleridir, adları `yonetim.izin.<izin>`, grupları `yonetim.izinGrubu.<modül>`; yeni izin ya da modül eklenince ikisine de metin yazılır (anahtar çalışma anında kurulur, tür kontrolü eksik metni yakalamaz; `cekirdek/moduller/ekip/testler/belge.test.ts` yakalar, kart 0275). Kayan tablonun kabı konumludur (`relative`): hücrelerdeki ekran okuyucu yazıları kabın içinde kırpılır.

## Demolar (karar 0209)

- Ekran `cekirdek/yonetim-paneli/demolar/` klasöründe, menüde "Vitrin" grubunun sonundadır (kart 0348). Görmek `demo.gor` (her rol), içe aktarmak ve önceki hâline dönmek `demo.ice-aktar` (yalnız mağaza sahibi). Demolar ekranı site ayarı kapalıyken sayfa menüde yoktur (ağacın `menuAyari` alanı, okunuşu `menu-ayarlari.ts`); adresle gelen kapalı hâli görür.
- Veri sunucuda `demolarEkraniVerisi` ile kurulur; kurallar demo servisindedir (`cekirdek/moduller/demo/servis.ts`), ekran yeniden yazmaz. İstek gönderilince ekran `demoSonucuAdresi(kimlik)` adresine geçer: o içe aktarma sürerken ilerleme (aşama ve görsel sayısı), bitince sonuç ya da hata; iş sürerken sayfa iki saniyede bir yenilenir. Bitiş bildirimi (panelde, e-postasız) aynı adrese bağlanır.
- Kartın ve "Önizlemeye bak"ın görselleri `demo-gorseli` ucundandır (paketin tanımındaki `onizleme` ve `gezinti`). Geri dönüş onay penceresiyle sorulur ve ekranın gördüğü son içe aktarmayı gönderir.
- Yalnız panelde görünen bildirim `yalnizPanelBildirimTanimlari`'na yazılır (`cekirdek/kayitlar/yonetici-bildirimi.ts`); e-postalı bildirimlerin kaydına, kuyruğuna ve ayar anahtarlarına girmez.

## Çerezler ve ölçüm (karar 0219)

- Ekran `cekirdek/yonetim-paneli/cerezler/` klasöründe, menüde "Ayarlar" altında Yasal metinler'den sonradır (kart 0370). Mağaza ayarıdır: görmek `magaza-ayarlari.gor`, değiştirmek `magaza-ayarlari.degistir`.
- Formda yalnız aracın kimliği yazılır (`olcum-kodlari` ucu, servis `olcumKodlariniDegistir`); kalıp kayıttadır, hata alanın koduyla (`olcum-kimligi-bicimi`) döner. Bandın site ayarı ve bugünkü durumu `olcumDurumu`'ndan gösterilir; ekran kuralı yeniden yazmaz. Çerez politikası ölçüm bölümünü taşımıyorsa ekran yasal metnin ekranına bağlantıyla söyler.

## Yasal metinler (karar 0217)

- Ekranlar `cekirdek/yonetim-paneli/yasal-metinler/` klasöründe, menüde "Ayarlar" altında Mağaza bilgileri'nden sonradır: Yasal metinler (kısa liste, liste motoruna girmez), metnin ekranı (`metin?kod=`) ve sürüm geçmişi (`surumler?kod=`). Görmek `yasal-metin.gor`, değiştirmek `yasal-metin.degistir`; yalnız mağaza sahibinde (kullanıcı kararı).
- Kurallar `cekirdek/moduller/yasal-metinler/panel.ts`'tedir. Metin sunucuda bilgi işaretleriyle saklanır; ekran onu `isaretlerdenDuzenleyiciye` ile kutulara çevirir, gönderirken `duzenleyicidenIsaretlere` ile geri çevirir (`isaretler.ts`). Yayın ve şablona dönüş ekranın gördüğü sürümü (`gorulen`) gönderir, arada yayın olduysa çakışır.
- Ekranın başında "hukukçu onayından geçmemiş şablon" uyarısı, boş zorunlu bilgi varsa adlarıyla tehlike uyarısı durur. Sürüm geçmişinin "Oku"su `yasal-metin-surumu` ucundan sürümü bugünkü bilgilerle dolu pencerede gösterir.


## Sahip paneli (karar 0236, 0237)

- Sahip paneli `sahip-paneli/` altında ayrı Next.js uygulamasıdır (kart 0398). Kendi veritabanı (`sahip_paneli`, kimliği `sahip--paneli`) mağaza panelinin yönetici tablolarıyla aynı adlı tabloları taşır; oturum, deneme sınırı ve iki aşamalı giriş çekirdeğin motorudur. Çerezleri `sahipOturumu`'nun adlarıyladır. Hiçbir sitenin veritabanına bağlanmaz.
- Tek hesap vardır, yalnız `sahipHesabiAc` ile açılır (`sahip-paneli/hesap.ts`); kayıt, şifremi unuttum ve davet yoktur. Şifre "Hesabım"da (`sahip-paneli/hesabim-ekrani.tsx`, uç `sifre-degistir`) şu anki şifre ve telefondaki kodla değişir; unutulunca `pnpm sunucu-sahip-sifre-yenile` (karar 0238). Sahip panelinin uçları izin kaydı taşımaz: oturumlu uç herkese açık girişte tanımlanır ve oturumu kendisi sorar (`oturumuIste`, `sahip-paneli/kapi/oturum-denetimi.ts`). Ekran kapıya `panelIstegi` ile tam yolla gider.
- Giriş ekranları çekirdeğin formlarıdır, adresleri `GirisYollari` ile verilir (`cekirdek/yonetim-paneli/giris-yollari.ts`); çerçevenin çıkışı `CikisYolu`, "Vitrine git" yoktur (`vitrineGit={false}`). Giriş sayfaları kartlı düzendedir (`GirisKarti`), sayfalar komut çubuğunu `PanelSayfaIskeleti` ile çizer.
- Ara katmanın kapısı `sahip-paneli/kapi/korumasi.ts`'tir (mağaza panelininkiyle aynı kural); her yanıt arama motorlarına kapalıdır, robots.txt ara katmandan verilir. Uç belgesi `sahip-paneli/kapi/uclar.md`.
- Tarayıcı testleri ve hız ölçümü kendi ayarıyla çalışır (`pnpm sahip-tarayici-testleri`, `playwright.sahip.config.ts`): her çalışma geçici sahip veritabanı kurar ve paneli canlıdaki gibi derler.
- Sahip paneli çekirdeğin görüntüsündedir, kendi kutusunda açılır (`komutlar/sahip-paneli-yayini.mts`: kutunun tanımı, ön kapının satırı `sahipSatiri`, adresi `sahip.eticaretmagazasi.com`). Sunucudaki adları tek yerdedir (`komutlar/sahip-paneli-adlari.mts`), veritabanındaki adları `sahip-paneli/ad.ts`'tedir: sayfalar ve açılış dosyası sunucu kodunu içe aktaran dosyayı okumaz (görüntünün derlemesi düşer). Yayın `pnpm sahip-paneli-yayinla`, hesap `pnpm sunucu-sahip-hesabi-ac <e-posta>`, yeniden şifre `pnpm sunucu-sahip-sifre-yenile` (çıktı şifreyi taşır, yalnız kullanıcının ayrı terminalinde; `!` önekiyle değil). Hataları hata izleme aracına sahip panelinin adıyla gider.
- Yoklama (kart 0399, karar 0239) `sahip-paneli/yoklama/`'dadır: yayındaki her siteye beş dakikada bir, sitenin geçerli adresinin durum ucuna (`/kapi/sahip/durum`) o siteye özel anahtarla sorar (`siteninSahipAnahtari`, ana anahtardan); aynı anda sınırlı sayıda, zaman aşımıyla, tek yoklama kilidiyle. Son cevap `site_durumlari` tablosundadır; sitelerin verisi `sitelerinVerisi` ile yayın kaydı, kimlik, yedek kaydının kopyası ve açılış sonucunu birleştirir. Sunucu kayıtları kutuya salt okunur bağlanır (`/srv/altyapi/yayin`, `/srv/altyapi/okuma`), biçimleri ve kuralları sunucu denetimiyle ortaktır (`sahip-paneli/sunucu-kayitlari.ts`); yeniden yazılmaz.
- Bekçiler (kart 0400, karar 0241) `sahip-paneli/bekci/`'dedir: kontrollerin kaydı `kontroller.ts`, karar kuralları `kurallar.ts` (sunucu denetimiyle ortak kurallar `sunucu-kurallari.ts`), çalışma `calistir.ts` yoklamadan sonra aynı soruların sonucuyla çalışır. Rapor `bekci_raporlari` (7 gün), uyarı `bekci_uyarilari` (kapananı 90 gün); uyarı art arda iki kırmızıda açılır, kontrol yeşile dönünce ya da site sunucudan kalkınca kapanır, panelde elle kapatılmaz. E-posta sahip panelinin kendi anahtarıyla (`pnpm sunucu-sahip-eposta-anahtari`, `.env`'de `SAHIP_EPOSTA_ANAHTARI`), hesabın e-postasına gider, kişisel veri taşımaz. Sunucunun ham ölçümleri okuma klasöründeki `bekci/olcumler.txt`'tir (toplayıcı `sunucu/bekci/topla.sh`, `pnpm bekci-kur`). Ekran `uyarilar-ekrani.tsx`, verisi `veri.ts`; yeni kontrol önce kayda ve metin dosyasına (`sahip.bekci.kontrol.<kod>`) yazılır.
- Prova sunucusunun sonuçları (kart 0411, karar 0248) `sahip-paneli/prova/`'dadır: uç `prova-sonucu` yalnız ana anahtardan türeyen prova anahtarını kabul eder (`provaAnahtari`), satır `prova_sonuclari`'na yazılır; bekçinin prova kontrolü onları yedek kaydıyla birlikte okur (`provalariKat`). Ekranı yoktur, sonuç bekçinin raporu ve uyarısıyla görünür.
- Siteler (kart 0401, karar 0236) açılış sayfasıdır (`sahip-paneli/app/(panel)/page.tsx`, `sahip-paneli/siteler/`): sunucu şeridi, dört sayı kutusu ve liste motoruyla sitelerin listesi (`siteListesiTanimi`, adres güdümlü, toplu işlemsiz). Satırın kuralları (sorunlu, teslim durumu, güncelleme bekliyor, farklı sürüm) yalnız `siteSatiri`'dadır (`satir.ts`); veri `sitelerEkraniVerisi` ile yoklamanın, bekçilerin ve sunucu kayıtlarının verisinden kurulur, yeniden ölçülmez. Sorunlu satır önce gelir, solda kırmızı çizgiyle (`Liste`'nin `vurgulu`'su) ve durumu yazıyla. Site ayrıntısı `/site/<ortam>/<kod adı>`'dır (`siteAyrintisiAdresi`, `siteAyrintisiVerisi`): bekçinin her site kontrolü, uyarı, yayın ve yedek geçmişi, açılış maddeleri, satış ve iş özeti; cevap vermeyen sitenin bilgileri "son bilinen" işaretli, tutar sitenin para biriminde, toplanmaz. Panel hiçbir siteye yazmaz.
- Denetim (kart 0425, karar 0249) `sahip-paneli/denetim/`'dedir: haftalık denetimin raporları (`/denetim`, liste motoruyla; gelmeyen hafta kendi satırı ve uyarısıyla) ve raporun sayfası (`/denetim/<kimlik>`: bulgular önem sırasıyla, düzelenler ayrı, raporu indirme bağlantısı). Rapor yalnız denetimin ucundan gelir (`POST /kapi/herkese-acik/denetim-raporu`, Bearer anahtarı `DENETIM_RAPOR_ANAHTARI`, kurulumu `pnpm sunucu-sahip-denetim-anahtari`); biçimi tek şemadır (`rapor-bicimi.ts`, komutlar da okur). E-posta bekçinin göndericisiyle hesabın adresine her rapor için bir kez gider (`eposta.ts`), güvenlik bulgusunun başlığını taşımaz. "Rapor gelmedi" bekçinin `denetim` kontrolüdür, kuralı `kural.ts`'tedir. Panel yalnız gösterir; raporlar 52 hafta saklanır.
- Sürümler (kart 0402, karar 0243) `sahip-paneli/surumler/`'dadır: liste (`/surumler`, liste motoruyla, güvenlik süzgeci; üstte güvenlik güncellemesi bekleyen siteler), bir sürümün notu (`surumNotuAdresi`) ve iki sürüm arasının özeti (`aradakiSurumlerAdresi`, `?eski=&yeni=`). Veri `sahip-paneli/surumler/veri.ts`'tedir; kurallar çekirdeğin `cekirdek/surum-notlari/bilgi.ts`'indedir, ekran yeniden yazmaz. Notun metni `NotMetni` ile (sınırlı Markdown, HTML olarak çizilmez) çizilir. Notlar ve değişiklik dosyaları çalışırken `surumKlasorleri` ile okunur (kutuda görüntünün `cekirdek/` kopyası). Site ayrıntısı bekleyen güncellemenin aradaki notlarına bağlanır.
