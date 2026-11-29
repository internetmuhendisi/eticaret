# "Yeni site kur" komutunun planı (kart 0350)

Kartın kararları: karar 0212 (sorular, demo, kategoriler, kaldırma). Tarifin tek tanımı `komutlar/kurulus-tarifi.mts`, metni `planlar/komutlar.md` "Yeni site kurmak".

## Komutlar

- `pnpm yeni-site-kur --sorular`: soruları varsayılan ve önerileriyle yazar, cevap dosyasının boş kalıbını verir. Hiçbir şey yazmaz.
- `pnpm yeni-site-kur <cevap dosyası> --kuru`: sunucuya ve git'e dokunmadan cevapları denetler, site klasörünü `sunucu/olusan/yeni-site/<kod>-kuru/` altına kurup doğrular, adımları ve onayları yazar.
- `pnpm yeni-site-kur <cevap dosyası> [--onay=<adım>]...`: cevapları denetler, özeti yazar, tarifin adımlarını sırayla yürütür. Geri alınamaz ya da başka siteleri etkileyen adımın önünde durur; o adımın onayıyla yeniden çalıştırılınca sürer. Onay çalıştırma başınadır, kaydedilmez.
- `pnpm yeni-site-kur <cevap dosyası> --davet-yenile`: mağaza sahibinin davetini yeniler (3 gün geçerli; karar 0212). Aynı iş `pnpm sunucu-sahip-daveti` ile de yapılır.
- `pnpm site-kaldir <kod adı> [--onayli]`: hiç teslim edilmemiş siteyi kaldırır. Onaysız yalnız kaldırılacakları yazar.

Cevap dosyası ve durum dosyası `sunucu/olusan/yeni-site/` altındadır (kayda girmez). Durum dosyası cevapların özetini (SHA-256) ve yapılan adımları taşır; özet tutmazsa komut durur.

## Cevaplar

| Alan | Ne | Kural |
|---|---|---|
| `gorunenAd` | Mağazanın adı | zorunlu |
| `kodAdi` | Kod adı | verilmezse addan önerilir (`adresAdiUret`); tarifin kod adı denetimi |
| `tur` | `gercek` ya da `demo` | zorunlu |
| `asilAdres` | Alt adres ya da kendi alan adı | karar 0202 |
| `magazaSahibi` | Mağaza sahibinin adı ve e-postası (`{ ad, eposta }`) | gerçek mağazada zorunlu, demo sitede verilmez; yönetici e-postasından farklı; kayda girmez, panele davet hazırlanır (karar 0212) |
| `demo` | Başlanacak demo ve örnek ürünler (`{ kod, ornekUrunler }`) | paket olmalı. Gerçek mağazada `ornekUrunler` zorunlu, Demolar ekranı açık ve paket sunuluyor olmalı, paket sitenin kurallarıyla okunur (vergi, tema); başlangıç teması verilmezse demonun önerdiği tema uygulanır. Demo sitede `baslangicDemosu` olur, `ornekUrunler` verilmez (karar 0212) |
| `kategoriler` | Mağazanın kategorileri | gerçek mağazada demoyla birlikte de (aynı adlı demo kategorisi bağlanır); demolu demo sitede verilmez; adres adı addan üretilir |
| `vergi` | Vergi sınıfları (`baslangic/vergi.json`) | site doğrulaması |
| `eklentiler` | Açılacak eklentiler | kodu çekirdekte olmalı (`eklentiKodlari`), tarifi `eklentiler/` altında; yoksa durur, `/eklenti-ekle` önerilir |
| `temalar`, `baslangicTemasi`, `temaDegistirilebilir` | Temalar | site doğrulaması |
| `ayarlar` | Altyapı sahibinin öteki ayarları | varsayılanıyla aynı değer yazılmaz |
| `magazaAyarlari` | Mağaza sahibinin ayarlarının başlangıç değerleri | kişisel veri taşıyabilen (`kayittaGizli` ve banka hesapları) ayar verilmez (karar 0212) |
| `logo` | Logo dosyası | isteğe bağlı |
| `yoneticiEpostasi` | Altyapı sahibinin yönetici hesabı | zorunlu, kayda girmez; davetin göndereni ve demo içe aktarmanın isteyeni |

## Adımlar

Tarifteki adımlar, dört ekle: `kapasite` (kod adından sonra), `ilk-yonetici` (yayından sonra), `demo-ice-aktarma` ve `sahip-daveti` (ilk yöneticiden sonra, karar 0212). Komut adımları tariften okur; her adımın yürütücüsü vardır (birim testi).

