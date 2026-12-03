# 0414 · "Yedekten" notlu değişiklikten sonra eski koda dönüş

## Amaç

Bir yayın "yedekten" notlu bir veritabanı değişikliği getirdiyse ve yeni sürüm bozuksa, siteyi eski koda ve o değişiklikten önceki veriye döndürmenin bir yolu yok. `pnpm geri-don` durur, hiçbir şeye dokunmaz. `pnpm yedek-geri-yukle` veriyi yedekten getirir ama ardından eksik değişiklikleri etkin yayının görüntüsüyle yeniden uygular (`yeniHaliTamamla`, `komutlar/yedek.mts`): site yine bugünkü kodla açılır. Sonrasında `pnpm geri-don` da çalışmaz, çünkü yayın kaydındaki notlar değişmemiştir.

Bulunduğu yer: kart 0046'nın bağımsız kontrolü (2026-12-04). Güncelleme komutu bozulan siteyi kendiliğinden eski sürüme döndürecek (kart 0403); bugün "yedekten" notlu tek değişiklik `0004_iki-asamali-giris` (0.7.0), ama yeni bir tane geldiğinde bu yol gerekir.

## Olmazsa olmazlar

- Önce ölçülür: "yedekten" notlu bir değişiklikten sonra bugünkü komutlarla neye dönülebiliyor (geçici siteyle).
- Yedek ve onun alındığı yayının kodu birlikte geri gelir; ya da bu yolun olmadığı ve neden gerekmediği kullanıcı kararıyla yazılır.
- Geri dönüşten sonra yayın kaydı ve `pnpm geri-don`'un hedefi gerçek duruma uyar.

## Sınırlar

- Geri alınabilir değişikliklerin yolu (`pnpm geri-don`) değişmez.
- Elle tablo silme yolu açılmaz (`.claude/rules/veritabani.md`, "Geri dönüş").

## Bitti sayılır

- Geçici sitede "yedekten" notlu değişiklikten sonra eski koda ve eski veriye dönüldü, site sağlıklı (ya da karar kaydında bu yolun olmadığı yazılı).
- Kural `.claude/rules/veritabani.md`'nin "Geri dönüş" bölümünde güncellendi.

## Durum

yapılacak
