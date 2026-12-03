# 0244 · "Yedekten" notlu veritabanı değişikliği: eski koda dönülmez, ileri düzeltilir

## Tarih

2026-12-04

## Karar

- Geri alınamayan ("yedekten" notlu) bir veritabanı değişikliği getiren sürüm bozuk çıkarsa site eski koda döndürülmez. Düzeltme yeni bir sürümle gelir (kullanıcı kararı, kart 0414).
- Böyle bir değişiklik istisnadır ve yalnız altyapı sahibinin açık onayıyla yayınlanır: `pnpm yayinla <site klasörü> <ortam> --yedekten-onayli`. Onaysız yayın sunucuya hiçbir şey kurmadan (durum anahtarı, hata izleme projesi, veritabanı, kutular) durur, değişikliklerin adını söyler; yalnız başarısız yayın satırı yazılır.
- Onaylı yayın değişiklikleri uygulamadan hemen önce sitenin yedeğini alır (dosya adı `-yayin-oncesi` ile biter). Yedek alınamazsa yayın durur, veritabanına dokunulmaz.
- Kural sitenin ilk yayınında uygulanmaz: henüz korunacak veri yoktur. Uygulanmış değişiklik sayısı başarılı yayınların kayıttaki en büyük toplamıdır (`bekleyenYedektenler`). Başarısız yayın sayılmaz: toplamını değişiklikleri uygulamadan önce yazar, sayılsaydı yarıda kalan onaylı yayından sonraki deneme onaysız ve yedeksiz geçerdi. Yayın kaydı olmadan değişiklik almış site (yalnız `pnpm sunucu-veritabani`) ilk yayın sayılır: bu yalnız disiplindir.
- Güncelleme komutu (kart 0403) "yedekten" notlu değişiklik getiren sürüme kendiliğinden geçmez.
- Yayından önce alınan yedek felaket içindir (veri bozulursa), eski koda dönüş için değil: `pnpm yedek-geri-yukle` veriyi getirir ama bugünkü kodla ileri taşır (`.claude/rules/veritabani.md`, "Geri dönüş").

## Neden

- Eski koda yedekle dönmek, yayından sonra gelen siparişleri ve kayıtları kaybettirir. Mağazanın verisi kod hatasından daha değerlidir.
- Bugüne kadar böyle tek bir değişiklik oldu (`0004_iki-asamali-giris`, 0.7.0). Değişiklikler "önce ekle, sonra ayrı yayında kaldır" biçiminde yazıldıkça geri alınabilir kalır; yedekten yol nadir kullanılacak bir yol için büyük ve az denenmiş bir akış olurdu.
- Açık onay, geri alınamayan adımın farkında atılmasını sağlar.

## Düşünülen diğer yollar

- **Eski koda yedekle dönüş:** Yayın öncesi yedek ve hedef yayının kodu birlikte geri gelir. Yayından sonraki veri kaybolurdu (ayrıca saklanıp elle taşınması gerekirdi), geri dönüş kaydının ve yayın kaydının değişiklik sayısı mantığı yeniden yazılmalıydı. Kullanıcı seçmedi.
- **Hiçbir şey yapmamak:** Bugünkü kod "yedekten" değişikliği sessizce uygular; bozulursa çıkış yolu da yedek de olmazdı.

## Sonuçları

- Bozuk bir "yedekten" sürümünde site, düzeltme yayınlanana kadar bozuk kalabilir. Bu yüzden böyle değişiklik önce deneme sitesinde (karar 0007) beklenir.
- Onaylı yayın, yedeğin süresi kadar (büyük mağazada dakikalar) uzar; site bu sırada açıktır, yedekle uygulama arasında yazılan birkaç saniyelik veri yedekte yoktur.
- Sahip panelinin yayını bu kuralı uygulamaz: kendi değişikliklerinin notlarını yayın kaydına yazmaz, geri dönüşü yoktur.
