# 0444 · Sunucuda tek kopyası olan bilgiler

## Amaç

Ana sunucu kaybolursa yedekler sitelerin veritabanını ve dosyalarını getirir. Ama sunucuda tek kopyası olan başka bilgiler de var:

- **Gizli bilgiler.** Karar 0031'e göre gece yedeğine girmez, "sunucu kaybolursa yeniden üretilir". Bu her biri için doğru değil. İki aşamalı giriş anahtarı yeniden üretilirse kurulu yöneticiler giremez (kart 0054). Ödeme kuruluşu, e-posta ve Trendyol anahtarları üretilemez, dışarıdan yeniden alınır.
- **Yayın kayıtları** (`/srv/altyapi/yayin/<ortam>/<kod>/kayit.jsonl`). Hangi sitenin hangi çekirdek kaydıyla çalıştığı yalnız burada yazılı. Örneğin parmak izi (karar 0205) ve eski sürümün yayını (karar 0252) bu kayıtlara dayanır.
- **Öteki sunucu kayıtları.** Kuruluş tarifinin (`komutlar/kurulus-tarifi.mts`) listesi: numaralar, ön kapı satırları, yedek ayarları, zamanlayıcılar.

Felaket provası (kart 0446) bunların her birinin felakette nereden geleceğini bilmeden yapılamaz.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Önce 0439 bitmiş olmalı.

## Olmazsa olmazlar

- **Liste.** Sunucuda duran her bilgi için kaynak, felakette nasıl geri geldiği (depodan üretilir, yedekten gelir, dışarıdan yeniden alınır, yeniden üretilir) ve kaybolursa sonucu yazılır. Liste tarifte ya da kuruluş tarifinin yanında tek yerde tutulur. Bir test, sunucuya yazan her kaydın listede olduğunu denetler.
- **Yeniden üretilemeyen gizli bilgiler.** Felakette sunucu dışındaki bir kopyadan gelir. Hangilerinin bu durumda olduğu ve kopyanın yeri (şifreli, sunucu dışında, kim açar) ölçülerek seçilir, kullanıcıya sorulur. Karar 0031'in yerine geçen karar kaydı yazılır.
- **Yayın kayıtları.** Felakette her sitenin çekirdek kaydı bulunabilmeli: kayıtlar sunucu dışına da gider (örneğin gece yedeğiyle) ya da depoda yazılı olur. Seçim kararda.
- **Testler.** Kurallar bozuk örnekleriyle testte. Kopyanın gerçekten güncel kaldığı sunucu denetiminde ölçülür.

## Sınırlar

- İki aşamalı giriş anahtarının kendi sorunu kart 0054'te çözülür, bu kart onu yalnız listeye koyar.
- Felaket provasının kendisi bu kartta değil.

## Bitti sayılır

- [x] Liste yazılı, kapsamı testte.
- [x] Yeniden üretilemeyen her bilginin sunucu dışında güncel kopyası var, sunucu denetiminde ölçülüyor.
- [x] Karar kaydı yazıldı (karar 0031'e "yerine geçti" notu).
- [x] Kontrol tablosu güncellendi.

## Ölçümler

- Sunucuda 2026-12-08'de `/srv/altyapi` ve zamanlayıcılar adlarıyla listelendi (değer okunmadan). Gizli bilgiler `deneme` ortamında; `canli` altında yalnız eski bir Örnek Mağaza klasörü var (iki dosya, yedek ayarı yok). Ölçülen her yol listede bir satıra düşer (testte).
- Kullanıcı kararı (2026-12-08): yeniden üretilemeyen bilgiler şifreli olarak yedek depolarına gider, açma anahtarı bilgisayarda ve şifre yöneticisinde (karar 0259). Yayın kayıtları gizli kopyanın içinde gider (teknik karar: depoya yazılan kayıt her yayında değişirdi).
- Liste `komutlar/sunucudaki-bilgiler.mts`, gece betiğinin adımı `gizli_kopyala`, denetim `gizliKopyaKayitHatalari` ve `gizliKopyaAnahtarHatalari`. Testler: liste 13, gece yedeği 138 (14'ü yeni), ilgili kümeler 1410/1410 yeşil. On bozma ayrı ayrı denendi, her biri kırmızıya düştü (kontrol tablosunda). Üçü `denetim/korumalar.json`'a yazıldı.
- Gizli kopyanın açma anahtarı bu bilgisayarda üretildi (`~/.altyapi/yedek-anahtarlari/gizli-kopya.txt`, 0600); açık anahtarı `sunucu/yedek/ayar.json`'da.
- Sunucuda 2026-12-08: `pnpm yedek-kur` gece betiğini, listeyi (`gizli-kopya.deneme.liste`) ve anahtarı kurdu, ilk gizli kopyayı aldı: `deneme/altyapi--gizli-kopya/20261207T222945Z.tar.age`, 15 dosya, 61 640 bayt; ikinci kopyası R2'de (1 dosya, aynı boyut). Komut 16 saniye sürdü.
- Paket bir kez indirilip bu bilgisayarda açma anahtarıyla, geçici kutuda açıldı; yalnız adlar sayıldı (değer okunmadı): iki sitenin ve sahip panelinin iki aşamalı giriş anahtarı, sahip panelinin ana anahtarı, sahip panelinin ve bir sitenin e-posta anahtarı, sahip panelinin e-posta olay ve denetim anahtarı, iki sitenin ve sahip panelinin yayın kaydı ve `etkin`'i, Örnek Mağaza'nın güncelleme kaydı. Veritabanı adresi ve hata izleme anahtarları pakette yok.
- `ortak.sh` değiştiği için prova sunucusunun betikleri yenilendi (`pnpm prova-sunucusu-kur --betikler`); ardından `pnpm sunucu-denetle --hizli` yeşil.
- Gece işinin ilk gizli kopyası ve paketin geri yüklenmesi felaket provasında (kart 0446) ölçülür.
- Gizli kopyanın açma anahtarı: kopya ayrı yerde (kullanıcı, 2026-12-08).

## Durum

çalışılıyor
