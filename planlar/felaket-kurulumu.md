# Felaket kurulumu komutunun planı (kart 0445)

Tarif: `planlar/felaket-provasi.md`. Bu plan komutun nasıl yazılacağını söyler.

## Komut

- `pnpm felaket-kur --prova` ya da `--gercek`.
  - Seçeneksiz: plan yazılır, hiçbir şey açılmaz.
  - `--kuru`: hedef sunucuya dokunmadan her adımın ve her sitenin planını yazar.
  - `--onayli`: çalıştırır.
- Tarif (adımlar, kipler, kurallar) `komutlar/felaket-kurulumu.mts`'te tek tanımdır. Yürütücü `komutlar/felaket-kur.mts`'tir.
- Durum dosyası `sunucu/olusan/felaket-<kip>.json`'dur. Biten adım süresiyle yazılır. Yarıda kalan komut kaldığı adımdan sürer; biten adım yeniden yapılmaz.

## Hedef sunucu

- Sunucu tanımı kipe göre:
  - Prova: `altyapi-felaket-prova-1`, cx33, Nürnberg, silme koruması kapalı.
  - Gerçek: `altyapi-2`, cx33. Yer duruma göre (kullanıcı kararı, 2026-12-08): Falkenstein ayaktaysa Falkenstein, değilse Nürnberg. Depo aynı veri merkezindeyken denetim sarı uyarı verir.
- Kaydı `sunucu/felaket-sunucusu.json`'dur (`kayitDosyasiniSec`). Ana sunucunun kaydına prova sunucusu hiç yazılmaz.
- Komut parçaları komut satırıyla değil, işlevleriyle ve hedefin adresiyle çağırır. Sunucuyu `kayitlariOku()[0]`'dan okuyan parçalara adres değişkeni eklenir; varsayılan bugünkü davranıştır. Kurulum sırasında ana sunucunun denetimi yayını durdurmaz; yeni sunucunun denetimi sonda çalışır.

## Adımlar

Tarifteki sıra bir yerde değişir: adresler yayından önce gelir. Yayının dışarıdan sağlık denetimi ve asıl adres kilidi, adresin yeni sunucuya çözülmesini ister.

1. Sunucu açılır (`sunucuyuAc`), temel kurulum yapılır.
2. Gizli kopya bu bilgisayarda açılır, süzülür ve sunucuya kurulur. Bu adım sahip panelinden ve gizli bilgi üretiminden önce gelir; yoksa yeni anahtar üretilirdi.
   - Provada dış hizmet anahtarları süzgeçte atılır; sunucuya hiç gitmez.
   - `etkin` dosyaları kurulmaz; yayınlar onları yeniden yazar. Yayın kayıtları kurulur.
3. Veritabanı ortamı ve yeniden üretilen gizli bilgiler kurulur. İki aşamalı giriş anahtarı yerinde olduğu için üretim durmaz (kart 0054).
4. Ön kapı ve adresler kurulur.
   - Provada `*.felaket.eticaretmagazasi.com` satırları açılır, arama motorlarına kapalıdır.
   - Gerçekte `alan-adi` adımı onayla çalışır.
5. Hata izleme boş kurulur.
6. Sahip panelinin veritabanı yedekten açılır, sahip paneli yayınlanır.
7. Her site için:
   - en yeni sağlam yedek seçilir: gerçekte asıl depo, olmazsa ikinci kopya; provada yalnız ikinci kopya (aşağıda);
   - veritabanı ve dosyalar geri yüklenir;
   - yedeğin anının özetiyle karşılaştırılır.
8. Her sitenin çekirdeği gizli kopyadaki yayın kaydının son başarılı çekirdek kaydından üretilir ve yayınlanır (karar 0252'nin yolu, ama deneme sitesine bakmadan: kayıt sitenin kendi kaydıdır).
9. Doğrulama:
   - sağlık, vitrin ve panel girişi, iki aşamalı giriş;
   - veri özeti;
   - yeni sunucunun denetimi.
10. Gerçekte bekçiler, gece yedeği (yazan anahtarla) ve prova sunucusunun hedefi yeni sunucuya bağlanır. Provada bu adım yoktur.

## Provanın korumaları (her biri koddadır ve ölçülür)

| Etki | Koruma | Ölçüm |
|---|---|---|
| E-posta, ödeme, Trendyol | Anahtarlar gizli kopyanın süzgecinde atılır, sunucuya gitmez | Süzgecin testi; sunucuda dosyaların yokluğu; duvar sayacında bu adreslere bağlantı yok |
| Asıl depo ve ikinci kopya | Hetzner deposunun okuyan anahtarı yoktur: provada asıl deponun anahtarı hiç kurulmaz, yedekler R2'den prova sunucusunun okuyan anahtarıyla (`PROVA_DEPO_*`) okunur. Gece zamanlayıcısı kurulmaz, geri yükleme önceki hâlin yedeğini almaz | Sunucuda asıl deponun ayarı yok; R2'ye yazma denemesi reddedilir; zamanlayıcı yok |
| Ana sunucu ve alan adı | Ana sunucunun ssh anahtarı ve Cloudflare anahtarı hiçbir adımda gönderilmez | Gönderilen dosyaların listesi testte; sunucuda arama |
| Arama motorları | Felaket adresinin ön kapı satırı her zaman `noindex` ve kapalı robots.txt | Her sitenin adresinde ölçülür |
| Canlı | Komut ana sunucuya bağlanmaz | Bekçinin raporu prova boyunca yeşil |

## Yeni parçalar ve değişen parçalar

- Geri yükleme `--ikinci` ile ikinci kopyadan okur, yayında olmayan siteye `--son-yedeksiz` ile yazar.
- Sahip panelinin veritabanını açan geri yükleme adımı eklenir (bugün site klasörü ister).
- Ön kapı felaket alanının satırını tanır (`on-kapi.mts`, `siteSatiri`).
- Yedek ayarının yer kuralı (karar 0260): depo canlıyla aynı veri merkezindeyse felaket kaydı varken hata değil uyarıdır.

## Sıra

- 0445 komutu, testleri ve kuru çalıştırmayı yazar.
- Gerçek çalışma kart 0446'dadır.
