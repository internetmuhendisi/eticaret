# 0214 · Mağaza adresi yokken vergi tek satış ülkesinin oranıyla

## Tarih

2026-11-30

## Karar

Verginin bölgesi seçilirken mağaza adresinin yerine "mağazanın vergi bölgesi" kullanılır: mağaza adresi varsa onun bölgesi (ülke, il, posta kodu); yoksa ve site tek ülkeye satıyorsa (`satisUlkeleri` bir ülke) yalnız o ülke. Site birden çok ülkeye satıyorsa ve mağaza adresi yoksa bölge yoktur, hesap eskisi gibi durur (karar 0061: sessizce vergisiz satılmaz). Kural tek işlevdedir (`magazaninVergiBolgesi`, `cekirdek/moduller/vergi/bolge.ts`); vergi hesabı, vitrinin fiyat gösterimi, fiyat girişinin değişikliği ve siparişin adres düzeltmesi onu kullanır.

Panelde mağaza adresi yokken (vergi açıkken) vergi ekranı bunu söyler: mağazanın vergi bölgesi vergi tablosunda varsa vergi ülkenin genel oranıyla hesaplanır; yoksa (birden çok ülke ya da tabloda ülkenin genel oranı yok) teslimat adresi girilene kadar sepet hesaplanamaz. Panonun mağaza adımı ikinci durumu söyler. Kural tek işlevdedir (`adressizSepetHesaplanirMi`). Vitrin, bölge bulunamadığı için hesaplanamayan sepette "gösterilemiyor" yerine tutarın teslimat adresine göre hesaplanacağını söyler ve ödeme adımına bağlanır; ödeme adımı adres girildiği hâlde bölge bulunamazsa adresin kontrol edilmesini ister.

Kullanıcı kararı (kart 0365): üç yoldan "ülkenin oranı" seçildi.

## Neden

"Yeni site kur" mağaza bilgilerini sormaz (karar 0212). Kart 0352'de Toprak Atölye'nin sepeti mağaza sahibi adresi girene kadar `422 vergi-bolgesi-yok` aldı; ziyaretçiye yanlış neden söylendi, ürün sayfası ise fiyatı gösteriyordu. Sepette henüz teslimat adresi yoktur, vergi mağaza adresine düşer.

Tek ülkeye satan mağazada adres bilinmeyen sepetin vergisini en iyi tahmin eden şey o ülkenin genel oranıdır. Türkiye'de KDV ile bölgeden bölgeye oran değişmez; sonuç mağaza adresi girilince de aynıdır. Ödeme adımında teslimat adresi girilince vergi her zaman o adresin bölgesiyle yeniden hesaplanır (karar 0061), tahmin siparişe girmez.

## Düşünülen diğer yollar

- Sepetin vergisiz tahmini göstermesi, verginin ödemede hesaplanması: seçilmedi. Vergi dahil gösterilen mağazada toplam ödemede değişebilir; müşteri sepette gördüğü tutarı ödeme adımında bulamaz.
- Mağaza adresi girilene kadar sepetin kapalı kalıp doğru nedeni söylemesi: seçilmedi. Komutla kurulan her mağazada sahibi adresi girene kadar ziyaretçi alışveriş yapamazdı; tek ülkede buna gerek yok.
- Mağaza adresini "Yeni site kur"da sormak: karar 0212'nin konusu, değiştirilmedi; adres girilmeden de yanlış sonuç çıkmamalı.

## Sonuçları

- Tek ülkeli mağazada il ya da posta koduna bağlı bir oran varsa adres bilinmeyen sepet yalnız ülke düzeyindeki oranı kullanır; teslimat adresi girilince ödemede doğru oran gelir. Sepetteki tutar o durumda ödemede değişebilir. Türkiye'nin başlangıç tablosunda böyle oran yoktur.
- Ülke düzeyinde oranı olmayan tabloda (yalnız il oranları) bölge yine "tabloda yok" sayılır, hesap durur.
- `VergiSonucu.bolge` bu durumda "magaza" der: bölge mağazanın vergi bölgesidir, adres değil.
- Birden çok ülkeye satan ve adresi olmayan mağazada sepet yine hesaplanamaz; bunu panel ve vitrin söyler.
