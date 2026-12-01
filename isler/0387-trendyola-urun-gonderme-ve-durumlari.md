# 0387 · Ürünlerin Trendyol'a gönderilmesi ve durumları

## Amaç

Mağaza sahibi seçtiği ürünleri panelden Trendyol'a gönderir. Trendyol toplu isteği sonradan işler: ürünü onaylar ya da nedenli reddeder. Mağaza sahibi her ürünün Trendyol'daki durumunu ve reddin nedenini panelde görür.

Bölüm: Dış dünyaya bağlanmak. Önce 0386 bitmiş olmalı.

## Olmazsa olmazlar

- **Gönderim.** Ürün ve birleşimleri eşleştirmeyle (0386) Trendyol'un ürün biçimine çevrilir: barkod, stok kodu, ad, açıklama, görseller, fiyat, stok, kategori, özellikler, marka, kargo ağırlığı (desi).
  - Çeviri tek yerde yapılır ve sahte Trendyol'un şemasından geçer.
  - Eksik zorunlu alan (barkod, görsel, eşleştirme) ürünü göndermeden "gönderilemez" yapar ve nedeni yazılır.
- **Kuyruk.** Gönderim arka plan işidir. Toplu istek Trendyol'un kalem sınırına göre bölünür. İsteğin numarası saklanır, sonucu belirli aralıkla sorulur.
  - Aynı ürün iki kez gönderilmez (`isKimligi`).
  - Trendyol kapalıyken iş bekler, mağaza etkilenmez.
- **Durumlar.** Ürünün Trendyol durumu kayıttan gelir: gönderilmedi, gönderiliyor, onay bekliyor, satışta, reddedildi, eşitleme hatası. Reddin nedeni Trendyol'un metniyle saklanır.
  - Ürün sitede değişince (ad, açıklama, görsel, özellik) güncelleme Trendyol'a gider.
  - Ürün sitede arşivlenince ya da silinince Trendyol'da satıştan kalkar.
- **Ekran.** Ürün listesinde Trendyol durumu sütunu ve süzgeci, toplu "Trendyol'a gönder", ürün ekranında Trendyol bölümü (durum, neden, son eşitleme). Hepsi taslağa göre (0384), klavyeyle. Ekran görüntüsü taslakla yan yana konur, farklar düzeltilir.
- **Kayıt ve bildirim.** Gönderim ve sonucu değişiklik kaydına girer. Reddedilen ürün yöneticiye panelde bildirilir (kart 0280'in bildirimleri).
- **Kart 0386'dan gelenler.** Ürünün gönderilememe nedenleri ve Trendyol kategorisi `trendyolEslestirmeServisi(...).urunHazirligi` ile okunur (karar 0231; barkod denetimi bu karttadır). Ürüne özel Trendyol kategorisinin servisi (`urunKategorisiSec`) hazırdır; ürün ekranındaki seçimi ve ucu bu kartın Trendyol bölümüyle gelir.
- **Bağlantı noktası.** Ürün değişikliğini dinlemek için çekirdekte yeni bir bağlantı noktası gerekiyorsa planda ayrı madde olarak yazılır ve kullanıcının onayıyla kurulur (eklenti kuralı: çekirdek eklentiyi tanımaz).
- **Kaybolan iş.** Eklenti kapalıyken ya da satıcı bilgisi yokken Trendyol işi istek göndermeden biter (karar 0229). Bu kartın her işinin, kaçan değişikliği bulan zamanlı bir taraması olur (eklenti kuralı).

## Sınırlar

- Stok ve fiyatın sonraki eşitlemesi 0388'dedir. Bu kart ilk gönderimde stok ve fiyatı bir kez yollar.
- Trendyol'da ürün içeriğinin elle düzenlenmesi desteklenmez: kaynak her zaman sitedir.

## Bitti sayılır

- Gerçek veritabanı ve sahte Trendyol ile test edildi:
  - basit ve varyantlı ürünün gönderilip onaylanması;
  - nedenli ret ve nedenin panelde görünmesi;
  - eksik alanda gönderilmeme;
  - toplu isteğin bölünmesi;
  - aynı ürünün tekrar gönderilmemesi;
  - Trendyol kapalıyken işin beklemesi;
  - güncelleme ve satıştan kaldırma;
  - kapalı eklenti;
  - iki site.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Tarayıcıda klavyeyle toplu gönderim ve durum, iki renkte ve üç genişlikte tarama.
- Taslakla karşılaştırma yapıldı.
- Bağımsız kontrol yapıldı.

## Durum

yapılacak
