# 0246 · Site güncelleme komutu: adımlar, gözlem ve mağaza sahibinin bildirimi

## Tarih

2026-12-04

## Karar

Bir siteyi güncellemek `pnpm site-guncelle siteler/<kod>` ile yapılır (kart 0403). Karar 0236'nın kurallarını şu ayrıntılarla uygular:

- **Hedef sürüm** bilgisayardaki çekirdeğin sürümüdür. Komut soru sormaz. Büyük sürümde durur.
- **Örnek Mağaza koşulu:** Sürüm Örnek Mağaza'nın etkin yayınında olmalı. O yayından bu yana 24 saat (aradaki sürümlerden biri güvenlik sürümüyse 1 saat) geçmiş olmalı. O süre içinde Örnek Mağaza'da bekçi uyarısı açılmamış olmalı.
- **Sitenin hâli:** Son bekçi raporlarında "sorun" ve açık uyarı olmamalı. "Ölçülemedi" durdurmaz: Toprak Atölye'nin ölçülemeyen kontrolleri güncellemeyle ilgisizdi. Bekçinin son raporu 15 dakikadan eskiyse (bekçi durmuş) güncelleme başlamaz.
- **Yedekten hemen önce yeniden:** Hat ve güncelleme saati beklenirken saatler geçebilir. Yedek adımı önce güncelleme saatini bekler, sonra önkoşulları yeniden ölçer, yedeği ondan sonra alır. Yedek alındıktan sonra saat geçtiyse (komut yarıda kaldıysa) yedek saatinde yeniden alınır.
- **Güncelleme saati** bir site ayarıdır (`guncellemeSaati`, altyapı sahibinin). Yalnız satıştaki mağazayı sınırlar, varsayılanı 02.00–05.00 sitenin saat dilimindedir. Satışta olmayan site (demo, açılmamış gerçek mağaza) her saat güncellenir.
- **Gözlem** yayından sonra 30 dakika sürer, beş dakikada bir yoklar. Site şu üç durumdan birinde bozulmuş sayılır:
  - sağlık ucu art arda iki yoklamada düşer;
  - yayından sonra sitede bekçi uyarısı açılır;
  - hata izlemede sunucudan, yayından önceki yedi günde görülmemiş bir hata gelir. Hata kaynağı, türü ve iletinin başıyla tanınır; iletideki sayılar silinir.
  Tarayıcıdan gelen yeni hata geri dönüş sebebi değildir, yalnız söylenir: eski sekmenin yükleyemediği kod parçası ve ziyaretçinin tarayıcı eklentisi iyi bir sürümü geri aldırırdı.
- **Bozulursa** yalnız bu site `geriDon` ile döner; döndüğü etkin yayının sürümüyle ölçülür. "Yedekten" değişiklikte, karar 0245'in koşulu tutunca ya da dönüş ölçülemeyince dönülmüş sayılmaz, sonuç "ileri düzeltilecek" olur. Kimlik ana dalda yeni sürümde kalır. Geri dönülmüş ya da yayını düşmüş güncellemeden sonraki güncelleme çalışan sürümden başlar.
- **Yarıda kalma:** Yayın komutu bitip durum yazılmadan yarıda kalan yayın yeniden yapılmaz, sonucu etkin yayından okunur (ikinci yayın geri dönüşün hedefini yeni sürüme kaydırırdı). Sonucu kayda yazılamamış güncellemede sonraki çalışma yalnız kaydı yeniden yazar.
- **Mağaza sahibinin bildirimi:** Sürüm bilgisinde mağaza sahibinin göreceği yenilik için kısa notlar durur (`surumler.json`, `magazaSahibineNot`, en çok 5 madde ve 200 harf). Notlar 0.86.0'dan itibaren görünür her sürümde zorunludur. Güncellemeden sonra panelde yalnız mağaza sahibine (`magaza-ayarlari.gor`) "Mağazanız güncellendi" bildirimi çıkar. Bildirim aradaki sürümlerin notlarını madde madde, bağlantının altında gösterir. Aradaki görünür sürümlerden birinin notu yoksa "Panelde yenilikler var" da eklenir. E-postası yoktur, aynı sürüm için bir kez yazılır.
- **İz:**
  - Yayın kaydı yayın komutunundur.
  - Güncelleme kaydı sahip panelinin okuma klasörüne bir satır olarak yazılır (`okuma/guncelleme/<ortam>/<kod>.jsonl`). Panelde gösterilmesi kart 0404'tür.
  - Tarihçe satırını komut yazdırır ama kaydetmez.

## Neden

