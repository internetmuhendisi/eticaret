# 0358 · Ürün sayfasında gerçek fotoğrafın hızı

## Amaç

Kart 0349'da ölçüldü (2026-11-29, demo2 geçici sitede, hız ölçümünün koşuluyla): ürün sayfasının ana içeriği ana görseldir. Telefonda (390 px, iki kat yoğunluk) görselin `buyuk` boyutu en uzun kenarla 960 px olduğu için dikey 4:5 fotoğrafta 773 px genişlikte kalır. Sayfanın istediği 780 px'i karşılamadığından tarayıcı `tam` boyutu (1289 × 1600) indirir. Kumaş dokulu hoparlör fotoğrafında bu 174 KB'tır, ana içerik 5764 ms (sınır 2500). Saatin fotoğrafında 36 KB, yine 2872 ms. Galerinin ikinci görseli tembel yüklenir ama aynı anda `tam` olarak iner ve bant genişliğini paylaşır. demo1'in ürünü (Basic Tişört) yalnız fotoğrafı çok düz olduğu için (`tam` 19 KB) sınırın altındadır. Hız ölçümü bugün gerçek fotoğrafları ölçmüyor; gerçek fotoğraflı her mağazada ürün sayfası yavaş açılır.

Ölçüm: `planlar/demo2.md` ve kart 0349'un notu (kaynak zaman çizelgesi).

Bölüm: Yeni mağaza.

## Olmazsa olmazlar

- Telefonda ana görsel ekranın istediği genişliği karşılayan en küçük boyutla iner (boyutların genişliğe göre seçimi ya da tanımı karara bağlanır; karar kaydı).
- Galerinin görünmeyen görselleri ana görselle aynı anda inmez.
- Hız ölçümü dokulu, gerçekçi bir ürün fotoğrafını da ölçer (demo2'nin hoparlörü ya da benzeri); bugünkü hâlde kırmızı, düzeltmeyle yeşil.
- demo2'nin hız ölçümü bütün sayfalarda yeşil (kart 0349'un kalan maddesi).

## Sınırlar

- Paketlerdeki görseller küçültülmez.

## Bitti sayılır

- demo1 ve demo2 ile hız ölçümü yeşil; bozulunca kırmızıya düşen test var.
- Karar kaydı yazıldı, kontrol tablosu güncel.

## Durum

yapılacak
