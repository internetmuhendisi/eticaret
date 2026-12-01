# Trendyol bağlantısı

## Ad

Trendyol bağlantısı (trendyol-baglantisi)

## Ne işe yarar

Mağaza sahibi ürünlerini Trendyol'da da satar. Ürünler panelden Trendyol'a gönderilir. Stok yalnız sitede tutulur ve Trendyol'a kendiliğinden gider: son ürün sitede satılınca Trendyol'da da tükenir. Fiyat değişikliği de Trendyol'a gider. Trendyol'da verilen siparişler panelin Siparişler ekranına düşer, sitenin stoğunu düşürür ve paneldeki hazırlama, fatura ve iptal Trendyol'a bildirilir.

## Kimler için

Trendyol'da satıcı hesabı olan, fiziksel ürün satan mağazalar. Trendyol hesabı bir şirket ve Trendyol'un onayını ister. Hesap yokken eklenti yalnız deneme ortamında, Trendyol'u taklit eden yerel sunucuyla çalışır.

## Gerekenler

Temel paketteki ürün, varyant, özellik, kategori, marka, stok, fiyat, sipariş ve iade modülleri; arka plan kuyruğu, hata izleme, yönetici bildirimleri, dışarıdan gelen gizli bilgiler ve dış servis isteği (`disServiseIstek`). Hatalı işler ekranı (kart 0059). Başka eklenti gerekmez.

## Ayarlar

