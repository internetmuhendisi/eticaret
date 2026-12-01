# 0386 · Trendyol kategori, özellik ve marka eşleştirmesi

## Amaç

Trendyol bir ürünü yalnız kendi kategorisi, o kategorinin özellikleri ve kendi marka listesiyle kabul eder. Mağazanın kategorileri, özellikleri ve markaları bunlarla eşleşmeden hiçbir ürün gönderilemez. Mağaza sahibi eşleştirmeyi panelden bir kez yapar, eşleştirme ürünlere uygulanır.

Bölüm: Dış dünyaya bağlanmak. Önce 0385 bitmiş olmalı.

## Olmazsa olmazlar

- **Trendyol'un verisi.** Kategori ağacı, kategori özellikleri ve marka listesi istemciyle alınır ve sitede saklanır, her açılışta yeniden istenmez. Belirli aralıkla tazelenir. Trendyol'da kalkan kategori ya da özellik eşleştirmede uyarı olur, sessizce silinmez.
- **Kategori eşleştirmesi.** Mağazanın kategorisi bir Trendyol yaprak kategorisine bağlanır. Ürünün Trendyol kategorisi bu eşleşmeden bulunur. Ürün başına farklı kategori 0384'ün kararına göre olur.
- **Özellik eşleştirmesi.** Trendyol kategorisinin zorunlu özellikleri mağazanın özellik ve seçenekleriyle ya da sabit değerle eşleşir. Varyant özellikleri (renk, beden) mağazanın ürün seçenekleriyle eşleşir. Eksik zorunlu eşleştirme ürünü "gönderilemez" yapar ve nedeni yazılır.
- **Marka eşleştirmesi.** Mağazanın markası Trendyol'un marka listesinden biriyle eşleşir.
- **Ekran.** Panelde eşleştirme ekranı taslağa göre (0384), liste motoruyla, klavyeyle. Ekran görüntüsü taslakla yan yana konur, iki temada, telefon ve bilgisayarda; farklar düzeltilir ya da nedeni kullanıcıya söylenir.
- **Kayıt ve izin.** Eşleştirme değişiklik kaydına girer. İzin kayda eklenir: kimin eşleştirme yapabileceği.
- **Kapalı eklenti.** Eklenti kapalıyken ekran ve uçlar bulunamadı verir, eşleştirmeler korunur.
- **Kaybolan iş.** Eklenti kapalıyken ya da satıcı bilgisi yokken Trendyol işi istek göndermeden biter (karar 0229). Bu kartın her işinin, kaçan değişikliği bulan zamanlı bir taraması olur (eklenti kuralı).

## Sınırlar

- Ürünün gönderilmesi 0387'dedir.
- Trendyol'un kategorisine göre mağazanın kendi kategorileri değişmez.

## Bitti sayılır

- Gerçek veritabanı ve sahte Trendyol ile test edildi:
  - kategori, özellik ve marka eşleştirmesi ve tazeleme;
  - Trendyol'da kalkan kategorinin uyarısı;
  - eksik zorunlu özellikte ürünün gönderilemez olması ve nedeni;
  - değişiklik kaydı;
  - kapalı eklenti;
  - iki sitenin ayrı kalması.
- Uçlar rol erişim testinde beklentiden.
- Tarayıcıda klavyeyle eşleştirme, iki renkte ve üç genişlikte tarama.
- Taslakla karşılaştırma yapıldı.
- Bağımsız kontrol yapıldı.

## Durum

yapılacak
