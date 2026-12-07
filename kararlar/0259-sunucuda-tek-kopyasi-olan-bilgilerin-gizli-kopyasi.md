# 0259 · Sunucuda tek kopyası olan bilgilerin gizli kopyası

## Tarih

2026-12-08

## Karar

- **Liste.** Ana sunucuda duran her bilginin felakette nereden geldiği tek listededir (`komutlar/sunucudaki-bilgiler.mts`): depodan kurulur, gece yedeğinden gelir, gizli kopyadan gelir, bilgisayardan kurulur, yeniden üretilir ya da kaybolur; kaybolursa sonucu da yazılıdır. Komutların ve betiklerin sunucuya yazdığı her `/srv/altyapi` kökü, kuruluş tarifinin her kaydı ve her gizli bilgi dosyası listede bir satıra düşmelidir (`komutlar/testler/sunucudaki-bilgiler.test.ts`).
- **Gizli kopya.** Yeniden üretilemeyen bilgiler her gece ortam başına tek pakette toplanır:
  - sitelerin ve sahip panelinin iki aşamalı giriş anahtarı;
  - sahip panelinin ana anahtarı;
  - dışarıdan gelen bütün anahtarlar (ödeme, e-posta, Trendyol, denetim);
  - sitelerin ve sahip panelinin yayın kayıtları (`kayit.jsonl`, `etkin`);
  - site güncellemelerinin kaydı.

  Paket gizli kopyanın kendi age anahtarıyla şifrelenir. Gece yedeğinin yoluyla asıl depoya silme kilidiyle gider (`<ortam>/altyapi--gizli-kopya/<zaman>.tar.age`), oradan ikinci kopyaya (R2) kopyalanır. Saklama ve temizlik sitelerin veritabanı yedeğininkidir. Elle: `gece.sh --gizli <ortam>`. `pnpm yedek-kur` listeyi ve anahtarı kurar, ilk kopyayı alır.
- **Açma anahtarı.** Yalnız altyapı sahibinin bilgisayarında (`~/.altyapi/yedek-anahtarlari/gizli-kopya.txt`, 0600) ve şifre yöneticisinde durur. Sunucuda, prova sunucusunda ve depoda yoktur. Hiçbir sitenin anahtarı olamaz (ayar kuralı).
- **Yayın kayıtları.** Sunucu dışına gizli kopyanın içinde gider; depoda yazılmaz.
- **Denetim.** `pnpm sunucu-denetle` her ortamın son gizli kopyasının ve onun ikinci kopyasının başarılı ve 26 saatten yeni olduğunu, sunucudaki ve bilgisayardaki anahtarın ayarla aynı olduğunu ölçer (`gizliKopyaKayitHatalari`, `gizliKopyaAnahtarHatalari`).
- Bu karar karar 0031'in "gizli bilgiler gece yedeğine girmez, sunucu kaybolursa yeniden üretilir" maddesinin yerine geçer. 0031'in geri kalanı (yer, izinler, kutuya bağlanma, üretme) sürer.

## Neden

- İki aşamalı giriş anahtarı yeniden üretilirse kurulu yöneticilerin gizlisi açılmaz (kart 0054). Ana anahtar değişirse her site yeniden yayınlanana kadar yoklanamaz. Dışarıdan gelen anahtarı sunucu üretemez. Yayın kaydı olmadan hangi sitenin hangi çekirdek kaydıyla çalıştığı bilinmez (karar 0205, 0252). Bunlar felakette yalnız sunucu dışındaki bir kopyadan gelebilir.
- Kullanıcı kararı (2026-12-08): kopya şifreli olarak yedek depolarına gider, açma anahtarı bilgisayarda ve şifre yöneticisinde durur.
- Gece yedeğinin yolu (şifreleme, silme kilidi, boyut ölçümü, ikinci kopya, kayıt, temizlik) zaten denenmiş ve izleniyor. Ayrı bir yol, saklanacak ve prova edilecek bir şey daha getirirdi.
- Ayrı anahtar: sitenin açma anahtarını alan kişi (örneğin siteyi devralan mağaza, karar 0014) altyapının ve öteki sitelerin gizli bilgilerini açamamalı.

## Düşünülen diğer yollar

- **Yalnız bu bilgisayara her gece çekmek.** Seçilmedi. Bilgisayar kapalıyken kopya güncellenmez, bilgisayar da kaybolursa gider.
- **Değerleri şifre yöneticisine elle koymak.** Seçilmedi. Güncelliği ölçülemez (yalnız disiplin). Yayın kayıtları her yayında değişir.
- **Sitenin kendi yedek anahtarıyla şifrelemek.** Seçilmedi: altyapının anahtarları sitenin anahtarıyla açılırdı.
- **Yayın kayıtlarını depoya yazmak.** Seçilmedi. Her yayında depoya kayıt girer, parmak izi zaten kayıtta durur, kayıt yine gizli kopyaya girerdi.
- **Bütün gizli bilgi klasörünü kopyalamak.** Seçilmedi. Yeniden üretilen değerler (veritabanı şifresi, hata izlemenin anahtarları) felakette zaten yenilenir. Kopyaya girmeleri riski artırır, getirisi yoktur. Liste bunu bozuk örnekle reddeder.

## Sonuçları

- Açma anahtarı tek dosyadır. Bilgisayar ve şifre yöneticisindeki kopya birlikte kaybolursa paket açılmaz. Bu durumda karar 0031'in eski yoluna dönülür: değerler yeniden üretilir, dışarıdan gelenler hizmetlerin panelinden alınır, kurulu yöneticiler kart 0054'teki sıfırlamayla girer.
- Paket gizli değerleri bir kopya daha taşır. Şifrelidir ve silme kilidi altındadır, kilit süresi (30 gün) dolmadan silinemez. Bir anahtar yenilenince eski değeri 30 güne kadar eski paketlerde kalır.
- Paketin en çok 24 saat eski olması gerekir. Gece ile felaket arasında yapılan bir yayının kaydı kaybolur. Felakette yayın kaydının son satırı bir önceki gecenin hâlidir (kurma komutu, kart 0445, bunu söyler).
- Bilgisayarda `.env`'de duran dışarıdan gelen anahtarlar da pakete girer. İki kopyanın ayrışması ölçülmez.
- Kopyanın açıldığı ve içinin geri yüklenebildiği yalnız felaket provasında (kart 0446) ölçülür. Gece işi yalnız paketin yüklendiğini ve boyutunu ölçer.
