# 0247 · Kayıtsız dosyalar diskte kalır; altyapı sahibinin bildikleri gece raporundan ayrılır

## Tarih

2026-12-04

## Karar

Örnek Mağaza'nın dosya klasöründe kaydı olmayan 420 dosya var. Gece dosya temizliği 30 Kasım'dan beri her gece aynı uyarıyı yazıyor (kart 0416). Ölçüm: dosyalar iki demo sıfırlamasından kaldı. `pnpm site-sifirla` yalnız veritabanını boşaltır, dosya klasörüne dokunmaz. 70 dosya 8 Kasım kataloğundan, 350 dosya 11 Kasım kataloğundan; hepsinin depoda kopyası var. Toprak Atölye'de kayıtsız dosya yok.

Kullanıcı kararı:

- **Dosyalar diskte kalır.** Silinmez; sıfırlama da dosyalara dokunmaz.
- **Gece raporu bu dosyaları "bilinen" diye ayırır.** Yalnız yeni bir kayıtsız dosya çıkarsa uyarır.

Teknik yol:

- **Liste sitenin veritabanında.** Bilinen dosyalar `bilinen_kayitsiz_dosyalar` tablosundadır (ad, neden, işaretlenme anı; değişiklik `0088`).
- **Liste yalnız sunucudaki yönetici aracıyla yazılır.** `pnpm kayitsiz-dosyalar <site>` yeni ve bilinen kayıtsız dosyaların sayısını yazar, hiçbir şey değiştirmez. `pnpm kayitsiz-dosyalar <site> --bilinen=<görülen sayı> --neden="..."` o anki yeni kayıtsız dosyaların hepsini nedeniyle işaretler.
- **Sayı tutmazsa hiçbir şey yazılmaz.** İşaretlemede altyapı sahibinin gördüğü sayı tutmalıdır; arada yeni dosya geldiyse işaretleme durur. Böylece görülmemiş bir dosya bu yolla sessizce gizlenmez.
- **Gece raporu yalnız yeniyi bildirir.** Temizlik bilinen dosyaları sayar ve günlüğe yazar. Hata izleme aracına yalnız listede olmayan yeni kayıtsız dosya ile kaydı olup diskte olmayan dosya için uyarı gider.
- **Kutu klasörü yalnız okur.** Yönetici aracının kutusu bu iki işte sitenin dosya klasörünü salt okunur bağlar.

## Neden

Liste sunucudaki gerçek durumu anlatır: dosyalar orada, sebebi orada ölçüldü. Veritabanında durunca sitenin yedeği ve geri yüklemesiyle birlikte gider. İşaretleme, bakılmış bir durumu kaydeden açık bir işlemdir.

Sıfırlama dosyalara dokunmadığı için her demo sıfırlaması yeni kayıtsız dosya bırakır ve gece raporu uyarır. Bu istenen davranıştır: altyapı sahibi bakar, sonra `--bilinen` ile işaretler.

## Düşünülen diğer yollar

- **420 dosyayı silmek:** Geri alınamaz. Kullanıcı istemedi.
- **Sıfırlamada dosya klasörünü de temizlemek:** Geri alınamaz, yedekten geri dönüşü zorlaştırır. Kullanıcı istemedi.
- **Listeyi site klasörüne yazmak:** 420 dosya adı depoya girerdi, her değişiklik bir yayın isterdi. Liste sunucunun durumu, depo bunu bilmez.
- **Listeyi tek tek dosya adıyla vermek:** Altyapı sahibi 420 adı denetleyemez. Sayıyla onay daha güvenli.
- **Gece raporunu "değişmedikçe sustur":** Aynı sayıda ama farklı dosyalar yanlışlıkla susardı; neden kaydı da olmazdı.

## Sonuçları

- Bilinen dosyalar diskte yer kaplar. Örnek Mağaza'da 420 küçük görsel, birkaç MB.
- Dosyalar her gece dosya yedeğine kopyalanmaya ve kopyaları yenilenmeye devam eder (karar 0207).
- Her demo sıfırlamasından sonra bir kez bakıp işaretlemek gerekir.
- İşaretleme eski çekirdekte çalışmaz: site 0.94.0'a geçince yapılabilir.
- Bilinen dosya sonradan diskten kalkarsa satırı iz olarak kalır, sayılmaz.
