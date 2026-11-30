# 0370 · Ölçüm kodları ve çerez onay bandı

## Amaç

Temel paketin Görünürlük satırında ölçüm kodu alanı (Analytics, Meta), Yasal satırında çerez onay bandı var; ikisi de henüz yok. Ölçüm araçları ziyaretçi izin vermeden yüklenmemelidir.

Bölüm: Açılış (on yedinci bölüm). Önce 0367 bitmiş olmalı (bandın davranışı ürün kararıdır).

## Olmazsa olmazlar

- Panelde ölçüm kodu alanı: aracın kimliği (örneğin Google Analytics ölçüm kimliği, Meta piksel kimliği) biçimiyle denetlenir. Serbest betik yapıştırılmaz; araç kodu çekirdekte tek yerde yazılıdır.
- Çerez onay bandı 0367'nin kararlarıyla: gruplar, kabul, red, ayarlar, seçimin saklanması ve yeniden sorulması, alt kısımdan yeniden açılması. Klavyeyle kullanılır, iki renkte ve üç genişlikte taramadan geçer, sayfayı kaydırmaz.
- Ölçüm aracının betiği izin verilmeden hiç istenmez: tarayıcı testi ağ isteklerini sayar (izin yok: araç adresine istek yok; izin var: istek var; izin geri alındı: sonraki sayfada istek yok).
- Seçim çerezsiz zorunlu depoda ya da zorunlu bir çerezde tutulur; politika metnindeki çerez listesi bu kayıtla aynıdır (favoriler, sepet, oturum, takip çerezleri; kart 0140, 0212, 0214, 0238).
- Hız ölçümü bandla yeşil kalır (kod sınırı, kayma, ana içerik); bandın kodu ölçülür.
- Tema demosunda ve deneme adresinde ölçüm kodu yüklenmez.
- Toprak Atölye için: kullanıcı ölçüm aracında hesap açarsa kimliği panelden girilir (gizli bilgi değildir); açmazsa bant ölçüm grubu olmadan çalışır.
- Taslakla karşılaştırma.

- Kart 0063'ten not: çerez politikasının şablonu bugünkü davranışı yazar (yalnız zorunlu çerezler, bant yok). Ölçüm ve pazarlama çerezleri ve bant gelince şablon yeni sürümle güncellenir (`cekirdek/bolgeler/yasal/tr.json`, sürüm koruması `sablon.test.ts`); ölçüm kodu girilmemiş sitede metin yine bugünkü gibi kalmalı (koşullu parça).

## Sınırlar

- Pazarlama izni (e-posta) 0371'in işidir; çerez onayı ayrı bir izindir.
- Reklam dönüşüm takibinin sunucu tarafı (Conversions API gibi) yapılmaz.

## Bitti sayılır

- İzinsiz sayfa açılışında ölçüm adresine istek gitmediği tarayıcı testinde, izin kapısı kaldırılınca kırmızı.
- Bant ve panel alanı testli, taranmış, taslakla karşılaştırılmış.
- Hız ölçümü yeşil.

## Durum

yapılacak
