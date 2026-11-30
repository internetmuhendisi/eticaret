# 0217 · Yasal metinlerin sürümleri, onayların metni ve panel ekranı

## Tarih

2026-11-30

## Karar

Kart 0368'in kararları. Ürün kararları karar 0215'tedir; yetki kullanıcı kararıdır.

- **Sürümler veritabanında:** her metnin her yayınlanmış sürümü `yasal_metin_surumleri` tablosunda değişmez durur (güncelleme, silme ve boşaltma tetikleyiciyle reddedilir). Metin bilgi işaretleriyle saklanır (`{bilgi}`, `{?bilgi}...{/}`), gösterilirken o günkü mağaza bilgileriyle dolar. En büyük sıradaki sürüm geçerlidir. Yayınlayan değişiklik kaydındadır; kayda metin ve not girmez.
- **Şablonun ilk sürümü:** bir metnin hiç sürümü yoksa ilk okumada ülkenin şablonu (karar 0216) sürüm 1 olarak bir kez yazılır (metin başına danışma kilidiyle). Çekirdekteki şablon sonradan yeni sürümle değişirse siteye kendiliğinden geçmez (değişmez kural 3): panel "Şablonun yeni sürümü var" der, mağaza sahibi "Şablona dön" ile alır.
- **Onayın metni:** onay satırı sürümün kimliğini (`metin_surumu`) ve onay anında gösterilen dolu metnin kopyasını (`metin_kopyasi`) taşır. Kopya `yasal_metin_kopyalari` tablosundadır, değişmez; aynı sürümün aynı dolu hâli (SHA-256 özeti) bir kez yazılır. Kopya müşterinin bilgisini taşımaz, satıcının vitrinde zaten açık bilgilerini taşır (şahıs işletmesinde kimlik numarası olan vergi numarası dahil); site devredilince kopyalar sitenin verisiyle gider. Mağaza bilgileri sonradan değişse de eski onaydan o günkü metin aynen okunur (`onayinMetni`).
- **Siparişin onayları (kart 0369'un uygulayacağı yol):** ön bilgilendirme ve mesafeli satış da sürümün kimliği ve mağaza bilgileriyle dolu kopyayla yazılır; siparişe özgü bilgiler (alıcı, ürünler, tutarlar, ödeme) kopyaya girmez, siparişin değişmeyen saklanan verisinden okunurken eklenir. Böylece kopya müşterinin kişisel bilgisini taşımaz: değişmez tablodaki satır kişisel veri temizliğine (karar 0145) engel olmaz, siparişin kişisel bilgileri silinince metnin o kısmı da onlarla gider.
- **Yetki:** `yasal-metin.gor` ve `yasal-metin.degistir`; yalnız mağaza sahibinde (tam yetki). Görevli, sipariş görevlisi ve içerik editörü ekranı görmez (kullanıcı kararı: hukuki metin mağaza sahibinin sorumluluğundadır).
- **Yayın:** ekranın gördüğü son sürümün kimliğiyle gider; arada başka sürüm yazıldıysa `cakisma`, hiçbir şey yazılmaz. Metin biçimli metin temizliğinden geçer; boş, sınırı aşan, kayıtta olmayan bilgi, kapanmamış ya da iç içe koşullu parça ve bir bloktan taşan koşullu parça alanın koduyla reddedilir. İşaret yalnız yazının içindedir: bir etiketin içindeki (bağlantı adresi) işaret reddedilir. Son sürümle aynı metin yeni sürüm yazmaz ve `degisiklik-yok` alır: not tek başına sürüm değildir, şablonun metnini aynen göndermek kaynağı "mağaza" yapmaz; ekranda "Yeni sürümü yayınla" yalnız metin değişince açılır.
- **Düzenleyici:** kütüphanenin biçimli metin alanı isteğe bağlı bilgi listesiyle bilgi kutusu (tek parça, kesik çerçeveli) ve koşullu parça işareti (noktalı altı çizili) gösterir, araç çubuğunun sonunda "Bilgi ekle" menüsü vardır. Koşullu parçanın düğmesi yoktur, parça şablondan gelir; mağaza sahibi içindeki yazıyı düzenler ya da siler. Düz yazıdaki süslü parantez işarettir: `{?bilgi}...{/}` yazan koşullu parça açmış olur (sunucu kuralına uyuyorsa geçer). Tiptap metni kendi yapısıyla yazar: düzenlenen metinde liste maddesi paragraflı olur (`<li><p>`), kalın yazıyla kesişen koşullu parça parçalara bölünür; vitrindeki anlamı ve görünüşü değişmez.
- **Eski sürümü okumak:** sürüm geçmişinde "Oku" sürümü bugünkü mağaza bilgileriyle dolu gösterir ve bunu söyler; müşterinin gördüğü aynen hâl onayın kopyasındadır (onay geçmişi kart 0371'de).
- **Vitrin:** yasal sayfanın "son güncelleme" tarihi geçerli sürümün yayın tarihidir (sitenin saat diliminde). Müşteri ayrıntısında onaylanan üyelik sözleşmesinin sürümü sırasıyla yazar (eski onaylarda kayıtlı adı).
- **Taslaktan ayrılanlar:** sürüm geçmişinin sayfa yolu metnin ekranından değil listeden geçer (metnin ekranı adresinde kod ister); listede satır sonundaki kalem düğmesi yoktur, metnin adı ekranına bağlantıdır.

## Neden

Sürüm koda değil veritabanına bağlanınca mağaza sahibinin değişikliği de aynı geçmişe girer ve onay satırı tek bir kimlikle o metni gösterir. Mağaza bilgileri metinden ayrı değiştiği için sürüm tek başına müşterinin gördüğü metni kesin göstermez; dolu metnin kopyası bunu yapar. Kopyanın içerik özetiyle tekil olması aynı metnin her kayıtta yeniden yazılmasını önler.

## Düşünülen diğer yollar

- **Onayda yalnız sürüm:** mağaza adresi ya da unvanı sonradan değişince eski onay o günkü metni göstermezdi.
- **Her onaya dolu metnin kendisini yazmak:** her kayıtta aynı uzun metin yeniden yazılırdı.
- **Siparişin bilgileriyle dolu metni de kopyalamak:** değişmez tabloya kişisel veri girerdi, saklama süresi dolunca silinemezdi.
- **Çekirdeğin yeni şablonunu sitelere kendiliğinden geçirmek:** hukuki metin çekirdek güncellemesiyle sessizce değişirdi (kural 3).

## Sonuçları

- Vitrinin bir yasal sayfası ya da kaydı, metnin sürümü yoksa ilk okumada veritabanına yazar (tema sürümleriyle aynı kalıp).
- Kayıt artık mağaza ayarlarını okur; ayarlar hiç yazılmamışsa başlangıç değerleri o sırada yazılır.
- Koşullu parçanın düğmesi yoktur; gerekirse ileride düzenleyiciye eklenir.
- Siparişin onaylarının kopyası kart 0369'da yazılır; bugün sipariş onayları kayıttaki eski `taslak-1` sürümündedir.
