# 0392 · Havale bildirimi sayfasının kodu sınırı aştı

## Amaç

Kart 0387'nin hattında (46686736237, 51be58d7) hız ölçümü kırmızı: havale bildirimi sayfasının tarayıcıya giden sıkıştırılmış kodu 305 KB ile sınırı (305 KB, `cekirdek/testler/hiz/hedefler.ts`) aştı. Öteki ölçüler sınırın altında (ana içerik 2128 ms, kayma 0,033, tepki 56 ms). Kart 0059'un yeşil hattında (46658465033, 601c4989) aynı sayfa 304 KB'tı. Ürün sayfası ve sipariş takibi de 304'ten 305'e çıktı, sınırın altında kaldı. Büyüme kart 0386 ile 0387 arasındaki değişikliklerdedir (0386'nın hattı hız ölçümüne varmadı). Hangi dosyanın vitrine girdiği ölçülmedi.

Bölüm: Trendyol.

## Olmazsa olmazlar

- Büyümenin kaynağı derlemenin kaynak haritasıyla dosya dosya ölçülür (kart 0295 ve 0329'daki gibi), kartın notuna yazılır.
- Vitrine gereksiz giren kod (panel ya da eklenti kodu, kayıt dosyası) vitrinin zincirinden çıkarılır; sınır yükseltilmez.
- Aynı yoldan yeniden girmesini durduran bir kontrol eklenir (`cekirdek/testler/vitrin-kodu.test.ts` ya da benzeri); düzeltme geri alınınca kırmızıya düşer.

## Sınırlar

- Hız hedefleri ve bilinen aşım listesi değiştirilmez.
- Rol erişim testinin süresi (aşağıdaki not) bu kartın düzeltmesine karıştırılmaz; yalnız ölçülür, gerekiyorsa ayrı kart açılır.

## Bitti sayılır

- Hattın koşulunda (yerelde temiz deneme veritabanı) bütün vitrin sayfalarının kodu sınırın altında, hız ölçümü yeşil.
- Kaynağın ölçümü kartın notunda.
- Yeni kontrol bozularak kırmızıya düşüyor; kontrol tablosu güncel.

## Not: rol erişim testinde süre aşımı

Kart 0386'nın hattında (46671212006, 1ca0dc17) birim testlerinde `cekirdek/kapi/testler/rol-uc-erisimi.test.ts` › "müşteri girişindeki her ucun başka müşteri senaryosu var" 5015 ms ile 5 saniyelik sınırı aştı. Aynı hatta `tema-degisikligi.test.ts`'in yarış testi de süre aşımıyla düştü (bilinen aile, kart 0247). Ertesi hatta (0387) ikisi de geçti. Bu test için kart yok; kart 0325 yalnız "her kişi her uçta" adımının süresini düzeltmişti. Trendyol uçlarının eklenmesiyle uzamış olabilir, ölçülmedi. Bu kartta testin yerelde hattın koşulunda süresi ölçülür; sınıra yakınsa ayrı kart açılır.

## Sonuç

### Büyümenin kaynağı

Yöntem (kart 0295'in yolu): çekirdek canlıdaki gibi derlendi, yalnız ölçüm için kaynak haritası açıldı (kayda girmedi). Sayfanın parçaları istemci listesinden (`entryJSFiles`) ve kök parçalardan okundu, her parçanın sıkıştırılmış baytları kaynak haritasıyla özgün dosyalara dağıtıldı (hız ölçümünden yaklaşık 6 KB az sayar). Karşılaştırma 601c4989 (0059, son yeşil hat) ile d162b170 (0390).

| Sayfa (KB) | 601c4989 | d162b170 | 0392 sonu |
|---|---|---|---|
| Havale bildirimi | 298,6 (21 parça) | 298,9 (22) | 282,3 (20) |
| Sipariş takibi | 297,8 | 298,2 | 281,3 |
| Ana sayfa | 288,3 | – | 288,8 |
| Kayıt sayfaları (`[...adres]`) | 287,6 | – | 237,6 |
| Sepet | 291,6 | – | 242,2 |

- Trendyol bölümü vitrine kod sokmadı: 0059'dan 0390'a havale bildiriminde içerik büyümesi 0,4 KB, dosya dosya ±0,2 KB'lık dağılım farkı; Trendyol, eklenti ya da panel dosyası yok. Hatta 304'ten 305'e çıkış bir parça fazla inmesinden ve sıkıştırmanın dağılımından (sayfa sınıra zaten dayanmıştı).
- Asıl yük eskiydi: vitrin çerçevesi (`app/(vitrin)/layout.tsx`) ve bulunamadı sayfası (`not-found.tsx` → `bulunamadi-sayfasi.tsx`) her vitrin sayfasının ağacındadır ve ikisi de bütün bölüm görünüm kaydını (`gorunumler.tsx`) içe aktarıyordu. Derleyici içe aktarılan her bölümün tarayıcı kodunu her sayfaya koyar: kayan afişin kaydırıcısı, şerit ve embla (~7,3 KB), fırsat sayacı, sekmeler, akordeon, bülten formu. Yalnız çerçeve düzeltilince sayfa 301,5 KB'a büyüdü (bulunamadı sayfası kaydı hâlâ alıyordu, bölümler iki parçaya bölündü); bulunamadı sayfası da kategori kutularının şeritli görünüşü üzerinden embla'yı getiriyordu.

### Yapılan

- Üst ve alt kısma konabilen sekiz türün görünüşü `cekirdek/vitrin/bolum-kutuphanesi/cerceve-gorunumleri.tsx`'te; bütün kayıt onu ana sayfa türleriyle birleştirir. Çerçeve yalnız onu içe aktarır.
- Kategori kutularının ortak kısmı ve ızgarası `bolumler/kategori-kutulari/izgara.tsx`'te, şerit `gorunum.tsx`'te. Bulunamadı sayfası yalnız ızgarayı kullanır. Görünüş ve davranış değişmedi.
- Koruyan test (`cekirdek/testler/vitrin-kodu.test.ts`): her vitrin sayfasının ağacındaki altı dosyadan (kök ve vitrin düzeni, iki hata sayfası, global hata, bulunamadı) ana sayfa bölümlerinin dosyalarına (tarif hariç), bütün kayda ve şeride zincir varmaz; bulunamadı sayfası yalnız `izgara.tsx`'e varabilir. Çerçeveyi bütün kayda ve bulunamadı sayfasını şeritli görünüşe geri bağlamak ayrı ayrı denendi, ikisi de kırmızıya düştü. Çerçeve kaydının türleri kütüphanede üst ya da alt kısma konabilen türlerle aynıdır (`kutuphane.test.ts`).
- Hız ölçümü yerelde hattın koşulunda (ayrı kutuda temiz veritabanı, `taskset -c 0,1`, boş dosya klasörü): 18/18 yeşil. Havale bildirimi 288, ürün 297, sipariş takibi 287, kategori 264, sepet 247, ana sayfa 295 KB (hatta 305, 305, 304, 303, 298, 295). En büyük sayfa artık ürün sayfasıdır (kendi şeridi ve galerisiyle).
- Bütün birim takımı aynı ortamda 5585/5585; ekran ölçümü 18/18; bulunamadı sayfası, katalog ve vitrin çerçevesi tarayıcı testleri yeşil.

- Bağımsız kontrol davranış ve görünüş değişikliği bulmadı (kategori kutularının HTML'i eskisiyle aynı; çerçeve alanına uymayan bölümü zaten düzen servisinde atıyordu). Bulgusuyla testin listesi elle yazılmaktan çıktı: `app/` altındaki panel ve geliştirme dışı her düzen, şablon, yükleniyor, hata ve bulunamadı dosyası kendiliğinden denetlenir (ödeme düzeni listede yoktu); ödeme düzenine bütün kayıt içe aktarılınca kırmızıya düştü. Paket adıyla içe aktarma (çerçevenin embla'yı doğrudan alması) izlenmez, yalnız disiplindir.

### Not: rol erişim testinin süresi

Aynı birim takımında "müşteri girişindeki her ucun başka müşteri senaryosu var" 1652 ms, "her kişi her uçta" 1051 ms sürdü. Hatta 5015 ms ölçülen adım sınıra yakın sayıldı: kart 0395.

## Durum

yapılacak
