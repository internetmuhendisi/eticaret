# 0377 · Üst kısmın menülü bölümleri sayfadan sonra geliyor

## Amaç

Vitrinde üst kısmın menülü bölümleri (üst satır, menü satırı) ve alt kısmın bağlantı sütunları sayfanın geri kalanından sonra yerine konuyor. Sayfa o arada çizilmişse bütün içerik üst kısım kadar aşağı kayar: giriş sayfasında 119 px, kayma 0,141 (hedef 0,1). Ziyaretçi sayfa açılırken içeriğin zıpladığını görür.

Kart 0370'te ölçüldü (2026-11-30, derlenmiş çekirdek, hız ölçümünün koşulu):

- Sunucunun ilk gönderdiği HTML'de bu üç bölüm boş (`<!--$?--><template id="B:0">`), içerikleri sayfanın sonunda gizli parça olarak gelip yerine konuyor (`$RC`). Bölümlerde sunucuda bekleyen kod yok; React'ın sunucu verisi büyük menü ağaçlarını ayrı parçalara ayırıyor, her bölüm `Bolum`'ün (`cekirdek/izleme/bolum.tsx`) Suspense sınırında olduğu için iskeletten sonraya kalıyor.
- Bandsız hız ölçümünde ara sıra (üç ölçümün birinde) çıkıyor, ortanca hedefin içinde kaldığı için hat yeşil. Çerez bandı görünürken her ölçümde çıkıyordu; bant düzeltilince yine ara sıra.
- `Bolum`'ün Suspense'i deneme için kaldırılınca üç bölüm iskelette geldi (ölçüldü).

## Olmazsa olmazlar

- Üst ve alt kısım sayfanın iskeletiyle birlikte gelir; sayfa açılırken içerik üst kısım yüzünden kaymaz.
- Bozulan bölüm sayfanın geri kalanını, sunucuda çizilirken de, düşürmez (kart 0014'ün kuralı ve testi korunur).
- Sebep ölçülerek doğrulanır (hangi bölüm, neden bekliyor), düzeltme ona göre seçilir.
- Kaymayı yakalayan bir test: hız ölçümünde ortanca değil, bu kaymanın kendisi (ya da HTML'de üst kısmın bekleyen parçası) kırmızı olur.

## Sınırlar

- Çerez bandına dokunulmaz (kart 0370).
- Ana sayfa bölümlerinin akışı bu kartın işi değil; yalnız üst ve alt kısım.

## Bitti sayılır

- Derlenmiş çekirdekte giriş, ürün ve kategori sayfasının HTML'inde üst ve alt kısmın bölümü bekleyen parça olarak gelmez.
- Hız ölçümünde bütün sayfalarda üst kısım kaynaklı kayma kaydı yok (ölçümün izinde 0,141'lik kayma görülmez).
- Kart 0014'ün bölüm hata testleri yeşil.
- Düzeltme bilerek geri alınınca yeni test kırmızı.

## Durum

yapılacak
