# 0236 · Sahip panelinin ve sürüm güncellemesinin ürün kararları

## Tarih

2026-12-02

## Karar

Sahip paneli ve sürümlerin sitelere yayılması (bölüm 19) taslaktaki gibi yapılır (`planlar/tasarim-yonu/sahip-paneli.html`, kart 0397). Kullanıcı önerilerin hepsini ve taslağı onayladı.

- **Ekranlar:** Giriş, Siteler, site ayrıntısı, Sürümler, Güncellemeler (güncelleme sırası) ve Uyarılar.
  - **Siteler ekranı:** Bütün siteler tek ekranda, sorunlular önce. Her satırda canlı mı, son yedek, kimlikteki ve çalışan çekirdek sürümü, güncelleme ve güvenlik işareti, açılış kontrolü, hatalı işler ve bekçilerin son raporu görünür. Üstte sunucunun özeti (disk, bellek, işlemci, bekçilerin son çalışması) ve sayı kutuları (site, sorunlu, güncelleme bekleyen, satışta) durur.
  - **Site ayrıntısı:** Son yayın, yayın geçmişi ve satış özeti buradadır. Cevap vermeyen sitenin son bilinen bilgileri anıyla görünür. Durum ucu olmayan eski sürümlü site "durum ucu yok" der.
  - **Sorunlu site:** Cevap vermiyor, yedeği eski ya da başarısız, bekçinin bir kontrolü kırmızı ya da hatalı işi var. Yalnız güncelleme beklemek sorun sayılmaz.
- **Başlatma:** Güncelleme sırasını bilgisayardaki komut başlatır, durdurur ve sürdürür. Sahip paneli yalnız gösterir. Panelin sunucuya yayın yapma ve koda yazma yetkisi yoktur.
- **Sıra:**
  1. Yeni sürüm önce deneme sitesine (Örnek Mağaza, karar 0007) gider.
  2. Deneme sitesinde 24 saat bekler. Bu sürede bekçiler izler.
  3. Sonra siteler birer birer güncellenir, aralarında 30 dakika vardır. Sıra: öteki demolar, teslim edilmemiş gerçek mağazalar, en son satıştaki mağazalar.
  4. Her siteden önce yedek alınır. Sonra sağlık kontrolü ve 30 dakika gözlem gelir.
  - Satıştaki mağaza kendi güncelleme saatinde gider. Saat altyapı sahibinin site ayarıdır, varsayılanı gece 02.00–05.00'tür (sitenin saat diliminde).
  - Uygun olmayan site nedeniyle sıranın dışında kalır: son bekçi raporu kırmızı, cevap vermiyor ya da çalışan sürümü kimliktekinden farklı.
- **Güvenlik güncellemesi:** Kısalan yalnız bekleme süreleridir: deneme sitesinde 1 saat, siteler arası 10 dakika. Deneme sitesi, yedek, sağlık kontrolü ve gözlem atlanmaz.
- **Bozulma:** Güncellemede bozulan site kendiliğinden önceki yayına döner. Öteki sitelere dokunulmaz. Sıra durur; altyapı sahibi nedene bakıp komutla sürdürür. "Yedekten" notlu veritabanı değişikliği varsa site kendiliğinden dönmez, komut durur ve hangi yedekten dönüleceğini söyler (karar 0035, 0037).
- **Uyarılar:**
  - Bekçinin kırmızıya düşürdüğü kontrol altyapı sahibine e-postayla bildirilir. Aynı sorun için bir kez bildirilir, düzelince "düzeldi" gider.
  - Uyarı panelde elle kapatılmaz. Kontrol yeşile dönünce kendiliğinden kapanır.
  - Bekçilerin kendisi durursa (rapor eskiyse) ayrı uyarı çıkar.
  - Bildirimde kişisel veri olmaz.
