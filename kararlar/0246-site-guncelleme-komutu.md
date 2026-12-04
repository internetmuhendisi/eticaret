# 0246 · Site güncelleme komutu: adımlar, gözlem ve mağaza sahibinin bildirimi

## Tarih

2026-12-04

## Karar

Bir siteyi güncellemek `pnpm site-guncelle siteler/<kod>` ile yapılır (kart 0403). Karar 0236'nın kurallarını şu ayrıntılarla uygular:

- **Hedef sürüm** bilgisayardaki çekirdeğin sürümüdür. Komut soru sormaz. Büyük sürümde durur.
- **Örnek Mağaza koşulu:** Sürüm Örnek Mağaza'nın etkin yayınında olmalı. O yayından bu yana 24 saat (aradaki sürümlerden biri güvenlik sürümüyse 1 saat) geçmiş olmalı. O süre içinde Örnek Mağaza'da bekçi uyarısı açılmamış olmalı.
- **Sitenin hâli:** Son bekçi raporlarında "sorun" ve açık uyarı olmamalı. "Ölçülemedi" durdurmaz: Toprak Atölye'nin ölçülemeyen kontrolleri güncellemeyle ilgisizdi.
- **Güncelleme saati** bir site ayarıdır (`guncellemeSaati`, altyapı sahibinin). Yalnız satıştaki mağazayı sınırlar, varsayılanı 02.00–05.00 sitenin saat dilimindedir. Satışta olmayan site (demo, açılmamış gerçek mağaza) her saat güncellenir.
- **Gözlem** yayından sonra 30 dakika sürer, beş dakikada bir yoklar. Site şu üç durumdan birinde bozulmuş sayılır:
  - sağlık ucu art arda iki yoklamada düşer;
  - yayından sonra sitede bekçi uyarısı açılır;
  - hata izlemede yayından önceki yedi günde görülmemiş bir hata gelir. Hata kaynağı, türü ve iletinin başıyla tanınır.
- **Bozulursa** yalnız bu site `geriDon` ile döner. "Yedekten" değişiklikte ya da karar 0245'in koşulu tutunca dönülmez, sonuç "ileri düzeltilecek" olur. Kimlik ana dalda yeni sürümde kalır. Sonraki güncelleme çalışan sürümden başlar.
- **Mağaza sahibinin bildirimi:** Sürüm bilgisinde mağaza sahibinin göreceği yenilik için kısa notlar durur (`surumler.json`, `magazaSahibineNot`, en çok 5 madde ve 200 harf). Notlar 0.86.0'dan itibaren görünür her sürümde zorunludur. Güncellemeden sonra panelde yalnız mağaza sahibine (`magaza-ayarlari.gor`) "Mağazanız güncellendi" bildirimi çıkar. Bildirim aradaki sürümlerin notlarını madde madde gösterir. Notu olmayan eski sürümde "Panelde yenilikler var" yazar. E-postası yoktur, aynı sürüm için bir kez yazılır.
- **İz:**
  - Yayın kaydı yayın komutunundur.
  - Güncelleme kaydı sahip panelinin okuma klasörüne bir satır olarak yazılır (`okuma/guncelleme/<ortam>/<kod>.jsonl`). Panelde gösterilmesi kart 0404'tür.
  - Tarihçe satırını komut yazdırır ama kaydetmez.

## Neden

- **Bildirimin notları:** Kullanıcı kararı. Mağaza sahibi neyin değiştiğini bildirimin içinde okusun. Notlar sürüm bilgisinde durunca bildirim ile sürüm notu aynı yerden beslenir.
- **Notun zorunluluk başlangıcı:** Görünür sürümlerin en eskisi bugün bir siteden geçilen aralıkta 0.86.0'dır. Daha eski sürümlerden geçecek site yoktur, notları geriye yazılmadı.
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
