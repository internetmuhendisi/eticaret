# 0263 · Bilerek yapılan denemenin uyarısı güncellemenin deneme kuralında sayılmaz

## Tarih

2026-12-09

## Karar

Kullanıcının tarifi (kart 0467): olayı "bilerek yapılan deneme" olan uyarılar deneme kuralında sayılmaz. Teknik kararlar:

- İşaret olayın kendi alanıdır: `olaylar.bilerek_deneme` (sahip panelinin değişikliği 0012, varsayılanı "hayır"). Kapanış notunun serbest metninde arama yapılmaz. Açık olayda panelden ya da sunucu aracından verilir ve kaldırılır; kapanmış olay değişmez (tetikleyici, karar 0257).
- Kural güncellemenin önkoşulundadır (`denemeUyarilari`, `komutlar/guncelleme.mts`). Deneme sitesinde hedef sürümün penceresindeki kapanmış uyarı, `olay_uyarilari` ile bağlı olduğu olay işaretliyse sayılmaz. Açık uyarı işaretli olayda da sayılır, çünkü site o an sorunludur. İşaretsiz olayın uyarısı ve olaya bağlı olmayan uyarı sayılır. İşaret yalnız o olaya bağlı uyarıları kapsar; aynı pencerede açılan başka uyarıyı kapsamaz.
- Sayılmayan uyarı silinmez: bekçinin kayıtlarında kalır, önkoşulların çıktısında `sayılmadı: … (bilerek yapılan deneme, olay <kimlik>)` satırıyla yazılır.
- Sorgu (`bekciDurumuSorgusu`) alanı satırın JSON'undan okur (`to_jsonb(o) ->> 'bilerek_deneme'`). Alanı taşımayan sahip paneliyle de çalışır ve her uyarıya işaretsiz der. Kural, sahip panelinin yayınından önce ana dala girebilir.
- Bekçinin uyarı açma ve kapama kuralı değişmez. Sitenin kendi açık uyarısı önkoşulda her zaman sayılır.

## Neden

Kural sürümün sorun çıkarıp çıkarmadığını ölçmeli, deneme sitesinde herhangi bir şey olup olmadığını değil. 2026-12-09 gecesi Örnek Mağaza'da bilerek yapılan provaların (kart 0440, 0443) beş uyarısı Toprak Atölye'nin güncellemesini durdurdu.

Serbest metin yazım farkına açıktır ("bilerek deneme", "bilerek yapılan deneme", "prova"). Bir kez yanlış yazılan not uyarıyı ya sayar ya saymaz, kimse fark etmez. Ayrı alan tek anlamlıdır ve sorgulanır.

Açık uyarıyı saymamak, prova sürerken ya da prova gerçek bir arıza bıraktığında bozuk deneme sitesiyle güncellemeye izin verirdi. Güvenli yön sayılmasıdır; uyarı kapanınca işaret etkili olur.

## Düşünülen diğer yollar

- **Kapanış notunda "bilerek deneme" sözcüklerini aramak** (kullanıcının ilk tarifi): ek alan gerekmez, ama yazım farkına açık ve not yalnız kapanınca yazılır. Seçilmedi.
- **Deneme penceresini elle tanımlamak** (provanın başlangıç ve bitiş anı): o aralıktaki bütün uyarılar sayılmazdı. Aynı pencerede çıkan gerçek bir sorun da gizlenirdi. Seçilmedi.
- **İşareti uyarıya koymak**: bekçinin tablosuna dokunmak gerekirdi (kartın sınırı) ve bir olaydaki birden çok uyarı tek tek işaretlenirdi. Olay zaten uyarıları bir arada tutuyor. Seçilmedi.
- **İşaretli olayın açık uyarısını da saymamak**: prova bitmeden güncelleme geçebilirdi. Seçilmedi.

## Sonuçları

- Prova yapan, olayı açıkken işaretlemeyi unutursa uyarı sayılır ve kapanmış olay sonradan işaretlenemez. Güncelleme o sürümün penceresi geçene kadar bekler (güvenli yön). Geriye dönük işaretleme ayrıca konuşulur (kartın sınırı).
- 7–9 Aralık provalarının olayları kapalı ve işaretsiz; onların uyarıları sayılmaya devam eder. Hedef sürüm 0.103.0 için bunlar pencerenin dışındadır.
- Sorgu sahip panelinin iki biçimiyle çalışır. Alan gelince sorgunun alanı doğrudan okuması bir sonraki temizlikte yapılabilir; bugün gerek yok.
