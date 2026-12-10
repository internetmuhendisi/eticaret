# 0471 · Paylaşım önizlemesi

## Amaç

Temel paketin Görünürlük satırı paylaşım önizlemesini ister: bir ürünün bağlantısı WhatsApp'ta ya da sosyal medyada paylaşılınca başlık, açıklama ve görsel görünür. Bugün vitrinde Open Graph ve benzeri etiketler yok. Kart 0372 ve 0379 bunu ayrı iş diye bıraktı.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0470 bitmiş olmalı: başlık ve açıklama oradan gelir.

## Olmazsa olmazlar

- Ürün, kategori, marka, blog yazısı, sabit sayfa ve ana sayfada Open Graph etiketleri (başlık, açıklama, görsel, adres, tür). Değerler 0470'in kuralından, görsel kaydın ana görselinden (yoksa logodan), adres asıl adresle.
- Görsel, arama motorlarına açık görsel uçlarından verilir (karar 0222). Uygun boyutu kayıttaki boyutlardan seçilir, yeni boyut üretilmez.
- Arama motorlarına kapalı sitede de paylaşım önizlemesi çalışır mı, kararı 0469'dan gelir.
- Testler: her sayfa türünde etiketler, görselsiz kayıt, kaçırma, deneme adresinde asıl adres.

## Sınırlar

- Sosyal ağlara otomatik paylaşım yapılmaz.

## Bitti sayılır

- [x] Her sayfa türünde etiketler testte, görsel kuralı bozulunca kırmızı. (Kural, gerçek veritabanı, sayfa bilgisi ve tarayıcıda gerçek HTML; on dört bozma kırmızıya düştü, liste kontrol tablosunda. Etiket de eklendi; Next.js'in sayfa bilgisi "product" türünü taşımadığı için ürün "website"tır.)
- [ ] Bir paylaşım önizleme denetleyicisiyle bir kez elle ölçüldü. (Yayından sonra. Kullanıcı kararı, 2026-12-09: Can'ın telefonu kullanılmaz; sitenin adresi herkese açık bir denetleyiciyle ölçülür, o zaman onay istenir. Kapalı sitede robots.txt'nin paylaşım tarayıcılarını durdurup durdurmadığı da o ölçümde görülür.)

## Durum

yapılacak
