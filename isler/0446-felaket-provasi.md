# 0446 · Felaket provası

## Amaç

Ana sunucunun tamamen kaybolduğu varsayılır. Yeni, geçici bir sunucuda yalnız yedeklerden, depodan ve sunucu dışındaki kopyalardan bütün siteler ayağa kalkar: satıştaki mağaza (Toprak Atölye), demo siteler ve sahip paneli. Süre ölçülür, sonra geçici sunucu kaldırılır. Canlıdaki sitelere ve alan adlarına dokunulmaz, ölçüm geçici adreslerle yapılır.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Bölümün son işi; önce 0444, 0054, 0445 ve 0447 bitmiş olmalı. Kararlar karar 0253'tedir: kesinti hedefi 4 saat, veri kaybı en çok 1 saat (satıştaki mağaza), geçici sunucu cx33 Nürnberg, geçici adresler joker kayıtla, üç ayda bir.

## Olmazsa olmazlar

- **Açılış.** Geçici sunucu Almanya'da açılır (karar 0009). Boyu ana sunucuyla aynı (cx33, Nürnberg; karar 0253). Hetzner'in çekirdek sınırı açmadan önce ölçülür. Açılış ücretlidir, kullanıcının onayıyla.
- **Kurulum.** `0445`'in komutu prova kipinde çalışır; bütün siteler yedeklerden kurulur.
- **Ölçülenler, site site:**
  - toplam süre ve adım adım süre;
  - veri kaybı penceresi (yedeğin anı ile provanın anı arası);
  - verinin yedeğin özetiyle aynılığı ve dosyaların depodaki kopyalarıyla aynılığı;
  - geçici adreste sağlık ucu, vitrin ve panel girişi;
  - yönetici iki aşamalı girişi kurulu hesapla (kart 0054'ün sonucu).
- **Dış etkilerin kapalılığı ölçülür.** Prova boyunca:
  - geçici sunucudan posta, ödeme kuruluşu ve Trendyol adreslerine hiç bağlantı gitmedi;
  - canlı sunucuya ve depoya yazılmadı;
  - canlı sitelerin bekçi raporları kesintisiz yeşil kaldı;
  - alan adında yalnız provanın joker kaydı eklenip silindi, canlı sitelerin kayıtları değişmedi (önce ve sonra okunur).
- **Kaldırma.** Prova bitince geçici sunucu diskleri, IP'leri ve duvarıyla kaldırılır, kaldırıldığı Hetzner'den ölçülür. Satıştaki mağazanın kişisel verisi geçici sunucuda kalmaz.
- **Geçici adresler (karar 0253).** Altyapının alan adına `*.felaket.eticaretmagazasi.com` joker kaydı kendi açıklamasıyla, onayla eklenir; sertifika gerçek alınır. Prova bitince kayıt silinir. Alan adının bütün kayıtları önce ve sonra okunur: yalnız bu kayıt eklenip silinmiş olmalı. Kalan joker kaydı sunucu denetimi kırmızı görür.
- **Bekçi.** "Felaket provası" kontrolü: son başarılı felaket provası 100 günden eskiyse "sorun". Provanın sonucu sahip panelinde durur. Prova kendiliğinden başlamaz.
- **Sonuç.** Tarife ve kontrol tablosuna yazılır. Tarifte eksik ya da yanlış çıkan adım düzeltilir ya da kart olur. Süre 4 saatlik hedefle karşılaştırılır, hedef ölçüme göre ayarlanırsa karar kaydı yazılır.

## Sınırlar

- Canlı sunucuya, sitelere, alan adlarına, ödeme kuruluşuna ve müşterilere dokunulmaz.
- Bu bilgisayarda ve sunucuda aynı anda tek ağır iş çalışır; prova ana sunucunun yoğun saatine konmaz.

## Bitti sayılır

- [x] Bütün siteler geçici sunucuda ayağa kalktı; süreler ve veri kaybı penceresi karta yazıldı.
- [x] Dış etkilerin kapalılığı ve canlının değişmediği ölçüldü.
- [x] Geçici sunucu kaldırıldı, kaldırıldığı ölçüldü.
- [ ] Bekçinin felaket provası kontrolü ve kalan joker kaydın denetimi bozuk örnekleriyle testte.
- [ ] Tarif ve kontrol tablosu güncellendi.

## Ölçümler (2026-12-07/08, ilk prova)

Komut `pnpm felaket-kur --prova --onayli` (kart 0445). Sunucu `altyapi-felaket-prova-1`, cx33, nbg1, 46.225.160.109. Silme koruması kapalı, provanın kendi duvarı.

**Süre.** Başlangıç 23.33.23 UTC, doğrulama bitti 23.59.02 UTC: duvar saatiyle 25,6 dakika. İçinde aşağıdaki altı düzeltme var. Adımların kendi süresi:

| Adım | Süre |
|---|---|
| sunucu | 90 sn |
| gizli kopya | 3 sn |
| veritabanı | 24 sn |
| adresler | 10 sn |
| hata izleme | 34 sn |
| sahip paneli | 89 sn |
| siteler (Örnek Mağaza 75, Toprak Atölye 57) | 132 sn |
| çekirdekler (Örnek Mağaza 100, Toprak Atölye 99) | 199 sn |
| doğrulama | 93 sn |
| **Toplam** | **yaklaşık 11 dakika** |

4 saatlik hedefin (karar 0253) çok altında. Gerçek felakette ekler:
- alan adının yeni sunucuya dönmesi;
- asıl depodan okuma;
- bağlama adımı (elle).

**Veri kaybı penceresi.** Yedeğin anı ile sitenin açıldığı an arası:

| Site | Yedek (UTC) | Açıldı (UTC) | Pencere |
|---|---|---|---|
| Toprak Atölye | 12-07 00.00.24 | 23.51 | 23 sa 50 dk |
| Örnek Mağaza | 12-07 00.00.08 | 23.50 | 23 sa 50 dk |
| Sahip paneli | 12-07 00.00.01 | 23.48 | 23 sa 48 dk |

Gece yedeği beklenen sonuçtur. Satıştaki mağaza için 1 saatlik hedef saatlik yedekle gelir (kart 0447). Prova 0447'siz yapıldı (kullanıcı kararı).

**Veri.** Her site yedeğin anının özetiyle tuttu (karar 0240). Dosyalar depodaki kopyalarıyla tuttu.

| Site | Tablo | Satır | Dosya |
|---|---|---|---|
| Örnek Mağaza | 106 | 16.143 | 505 (hepsi depodan indirildi) |
| Toprak Atölye | 85 | 5.174 | 330 (hepsi depodan indirildi) |
| Sahip paneli | 12 | 20.132 | – |

Yedekten sonraki üç sahip paneli değişikliği yayında uygulandı.

**Adresler.** `*.felaket.eticaretmagazasi.com` geçici adreslerinde:
- üç sağlık ucu "ayakta" ve sürümleri canlıdakiyle aynı (0.96.0, 0.85.0, 0.100.0);
- vitrin ve panel girişi 200;
- `X-Robots-Tag: noindex`;
- sertifika Let's Encrypt'ten gerçek alındı.

**İki aşamalı giriş (kart 0054).** Sağlık ucundaki `ikiAsamaAnahtari` alanı 0054 ile geldi; canlıdaki çekirdekler henüz söylemiyor. Yerine anahtar dosyalarının SHA-256 özetleri iki sunucuda karşılaştırıldı; değer sunucudan çıkmadı. Dört anahtar aynı: üç sitenin iki aşama anahtarı ve sahip panelinin ana anahtarı. Kurulu girişler yedekle aynı geldi. Gerçek hesapla giriş denenmedi.

**Gizli kopya.** `deneme/20261207T222945Z`: 8 dosya kuruldu, 7 dosya süzgeçte atıldı (dış hizmet anahtarları ve `etkin`).

**Dış etkiler.** Sunucudan ve kutulardan açılan her yeni bağlantı günlüğe yazıldı (iptables LOG; IPv4 baştan, IPv6 doğrulamadan sonra). Hedefler:
- iç ağ;
- Hetzner'in ad sunucusu ve bilgi adresi;
- Let's Encrypt (172.65.32.248);
- R2 (141.101.90.96–99 ve tek bağlantıyla 172.64.190.1). Bunların hepsi yedeği okuyan rclone kutusundan (172.17.0.2) ve geri yükleme anlarında.

Resend (posta), iyzico (ödeme) ve Trendyol adreslerine bağlantı yok. Eksik: IPv6 kuralı doğrulamadan sonra eklendi, önceki IPv6 bağlantıları ölçülmedi.

**Canlı.**
- Ana sunucuya yalnız okuma için bağlanıldı: anahtar özetleri ve bekçi raporları.
- Canlı bekçi prova boyunca her saat aynı sayıda rapor yazdı: 254 "tamam", 36 "ölçülemedi". "Ölçülemedi" Toprak Atölye'nin eski çekirdeğinin bilinen eksiği, provadan önce de aynıydı. Uyarı açılmadı.
- Canlı üç sağlık ucu provadan sonra aynı.

**Alan adı.** Kullanıcının şartlarıyla yapıldı:
- Eklemeden önce 14 kayıt okundu. `felaket` alt dalında kayıt yoktu. Var olan tek joker `*.deneme`.
- Yalnız `*.felaket` A ve AAAA kayıtları eklendi.
- Prova bitince ikisi silindi. Cloudflare'den ölçüldü: alt dalda kayıt kalmadı, 14 kayıt öncekiyle aynı.

**Kaldırma.** Sunucu ve duvar silindi. Hetzner'den ölçüldü: sunucu 0, duvar 0, IP 0, projede ek disk 0. Toprak Atölye'nin kişisel verisi diskle gitti. Bu bilgisayardaki felaket kaydı ve durum dosyası silindi.

**Denetimin kırmızıları.** Doğrulamadaki altı kırmızının hepsi provanın bilerek kapattığı şey:
- silme koruması;
- provanın kendi duvarı;
- bekçiler;
- gece yedeği (iki satır);
- Toprak Atölye'nin e-postası.

## Provada bulunan ve düzeltilenler (kart 0445'in dalında)

- Adresler ve hata izleme söz döndürüyordu, akış onları beklemiyordu: yayın kilidi dolu bulundu. Sahte işlere kilit kondu.
- Sahip panelinin canlı karşılaştırması sitenin kullanıcı adıyla bağlanıyordu (`site_altyapi__sahip`).
- Sahip panelinin yayını ve görüntü gönderimi, görüntüyü bu bilgisayardaki çekirdeğin sürümüyle denetliyordu. Bu yüzden eski sürümün yayını (karar 0252) da düşerdi. Artık yayınlanan sürümle denetleniyor; site yayını, sahip paneli ve veritabanı hazırlığı aynı kuralla.
- Sürüm notlarının görüntüdeki denetimi 0.92.0'dan eski görüntüleri reddediyordu (o düzende notlar görüntüde yok). Kural 0.92.0 ve sonrasında uygulanır.
- Yarıda kalan geri yükleme yeniden çalışınca "canlı boş değil" ile duruyordu. Artık yedeği yeniden yüklemiyor, yedeğin özetiyle karşılaştırıyor.
- Provanın kipi açıkken var olan komutlar ana sunucunun kaydını okuyabiliyordu. Kip açıkken varsayılan kayıt felaket sunucusununki oldu.

## Kalan

- Bekçinin "Felaket provası" kontrolü ve kalan joker kaydın denetimi yazılmadı.
- Kaldırma ve dış bağlantı kaydı bu provada tek seferlik betikle yapıldı. Komutun parçası olmalı ki üç ayda bir aynı yoldan yürüsün.
- Tarifin (`planlar/felaket-provasi.md`) güncellenmesi.

## Durum

çalışılıyor
