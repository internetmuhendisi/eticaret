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

## Sonuç

- Bugünkü durum kod okunarak ve var olan testlerle çıkarıldı (geçici siteyle sunucuda ölçülmedi: bugün iki yayın arasında "yedekten" değişiklik yok, olması için deneme görüntüsüne sahte bir değişiklik koymak gerekirdi): `pnpm geri-don` araya "yedekten" değişiklik girince durur (`geriDonusHedefi`, `yayin.test.ts`); `pnpm yedek-geri-yukle` veriyi getirip etkin yayının görüntüsüyle ileri taşır (`yeniHaliTamamla`); yayın böyle bir değişiklikten önce yedek almıyordu, en yakın yedek gece yedeğiydi.
- Kullanıcı kararı (karar 0244): eski koda dönülmez, ileri düzeltilir. Böyle değişiklik istisnadır, yalnız açık onayla yayınlanır (`pnpm yayinla ... --yedekten-onayli`); onaylı yayın uygulamadan hemen önce yedek alır, onaysız yayın veritabanına dokunmadan durur. Sitenin ilk yayınında istenmez.
- Testler: `bekleyenYedektenler` (ilk yayın, yalnız uygulanmamış ve geri alınamayan, notsuz, başarılı yayınların en büyük toplamı, toplamı olmayan eski satır) ve akışın sırası (yazıyla: onay durum anahtarından ve yedekten, yedek değişikliklerden önce); yedi bozma kırmızı, en büyük toplam ilk testte yakalanmadı, güçlendirildi.
- Bağımsız kontrolün bulgularıyla: başarısız yayının toplamı sayılıyordu (yarıda kalan onaylı yayından sonraki deneme onaysız ve yedeksiz geçerdi), toplamı olmayan eski satır bütün değişiklikleri bekleyen sayıyordu, onay denetimi durum anahtarı ve hata izleme projesi yazıldıktan sonraydı; üçü düzeldi. Tür koşulu etkisiz çıktı (geri dönüş kaydının toplamı yok), kaldırıldı. Yayın kaydı olmadan değişiklik almış sitenin ilk yayın sayılması yalnız disiplindir.
- Olay: inceleme sırasında kontrol ajanı yasak olduğu hâlde `komutlar/*.mts` dosyalarını yükleyip bakım denemesini başlattı ve kesildi; Örnek Mağaza'nın kutusu askıda kaldı (yaklaşık 2 dakika). Kutu askıdan çıkarıldı, sağlık 200, kutu sağlıklı, `pnpm sunucu-denetle --hizli` yeşil; elle bakım işareti yoktu.
- Belge: `.claude/rules/veritabani.md` "Geri dönüş", kart 0403'ün "Bozulursa" maddesi, kural tablosunun "Yayın komutu" satırı.
- Ölçülmeyen: onaylı yayının sunucuda yedek alıp uygulaması (bekleyen "yedekten" değişiklik yok). Sahip panelinin yayını bu kuralı uygulamaz (karar 0244).

## Durum

yapılacak