- **Erişim:** Sahip paneli her yerden, telefondan da açılır. Yalnız altyapı sahibinin hesabı vardır: hesap sunucudaki komutla açılır, panelden kayıt ve şifremi unuttum yoktur. Şifre ve iki aşamalı giriş zorunludur, oturum 12 saattir, deneme sınırı vardır.
- **Mağaza sahibine haber:** Mağaza sahibine yalnız sürüm notunda göreceği bir yenilik varsa panelde bildirim gider. E-posta gitmez.
- **Görünüş:** Sahip paneli mağaza panelinin çerçevesini ve ortak kütüphanenin başlangıç değerlerini kullanır. Mağaza teması ve mağaza adı taşımaz.

Site ayarı `planlar/site-ayarlari.md`'de: güncelleme saati. Varsayılanı gerçek mağazada 02.00–05.00'tür, demo sitede her saattir. Örnek Mağaza'da değer yazılmaz.

## Neden

- **Komutla başlatma:** Panel internete açık bir yüzdür. Yayın yetkisi taşırsa, ele geçirilmesi bütün siteleri değiştirmeye yeter. Komut altyapı sahibinin bilgisayarında, kendi anahtarıyla çalışır. Kural da öyledir: yayın yalnız yeşil hattan geçmiş kayıtla yapılır (karar 0035).
- **24 saat:** Bir gece ve bir gündüzün işleri görülür: zamanlı işler, gece yedeği, siparişler.
- **Güvenlikte 1 saat:** Açık beklerken risk sürer. Ama deneme sitesi, yedek ve sağlık kontrolü bozuk bir sürümü elli siteye birden yaymayı önler.
- **Sıra durur:** Bir sitede çıkan hata çoğu zaman sürümdedir. Sıra sürseydi siteler birer birer bozulup dönerdi.
- **Risk küçükten büyüğe:** Önce demolar, en son satıştaki mağazalar. Satıştaki mağaza en az ziyaret aldığı saatte güncellenir.
- **E-posta, bir kez:** Ek hizmet ve anahtar gerekmez. Tekrarlayan e-posta önemli olanı gömer.
- **Her yerden erişim:** Altyapı sahibi sorunu dışarıdayken de görmeli. İki aşamalı giriş ve tek hesap riski sınırlar.

## Düşünülen diğer yollar

- **Panelden başlatma:** Seçilmedi. Panel sunucuda yayın yetkisi taşırdı.
- **72 saat ve 4 saat bekleme:** Seçilmedi. 72 saat sürümleri sitelere geç ulaştırır, 4 saat gece trafiğini görmez.
- **Bozulan site dönünce sıranın sürmesi:** Seçilmedi. Nedeni yukarıda.
- **Telefon bildirimi ya da ikisi birden:** Seçilmedi. Bir bildirim hizmetinde hesap ve anahtar gerekirdi. İhtiyaç çıkarsa sonra eklenir.
- **6 saatte bir hatırlatma:** Seçilmedi.
- **Sıranın her seferinde elle verilmesi:** Seçilmedi. Elli sitede uygulanamaz.
- **Yalnız belirli bağlantıdan erişim:** Seçilmedi. Dışarıdayken telefondan bakılamazdı.
- **Mağaza sahibine her güncellemede e-posta ya da hiç haber vermemek:** Seçilmedi.

## Sonuçları

- **Panel ile komut ayrı:** Güncellemeyi izlemek için panel, yönetmek için bilgisayar gerekir. Telefondan sıra başlatılamaz ve sürdürülemez, yalnız izlenir.
- **Satıştaki mağazanın gecikmesi:** Gece penceresi yüzünden normal bir sürüm satıştaki mağazaya en erken ertesi gece ulaşır. Güvenlik güncellemesinde de pencere geçerlidir; acil bir açık için pencerenin aşılması ayrıca karar ister.
- **Duran sıra:** Bir site bozulunca altyapı sahibi bakana kadar öteki siteler eski sürümde kalır. Güvenlik güncellemesinde bu süre açığın açık kaldığı süredir.
- **E-postaya bağımlılık:** E-posta gidemezse uyarı yalnız panelde görünür. Bildirimin gidemediği kayda geçer (kart 0400).
- **Kartlar:** Kartlar 0398–0405 bu kararlara göre güncellendi.
