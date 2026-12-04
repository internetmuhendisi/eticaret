# 0245 · Koşullu "geri alınabilir" değişiklik: koşul sitenin veritabanında sorulur

## Tarih

2026-12-04

## Karar

- Notu "geri alınabilir" olduğu hâlde eski kodun yalnız bir koşulda doğru çalıştığı uygulanmış değişikliğin koşulu `komutlar/geri-donus-kosullari.mts`'te yazılır: değişikliğin adı, durma nedeni ve tek satır "t" ya da "f" dönen sorgu. Uygulanmış dosyanın metni değişmez.
- `pnpm geri-don` dönülecek yayından sonra uygulanmış değişikliklerden bu listede olanların sorgusunu yayın kilidinin içinde, kutuya dokunmadan önce, sitenin veritabanında sitenin kendi kullanıcısıyla çalıştırır (karar 0206). Aralığın üst ucu kullanılmaz: kayda düşmemiş bir yayının uyguladığı değişiklik de sorulur. "t" ya da ölçülemeyen her cevap geri dönüşü durdurur; yayın kaydına nedeni yazılır, hiçbir şeye dokunulmaz.
- Koşul sorulmadan önce etkin yayının arka plan süreci durdurulur: koşulu değiştiren iş (kanalın siparişini çekmek) oradadır. Koşul sorulduktan sonra eski kutunun açılması, sağlık kontrolleri ve trafiğin geçmesi dakikalar sürebilir; süreç çalışsaydı bu arada sipariş gelebilirdi. Durdurulamazsa geri dönüş durur. Geri dönüş olmazsa süreç yeniden başlatılır, başlatılamazsa nedeni yayın kaydına elle başlatma komutuyla yazılır.
- Bugün tek kayıt `0084_dis-kanal-siparisi` (kart 0415): sitede vitrin ve panel dışından gelmiş (Trendyol) bir sipariş varsa (kanalda iptal edilmiş olsa da) 0084'ün öncesine dönülmez. Bu durumda eski koda dönülmez, ileri düzeltilir (karar 0244'teki gibi).
- Yeni değişikliğe koşullu not yazılmaz (`.claude/rules/veritabani.md`): bu liste yalnız uygulanmış, metni değişemeyen değişiklikler içindir. Listeye yeni kayıt yalnız eski kodun ölçülmesiyle eklenir.

## Neden

- Ölçüm (kart 0415, gerçek veritabanı, 0.85.0'ın kodu): Trendyol siparişli veritabanında 0.85.0'ın sipariş listesi, ayrıntısı ve panosu açılıyor ama siparişi sıradan sipariş sanıyor. Ödeme yöntemi ve e-posta boş, stok yetmedi işareti yok. Panelden iptal edilince stok geri geliyor (9 → 10), kargoya verilince sipariş "kargoda" oluyor; ikisinde de Trendyol'un haberi olmuyor, yalnız "e-posta adresi geçersiz" hata kaydı düşüyor. Sayfaların açılması güvenli olduğunu göstermiyor: sitedeki sipariş Trendyol'dakinden ayrışıyor.
- Koşul tutmayan sitenin (Trendyol bağlantısı olmayan, örneğin Toprak Atölye) 0.85.0'dan yukarı geçtikten sonra geri dönebilmesi korunur. 0084'ü koşulsuz "yedekten" saymak bu sitelerin geri dönüş yolunu boşuna kapatırdı.
- Sorgu sitenin kullanıcısıyla çalışır: sitenin tablosuna dokunan sorgu yönetici olarak çalıştırılmaz (karar 0206). Tablo şemasıyla yazılır (`public.siparisler`): sitenin kullanıcısı arama yolunu değiştirip aynı adla başka bir nesneyi öne alamaz.

## Düşünülen diğer yollar

- **0084'ü yayın kaydında "yedekten" saymak (koşulsuz):** En basit yol. Trendyol'u olmayan her sitenin 0.85.0'a dönüşünü de kapatırdı.
- **Notun metnine koşul sözdizimi eklemek:** Uygulanmış dosyanın metni değişemez (sağlaması tutmaz); yalnız yeni değişiklikler için olurdu, oysa kural yeni değişikliğe koşullu not yazmamaktır.
- **Ölçümle güvenli saymak:** Ölçüm güvenli olmadığını gösterdi.

## Sonuçları

- Geri dönüş sitenin veritabanına bir okuma sorgusu atar. Veritabanı yanıt vermezse geri dönüş durur; bu güvenli yöndür ama bozuk yayından dönüşü de engeller (o durumda ileri düzeltilir).
- Sorgu yeni veritabanında çalışır: sonraki bir değişiklik sorgunun okuduğu alanı kaldırırsa sorgu hata verir, geri dönüş "ölçülemedi" ile durur ve sorgu güncellenir.
- Koşullu değişiklik aradayken geri dönüş sürdükçe sitenin arka plan işleri (e-posta, kanal eşitlemesi) durur; bekleyen işler eski yayının süreciyle ya da süreç yeniden başlayınca sürer.
- Kanal siparişini arka plan süreci dışında yazan bir yol (ör. kanalın bildirimi, kart 0394) gelirse arka planı durdurmak koşulu korumaz; o yol eklenirken bu karar yeniden düşünülür.
- Çalışma kopyası yayın kaydından eskiyse aradaki değişikliklerin adları bilinemez; geri dönüş durur, ana dal güncellenip yeniden denenir.