- **Bildirimin notları:** Kullanıcı kararı. Mağaza sahibi neyin değiştiğini bildirimin içinde okusun. Notlar sürüm bilgisinde durunca bildirim ile sürüm notu aynı yerden beslenir.
- **Notun zorunluluk başlangıcı:** Gerçek mağazaların bugün geçeceği aralıkta (Toprak Atölye 0.85.0'dan) görünür tek sürüm 0.86.0'dır. Daha eski görünür sürümlerden yalnız demo site geçer (Tema Galerisi 0.76.0); onların notları geriye yazılmadı, bildirim onlar için genel cümleyi söyler.
- **Güncelleme saati yalnız satıştaki mağazada:** Plandaki tablo demo sitede "her saat" der. Satış dışı site hiç sınırlanmayınca tür başına ayrı varsayılan gerekmez, aynı sonuç tek varsayılanla çıkar.
- **Gözlemin bozulma kuralları:** Elle gözlemde (kart 0403, 2026-12-03) bilinen bir olay (gece dosya temizliği raporu) yeni hata sanılabilirdi; yedi günlük karşılaştırma bunu ayırır. Tek bir sağlık hatası ağdan da gelebilir, ikinci yoklama onu ayırır. Bekçi uyarısı zaten art arda iki kırmızıyla açılır.
- **Kimliğin yeni sürümde kalması:** Kimliği geri çekmek sitenin sonraki yayınını çekirdeğin sürümüyle çakıştırırdı (karar 0205). Düzeltme yeni sürümle gelir.
- **Tarihçenin kaydedilmemesi:** Gönderilmemiş bir kayıt, sonraki yayının "son kayıt yeşil hattan geçmiş" kilidini durdururdu. Kaydı göndermek ise her güncellemede ücretli bir hat çalışması daha demekti.

## Düşünülen diğer yollar

- **Bildirimde yalnız genel cümle:** Daha az iş, ama mağaza sahibi neyin yeni olduğunu kendisi aramak zorunda kalırdı. Kullanıcı notlu bildirimi seçti.
- **Bildirimi notun Markdown'ından ("Sitelere etkisi" bölümü) üretmek:** O bölüm altyapı sahibine yazılıyor, mağaza sahibinin diliyle değil.
- **Gözlemde tek sağlık hatasında dönmek:** Ağdaki anlık bir kesinti iyi bir sürümü geri aldırırdı.
- **Herhangi bir hata olayında dönmek:** Her gece gelen bilinen olay her güncellemeyi geri aldırırdı.
- **Güncelleme saatini her site türüne ayrı varsayılanla tanımlamak:** Şemada türe göre varsayılan yok. Aynı sonucu daha karmaşık bir kuralla verirdi.
- **Tarihçeyi komutun ayrı kayıtla göndermesi:** Her güncellemede ikinci bir hat çalışması gerektirirdi.

## Sonuçları

- Görünür yenilik getiren her sürümde mağaza sahibi için bir iki cümle yazılır. Test, notu eksik görünür sürümü kırmızıya düşürür.
- Gözlem 30 dakika komutu bekletir. Yarıda kalırsa başladığı andan sürer.
- Bildirim türü sitelerin veritabanında bir değişiklik ister (0087). Bu yüzden bu komutun bildirimi ancak 0.93.0 ve sonrasına güncellenen sitede çalışır.
- Bekçi sağlık hatasını, açılan uyarıyı ve yeni hata türünü görür. Bu üçünün dışında kalan bozulmayı (örneğin yanlış hesaplanan fiyat) gözlem yakalamaz. O tür bozulmayı sitenin testleri ve hat yakalar.
- Kişisel bilgileri silinmiş kopyada veritabanı denemesi ve canlıda ekran ölçümü komutta yoktur; yalnız disiplindir.
- Bekçi uyarısı en erken iki turda (yaklaşık 10 dakika) açılır: gözlemin son dakikalarında başlayan bozulmayı bekçi yakalamaz, yalnız sağlık yoklaması yakalar. Hata izleme aracı eski olayları saklama süresiyle siliyorsa bilinen bir hata yeni sayılabilir (iyi sürüm geri alınır, güvenli yöndedir).
- Varsayılan pencere (02.00–05.00 İstanbul) gece yedeğiyle (03.00 İstanbul) aynı saatlere düşer: güncellemenin yedeği gece yedeğinin kilidini bekleyebilir, gözlem gece işlerine denk gelebilir. Yedi günden seyrek çalışan bir işin hatası yeni hata sayılır.
- Komutun gerçek araçları (git kopyası ve dalı, HEAD'in hattı, bekçi sorgusu, yayın) birim testinde değil, yalnız sunucudaki çalıştırmada ölçülür.