| Adım | Yürütücü | Durur mu |
|---|---|---|
| kod-adi | `kodAdiKullanimHatalari` | |
| kapasite | sunucuda bellek ve disk; yeni sitenin iki kutusunun sınırının yarısı kullanılabilir bellekte, disk %80'in altında ve en az 5 GB boş | |
| numara | çalışma kopyasında `sunucu/site-kullanicilari.json` | |
| site-klasoru | çalışma kopyasında kimlik, ayarlar, başlangıç dosyaları, logo, `KURALLAR.md` iskeleti | |
| dogrulama | `siteKlasorunuDogrula`, siteye değen testler | |
| kayit-ve-hat | kayıt, ana dala ileri sarma, gönderme, hattın sonucu | gönderme: onay |
| alan-adi | `pnpm alan-adi`, `--onayli` | onay (asıl adres yoksa adım yok) |
| yayin | `pnpm yayinla siteler/<kod> deneme` | onay (ilk yayında veritabanı kutusu yeniden kurulur, bütün siteler) |
| ilk-yonetici | `pnpm sunucu-yonetici-ac --sifre-dosyasi` (şifre `~/.altyapi/ilk-yonetici/`, 0600) | |
| demo-ice-aktarma | yalnız gerçek mağazada demo seçilince: sunucudaki yönetici aracının `demo-iste` işlemi (yayının site klasörü ve paketleri bağlanır), işi arka plan kutusu yapar; komut `demo-durum` ile 10 dakikaya kadar bekler, sürüyorsa durur, kimlik durum dosyasında (yeniden istenmez); başarısızsa yeniden çalıştırılınca yeniden istenir | |
| sahip-daveti | yalnız gerçek mağazada: aracın `sahip-davet` işlemi; bağlantı `~/.altyapi/davet/` (0600), altyapı sahibi iletir | |
| yedek | `pnpm yedek-kur`; ayar dosyası kaydedilir | onay (silme kilidi) |
| hata-izleme | `pnpm hata-izleme-denemesi` | onay (veritabanı kutusu durur, bütün siteler) |
| denetim | `pnpm sunucu-denetle`, `pnpm panel-denemesi siteler/<kod>` | |
| yedek-prova | `pnpm yedek-prova siteler/<kod> deneme --yeni` | |
| ana-dal | kalan kayıt (yedek ayarı), tarihçe girişi, gönderme | gönderme: onay |

Veri ayrımı denemesi (`pnpm sunucu-veritabani-denemesi`) ortamın denemesidir, site başına değil; veritabanı kutusunu yeniden kurar ve siteleri keser (kart 0355). Komut onu çağırmaz, tarifin denetim adımından çıkar. Veri ayrımını yayındaki her site için sunucu denetimi ölçer (üst bilgi, kutu ayarı).

Hat beklenirken komut durur ("hat sürüyor"), sonra aynı cevaplarla yeniden çalıştırılır.

## Kaldırma

Yalnız bu komutla kurulmuş (durum dosyası olan) ve teslim edilmemiş site (kimlikte teslim adımlarından hiçbiri "tamam" değil); projenin kendi siteleri kaldırılamaz. Sırayla: ön kapıdan çıkar, kutular ve görüntüleri, veritabanı ve kullanıcısı (veritabanı kutusu site ağından çıkarılır, yeniden kurulmaz), ağ, yayın, dosya ve gizli bilgi klasörleri, sunucudaki yedek bilgisi, `sunucu/yedek/ayar.json` satırı, site klasörü (kayıtla), asıl adres varsa alan adı kaydı (`pnpm alan-adi --onayli --sil`, onay). Numara satırı kalır (karar 0212). Yayın denemesinin temizliği aynı sunucu betiğini kullanır.

## Sıra (sunucu)

Yayın kimlikteki sürümün kayıttaki çekirdekle aynı olmasını ve sunucuda aynı numaranın başka çekirdeği göstermemesini ister (karar 0205). Bugün sunucudaki 0.81.0 ana daldakinden farklıdır: komutun sunucuda baştan sona denenmesi Örnek Mağaza 0.82.0'a geçtikten sonra yapılır (kart 0351).

## Yapılacaklar

- [x] Tarif: `kapasite`, `ilk-yonetici` adımları; denetimden veri ayrımı denemesi çıkar; tablo (`planlar/komutlar.md`).
- [x] `komutlar/yeni-site.mts`: cevap şeması, denetimi, soruların listesi, özet, site dosyaları, durum, sıradaki adım, kapasite kuralı (saf işlevler).
- [x] `komutlar/yeni-site-kur.mts`: yürütücüler.
- [x] `panel-denemesi` site klasörünü alır.
- [x] Siteyi sunucudan silen ortak betik; yayın denemesi ve `site-kaldir` kullanır.
- [x] `komutlar/site-kaldir.mts`.
- [x] Birim testleri ve bozmalar.
- [x] Belgeler: tarif tablosu, kontroller tablosu, karar 0212.
- [x] Bağımsız kontrol (bulguları karar 0212'nin 6–8. maddelerinde: kaldığı yerden sürme, önce doğrulama, ilk yayının onayı, şifre dosyası, kaldırmanın yalnız komutla kurulan sitede olması).
- [x] Karar 0212'nin değişikliği (2026-11-29, kullanıcı kararı): mağaza sahibinin adı ve e-postası sorulur, davet hazırlanır (bağlantı dosyada, 3 gün, komutla yenilenir); gerçek mağazada demo Demolar ekranının içe aktarmasıyla, örnekler işaretli. Davetin satırına `ad` alanı (değişiklik 0075), sunucudaki araca `sahip-davet`, `demo-iste`, `demo-durum`.
- [ ] Sunucuda baştan sona deneme (0351'den sonra, onayla): geçici demo site ve demolu gerçek mağaza (davet ve içe aktarma) komutla, deneme adresinde, sunucu denetimi, hata izleme denemesi, ilk yedek; yarıda kesilip sürdürme; kaldırma; kaldırmadan önce ve sonra sunucu denetimi.
