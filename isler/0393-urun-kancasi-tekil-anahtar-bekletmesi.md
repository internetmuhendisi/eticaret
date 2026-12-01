# 0393 · Ürün kancasının işi tekil anahtarla işlemin içinde konuyor

## Amaç

Kart 0388'in bağımsız kontrolü buldu (2026-12-01). Stok ve fiyat kancası eşitleme işini 10 saniyelik pencere anahtarıyla, değişikliği yapan işlemin içinde kuyruğa koyuyordu. Aynı pencerede gelen ikinci işlem, birincinin işlemi bitene kadar `INSERT … ON CONFLICT DO NOTHING`'te bekliyordu. Panel kaydı ile sipariş birbirinin stok satırını isteyince kilitlenme oluşuyordu (testle gösterildi, 0388'de düzeldi: karar 0233).

Ürün kancası (kart 0387, `cekirdek/eklentiler/trendyol-baglantisi/kanca.ts` → `ilanlar.ts`, `esitlemeyiIste(islem, "degisiklik")`) aynı kalıbı kullanıyor: pencere anahtarıyla, ürün servisinin işleminin içinde. Ürün yazımları ürün kilidini aldığı için birbirini zaten sırayla bekliyor olabilir; kilitlenmenin ya da gereksiz beklemenin olup olmadığı ölçülmedi.

Bölüm: Dış dünyaya bağlanmak.

## Olmazsa olmazlar

- Önce ölçülür: ürün kancasının tekil anahtarı iki işlemi, ürün kilidinin ötesinde bekletiyor mu; ürün yazan bir işlem başka bir satırı (stok, fiyat) tutarken bu anahtarı bekleyebiliyor mu (sıra kurularak).
- Bekletiyorsa 0388'in yolu uygulanır: iz yalnız eklenir, iş yakında başlayacak iş yoksa konur, iş bitince kalan iz için yenisini koyar.

## Sınırlar

- Ürün eşitlemesinin başka davranışı değişmez.

## Bitti sayılır

- Ölçüm kartta yazılı; bekletme varsa sırayı kuran test eski hâlde kırmızı, düzeltmeyle yeşil.

## Durum

yapılacak
