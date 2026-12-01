# 0390 · Trendyol siparişinin hazırlanması, faturası ve iptali

## Amaç

Panele düşen Trendyol siparişi (0389) mağaza sahibi tarafından işlenebilmeli. Hazırlamaya alma, fatura bağlantısı ve iptal Trendyol'a bildirilir. Bildirilmezse siparişi Trendyol'un panelinden ayrıca yürütmek gerekir. Kullanıcının bölüm listesinde açıkça yoktu; siparişin panelde yalnız görünüp işlenememesi yarım kalacağı için önerildi, kullanıcı bölüme aldı (2026-12-01).

Bölüm: Dış dünyaya bağlanmak. Önce 0389 bitmiş olmalı.

## Olmazsa olmazlar

- **Durumlar.** Trendyol'un paket durumları (belgeden) panelin sipariş durumlarıyla eşleştirilir. Eşleşmeyen durum açıkça yazılır.
- **Hazırlama ve fatura.** Panelde "Hazırlamaya al" ve fatura bağlantısı (kart 0268'in faturası) Trendyol'a bildirilir, kuyrukta, tekrarsız.
- **Kargo.** Trendyol siparişinin kargosu Trendyol'un anlaşmalı kargosuyla gider. Takip numarası Trendyol'dan gelir, panel kendi kargo formunu bu siparişte açmaz.
- **İptal.** Stok yetmeyen ya da mağaza sahibinin iptal ettiği sipariş Trendyol'a nedeniyle bildirilir.
- **İade.** Trendyol'un iade sürecinden gelen iade panelde görünür. Stok yalnız iade tamamlanınca ve yalnız siparişin düşürdüğü kadar geri gelir.
- **Mağaza durmasın.** Bildirim gidemezse panel işi kendi tarafında yapar, Trendyol'a bildirim kuyrukta bekler, hakkı bitince hatalı işler listesine düşer.
- **Ekran.** Sipariş ayrıntısında Trendyol siparişine uygun düğmeler, taslağa göre (0384). Ekran görüntüsü taslakla yan yana konur, farklar düzeltilir.
- **Kaybolan iş.** Eklenti kapalıyken ya da satıcı bilgisi yokken Trendyol işi istek göndermeden biter (karar 0229). Bu kartın her işinin, kaçan değişikliği bulan zamanlı bir taraması olur (eklenti kuralı).

## Sınırlar

- Trendyol müşterisiyle mesajlaşma ve soru-cevap yok.
- Trendyol'un komisyon ve hakediş raporu yok (`pazaryeri-komisyon-hesaplayici` ayrı eklentidir).

## Bitti sayılır

- Gerçek veritabanı ve sahte Trendyol ile test edildi:
  - hazırlama, fatura, kargo numarası, iptal ve iadenin bildirilmesi;
  - tekrarsız gönderim;
  - Trendyol kapalıyken bekleme;
  - kapalı eklenti.
- Tarayıcıda klavyeyle, iki renkte ve üç genişlikte tarama.
- Taslakla karşılaştırma yapıldı.
- Bağımsız kontrol yapıldı.

## Durum

yapılacak
