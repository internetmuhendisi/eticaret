# 0365 · Mağaza adresi girilmemiş mağazada sepet açılmıyor

## Amaç

Kart 0352'nin gezintisinde (Toprak Atölye, 2026-11-29) sepet sayfası "Sepet şu an gösterilemiyor" dedi: sepet ucu `422 is-kurali vergi-bolgesi-yok` döndü. Sepette henüz teslimat adresi yok, vergi mağaza adresine düşer; `yeni-site-kur` mağaza bilgilerini sormadığı için (karar 0212) mağaza adresi boştur ve vergi hesabı bilerek durur (kart 0075). Komutla kurulan her gerçek mağazada sahibi Mağaza bilgileri'nden adres girene kadar ziyaretçi sepetini göremez; ziyaretçiye yanlış bir neden söylenir, mağaza sahibi de sebebi görmez.

## Olmazsa olmazlar

- Yol seçilir ve karar kaydına yazılır. Düşünülenler: tek satış ülkeli mağazada adres yokken ülkenin oranının kullanılması (Türkiye'de KDV ile değişmez), sepetin vergisiz tahmini göstermesi, ya da mağaza adresi girilene kadar vitrinin ve panonun bunu açıkça söylemesi.
- Panelde (pano ve vergi ekranı) mağaza adresi eksikken sepetin çalışmadığı söylenir.
- Sepet sayfası ziyaretçiye "gösterilemiyor" yerine durumu doğru söyler ya da sepet çalışır.
- Gerçek veritabanıyla adressiz mağazada sepet testi; seçilen yol bozularak kırmızı.

## Sınırlar

- Mağaza bilgilerini kurulumda sormak karar 0212'nin konusu; bu kart onu değiştirmez, gerekirse yeni karar.
- Toprak Atölye'nin adresi mağaza sahibince girilir.

## Bitti sayılır

- Karar kaydı yazıldı.
- Adressiz mağazada sepet testi yeşil, bozulunca kırmızı.

## Sonuç (2026-11-30)

- **Yol (kullanıcı kararı, karar 0214):** mağaza adresi yokken ve site tek ülkeye satıyorsa vergi o ülkenin genel oranıyla hesaplanır. Birden çok ülkeye satan sitede bölge yoktur, hesap eskisi gibi durur. Kural tek işlevde: `magazaninVergiBolgesi` (`cekirdek/moduller/vergi/bolge.ts`). Mağaza bölgesini ayrı ayrı kuran dört yer artık onu kullanıyor: vergi hesabı, vitrinin fiyat gösterimi, fiyat girişinin değişikliği ve siparişin adres düzeltmesi.
- **Panel:** mağaza adresi yokken vergi ekranının başında uyarı var. Tek ülkede uyarı ülkenin genel oranının kullanıldığını, birden çok ülkede sepetin teslimat adresine kadar hesaplanamadığını söyler. Panodaki mağaza adımının açıklaması da birden çok ülkede bunu söyler.
- **Vitrin:** sepet hatası nedenini taşıyor (`bolge-yok`, `genel`). Bölge bulunamayan sepet "gösterilemiyor" yerine tutarın teslimat adresine göre hesaplanacağını söylüyor ve ödemeye geçiş bağlantısı veriyor (`SepetHatasi`). Ödeme adımının özeti de aynı nedeni söylüyor.
- **Testler:**
  - Gerçek veritabanıyla adressiz tek ülkede sepetin ülke oranıyla hesaplanması ve il oranının uygulanmaması, teslimat bölgesi verilince en özel oranın geçmesi, birden çok ülkede `vergi-bolgesi-yok` ve teslimat bölgesiyle hesap (`cekirdek/moduller/sepet/testler/hesap.test.ts`).
  - Vitrin gösteriminin adressiz tek ülkede hata kaydetmeden çevirmesi (`gosterim.test.ts`), fiyat girişi önizlemesinin adressiz tek ülkede çalışıp birden çok ülkede durması (`giris-degisikligi.test.ts`). İki eski test bölgesiz durumu adressiz tek ülkeli siteyle kuruyordu; artık birden çok ülkeli siteyle kuruyor.
  - Vergi ekranının uyarısının üç hâli (`cekirdek/yonetim-paneli/testler/vergi-ekrani-verisi.test.ts`), panonun mağaza adımı (`pano-verisi.test.ts`).
  - Sepet hatasının nedeni ve gösterimi jsdom'da (`cekirdek/vitrin/sepet/testler/durum.test.tsx`).
  - Tarayıcıda adressiz vergi ekranı: uyarı, iki renkte ve üç genişlikte tarama, yana kayma ve konsol (`cekirdek/testler/uctan-uca/vergi.test.ts`).
- **Bozmalar:** ilk turda sekiz denetim ayrı ayrı bilerek bozuldu, her biri kırmızıya düştü: ülke yedeği, tek ülke koşulu, gösterimin ve fiyat girişinin ortak işlevi kullanması, vergi ekranındaki uyarı, panodaki koşul, sepetin hata nedeni, `SepetHatasi`'nın ayrımı.
- **Bağımsız kontrol** (kod okunarak; bölgeyi elle kuran başka yer, saklanan `bolge`, zarfın biçimi ve paket kuralı temiz bulundu). Bulgularıyla şunlar düzeldi:
  - Panelin uyarısı ve panonun adımı yalnız satış ülkesi sayısına bakıyordu. Tek ülkeli mağazanın tablosunda o ülkenin genel oranı yoksa sepet yine durur, ama ekran "genel oranla hesaplanıyor" derdi. İki ekran artık tabloya bakan tek kuralı kullanıyor (`adressizSepetHesaplanirMi`); uyarı vergi kapalıyken çıkmıyor.
  - Ödeme adımının metni, müşteri adresini girdikten sonra da "adresi girin" diyebiliyordu. Artık "Bu adres için vergi hesaplanamadı", ne yapılacağıyla birlikte.
  - Sepet penceresi alt çubuğundaki "Ödemeye geç"e ek olarak pencereyi kapatmayan ikinci bir bağlantı çiziyordu; pencere artık çizmiyor.
  - Sayfanın ve pencerenin hatanın nedenini parçaya geçirmesi testte (`cekirdek/vitrin/sepet/testler/sayfa.test.tsx`), tablosunda ülke oranı olmayan tek ülkeli mağaza panelde ve panoda, vergi kapalıyken uyarı.
  - Dört düzeltme ayrı ayrı bilerek bozuldu, her biri kırmızıya düştü: tablo denetimi (panel ve pano), vergi kapalı, sayfanın nedeni, pencerenin bağlantısı.
  - Bilerek değişmeyen: bölge yokken sepet satırları hiç göstermiyor, yalnız ödemeye götürüyor. Bugün hiçbir site birden çok ülkeye satmıyor; satırları vergisiz göstermek gerekirse ayrı kart.
- **Ölçülmeyenler:** siparişin adres düzeltmesinin adressiz hâli, ödeme formunun `bolge-yok` dalı (onay nedeni ve bilgi kutusu; ödeme formunun jsdom testi yok) ve panonun vergi kapalı koşulu testte yok, yalnız disiplindir. Birden çok ülkeli sepetin "bölge yok" hâli tarayıcıda denenmedi (testlerin sitesi tek ülkeye satıyor), jsdom'da ölçülüyor.
- **Görüntü:** tarayıcı testi adressiz vergi ekranının görüntüsünü alır. Uyarı içeriğin başında, ödeme yöntemleri ekranının "banka hesabı yok" uyarısıyla aynı parçadır (`Uyari tur="uyari"`). Vergi ekranının taslağında (`planlar/tasarim-yonu/panel-2.html`) bu uyarının karşılığı yok; taslağın uyarı kutusunun görünüşüyle aynı. Vergi testinin üç adımı yeşil (43,6 sn), sonunda Örnek Mağaza'nın adresi yerine yazıldı (ölçüldü).
- **Toprak Atölye:** adresi kartın öncesinde panelden girildi (kart 0352), değişiklik ona ancak yeni bir çekirdek sürümüyle gider.

## Durum

yapılacak