| Ayar | Kim değiştirir | Varsayılan | Örnek Mağaza |
|---|---|---|---|
| Eklenti açık mı (`eklentiler` listesinde) | Altyapı sahibi | Kapalı | Açık (kart 0386, kullanıcı kararı: tarayıcı testleri için; hesap 0391'de bağlanır) |
| Trendyol'un ortamı (`trendyolOrtami`: `deneme` ya da `canli`) | Altyapı sahibi | Deneme | Deneme |
| Gösterilmeyecek son ürün sayısı (`trendyolStokTamponu`) | Mağaza sahibi | 1 | 1 |
| Fiyat farkı, yüzde (`trendyolFiyatFarki`) | Mağaza sahibi | %0 | %0 |
| Siparişleri alma sıklığı (`trendyolSiparisAraligi`: 5 ya da 15 dakika) | Mağaza sahibi | 5 dakika | 5 dakika |
| Yeni ürünler kendiliğinden gönderilsin (`trendyolYeniUrunKendiliginden`) | Mağaza sahibi | Kapalı | Kapalı |
| Markası olmayan ürünlerin Trendyol markası (`trendyolVarsayilanMarka`) | Mağaza sahibi | Boş | Boş |

Kararlar karar 0228'de. Satıcı numarası, API anahtarı ve API gizli anahtarı gizli bilgidir (`TRENDYOL_SATICI_NUMARASI`, `TRENDYOL_API_ANAHTARI`, `TRENDYOL_API_GIZLI_ANAHTARI`): panelde girilmez, ayar dosyasına yazılmaz. Nereden alınıp nereye konduğu kart 0385'te yazılı.

## Veri

- **Bağlantı durumu:** son başarılı ve son başarısız istek (zamanı, ucu, hatası), son yoklama (kart 0385).
- **Trendyol'un verisi:** kategori ağacı, kategori özellikleri ve değerleri, markalar; Trendyol'dan alınıp sitede saklanır, belirli aralıkla tazelenir (kart 0386).
- **Eşleştirme:** mağaza kategorisi → Trendyol kategorisi, ürüne özel Trendyol kategorisi, özellik ve değer eşleşmeleri, marka eşleşmesi (kart 0386).
- **Ürünün Trendyol kaydı:** ürün başına durum (gönderiliyor, onay bekliyor, satışta, reddedildi, eşitleme hatası, satıştan kaldırıldı; satırı olmayan "gönderilmedi", eksiği olan "gönderilemez"), bekleyen işlem, ret ya da hatanın Trendyol'un metniyle nedenleri, toplu isteğin numarası, gönderilen birimler ve barkodları, içerik özeti, Trendyol'un içerik kimliği ve adresi; ürün değişikliğinin izi (kart 0387, karar 0232). Son gönderilen stok ve fiyat kart 0388'de.
- **Trendyol siparişi:** çekirdeğin siparişine kaynak (`trendyol`), Trendyol'un sipariş ve paket numarası, Trendyol'daki durum. Paket numarası tekildir (kart 0389, 0390).
- Satılabilir birimin barkodu Trendyol'un zorunlu alanıdır. Barkodu olmayan birim gönderilemez.
- Trendyol'un verdiği müşteri kimlik numarası ve e-postası saklanmaz (karar 0228).

## Ekranlar

Taslak: `planlar/tasarim-yonu/trendyol.html` (kart 0384, karar 0228).

- **Panel, Satış › Trendyol:** sekmeler Durum, Kategori eşleştirme, Marka eşleştirme, Ayarlar.
  - Durum: bağlı değil, bağlı, Trendyol'a ulaşılamıyor; ürün sayıları, yapılacaklar, son eşitlemeler.
- **Panel, Ürünler:** Trendyol sütunu (durum ve neden), Trendyol süzgeci; toplu "Trendyol'a gönder" (önizlemeyle) ve "Trendyol'da satıştan kaldır" (kart 0387). Listede Trendyol stoğu yok: stoğun eşitlemesiyle (kart 0388).
- **Panel, ürün ekranı:** Trendyol bölümü (durum, ret nedeni, eksikler, ürüne özel kategori, barkod, Trendyol'a gidecek fiyat ve stok, son eşitleme, gönder ya da yeniden gönder, Trendyol'da gör, satıştan kaldır; kart 0387).
- **Panel, Siparişler:** Trendyol işareti ve "Kaynak" süzgeci. Trendyol siparişinin ayrıntısında Trendyol kartı (sipariş ve paket numarası, durum); "Kargoya ver" yerine Trendyol'un kargosu. Stoğu yetmeyen siparişte "Bakılması gereken" kutusu.
- **Panel, Ayarlar › Hatalı işler:** kart 0059.
- Vitrinde ekran yoktur.

## Bildirimler

- **Yöneticiye (panel ve e-posta, yönetici bildirimleri):** yeni Trendyol siparişi, stoğu yetmeyen Trendyol siparişi, reddedilen ürün, hatalı iş (kart 0059).
- **Müşteriye:** Trendyol siparişinin müşterisine sitenin e-postaları gitmez, ona Trendyol bildirir (karar 0228).

## Dış servis

Trendyol satıcı entegrasyonu (developers.trendyol.com).

- **Adresler:** gerçek ortam `https://apigw.trendyol.com/integration`, deneme ortamı `https://stageapigw.trendyol.com/integration`.
- **Kimlik doğrulama:** Basic. Her istekte `<Satıcı ID> - SelfIntegration` biçiminde User-Agent ister.
- **Deneme ortamı:** ayrı hesap bilgileri ister. Sunucunun IP adresi Trendyol çağrı merkezinden izin listesine eklenir; izinsiz istek 503 alır.
- **Sınırlar:** uç başına 10 saniyede en çok 50 istek, aşılırsa 429. Toplu istekte en çok 1000 kalem. Aynı stok ve fiyat isteği 15 dakika içinde tekrarlanamaz.
- **Sonradan işlenen istekler:** ürün oluşturma, güncelleme ve stok-fiyat sonradan işlenir; sonuç toplu isteğin numarasıyla sorulur, 4 saat görülebilir.
- **Uçlar:** kategori ağacı, kategori özellikleri ve değerleri, markalar, ürün oluşturma ve güncelleme, toplu isteğin sonucu, onaylı ve onaysız ürün listeleri (ret nedeni), arşiv, stok ve fiyat, sipariş paketleri, paket durumu (Picking, Invoiced), tedarik edilemedi, fatura bağlantısı, iadeler, sipariş bildirimi (webhook).
- **Sipariş bildirimi:** imzasızdır; kullanıcı adı ve şifre ya da `x-api-key` ile doğrulanır, en az bir kez gelir. Bildirim yalnız çekmeyi tetikler, siparişin kendisi Trendyol'dan okunur.
- **Trendyol'a ulaşılamazsa:**
  - Her istek zaman aşımıyla kesilir (`disServiseIstek`).
  - Trendyol'a giden her iş kuyrukta yürür, artan aralıkla en çok 9 kez denenir: yaklaşık üç saat.
  - Hakkı biten iş Hatalı işler'e düşer ve mağaza sahibine bildirilir.
  - Vitrin, sepet, ödeme ve panel Trendyol'u beklemez.
  - Beklenmeyen yanıt işlemi yarım bırakmaz.
- **Denemeler:** testler ve tarayıcı testleri yerel sahte Trendyol'a gider (`cekirdek/eklentiler/trendyol-baglantisi/testler/sahte-trendyol.ts`). Gerçek uca hiçbir test istek göndermez. Deneme ortamında Trendyol'un adresi yalnız yerel bir adrese çevrilebilir. Belgede yazmayan davranışlar karar kaydında "gerçek hesapla ölçülecek" diye listelenir.

## Yasal notlar

- Trendyol'un verdiği müşteri bilgisi yalnız siparişi hazırlamak ve kargolamak için, siparişin saklama süresince tutulur. Kimlik numarası ve e-posta saklanmaz. Aydınlatma metnine Trendyol'dan gelen verinin işlenmesi eklenir (hukukçuya sorulur, `planlar/yasal-sorular.md`).
- Trendyol'daki satış Trendyol'un satıcı sözleşmesine tabidir; sözleşmeyi mağaza sahibi yapar.
- Fiyat farkıyla Trendyol'daki fiyat sitedekinden farklı olabilir. Eski fiyat ve indirim kuralları (30 gün) Trendyol'da Trendyol'un kurallarıyla uygulanır.

## Bitti sayılır

- **Kapalı eklenti:** Trendyol sayfası menüde yoktur, uçlar bulunamadı verir, ürün listesinde Trendyol sütunu ve süzgeci yoktur. Hiçbir iş Trendyol'a istek göndermez.
- **Anahtarsız eklenti:** "Bağlı değil" görünür ve hiçbir istek gitmez.
- **İstemci:** sahte Trendyol'la her uç, kimlik doğrulaması, User-Agent, istek sınırı, zaman aşımı, kapalı ve yavaş Trendyol, bozuk yanıt test edildi. Anahtar günlükte ve hata izleme olayında görünmüyor.
- **Eşleştirme:** kategori, özellik ve marka eşleştirmesi yapılıyor. Eksik zorunlu eşleştirmede ürün "Gönderilemez" ve nedeni yazılı.
- **Ürün gönderimi:** ürünler gönderiliyor, onay ve ret panelde görünüyor. Ret nedeni Trendyol'un metniyle görünüyor.
- **Stok:**
  - Sitede son ürün satılınca Trendyol'a 0 gidiyor.
  - Gösterilmeyecek son ürün sayısı uygulanıyor.
  - Art arda değişikliklerde son değer kazanıyor.
  - Geri alınan işlem iş bırakmıyor.
- **Fiyat:** fiyat değişikliği ve fiyat farkı Trendyol'a gidiyor.
- **Trendyol siparişi:**
  - Panele düşüyor, stoğu düşürüyor.
  - Aynı paket iki kez ve aynı anda gelse de bir kez işleniyor.
  - Son ürüne aynı anda gelen site ve Trendyol siparişinde stok eksiye inmiyor, "stok yetmedi" görünüyor.
- **Sipariş işleme:** hazırlama, fatura, iptal ve iade Trendyol'a bildiriliyor.
- **Trendyol kapalıyken:** mağaza çalışıyor, işler kuyrukta bekliyor, hakkı biten iş Hatalı işler'e düşüyor.
- **Genel:** kontroller ve testler geçiyor, taslakla karşılaştırma yapıldı, gerçek hesapla ölçülecekler listesi yazılı.

## Kapatılınca

- **Panel:** Trendyol sayfası, ürün listesindeki Trendyol sütunu ve süzgeci, ürün ekranındaki Trendyol bölümü kalkar; uçlar bulunamadı verir.
- **Yeni işler:** stok, fiyat ve ürün işleri yeni iş açmaz, Trendyol'dan sipariş çekilmez.
- **Bekleyen işler:** kuyrukta bekleyen Trendyol işi çalışınca hiçbir şey yapmadan biter.
- **Panele düşmüş Trendyol siparişleri** çekirdeğin siparişi olarak kalır ve işlenebilir.
- **Veri:** eşleştirmeler, ürünlerin Trendyol kayıtları ve bağlantı durumu silinmez. Eklenti yeniden açılınca kaldığı yerden sürer; ilk tarama farkları gönderir.
- **Trendyol'daki ürünler:** kendiliğinden satıştan kalkmaz, mağaza sahibi Trendyol'un panelinden kapatır. Eklenti kapatılırken bu uyarılır.
