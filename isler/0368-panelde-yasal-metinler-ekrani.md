# 0368 · Panelde yasal metinler ekranı ve metin sürümleri

## Amaç

Yasal metinler ülke şablonundan gelir (kart 0063) ve mağaza sahibi onları panelden değiştirebilmelidir. Bir metin değişince eski onayların hangi metne verildiği kayıtta durmalıdır: bugün onay satırında yalnız sürüm adı var (`taslak-1`, `cekirdek/kayitlar/musteri-onaylari.ts`), metnin kendisi kodda.

Bölüm: Açılış (on yedinci bölüm). Önce 0367 (taslak ve kararlar) ve 0063 (şablonlar) bitmiş olmalı.

## Olmazsa olmazlar

- Her metnin her yayınlanmış sürümü veritabanında değişmez olarak saklanır (güncellenemez, silinemez, boşaltılamaz; tema sürümleri gibi, karar 0091). Onay satırı sürümün kimliğini taşır; eski onaydan o günkü metin aynen okunur.
- Siparişin onayları (ön bilgilendirme, mesafeli satış) siparişin bilgileriyle dolmuş metnin o anki hâlini gösterebilir: neyin saklandığı (dolmuş metin mi, sürüm ve siparişin verisi mi) seçilir ve karar kaydına yazılır.
- Panelde Yasal metinler ekranı taslağa göre: liste, düzenleme, mağaza bilgisinden dolan alanların önizlemesi, yayınlama (yeni sürüm), şablona dönüş, sürüm geçmişi ve eski sürümün okunması, "hukukçunuza onaylatın" uyarısı. Görülen sürüm eskiyse kayıt çakışır, hiçbir şey yazılmaz.
- İzin ve rol: kim görür, kim değiştirir (kayıtta yeni izin, rol erişim testinde beklenti).
- Değişiklik kaydı: yayınlanan sürüm metinsiz girer.
- Metin değişince var olan üyelerin yeniden onayı 0367'nin kararına göre.
- Gerçek veritabanıyla servis, uç ve tarayıcı testleri; iki renkte ve üç genişlikte tarama; ekranın görüntüsü taslakla yan yana, farklar düzeltilir.

## Sınırlar

- Şablon metinlerin içeriği 0063'te, vitrine ve ödemeye bağlanması 0369'da.
- Hukukçu onayının kendisi bu kartın işi değildir.

## Bitti sayılır

- Mağaza sahibi Toprak Atölye'nin bir metnini panelden değiştirip yayınladı, vitrinde yeni metin görünüyor, eski onay eski metni gösteriyor (testte ve deneme sitesinde).
- Sürümlerin değişmezliği ve görülen sürüm denetimi testte, bozulunca kırmızı.
- Karar kaydı yazıldı, taslakla karşılaştırma yapıldı.

## Sonuç

- **Karar 0217.** Her sürüm `yasal_metin_surumleri`'nde değişmez (tetikleyici), metin bilgi işaretleriyle saklanır; ilk okumada ülke şablonu sürüm 1 olur, çekirdeğin yeni şablonu kendiliğinden geçmez. Onay satırı sürümün kimliğini ve dolu metnin değişmez kopyasını (`yasal_metin_kopyalari`, özetle tekil) taşır. Siparişin onayları kart 0369'da aynı yoldan; siparişe özgü bilgiler kopyaya girmez (kişisel veri temizliği bozulmasın).
- **Yetki (kullanıcı kararı).** `yasal-metin.gor` ve `yasal-metin.degistir` yalnız mağaza sahibinde.
- **Panel.** Ayarlar altında Yasal metinler (liste), metnin ekranı (biçimli metin alanında bilgi kutuları ve "Bilgi ekle", sağda mağaza bilgileri ve şablon kartı, hukukçu uyarısı, boş zorunlu bilgi uyarısı) ve sürüm geçmişi ("Oku" penceresi). Kütüphanenin `BicimliMetinAlani`'na isteğe bağlı `bilgiler` eklendi. Vitrinin yasal sayfasının tarihi geçerli sürümün yayın tarihi.
- **Testler.** Servis, uç, jsdom ve tarayıcı testleri; 21 bozma kırmızı; bağımsız kontrolün bulguları düzeltildi (ayrıntı `kurallari-koruyan-kontroller.md`). Bütün birim takımı 5174/5174 (bulgulardan önce).
- **Taslakla karşılaştırma.** `planlar/tasarim-yonu/yasal.html` ile bilgisayar ve telefonda görüntüyle bir kez: liste, metnin ekranı, sürüm geçmişi ve okuma penceresi taslağa uydu; ayrılanlar karar 0217'de (geçmişin sayfa yolu, listede kalem düğmesi yok). Testte yok.
- **Bitti sayılır.** Panelden değiştirip yayınlama, vitrinde yeni metin ve eski onayın eski metni testte (Örnek Mağaza). Toprak Atölye'de deneme, yasal kartlardan sonraki tek yayında yapılır; kart kullanıcı kararıyla (2026-11-30) denemeyi beklemeden kapandı, deneme kart 0371'in yayın notunda; eski onayın metni ekranda kart 0371'in onay geçmişinde görünür.
- **Açılan kart.** 0376: ayar formlarında sayfa açılınca odak kaydet çubuğunun yazısına gidiyor (ortak parçanın var olan sorunu).

## Durum

bitti
